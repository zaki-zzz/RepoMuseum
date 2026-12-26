// Offline UI checks by default. --live additionally verifies the two public PRs.
const assert=require("node:assert/strict");
const fs=require("node:fs"),path=require("node:path");
const {pathToFileURL}=require("node:url");
const {chromium}=require("playwright-core");
const url=pathToFileURL(path.join(__dirname,"index.html")).href;
const fixture=JSON.parse(fs.readFileSync(path.join(__dirname,"pulls.js"),"utf8").trim()
  .slice("window.pullExamples=".length,-1));
const id=i=>i.toString(16).padStart(40,"0");
const commits=Array.from({length:13},(_,i)=>({
  sha:id(i+2),parents:[{sha:id(i+1)}],
  commit:{tree:{sha:id(i+102)},committer:{date:"2026-06-03T00:00:00Z"}}
}));
const text=(p,s)=>p.locator("#"+s).innerText();
async function save(p){
  const [download]=await Promise.all([p.waitForEvent("download"),p.click("#export")]);
  const json=JSON.parse(fs.readFileSync(await download.path(),"utf8"));
  await download.delete();return json;
}
async function check(browser){
  const p=await browser.newPage({offline:true,viewport:{width:1320,height:895}});
  p.setDefaultTimeout(10000);
  const faults=[],calls=[];
  p.on("pageerror",e=>faults.push(e.message));
  p.on("console",m=>{if(m.type()==="error")faults.push(m.text());});
  let head=14;
  await p.route(/^https?:/,async route=>{
    const q=route.request(),u=new URL(q.url());
    calls.push(u.pathname);
    assert.equal(u.origin,"https://api.github.com");
    assert.ok(!q.headers().authorization && !q.headers().cookie);
    assert.equal(q.method(),"GET");
    const prefix="/repos/demo/demo/";
    assert.ok(u.pathname.startsWith(prefix));
    const key=u.pathname.slice(prefix.length);
    let json;
    if(key==="pulls/7")json={number:7,commits:13,head:{sha:id(head)}};
    else if(key==="pulls/7/commits")json=commits;
    else if(key==="git/commits/"+id(1))json={
      sha:id(1),tree:{sha:id(101)},parents:[],committer:{date:"2026-05-01T00:00:00Z"}
    };
    else if(key.startsWith("git/trees/")){
      const sha=key.slice(10);
      json={sha,truncated:false,tree:[{path:"a",type:"blob",mode:"100644",
        size:1,sha:id(parseInt(sha,16)+200)}]};
    }else throw Error(key);
    await route.fulfill({json,headers:{"Access-Control-Allow-Origin":"*"}});
  });
  await p.goto(url+"?zh");
  assert.equal(await text(p,"pr"),"PR #6986 ↗");
  assert.equal(await text(p,"kept"),"39 条内容仍在");
  assert.equal(await text(p,"gone"),"4 条未匹配");
  assert.equal(await text(p,"chosen"),"req/template/bootstrap.bundle.min.js");
  assert.ok(await p.isVisible("#arcKey"));
  await p.click("#before");
  assert.equal(await text(p,"position"),"4 / 5");
  assert.ok(await p.isHidden("#arcKey"));
  await p.click("#after");
  await p.click("#flat");
  assert.equal(await p.locator("#map button.paired").count(),1);
  await p.click("#target");
  assert.equal(await text(p,"chosen"),"pub/template/bootstrap.bundle.min.js");
  assert.equal(await text(p,"position"),"5 / 5");
  await p.click("#returnPair");
  assert.equal(await text(p,"chosen"),"req/template/bootstrap.bundle.min.js");
  assert.equal(await text(p,"position"),"5 / 5");
  assert.equal(await p.getAttribute("#kept","aria-pressed"),"true");
  await p.click("#gone");
  assert.equal(await p.locator("#path option").count(),5);
  assert.ok(await p.isHidden("#match"));
  await p.click("#kept");
  await p.selectOption("#path","requests/req/.doorstop.yml");
  assert.match(await text(p,"why"),/已有相同内容/);
  await p.click("#after");
  await p.reload();
  assert.equal(await text(p,"chosen"),"requests/req/.doorstop.yml");
  await p.click("#lang");
  assert.match(await text(p,"why"),/already/);
  await p.selectOption("#example","4");
  assert.equal(await text(p,"pr"),"PR #745 ↗");
  await p.locator("#events button").last().click();
  assert.match(await text(p,"events"),/Restored/);
  assert.deepEqual(await save(p),fixture[1]);
  // The input is local and untrusted. It must never trigger online navigation.
  const imported=structuredClone(fixture[0]);
  const files=imported.frames.at(-1).files;
  const original=files.find(f=>f[0]==="pub/template/bootstrap.bundle.min.js");
  files.push(["second-path",...original.slice(1)]);
  await p.setInputFiles("#import",{name:"copies.json",mimeType:"application/json",buffer:Buffer.from(JSON.stringify(imported))});
  await p.locator("#targets select").waitFor();
  assert.equal(await p.locator("#targets option").count(),2);
  await p.selectOption("#targets select","1");await p.click("#target");
  assert.equal(await text(p,"chosen"),"second-path");
  await p.click("#returnPair");
  assert.equal(await p.inputValue("#targets select"),"1");
  assert.equal(await p.evaluate(()=>location.hash),"");
  assert.deepEqual(calls,[]);
  // Exercise actual pagination and the shared baseline, then simulate a push.
  await p.fill("#url","https://github.com/demo/demo/pull/7/files");
  await p.click("#fetch");
  await p.locator("#older").waitFor();
  assert.equal(await text(p,"position"),"2 / 12");
  assert.equal(calls.length,14);
  const tail=await save(p);
  await p.click("#older");
  await p.locator("#newer:enabled").waitFor();
  const first=await save(p);
  assert.equal(first.frames.length,3);
  assert.match(await text(p,"totals"),/1–13 · unique paths 1 · net 1 · missed 0/);
  assert.deepEqual(first.frames.at(-1),tail.frames[0]);
  assert.equal(calls.length,19);
  head++;
  await p.click("#newer");
  await p.locator("#feedback.error").waitFor();
  assert.deepEqual(await save(p),first);
  assert.equal(calls.length,20);
  assert.ok(await p.isHidden("#older"));
  for(const w of [780,375,320]){
    await p.setViewportSize({width:w,height:850});
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  }
  assert.deepEqual(faults,[]);
  console.log("PR examples, content matches, two copies, first-parent windows and head change OK");
  await p.close();
}
async function live(browser){
  const p=await browser.newPage();
  p.setDefaultTimeout(105000);
  const calls=[];
  p.on("request",req=>{if(req.url().startsWith("https://api.github.com/"))calls.push(req.url());});
  await p.goto(url+"?en");
  for(const sample of fixture){
    const request="https://github.com/"+sample.slug+"/pull/"+sample.pull.number;
    const before=calls.length;
    await p.fill("#url",request);await p.click("#fetch");
    await p.locator("#fetch:visible").waitFor();
    const message=await text(p,"feedback");
    console.log(request,message);
    assert.match(message,/API requests/);
    assert.deepEqual(await save(p),sample);
    assert.equal(calls.length-before,8);
    await p.click("#fetch");await p.locator("#fetch:visible").waitFor();
    assert.equal(calls.length-before,11);
    assert.deepEqual(await save(p),sample);
    console.log(sample.slug,"pinned and live exhibits identical, 8 cold / 3 warm calls");
  }
}
(async()=>{
  const browser=await chromium.launch({channel:process.platform==="win32"?"msedge":undefined,
    args:["--enable-unsafe-swiftshader"]});
  try{
    await check(browser);
    if(process.argv.includes("--live"))await live(browser);
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
