// node --test github.test.mjs — synthetic API responses, no live network.
import assert from "node:assert/strict";
import test from "node:test";
import { collect, parseRepo } from "./github.mjs";

const url = "https://github.com/example/demo";
const api = "https://api.github.com/repos/example/demo/";
const id = n => n.toString(16).padStart(40, "0");
const row = (n, parents = [], tree = n + 100) => ({
  sha: id(n),
  parents: parents.map(p => ({ sha: id(p) })),
  commit: {
    committer: { date: "2026-07-01T01:00:00+02:00", name: "discard me" },
    tree: { sha: id(tree), url: "https://example.invalid/never-fetch" },
    message: "discard me",
  },
});
const blob = (path, size = 5, sha = id(500)) =>
  ({ path, mode: "100644", type: "blob", size, sha });
const tree = (n, ...entries) => ({ sha: id(n), tree: entries, truncated: false });
const from = (replies, options = {}) => collect(url, {
  ...options,
  fetcher: async () => {
    const reply = replies.shift();
    assert.notEqual(reply, undefined);
    return reply instanceof Response ? reply : Response.json(reply);
  },
});

test("a live refresh uses 9, 1 or 2 requests for cold, unchanged or +1 tree", async () => {
  const response = n => tree(n + 100, blob("app", n, id(500+n)));
  const history = n => Array.from({length:8}, (_, i) => row(n-i,[n-i-1]));
  const first = [history(9), ...Array.from({length:8}, (_,i)=>response(i+2))];
  assert.equal(first.length, 9);
  const previousLive = await from(first);
  assert.equal(first.length, 0);
  const same = [history(9)];
  assert.deepEqual(await from(same,{previousLive}),previousLive);
  assert.equal(same.length, 0);
  const next = [history(10),response(10)];
  const fresh = await from(next,{previousLive});
  assert.equal(next.length, 0);
  assert.deepEqual(fresh.frames.slice(0,-1),previousLive.frames.slice(1));
  assert.equal(fresh.frames.at(-1).files[0][1],10);
  assert.equal(previousLive.frames[0].sha,id(2));
  const other = {...previousLive,slug:"another/repo"};
  const different = [[row(2)],response(2)];
  await from(different,{previousLive:other});
  assert.equal(different.length, 0);
  await assert.rejects(from([[row(3,[2],199),row(2)],tree(199,blob("app",99,id(502)))],
    {previousLive}),{message:"format"});
});

test("give a local reset time only for a known exhausted primary limit", async () => {
  const future = Math.floor(Date.now()/1000)+1200;
  for (const [remaining, reset, expected] of [
    ["0",future,future*1000],["1",future,undefined],["0",future-3600,undefined],
    ["0","bogus",undefined],["0",future+86400,undefined],
  ]) {
    const headers = {"x-ratelimit-remaining":remaining,"x-ratelimit-reset":String(reset)};
    await assert.rejects(from([new Response(null,{status:403,headers})]),
      e=>e.message==="rate" && e.resetAt===expected);
  }
});

test("only canonical GitHub HTTPS repository URLs", () => {
  assert.equal(parseRepo("  " + url + ".git/  "), "example/demo");
  assert.equal(parseRepo("https://github.com/A-Org/.github"), "A-Org/.github");
  for (const input of [null, 42, "example/demo", "http://github.com/example/demo",
    "https://github.com.evil.invalid/example/demo", "https://x@github.com/example/demo",
    "https://github.com/./demo", "https://github.com/example/..", "https://github.com/example/.git",
    url + "?auth=secret", url + "/tree/main", url + "#anchor", url + "%2f", url + "\\path"]) {
    assert.throws(() => parseRepo(input), { message: "url" });
  }
});

test("first-parent order, deduplicated trees, byte counts and metadata minimization", async () => {
  const seen = [], progress = [];
  const input = new Map([
    [api + "commits?per_page=100", [row(4, [2, 3], 101), row(3), row(1), row(2, [1])]],
    [api + "git/trees/" + id(101) + "?recursive=1", tree(101,
      blob("z.txt"),
      { path: "src", type: "tree", mode: "040000", sha: id(99) },
      { ...blob("src/测试 😀.js", 0, id(999)), mode: "100755" },
      { ...blob("link", 1, id(4)), mode: "120000" },
      { path: "sub", type: "commit", mode: "160000", sha: id(500) },
      blob("__proto__"),
    )],
    [api + "git/trees/" + id(102) + "?recursive=1", tree(102)],
  ]);
  let active = false;
  const result = await collect(url, {
    onProgress: (done, total) => progress.push([done, total]),
    fetcher: async (address, opts) => {
      assert.equal(active, false);
      active = true;
      seen.push(address);
      assert.equal(opts.credentials, "omit");
      assert.equal(opts.redirect, "error");
      assert.equal(opts.referrerPolicy, "no-referrer");
      assert.equal(opts.cache, "no-store");
      assert.equal(new Headers(opts.headers).has("authorization"), false);
      await Promise.resolve();
      active = false;
      return Response.json(input.get(address));
    },
  });
  assert.deepEqual(seen, [...input.keys()]);
  assert.deepEqual(progress, [[1, 3], [2, 3], [3, 3]]);
  const files = [["__proto__", 5, id(500)], ["src/测试 😀.js", 0, id(999)], ["z.txt", 5, id(500)]];
  const date = "2026-06-30";
  assert.deepEqual(result, { slug: "example/demo", stop: "root", frames: [
    { sha: id(1), parent: null, date, tree: id(101), files },
    { sha: id(2), parent: id(1), date, tree: id(102), files: [] },
    { sha: id(4), parent: id(2), date, tree: id(101), files },
  ] });
});

test("gap stops replay rather than falling back to a nearby commit", async () => {
  const result = await from([[row(8, [7]), row(7, [6]), row(5)], tree(107), tree(108)]);
  assert.equal(result.stop, "gap");
  assert.deepEqual(result.frames.map(f => f.sha), [id(7), id(8)]);
  assert.equal(result.frames[0].parent, id(6));
});

test("the first-parent window is bounded", async () => {
  for (const limit of [3, 8, 12]) {
    const entries = Array.from({ length: 100 }, (_, i) => row(100 - i, [99 - i]));
    const responses = [entries, ...Array.from({ length: limit }, (_, i) => tree(201 - limit + i))];
    const result = await from(responses, { limit });
    assert.equal(result.stop, "limit");
    assert.equal(result.frames.length, limit);
    assert.equal(responses.length, 0);
  }
  for (const limit of [2, 13, 3.5, "5", Infinity, null]) {
    await assert.rejects(from([], { limit }), { message: "limit" });
  }
});

test("status and decoding failures do not publish an exhibit", async () => {
  for (const [status, message] of [[401, "private"], [404, "private"], [403, "rate"],
    [429, "rate"], [409, "empty"], [500, "network"], [302, "network"]]) {
    await assert.rejects(from([new Response(null, { status })]), { message });
  }
  await assert.rejects(from([[]]), { message: "empty" });
  for (const value of [new Response("{"), new Response(new Uint8Array([255])),
    {}, [row(1), row(1)], [row(1, [2]), row(2, [1])], [row(1, [1])],
    [{ ...row(1), sha: "invalid" }], [{ ...row(1), parents: null }],
    [{ ...row(1), commit: { tree: { sha: id(1) }, committer: { date: "invalid" } } }]]) {
    await assert.rejects(from([value]), { message: "format" });
  }
  await assert.rejects(collect(url, { fetcher: () => { throw Error("offline"); } }),
    { message: "network" });
});

test("reject truncated and misleading trees, including a partial late response", async () => {
  await assert.rejects(from([[row(2, [1]), row(1)], tree(101), { ...tree(102), truncated: true }]),
    { message: "truncated" });
  for (const bad of [tree(103), { sha: id(101), tree: [] }, tree(101, blob("a"), blob("a")),
    tree(101, blob("a"), blob("a/b")), tree(101, blob("x", -1)),
    tree(101, { ...blob("a"), type: "tree" }), tree(101, blob("x", 1, "missing")),
    ...["", "a/../b", "a\\b", "a//b", "/a", "x\n", "a/./b", "a/"].map(p => tree(101, blob(p)))]) {
    await assert.rejects(from([[row(1)], bad]), { message: "format" });
  }
  await assert.rejects(from([[row(2, [1]), row(1)], tree(101, blob("a")), tree(102, blob("b", 9))]),
    { message: "format" });
});

test("enforce regular-file count and streamed size caps even without a header", async () => {
  const entries = Array.from({ length: 12000 }, (_, i) => blob(String(i)));
  const result = await from([[row(1)], tree(101, ...entries)]);
  assert.equal(result.frames[0].files.length, 12000);
  await assert.rejects(from([[row(1)], tree(101, ...entries, blob("extra"))]), { message: "size" });
  await assert.rejects(from([new Response("[]", { headers: { "Content-Length": "8388609" } })]),
    { message: "size" });
  let cancelled = false;
  const stream = new ReadableStream({
    pull(controller) { controller.enqueue(new Uint8Array(1024 * 1024)); },
    cancel() { cancelled = true; },
  });
  await assert.rejects(from([new Response(stream)]), { message: "size" });
  assert.equal(cancelled, true);
});

test("abort before, during or between reads including reused trees", async () => {
  const abort = { name: "AbortError" };
  await assert.rejects(from([], { signal: AbortSignal.abort() }), abort);
  const active = new AbortController();
  const stream = new ReadableStream({
    pull() { active.abort(); },
  }, { highWaterMark: 0 });
  await assert.rejects(from([new Response(stream)], { signal: active.signal }), abort);
  const next = new AbortController();
  const seen = [];
  await assert.rejects(from([[row(2, [1], 101), row(1)], tree(101)], {
    signal: next.signal,
    onProgress(done) { seen.push(done); next.abort(); },
  }), abort);
  assert.deepEqual(seen, [1]);
});
