// Synthetic GitHub API only. No network, credentials, or checkout required.
import assert from "node:assert/strict";
import {test, mock, after} from "node:test";
import {collect} from "./github.mjs";
import {validate} from "./paths.mjs";

const blocked = mock.method(globalThis, "fetch", () => assert.fail("Unexpected real fetch"));
after(() => {
  blocked.mock.restore();
  assert.equal(blocked.mock.callCount(), 0);
});

const url = "https://github.com/a/b/pull/7";
const api = "https://api.github.com/repos/a/b/";
const foreign = "https://example.invalid/never-follow";
const id = n => (n + 500).toString(16).padStart(40, "0");
const date = "2026-07-01T05:00:00Z"; // Same timestamp throughout. Only parents establish order.
const row = (n, parents = [n - 1]) => ({
  sha:id(n), url:foreign, parents:parents.map(i => ({sha:id(i), url:foreign})),
  commit:{tree:{sha:id(100+n),url:foreign}, committer:{date}},
});

function fixture(rows, head, total = rows.length) {
  const calls = [];
  const commits = new Map([row(0), ...rows].map(r => [r.sha,r]));
  const trees = new Map([...commits.values()].map((r,i) => [r.commit.tree.sha, {
    sha:r.commit.tree.sha, truncated:false,
    tree:[{type:"blob",mode:"100644",path:"a",size:4,sha:id(200+i),url:foreign}],
  }]));
  async function fetcher(address, options = {}) {
    calls.push(address);
    assert.ok(address.startsWith(api), address);
    assert.equal(options.method ?? "GET","GET");
    assert.equal(new Headers(options.headers).has("authorization"), false);
    const suffix = address.slice(api.length);
    if (suffix === "pulls/7")
      return Response.json({number:7,head:{sha:id(head)},commits:total,commits_url:foreign});
    if (/^pulls\/7\/commits\?(per_page=100&page=1|page=1&per_page=100)$/.test(suffix))
      return Response.json(rows);
    const commit = /^git\/commits\/([0-9a-f]{40})$/.exec(suffix);
    if (commit && commits.has(commit[1])) {
      const r = commits.get(commit[1]);
      return Response.json({sha:r.sha, parents:r.parents, ...r.commit});
    }
    const tree = /^git\/trees\/([0-9a-f]{40})\?recursive=1$/.exec(suffix);
    if (tree && trees.has(tree[1])) return Response.json(trees.get(tree[1]));
    assert.fail("Unexpected API path " + suffix);
  }
  return {calls, read:(input = url, options = {}) => collect(input, {...options,fetcher})};
}

function check(exhibit, sequence, total,
  {merges = [], depth = total, offset = 0, head = sequence.at(-1)} = {}) {
  assert.equal(exhibit.slug, "a/b");
  assert.equal(exhibit.stop, "pull");
  assert.deepEqual(exhibit.pull, {number:7,total,merges,head:id(head),offset,depth});
  assert.deepEqual(exhibit.frames.map(f => f.sha), sequence.map(id));
  for (const [i,frame] of exhibit.frames.entries()) {
    if (i) assert.equal(frame.parent, id(sequence[i-1]));
    assert.equal(frame.tree, id(100+sequence[i]));
    assert.equal(frame.files[0][0], "a");
  }
  assert.deepEqual(validate(JSON.parse(JSON.stringify(exhibit))), exhibit);
}

test("pull replay prepends the base parent and follows IDs through a reversed list", async () => {
  const source = fixture([row(3),row(2),row(1)], 3);
  check(await source.read(), [0,1,2,3], 3);
  assert.ok(source.calls.includes(api+"git/commits/"+id(0)));
});

test("a single pull commit still gets a before frame", async () => {
  check(await fixture([row(1)],1).read(), [0,1], 1);
});

test("only first-parent commits become frames and the merge carries its frame index", async () => {
  const source = fixture([row(1),row(3,[1]),row(2),row(4,[2,3])], 4);
  check(await source.read(), [0,1,2,4], 4, {merges:[3], depth:3});
});

test("two windows replay all 13 steps with one shared boundary frame", async () => {
  const rows = Array.from({length:13}, (_,i) => row(13-i));
  const source = fixture(rows,13);
  const latest = await source.read();
  check(latest, [2,3,4,5,6,7,8,9,10,11,12,13], 13);
  const older = await source.read(url, {offset:11,expectedHead:latest.pull.head});
  check(older, [0,1,2], 13, {offset:11,head:13});
  assert.deepEqual(older.frames.at(-1), latest.frames[0]);
  const chain = [...older.frames, ...latest.frames.slice(1)];
  assert.deepEqual(chain.map(f => f.sha), Array.from({length:14}, (_,i) => id(i)));
});

test("an earlier window cannot join a different pull head", async () => {
  const rows = Array.from({length:14}, (_,i) => row(14-i));
  const changed = fixture(rows,14);
  await assert.rejects(changed.read(url, {offset:11,expectedHead:id(13)}));
  assert.ok(changed.calls.includes(api+"pulls/7"));
});

test("a missing head or incomplete commit list cannot become a shorter pull", async () => {
  for (const source of [fixture([row(1),row(2)],3), fixture([row(1),row(2)],2,3)]) {
    await assert.rejects(source.read());
    assert.ok(source.calls.some(address => address.startsWith(api+"pulls/7/commits?")));
  }
});

test("a lookalike pull host is rejected before any request", async () => {
  const source = fixture([row(1)],1);
  await assert.rejects(source.read("https://github.com.example.invalid/a/b/pull/7"));
  assert.deepEqual(source.calls, []);
});

test("import rejects impossible pull metadata even with a valid frame chain", async () => {
  const exhibit = await fixture([row(1),row(2),row(3)],3).read();
  assert.throws(() => validate({...exhibit,pull:null}));
  for (const change of [
    {number:0}, {number:"7"}, {total:2}, {head:id(2)}, {offset:-1},
    {depth:2}, {depth:4}, {depth:3.5}, {depth:null},
    {merges:[0]}, {merges:[4]}, {merges:[1,1]}, {merges:[2,1]},
  ]) {
    assert.throws(() => validate({...exhibit,pull:{...exhibit.pull,...change}}),
      JSON.stringify(change));
  }
});

// Two disjoint changes to the same path span different review windows.
import {Windows} from "./windows.mjs";
import {analyze} from "./paths.mjs";

test("23 steps, merge, cross-window restoration and revisits agree with a single replay",async()=>{
  const rows=Array.from({length:23},(_,i)=>row(i+1,i===10?[10,8]:[i]));
  const source=fixture(rows,23);
  const frames=[];
  const book=new Windows();
  const three=[];
  for(const offset of [0,11,22]){
    const data=await source.read(url,{offset,expectedHead:id(23)});
    for(const f of data.frames){
      const i=parseInt(f.sha,16)-500;
      f.files=[["always",1,id(900)],["b",1,id(i>=4 && i<=19?902:901)]];
      if(i===6 || i===17)f.files.push(["a",1,id(903)]);
      if(i>=2)f.files.push(["new",3,id(904)]);
    }
    const report=analyze(data);
    three.push([data,report]);
    book.add(data,report);
    frames.unshift(...data.frames.slice(0,offset?-1:undefined));
  }
  assert.equal(frames.length,24);
  assert.deepEqual(three[1][0].pull.merges,[10]);
  const full=analyze({frames});
  assert.deepEqual(book.counts(23),{start:1,end:23,seen:full.seen,net:full.endpoints,hidden:full.hidden});
  assert.equal(full.hidden,2); // a vanishes twice and b returns to the initial hash.
  assert.equal(three.filter(([,r])=>r.paths.get("a")?.kind==="brief").length,2);
  assert.equal(three.filter(([,r])=>r.paths.get("b").kind==="back").length,0);
  const once=book.counts(23);
  book.add(...three[0]);
  assert.deepEqual(book.counts(23),once);
  const reverse=new Windows();
  reverse.add(...three[2]);
  assert.throws(()=>reverse.add(...three[0]),/changed/);
  const bad=structuredClone(three[1][0]);
  bad.frames[0].sha=id(991);
  assert.throws(()=>reverse.add(bad,three[1][1]),/changed/);
  reverse.add(...three[1]);reverse.add(...three[0]);
  assert.deepEqual(reverse.counts(23),once);
});

test("reject unsupported counts, bad tabs and incomplete pagination before reading trees",async()=>{
  for(const suffix of ["/files?key=private","/tree/abc","/commits#changes","/../pull/2"]){
    const f=fixture([row(1)],1);
    await assert.rejects(f.read(url+suffix),/url/);
    assert.equal(f.calls.length,0);
  }
  const long=fixture([],251,251);
  await assert.rejects(long.read(),/longPull/);
  assert.equal(long.calls.length,1);
  const list=Array.from({length:100},(_,i)=>row(i+1));
  const calls=[];
  const fetcher=async path=>{
    calls.push(path);
    if(path===api+"pulls/7")return Response.json({number:7,head:{sha:id(101)},commits:101});
    return Response.json(path.endsWith("page=1")?list:[row(100)]);
  };
  await assert.rejects(collect(url,{fetcher}),/changed/);
  assert.equal(calls.length,3);
});
