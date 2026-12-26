// Offline browser acceptance. Synthetic GitHub responses stay inside Playwright.
const {chromium}=require("playwright-core");
const assert=require("node:assert/strict");
const fs=require("node:fs"),path=require("node:path");
const {pathToFileURL}=require("node:url");
const url=pathToFileURL(path.join(__dirname,"index.html")).href;
const id=i=>i.toString(16).padStart(40,"0");
const examples=require("./audit.json");
const row=i=>({sha:id(i),parents:i>1?[{sha:id(i-1)}]:[],commit:{
  committer:{date:"2026-10-0"+i+"T10:00:00Z",name:"personal-name"},
  message:"PRIVATE-MESSAGE",tree:{sha:id(10+i)}}});
const file=(path,i)=>({path,mode:"100644",type:"blob",size:3,sha:id(20+i)});
const text=(p,selector)=>p.locator(selector).textContent();
const checkWidth=async p=>assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
const stats=async(p,expected)=>assert.deepEqual((await p.locator("#counts strong").allTextContents()).map(Number),expected);
(async()=>{
  const b=await chromium.launch({channel:process.platform==="win32"?"msedge":undefined,
    args:["--enable-unsafe-swiftshader"]});
  const errors=[];
  try{
    const p=await b.newPage({viewport:{width:1350,height:860}});
    p.setDefaultTimeout(9000);
    const calls=[];
    p.on("pageerror",e=>errors.push(e.message));
    p.on("console",m=>{
      if(m.type()!=="error")return;
      if(scenario==="quota" && m.location().url.startsWith("https://api.github.com/repos/demo/sample/commits")
         && m.text().includes("403"))return;
      errors.push(m.text());
    });
    let scenario="normal";
    await p.context().setOffline(true);
    await p.context().route(/^https?:/,async route=>{
      const req=route.request(),u=new URL(req.url());
      calls.push(req.url());
      assert.equal(u.origin,"https://api.github.com");
      assert.equal(req.method(),"GET");
      assert.ok(!req.headers().authorization && !req.headers().cookie);
      assert.ok(u.pathname.startsWith("/repos/demo/sample/"));
      if(scenario==="hang")return;
      if(scenario==="quota"){
        await route.fulfill({status:403,body:"",headers:{"Access-Control-Allow-Origin":"*",
          "Access-Control-Expose-Headers":"x-ratelimit-remaining, x-ratelimit-reset",
          "x-ratelimit-remaining":"0","x-ratelimit-reset":String(Math.floor(Date.now()/1000)+1800)}});
        return;
      }
      const commits=u.pathname.endsWith("/commits");
      const i=parseInt(u.pathname.split("/").at(-1),16)-10;
      const data=commits?[row(3),row(2),row(1)]:{
        sha:id(i+10),truncated:scenario==="partial",tree:[
          file("revert",i===2?2:1),file("__proto__",8),file("changed",i),
          ...(i===2?[file("<img onerror=no>",9)]:[]),
        ]};
      await route.fulfill({status:200,json:data,headers:{"Access-Control-Allow-Origin":"*"}});
    });
    await p.goto(url+"?en#exhibit=ky");
    await p.locator("#canvas canvas").waitFor();
    await stats(p,[34,25,9]);
    assert.equal(await text(p,"#chosen"),"test/formdata-boundary.ts");
    assert.equal(await p.locator("#path option").count(),10);
    if(process.argv.includes("--screenshot")){
      await p.waitForTimeout(1400);
      await p.screenshot({path:path.join(__dirname,"city-preview.png")});
      await p.click("#lang");
      await p.screenshot({path:path.join(__dirname,"city-preview.zh.png")});
      await p.click("#lang");
    }
    await p.locator("#events button").last().click();
    assert.match(await text(p,"#state"),/Absent/);
    assert.equal(await text(p,"#position"),"8 / 8");
    assert.equal(await p.getAttribute("#commit","href"),"https://github.com/sindresorhus/ky/commit/"+examples["sindresorhus/ky"].last);
    assert.match(await text(p,"#marker"),/×/);
    await p.reload();
    assert.match(await text(p,"#state"),/Absent/);
    await p.locator("#events button").first().click();
    assert.equal(await text(p,"#position"),"5 / 8");
    assert.match(await p.getAttribute("#state a","href"),/ky\/blob\/d1c921f.*\/test\/formdata-boundary.ts$/);
    await p.click("#net");assert.equal(await p.locator("#path option").count(),26);
    await p.click("#all");assert.equal(await p.locator("#path option").count(),35);
    await p.click("#hidden");
    await p.fill("#search","abort-retry");
    await p.press("#search","Enter");
    assert.equal(await text(p,"#chosen"),"test/abort-retry.ts");
    await p.click("#lang");
    assert.match(await text(p,"#reason"),/中途/);
    await p.selectOption("#example","1");await stats(p,[33,31,2]);
    assert.equal(await p.locator("#events button").count(),4);
    await p.click("#flat");assert.equal(await p.locator("#map button").count(),239);
    await p.locator("#map button").nth(1).click();
    assert.match(await text(p,"#chosen"),/flask-vertical/);
    await p.locator("#map button.teal").first().click();
    assert.equal(await p.getAttribute("#net","aria-pressed"),"true");
    assert.equal(await p.locator("#path option").count(),32);
    assert.match(await p.getAttribute("#map button[aria-pressed=true]","class"),/teal/);
    await p.locator("#map button.faint").first().click();
    assert.equal(await p.getAttribute("#city","aria-pressed"),"true");
    assert.equal(await p.locator("#path option").count(),240);
    await p.click("#all");
    assert.equal(await p.locator("#path option").count(),34);
    await p.click("#flat");
    await p.selectOption("#example","2");await stats(p,[26,25,1]);
    assert.match(await text(p,"#reason"),/恢复/);
    await p.click("#play");
    await p.waitForFunction(()=>document.getElementById("position").textContent==="8 / 8");
    await p.keyboard.press("ArrowLeft");
    assert.equal(await text(p,"#position"),"7 / 8");
    const [d]=await Promise.all([p.waitForEvent("download"),p.click("#export")]);
    const imported=JSON.parse(fs.readFileSync(await d.path()));
    await p.selectOption("#example","0");
    await p.setInputFiles("#import",await d.path());
    await p.waitForFunction(()=>document.getElementById("coverage").textContent.includes("已导入"));
    await stats(p,[26,25,1]);
    imported.frames[1].parent=null;
    await p.setInputFiles("#import",{name:"broken.json",mimeType:"application/json",buffer:Buffer.from(JSON.stringify(imported))});
    await p.locator("#feedback.error").waitFor();
    await stats(p,[26,25,1]);
    for(const w of [780,375,320]){
      await p.setViewportSize({width:w,height:800});await checkWidth(p);
    }
    await p.fill("#url","https://not-github.test/me/repo");await p.click("#fetch");
    await p.locator("#feedback.error").waitFor();
    assert.deepEqual(calls,[]);
    await p.fill("#url","https://github.com/demo/sample");await p.click("#fetch");
    await p.waitForFunction(()=>document.getElementById("title").textContent==="sample" ||
      document.getElementById("feedback").classList.contains("error"));
    assert.equal(await text(p,"#title"),"sample",JSON.stringify([calls,errors,await text(p,"#feedback")]));
    await stats(p,[3,1,2]);
    assert.equal(calls.length,4);
    assert.equal(await p.locator("img").count(),0);
    const [apiExport]=await Promise.all([p.waitForEvent("download"),p.click("#export")]);
    const raw=fs.readFileSync(await apiExport.path(),"utf8");
    assert.doesNotMatch(raw,/personal-name|PRIVATE-MESSAGE/);
    await p.click("#fetch");
    await p.waitForFunction(()=>document.getElementById("feedback").textContent.includes("1 次请求"));
    assert.equal(calls.length,5);
    scenario="quota";await p.click("#fetch");
    await p.locator("#offline").waitFor();
    assert.match(await text(p,"#feedback"),/本地时间 \d+:\d+:\d+/);
    assert.match(await p.getAttribute("#offline","href"),/README.zh-CN.md#offline$/);
    await stats(p,[3,1,2]);
    await p.setInputFiles("#import",await apiExport.path());
    await p.waitForFunction(()=>document.getElementById("coverage").textContent.includes("已导入"));
    assert.equal(await p.locator("#offline").isVisible(),false);
    // Imported files must never seed an online build, even with matching tree IDs.
    scenario="partial";await p.click("#fetch");
    await p.locator("#feedback.error").waitFor();
    assert.match(await text(p,"#feedback"),/不完整/);
    await stats(p,[3,1,2]);
    scenario="hang";await p.click("#fetch");await p.click("#cancel");
    await p.locator("#fetch").waitFor();assert.match(await text(p,"#feedback"),/取消/);
    await p.addInitScript(()=>{
      const get=HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext=function(kind,...args){
        return kind==="webgl2"?null:get.call(this,kind,...args);
      };
    });
    await p.goto(url+"?zh#exhibit=flask&frame=8&scope=hidden");
    await p.waitForFunction(()=>document.getElementById("title").textContent==="flask");
    await p.reload();
    await p.locator("#map").waitFor();
    assert.ok(await p.isDisabled("#flat"));await stats(p,[33,31,2]);
    await checkWidth(p);
    assert.deepEqual(errors,[]);
    console.log("3 exhibits, events, evidence, filters, export, offline re-open, mocked API, cancellation, no WebGL and 320px OK");
  }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
