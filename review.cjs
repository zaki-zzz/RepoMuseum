// Offline audit for the standalone report. Recompute each count using
// independently sliced state sequences for all 61 possible window sizes.
const {chromium}=require("playwright-core");
const assert=require("node:assert/strict");
const path=require("node:path"),fs=require("node:fs"),{pathToFileURL}=require("node:url");
const file=path.resolve(__dirname,"windows.html");
const html=fs.readFileSync(file,"utf8");
const data=JSON.parse(html.split('id="data">')[1].split("</script>")[0]);
const n=data.frames.length-1;
assert.equal(n,61);
assert.equal(data.rows.length,147);
assert.equal(data.frames.slice(1).filter(f=>f.merger).length,12);
assert.equal(data.frames.at(-1).sha,"29b98b193c762736bd5157eea685078c5906a76a");
const hidden=seq=>seq.at(-1)===seq[0] && new Set(seq).size>1;
function independent(width){
  const stats={all:data.rows.length,across:0,partial:0,inside:0,full:0,sum:0};
  for(const [,seq] of data.rows){
    let hits=0;
    const reverse=[...seq].reverse();
    for(let i=0;i<n;i+=width)if(hidden(reverse.slice(i,i+width+1)))hits++;
    stats.sum+=hits;
    if(hidden(seq)){
      stats.full++;
      stats[hits?"inside":"across"]++;
    }else if(hits)stats.partial++;
  }
  return stats;
}
assert.deepEqual(independent(11),{all:147,across:62,partial:0,inside:58,full:120,sum:58});
(async()=>{
  const b=await chromium.launch({channel:process.platform==="win32"?"msedge":undefined});
  try{
    const p=await b.newPage({offline:true});
    p.setDefaultTimeout(6000);
    const errors=[];
    p.on("pageerror",e=>errors.push(e.message));
    p.on("request",r=>{if(/^https?:/.test(r.url()))errors.push(r.url());});
    await p.goto(pathToFileURL(file).href+"?zh");
    const initial=await p.innerText("#name");
    assert.match(initial,/branch-protection.yml/);
    assert.match(await p.innerText("#events"),/21 .*30 /s);
    for(let w=1;w<=n;w++){
      const stats=await p.evaluate(w=>{
        const slider=document.getElementById("size");
        slider.value=w;slider.dispatchEvent(new Event("input"));
        return Object.fromEntries(["all","across","partial","inside","sum","full"].map(
          id=>[id,Number(document.getElementById(id).textContent.match(/[0-9]+$/)[0])]));
      },w);
      assert.deepEqual(stats,independent(w),"width "+w);
    }
    assert.equal(await p.innerText("#name"),initial);
    await p.click("#lang");
    await p.locator('#presets button[value="11"]').click();
    await p.click("#all");await p.click("#next");
    assert.match(await p.innerText("#page"),/^2 /);
    await p.fill("#search","branch-protection.yml");
    assert.equal(await p.locator("#list button").count(),1);
    assert.equal(await p.innerText("#name"),initial);
    for(const w of [780,375,320]){
      await p.setViewportSize({width:w,height:900});
      assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    }
    assert.deepEqual(errors,[]);
    console.log("All 61 window sizes, 147 paths, search, language, mobile and offline counts OK");
  }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
