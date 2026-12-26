import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {validate,analyze} from "./paths.mjs";

const data=JSON.parse(readFileSync(new URL("./pulls.js",import.meta.url),"utf8").trim()
  .slice("window.pullExamples=".length,-1)).map(validate);
const [requests,ky]=data;
function report(sequence){
  return analyze({frames:sequence.map(files=>({files:files.map(([p,h])=>[p,0,h])}))});
}

test("Requests #6986, paths vs. exact contents in the final tree",()=>{
  const r=analyze(requests);
  assert.equal(requests.pull.number,6986);
  assert.deepEqual(requests.frames.map(x=>x.files.length),[130,176,175,175,184]);
  assert.deepEqual([r.seen,r.endpoints,r.hidden,r.brief,r.kept.length],[108,65,43,43,39]);
  assert.deepEqual(r.rows.filter(x=>x.kind==="brief" && !r.matches.get(x.path).targets.length)
    .map(x=>x.path).sort(),["req/documents/REQ.html","req/index.html","req/traceability.csv","req/traceability.html"]);
  let fresh=0, shared=0;
  for(const row of r.kept){
    const m=r.matches.get(row.path);
    assert.equal(m.targets.length,1);
    const dest=r.paths.get(m.targets[0]);
    assert.equal(dest.states.at(-1).hash,row.states[m.last].hash);
    if(!dest.states[m.last] && dest.states[m.last+1]?.hash===m.hash)fresh++;
    if(dest.states[m.last]?.hash===m.hash)shared++;
  }
  assert.deepEqual([fresh,shared],[38,1]);
});

test("Ky #745, same-size edit followed by restoration",()=>{
  const r=analyze(ky);
  assert.equal(ky.pull.number,745);
  assert.deepEqual([r.seen,r.endpoints,r.hidden,r.brief],[2,1,1,0]);
  const path=r.paths.get("source/core/Ky.ts");
  assert.deepEqual(path.events.map(e=>e.i),[1,3,4]);
  assert.equal(path.states[2].size,path.states[3].size);
  assert.notEqual(path.states[2].hash,path.states[3].hash);
  assert.equal(path.states[0].hash,path.states.at(-1).hash);
});

test("the last version before the last removal wins, duplicates stay ambiguous",()=>{
  const r=report([[],[["a",1],["b",1]],[],[["a",2]],[[ "c",2],["d",2]]]);
  assert.deepEqual(r.matches.get("a"),{last:3,hash:2,targets:["c","d"]});
  assert.deepEqual(r.matches.get("b").targets,[]);
  assert.equal(r.kept.length,1);
  assert.ok(!r.matches.has("c"));
});

test("shared empty files keep one final index, never a guessed pairing",()=>{
  const batch=prefix=>Array.from({length:1500},(_,i)=>[prefix+i,"e69de29bb2d1d6434b8b29ae775ad8c2e48c5391"]);
  const r=report([[],batch("old"),batch("new")]);
  assert.equal(r.kept.length,1500);
  assert.equal(r.matches.get("old0").targets.length,1500);
  assert.equal(r.matches.get("old0").targets,r.matches.get("old1400").targets);
});
