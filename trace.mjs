import {collect} from "./github.mjs";
import {analyze,validate,hidden,highlight} from "./paths.mjs";
import {skyline} from "./skyline.mjs";

export function run(){
  const $=id=>document.getElementById(id);
  const query=new URLSearchParams(location.search);
  let zh=query.has("zh") || (!query.has("en") && navigator.language.startsWith("zh"));
  const t=(en,cn)=>zh?cn:en;
  const titles=Array.from(document.querySelectorAll("[data-zh]"),el=>[el,el.textContent]);
  const txt=(id,value)=>{$(id).textContent=value;};
  const pressed=(button,value)=>button.setAttribute("aria-pressed",String(value));
  const count=n=>n.toLocaleString("en-US");
  const clean=path=>path.replace(/[\u202a-\u202e\u2066-\u2069\u200e\u200f]/g,"�");
  let data,report,chosen,shown=[],at=0,scope,playing,scene,flat=false;
  let controller=null,source="sample",filtered=[];
  const samples=window.trails.map(validate);
  const names=samples.map(d=>d.slug.split("/")[1]);
  const origin=()=>"https://github.com/"+data.slug;
  const commit=i=>origin()+"/commit/"+data.frames[i].sha;
  function link(node,url,label){
    node.href=url;node.textContent=label;node.rel="noreferrer";node.target="_blank";
  }
  function key(label,action,selected){
    const b=document.createElement("button");
    b.textContent=label;b.onclick=action;pressed(b,selected);return b;
  }
  function status(s,err=false){
    $("offline").hidden=true;
    txt("feedback",s);$("feedback").classList.toggle("error",err);
  }
  function caption(){
    txt("play",playing?t("Ⅱ Pause","Ⅱ 暂停"):t("▶ Replay","▶ 回放"));
    $("play").disabled=data.frames.length<2;
  }
  function stop(){clearInterval(playing);playing=null;caption();}
  function coverage(){
    const n=data.frames.length;
    const reason=data.stop==="root"?t(" · reached root"," · 已到起点"):
      data.stop==="gap"?t(" · stopped at a missing parent"," · 遇缺失父提交已停止"):"";
    const src=source==="local"?t("Imported · unverified","已导入 · 内容待核对"):
      source==="online"?t("GitHub API","GitHub 接口"):t("Pinned example","固定展品");
    txt("coverage",src+" · "+n+t(" first-parent commits"," 个第一父链提交")+reason+
      (n<3?t(". Need 3+ frames for hidden changes.","。至少需要 3 帧才能判断中途变化。"):""));
  }
  function translate(){
    document.documentElement.lang=t("en","zh-CN");
    document.title="RepoMuseum · "+t("Between commits","提交之间");
    for(const [el,en] of titles)el.textContent=t(en,el.dataset.zh);
    txt("lang",t("简体中文","English"));
    $("offline").hidden=true;
    $("offline").href="https://github.com/zaki-zzz/RepoMuseum/blob/main/"+t("README.md","README.zh-CN.md")+"#offline";
    $("gallery").href="gallery.html?"+t("en","zh");
    $("rail").setAttribute("aria-label",t("Commits","提交"));
    $("url").setAttribute("aria-label",t("Public GitHub URL","公开 GitHub 仓库网址"));
    $("search").placeholder=t("Find a path…","搜索文件路径…");
    $("search").setAttribute("aria-label",$("search").placeholder);
    $("feedback").classList.remove("error");
    if(data){coverage();caption();list();frame();mapMode();}
  }
  function list(){
    const word=$("search").value.toLowerCase();
    const matches=filtered.filter(row=>row.path.toLowerCase().includes(word));
    const options=matches.slice(0,400);
    if(chosen && matches.includes(chosen) && !options.includes(chosen))options.unshift(chosen);
    const title=matches.length>400?t("First 400 of ","前 400 条，共 ")+count(matches.length):
      count(matches.length)+t(" paths"," 条路径");
    $("path").replaceChildren(new Option(title,""),...options.map(row=>new Option(clean(row.path),row.path)));
    $("path").value=chosen && options.includes(chosen)?chosen.path:"";
    $("path").disabled=!options.length;
  }
  function showStats(){
    for(const [k,n] of [["all",report.seen],["net",report.endpoints],["hidden",report.hidden]]){
      $(k).querySelector("strong").textContent=count(n);
      pressed($(k),scope===k);
    }
    pressed($("city"),scope==="city");
    const msg=scope==="city"?t("All paths, including unchanged files.","列出全部路径，包含未变的文件。"):
      scope==="net"?t("Only paths different at the two ends.","只列出首尾内容或存在状态不同的路径。"):
      scope==="hidden"?t(report.brief+" appeared and vanished. "+(report.hidden-report.brief)+" returned to their original content.",report.brief+" 条中途出现又消失，"+(report.hidden-report.brief)+" 条恢复了原始内容。"):
      t("Every path touched at least once. Each path counts once.","窗口内曾变化的所有路径，每条只计一次。");
    txt("summary",data.frames.length<2?t("Only one snapshot. Explore its files below.","仅有一个快照，可查看此时的文件。"):msg);
  }
  function events(){
    $("evidence").hidden=!chosen;
    if(!chosen)return;
    txt("chosen",clean(chosen.path));
    txt("reason",{
      still:t("Unchanged throughout.","始终未变。"),
      net:t("Different at the two ends.","首尾内容或存在状态不同。"),
      brief:t("Present only between the endpoints.","中途出现，首尾都不存在。"),
      back:t("Modified, then restored.","中途有变化，最后恢复了原始内容。")
    }[chosen.kind]);
    const state=chosen.states[at];
    const label=document.createElement("span");
    label.textContent=t("Frame ","第 ")+(at+1)+t(" · "," 帧 · ")+(state?count(state.size)+t(" bytes"," 字节"):t("Absent","路径不存在"));
    const jump=document.createElement("a");
    if(state)link(jump,origin()+"/blob/"+data.frames[at].sha+"/"+chosen.path.split("/").map(encodeURIComponent).join("/"),t("View file ↗","查看文件 ↗"));
    else link(jump,commit(at),t("Commit ↗","查看提交 ↗"));
    $("state").replaceChildren(label,jump);
    $("bars").replaceChildren(...chosen.states.map((state,i)=>{
      const b=key(String(i+1),()=>jumpTo(i),i===at);
      b.classList.toggle("present",!!state);
      b.title=i+1+" · "+(state?state.size+t(" bytes"," 字节"):t("Absent","路径不存在"));
      b.setAttribute("aria-label",b.title);
      return b;
    }));
    const labels={added:t("Appears","出现"),removed:t("Disappears","消失"),edited:t("Edited","修改")};
    $("events").replaceChildren(...chosen.events.map(({i,kind})=>{
      const row=document.createElement("div"),go=document.createElement("a");
      const recovered=chosen.kind==="back" && chosen.states[i]?.hash===chosen.states[0].hash;
      const b=key("↳ "+(i+1)+" · "+(recovered?t("Restored","恢复原样"):labels[kind]),()=>jumpTo(i),i===at);
      link(go,commit(i),data.frames[i].sha.slice(0,8)+" ↗");
      row.append(b,go);return row;
    }));
  }
  function jumpTo(i){stop();at=i;frame();}
  function replaceHash(hash){
    try{history.replaceState(null,"",location.pathname+"?"+t("en","zh")+(hash?"#"+hash:""));}catch{}
  }
  function frame(){
    const f=data.frames[at];
    txt("position",(at+1)+" / "+data.frames.length);
    link($("commit"),commit(at),f.date+" · "+f.sha.slice(0,7)+" ↗");
    txt("range",data.frames[0].date+" → "+data.frames.at(-1).date);
    txt("plots",shown.length+"/"+count(report.rows.length)+t(" plots"," 个地块"));
    for(const [i,b] of Array.from($("rail").children).entries()){
      pressed(b,at===i);
      b.classList.toggle("event",!!chosen?.events.some(e=>e.i===i));
    }
    showStats();events();
    scene?.update(shown,at,chosen,false);
    if(flat)drawFlat();
    if(source==="sample"){
      const hash=new URLSearchParams({exhibit:names[$("example").selectedIndex],frame:String(at+1),scope});
      if(chosen)hash.set("path",chosen.path);
      replaceHash(hash.toString());
    }else replaceHash("");
  }
  function setPlots(){
    shown=report.rows.slice(0,300);
    if(chosen && !shown.includes(chosen))shown[shown.length-1]=chosen;
    scene?.update(shown,at,chosen,true);
  }
  function pick(row,seek=false){
    stop();
    if(row && !filtered.includes(row)){
      filter(row.kind==="net"?"net":hidden(row)?"hidden":"city",false);
    }
    chosen=row;
    $("search").value="";
    if(row && seek)at=highlight(row);
    if(row && !shown.includes(row))setPlots();
    list();frame();
  }
  function filter(next,selectFirst=true){
    scope=next;
    filtered=next==="city"?report.rows:report.rows.filter(r=>next==="hidden"?hidden(r):next==="net"?r.kind==="net":r.kind!=="still");
    if(selectFirst)pick(filtered[0],true);
  }
  function drawFlat(){
    $("map").replaceChildren(...shown.map((row,i)=>{
      const b=key(String(i+1),()=>pick(row),row===chosen);
      b.className=(hidden(row)?"gold":row.kind==="net"?"teal":"faint")+(row.states[at]?"":" missing");
      b.title=clean(row.path);b.setAttribute("aria-label",b.title);return b;
    }));
  }
  function mapMode(){
    $("map").hidden=!flat;
    $("reset").disabled=flat;
    $("flat").disabled=!scene;
    pressed($("flat"),flat);
    txt("flat",flat && scene?t("3D view","3D 城市"):t("Flat map","平面图"));
    scene?.setVisible(!flat);
    if(flat)drawFlat();
  }
  function load(exhibit,src,params=new URLSearchParams()){
    data=exhibit;source=src;stop();
    report=analyze(data);
    report.brief=report.rows.filter(r=>r.kind==="brief").length;
    if(src!=="sample"){
      while($("example").options.length>samples.length)$("example").remove(samples.length);
      $("example").add(new Option(data.slug+" · JSON",String(samples.length)));
      $("example").selectedIndex=samples.length;
      $("example").options[samples.length].textContent=data.slug+(src==="local"?" · JSON":" · GitHub");
    }else $("example").selectedIndex=samples.indexOf(exhibit);
    const [user,name]=data.slug.split("/");
    txt("crumb",user+" /");
    txt("title",name);
    const wanted=params.get("scope");
    filter(["all","net","hidden","city"].includes(wanted)?wanted:report.hidden?"hidden":report.seen?"all":"city",false);
    chosen=filtered.find(r=>r.path===params.get("path")) || filtered[0];
    const i=Number(params.get("frame"))-1;
    at=Number.isInteger(i) && i>=0 && i<data.frames.length?i:chosen?highlight(chosen):data.frames.length-1;
    $("rail").replaceChildren(...data.frames.map((frame,i)=>{
      const b=key(String(i+1),()=>jumpTo(i),false);
      b.title=frame.date+" · "+frame.sha.slice(0,8);return b;
    }));
    if(!params.has("frame") && scope==="hidden" && chosen?.kind==="brief"){
      // Start on the most active frame that includes the selected file.
      let peak=0;
      for(let i=0;i<data.frames.length;i++){
        if(!chosen.states[i])continue;
        const active=filtered.filter(row=>row.states[i]).length;
        if(active>peak){at=i;peak=active;}
      }
    }
    $("search").value="";
    coverage();list();setPlots();mapMode();frame();
  }
  function pending(value){
    $("fetch").hidden=value;$("cancel").hidden=!value;
    for(const id of ["url","example","open","lang"])$(id).disabled=value;
  }
  const errors={
    url:["Paste a public https://github.com/owner/repo URL.","请粘贴公开的 https://github.com/owner/repo 地址。"],
    empty:["This repository has no commits.","仓库还没有提交。"],
    rate:["GitHub declined the request or reached its API limit. Try a pinned example.","GitHub 拒绝请求或达到限额，可先浏览固定展品。"],
    private:["Repository unavailable. Check its public URL.","仓库不可用，请检查公开地址。"],
    truncated:["GitHub returned a partial tree. No comparison was made.","GitHub 返回的文件树不完整，未作比较。"],
    size:["Exceeds this viewer’s size limit. Choose a smaller repository.","超过展馆容量，请选择更小的仓库。"],
    format:["The history is incomplete or inconsistent.","历史数据不完整或不一致。"],
    network:["Unable to reach GitHub. Check the connection or repository name.","无法连接 GitHub，请检查网络或仓库名称。"]
  };
  let latest,latestSource;
  function extra(input,src,calls){
    const checked=validate(input);
    latest=checked;latestSource=src;
    load(checked,src);
    const usage=calls?t(" · "+calls+" API request"+(calls===1?"":"s")," · "+calls+" 次请求"):"";
    status(t("Opened ","已打开 ")+checked.slug+usage);
  }
  $("start").onsubmit=async e=>{
    e.preventDefault();if(controller)return;
    stop();pending(true);
    controller=new AbortController();
    let timeout=false;
    const timer=setTimeout(()=>{timeout=true;controller.abort();},90000);
    status(t("Reading commits…","读取提交中…"));
    try{
      let calls=0;
      const result=await collect($("url").value,{signal:controller.signal,
        previousLive:latestSource==="online"?latest:undefined,
        fetcher:(...args)=>{calls++;return fetch(...args);},
        onProgress:(i,n)=>status(t("Reading trees ","读取文件树 ")+i+"/"+n)});
      extra(result,"online",calls);
    }catch(e){
      if(e.name==="AbortError")status(timeout?t("Timed out.","请求超时。"):t("Cancelled.","已取消。"));
      else {
        if(e.message==="rate" && e.resetAt){
          const when=new Date(e.resetAt).toLocaleTimeString(zh?"zh-CN":"en-US",{hourCycle:"h23"});
          status(t("GitHub API limit reached. Local reset time ≈ ","GitHub 接口额度已用完，预计本地时间 ")+
                 when+t(". Open a JSON exhibit now."," 恢复。现在可打开展品 JSON。"),true);
        }else status(t(...(Object.hasOwn(errors,e.message)?errors[e.message]:errors.format)),true);
        $("offline").hidden=!["rate","network","truncated"].includes(e.message);
      }
    }finally{clearTimeout(timer);controller=null;pending(false);}
  };
  $("cancel").onclick=()=>controller?.abort();
  $("open").onclick=()=>$("import").click();
  $("import").onchange=async e=>{
    const file=e.target.files[0];if(!file)return;
    e.target.value="";pending(true);$("cancel").hidden=true;
    try{
      if(file.size>16777216)throw Error("size");
      extra(JSON.parse(await file.text()),"local");
    }catch(e){status(t(...(e.message==="size"?errors.size:errors.format)),true);}
    finally{pending(false);}
  };
  $("export").onclick=()=>{
    const content=new Blob([JSON.stringify(data)],{type:"application/json"});
    if(content.size>16777216){status(t(...errors.size),true);return;}
    const a=document.createElement("a");
    const url=URL.createObjectURL(content);
    a.href=url;a.download="repomuseum-"+data.frames.at(-1).sha.slice(0,10)+".json";
    document.body.append(a);a.click();a.remove();
    setTimeout(()=>URL.revokeObjectURL(url),30000);
  };
  $("example").onchange=()=>{
    const i=$("example").selectedIndex;
    if(i<samples.length)load(samples[i],"sample");else load(latest,latestSource);
    status(t("Opened ","已打开 ")+data.slug);
  };
  $("play").onclick=()=>{
    if(playing){stop();return;}
    if(at===data.frames.length-1){at=0;frame();}
    playing=setInterval(()=>{
      at++;frame();if(at===data.frames.length-1)stop();
    },1300);caption();
  };
  $("path").onchange=()=>pick(report.paths.get($("path").value),true);
  $("search").oninput=list;
  $("search").onkeydown=e=>{
    if(e.key==="Enter" && $("path").options.length>1)pick(report.paths.get($("path").options[1].value),true);
  };
  $("flat").onclick=()=>{flat=!flat;mapMode();};
  $("reset").onclick=()=>scene?.reset();
  $("lang").onclick=()=>{zh=!zh;translate();};
  for(const option of ["hidden","all","net","city"])$(option).onclick=()=>filter(option);
  document.addEventListener("keydown",e=>{
    if(["INPUT","SELECT"].includes(e.target.tagName) || e.altKey || e.metaKey || e.ctrlKey)return;
    if(e.key==="ArrowLeft" || e.key==="ArrowRight"){
      e.preventDefault();
      jumpTo(Math.min(data.frames.length-1,Math.max(0,at+(e.key==="ArrowLeft"?-1:1))));
    }
  });
  try{
    scene=skyline($("canvas"),$("marker"),row=>pick(row),()=>{
      scene?.setVisible(false);scene=null;flat=true;mapMode();
    });
  }catch{scene=null;}
  flat=!scene;
  for(const [i,s] of samples.entries())$("example").add(new Option(s.slug,String(i)));
  translate();
  function openSample(){
    const args=new URLSearchParams(location.hash.slice(1));
    load(samples[Math.max(0,names.indexOf(args.get("exhibit")))],"sample",args);
  }
  window.addEventListener("hashchange",openSample);
  openSample();
}
