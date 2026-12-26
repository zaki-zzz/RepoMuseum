import {Windows} from "./windows.mjs";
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
  const samples=[...window.trails,...window.pullExamples].map(validate);
  const names=samples.map(d=>d.slug.split("/")[1]+(d.pull?"-pr-"+d.pull.number:""));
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
  const pullURL=()=>origin()+"/pull/"+data.pull.number;
  function pullInfo(){
    const pr=data.pull;
    txt("netLabel",pr?t("Window diff","本窗首尾"):t("Net diff","首尾差异"));
    txt("hiddenLabel",pr?t("Hidden","中途变化"):t("Missed","被遗漏"));
    $("pullInfo").hidden=!pr;
    $("totals").hidden=!pr || source!=="online" || !visited || visited.pages.size<2;
    txt("question",pr?t("What changed in this window?","本窗口里发生了什么？"):t("What did the diff miss?","首尾对比漏掉了什么？"));
    if(!pr)return;
    const end=pr.depth-pr.offset,start=end-data.frames.length+2;
    link($("pr"),pullURL(),"PR #"+pr.number+" ↗");

    $("older").hidden=source!=="online" || start===1;
    $("newer").hidden=source!=="online" || pr.offset===0;
    if(!$("totals").hidden){
      const union=visited.counts(pr.depth);
      txt("totals",union?t("Steps ","合看第 ")+union.start+"–"+union.end+
        t(" · unique paths "," 步 · 去重 ")+count(union.seen)+
        t(" · net "," · 首尾 ")+count(union.net)+t(" · missed "," · 遗漏 ")+count(union.hidden):
        t("Large history · showing window counts only","历史记录过大，仅显示本窗口计数"));
    }
  }
  let pairIndex=0,visited,back;
  function pair(){
    const match=report.matches.get(chosen?.path);
    if(!match?.targets.length)return;
    const name=match.targets[pairIndex]??match.targets[0];
    return {...match,target:report.paths.get(name)};
  }
  function route(){
    const m=pair();
    $("returnPair").hidden=!back || back.to!==chosen;
    if(back && back.to===chosen){
      txt("returnPair",t("← Same content · ","← 回到同内容旧路径 · ")+clean(back.from.path));
      $("returnPair").onclick=()=>{
        const {from,index,scope:previous}=back;
        filter(previous,false);
        at=data.frames.length-1;
        pick(from,false,index);
      };
    }
    $("match").hidden=!m;
    $("arcKey").hidden=!m || at!==data.frames.length-1;
    if(!m)return;
    txt("blobHash","● "+m.hash.slice(0,10));
    txt("howMany",t("Final matches · ","末帧同内容 · ")+count(m.targets.length));
    const jump=()=>{at=data.frames.length-1;pick(m.target);};
    if(m.targets.length===1){
      const direct=key(clean(m.target.path)+" →",jump,false);
      direct.id="target";direct.dir="auto";
      $("targets").replaceChildren(direct);
    }else{
      const select=document.createElement("select");
      select.setAttribute("aria-label",t("Choose a matching path","选择同内容路径"));
      for(const [i,name] of m.targets.entries())select.add(new Option(clean(name),String(i)));
      select.selectedIndex=pairIndex;
      select.onchange=()=>{pairIndex=select.selectedIndex;jumpTo(data.frames.length-1);};
      const go=key(t("Open path","打开路径"),jump,false);
      go.id="target";$("targets").replaceChildren(select,go);
    }
    const was=m.target.states[m.last]?.hash===m.hash;
    const fresh=!m.target.states[m.last] && m.target.states[m.last+1]?.hash===m.hash;
    txt("why",was?t("Both paths already held these bytes together.","旧路径消失前，两条路径已有相同内容。"):
      fresh?t("This path appeared as the old one vanished.","旧路径消失时，这条同内容路径同时出现。"):
      t("The final frame has the same content elsewhere.","在末帧的其他位置找到了相同内容。"));
    txt("before",t("Last seen · ","最后出现 · ")+(m.last+1));
    txt("after",t("Trace match · ","查看连线 · ")+data.frames.length);
    pressed($("before"),at===m.last);pressed($("after"),at===data.frames.length-1);
    $("before").onclick=()=>jumpTo(m.last);
    $("after").onclick=()=>jumpTo(data.frames.length-1);
  }
  function partner(){
    return at===data.frames.length-1?pair()?.target:null;
  }
  function coverage(){
    const n=data.frames.length;
    const reason=data.stop==="root"?t(" · reached root"," · 已到起点"):
      data.stop==="gap"?t(" · stopped at a missing parent"," · 遇缺失父提交已停止"):"";
    const src=source==="local"?t("Imported · unverified","已导入 · 内容待核对"):
      source==="online"?t("GitHub API","GitHub 接口"):t("Pinned example","固定展品");
    pullInfo();
    if(data.pull){
      const pr=data.pull;
      txt("coverage",src+" · "+pr.total+t(" PR commits. Frame 1 is the starting parent. Counts apply to this window only."," 个 PR 提交。第 1 帧是比较起点。计数只限本窗口。")+
        t(" GitHub Files changed uses a merge base. Here we start at frame 1."," GitHub 的文件差异从合并基点算起，此处从第 1 帧算起。")+
        (pr.merges.length || pr.depth<pr.total?t(" Merges include changes from other branches."," 合并帧包含其他分支的变化。"):"")+
        (n<3?t(" Two frames cannot show interim changes."," 仅两帧，无法判断中途变化。"):""));
      return;
    }
    txt("coverage",src+" · "+n+t(" first-parent commits"," 个第一父链提交")+reason+
      (n<3?t(". Need 3+ frames for hidden changes.","。至少需要 3 帧才能判断中途变化。"):""));
  }
  function translate(){
    document.documentElement.lang=t("en","zh-CN");
    document.title="RepoMuseum · "+t("Replay a pull request","回放拉取请求");
    for(const [el,en] of titles)el.textContent=t(en,el.dataset.zh);
    txt("lang",t("简体中文","English"));
    $("offline").hidden=true;
    $("offline").href="https://github.com/zaki-zzz/RepoMuseum/blob/main/"+t("README.md","README.zh-CN.md")+"#offline";
    $("gallery").href="gallery.html?"+t("en","zh");
    if($("study"))$("study").href="windows.html?"+t("en","zh");
    $("rail").setAttribute("aria-label",t("Commits","提交"));
    $("url").setAttribute("aria-label",t("Public GitHub repository or pull request URL","公开 GitHub 仓库或 PR 网址"));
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
    const k=report.kept.length;
    $("survived").hidden=!report.brief;
    txt("kept",count(k)+t(" found elsewhere"," 条内容仍在"));
    txt("gone",count(report.brief-k)+t(" unmatched"," 条未匹配"));
    $("kept").disabled=!k;$("gone").disabled=k===report.brief;
    for(const id of ["kept","gone"])pressed($(id),scope===id);
    const msg=scope==="kept"?t("The last content at each vanished path also exists at the end.","这些消失路径的最后一版内容，在末帧仍能找到。"):
      scope==="gone"?t("No exact match at the end. Edited versions may exist.","末帧没有完全相同的内容，可能存在修改后的版本。"):
      scope==="city"?t("All paths, including unchanged files.","列出全部路径，包含未变的文件。"):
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
    if(data.pull)txt("window",t("First parent · ","第一父链 · ")+(data.pull.depth-data.pull.offset-data.frames.length+2)
      +"–"+(data.pull.depth-data.pull.offset)+" / "+data.pull.depth+
      (at===0?t(" · baseline"," · 起点"):data.pull.merges.includes(at)?t(" · merge"," · 合并"):data.pull.merges.length?t(" · includes merge"," · 含合并"):""));
    link($("commit"),commit(at),f.date+" · "+f.sha.slice(0,7)+" ↗");
    txt("range",data.frames[0].date+" → "+data.frames.at(-1).date);
    txt("plots",shown.length+"/"+count(report.rows.length)+t(" plots"," 个地块"));
    for(const [i,b] of Array.from($("rail").children).entries()){
      pressed(b,at===i);
      b.classList.toggle("event",!!chosen?.events.some(e=>e.i===i));
    }
    showStats();events();route();
    const other=partner();
    if(other && !shown.includes(other))setPlots();
    scene?.update(shown,at,chosen,false,other);
    if(flat)drawFlat();
    if(source==="sample"){
      const hash=new URLSearchParams({exhibit:names[$("example").selectedIndex],frame:String(at+1),scope});
      if(chosen)hash.set("path",chosen.path);
      replaceHash(hash.toString());
    }else replaceHash("");
  }
  function setPlots(){
    shown=report.rows.slice(0,300);
    const other=partner();
    for(const row of [chosen,other]){
      if(row && !shown.includes(row)){
        const swap=shown.findLastIndex(x=>x!==chosen && x!==other);
        if(swap>=0)shown[swap]=row;
      }
    }
    scene?.update(shown,at,chosen,true,other);
  }
  function pick(row,seek=false,index=0){
    stop();
    back=row && pair()?.target===row ? {from:chosen,to:row,index:pairIndex,scope}:null;
    if(row && !filtered.includes(row)){
      filter(row.kind==="net"?"net":hidden(row)?"hidden":"city",false);
    }
    chosen=row;pairIndex=index;
    $("search").value="";
    if(row && seek)at=highlight(row);
    if(row && !shown.includes(row))setPlots();
    list();frame();
  }
  function filter(next,selectFirst=true){
    scope=next;
    filtered=next==="city"?report.rows:next==="kept"?report.kept:
      report.rows.filter(r=>next==="hidden"?hidden(r):next==="net"?r.kind==="net":
        next==="gone"?r.kind==="brief" && !report.matches.get(r.path).targets.length:r.kind!=="still");
    if(selectFirst){
      if(next==="kept")at=data.frames.length-1;
      pick(filtered[0],next!=="kept");
    }
  }
  function drawFlat(){
    const related=partner();
    $("map").replaceChildren(...shown.map((row,i)=>{
      const b=key(String(i+1),()=>pick(row),row===chosen);
      b.className=(hidden(row)?"gold":row.kind==="net"?"teal":"faint")+(row.states[at]?"":" missing");
      b.classList.toggle("paired",row===related);b.title=clean(row.path);b.setAttribute("aria-label",b.title);return b;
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
  function load(exhibit,src,params=new URLSearchParams(),prepared){
    data=exhibit;source=src;stop();
    report=prepared??analyze(data);
    pairIndex=0;back=null;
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
    filter(["all","net","hidden","city","kept","gone"].includes(wanted)?wanted:data.pull && report.kept.length?"kept":report.hidden?"hidden":report.seen?"all":"city",false);
    chosen=filtered.find(r=>r.path===params.get("path")) || filtered[0];
    const i=Number(params.get("frame"))-1;
    at=Number.isInteger(i) && i>=0 && i<data.frames.length?i:chosen?highlight(chosen):data.frames.length-1;
    if(!params.has("frame") && scope==="kept")at=data.frames.length-1;
    $("rail").replaceChildren(...data.frames.map((frame,i)=>{
      const b=key(String(i+1),()=>jumpTo(i),false);
      if(data.pull?.merges.includes(i))b.classList.add("merge");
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
    for(const id of ["url","example","open","lang","older","newer"])$(id).disabled=value;
  }
  const errors={
    url:["Paste a public GitHub repository or PR URL.","请粘贴公开 GitHub 仓库或 PR 地址。"],
    changed:["The PR changed or the list is incomplete. Reload the PR from its link.","PR 已更新或提交列表不完整。请从 PR 链接重新生成。"],
    longPull:["This view supports PRs up to 250 commits.","本页支持最多 250 次提交的 PR。"],
    noBase:["The earliest step has no parent to compare.","最早一步缺少可比较的父提交。"],
    empty:["This repository has no commits.","仓库还没有提交。"],
    rate:["GitHub declined the request or reached its API limit. Try a pinned example.","GitHub 拒绝请求或达到限额，可先浏览固定展品。"],
    private:["Repository unavailable. Check its public URL.","仓库不可用，请检查公开地址。"],
    truncated:["GitHub returned a partial tree. No comparison was made.","GitHub 返回的文件树不完整，未作比较。"],
    size:["Exceeds this viewer’s size limit. Choose a smaller repository.","超过展馆容量，请选择更小的仓库。"],
    format:["The history is incomplete or inconsistent.","历史数据不完整或不一致。"],
    network:["Unable to reach GitHub. Check the connection or repository name.","无法连接 GitHub，请检查网络或仓库名称。"]
  };
  let latest,latestSource;
  function extra(input,src,calls,continuing=false){
    const checked=validate(input),prepared=analyze(checked);
    if(checked.pull && src==="online"){
      const book=continuing?visited:new Windows();
      book.add(checked,prepared);
      visited=book;
    }else visited=null;
    latest=checked;latestSource=src;
    load(checked,src,undefined,prepared);
    const usage=calls?t(" · "+calls+" API request"+(calls===1?"":"s")," · "+calls+" 次请求"):"";
    status(t("Opened ","已打开 ")+checked.slug+usage);
  }
  $("start").onsubmit=e=>{e.preventDefault();read($("url").value);};
  $("older").onclick=()=>read(pullURL(),data.pull.offset+11,data.pull.head);
  $("newer").onclick=()=>read(pullURL(),data.pull.offset-11,data.pull.head);
  async function read(input,offset=0,expectedHead){
    if(controller)return;
    stop();pending(true);
    controller=new AbortController();
    let timeout=false;
    const timer=setTimeout(()=>{timeout=true;controller.abort();},90000);
    status(t("Reading commits…","读取提交中…"));
    try{
      let calls=0;
      const result=await collect(input,{signal:controller.signal,offset,expectedHead,
        previousLive:latestSource==="online"?latest:undefined,
        fetcher:(...args)=>{calls++;return fetch(...args);},
        onProgress:(i,n)=>status(t("Reading trees ","读取文件树 ")+i+"/"+n)});
      extra(result,"online",calls,expectedHead!==undefined);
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
  for(const option of ["hidden","all","net","city","kept","gone"])$(option).onclick=()=>filter(option);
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
  for(const [i,s] of samples.entries())$("example").add(new Option(s.slug+(s.pull?" · PR #"+s.pull.number:""),String(i)));
  translate();
  function openSample(){
    const args=new URLSearchParams(location.hash.slice(1));
    load(samples[Math.max(0,names.indexOf(args.get("exhibit")??"requests-pr-6986"))],"sample",args);
  }
  window.addEventListener("hashchange",openSample);
  openSample();
}
