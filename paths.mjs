import {parseRepo} from "./github.mjs";

const hex=s=>typeof s==="string" && /^[0-9a-f]{40}$/.test(s);
const safe=ok=>{if(!ok)throw Error("format");};
export function validate(input){
  safe(input && typeof input.slug==="string" && parseRepo("https://github.com/"+input.slug)===input.slug);
  const {slug,stop}=input;
  safe(["limit","root","gap"].includes(stop));
  safe(Array.isArray(input.frames) && input.frames.length>=1 && input.frames.length<=12);
  const seen=new Set(),sizes=new Map(),trees=new Map();
  let previous;
  const frames=input.frames.map(f=>{
    safe(f && hex(f.sha) && hex(f.tree) && !seen.has(f.sha) && (f.parent===null || hex(f.parent)));
    safe(!previous || f.parent===previous);
    safe(f.parent!==f.sha && typeof f.date==="string" && /^\d{4}-\d\d-\d\d$/.test(f.date));
    safe(Number.isFinite(Date.parse(f.date)) && new Date(f.date).toISOString().slice(0,10)===f.date);
    safe(Array.isArray(f.files) && f.files.length<=12000);
    const names=new Set();
    seen.add(f.sha);
    previous=f.sha;
    const files=f.files.map(row=>{
      safe(Array.isArray(row) && row.length===3);
      const [path,size,hash]=row;
      safe(typeof path==="string" && path.length<=4096 && !names.has(path));
      safe(!/[\x00-\x1f\x7f\\\ud800-\udfff]/u.test(path) &&
           path.split("/").every(p=>p && p!=="." && p!==".."));
      safe(Number.isSafeInteger(size) && size>=0 && hex(hash));
      safe(!sizes.has(hash) || sizes.get(hash)===size);
      names.add(path);sizes.set(hash,size);
      return [path,size,hash];
    });
    const serialized=JSON.stringify(files);
    safe(!trees.has(f.tree) || trees.get(f.tree)===serialized);
    trees.set(f.tree,serialized);
    return {sha:f.sha,tree:f.tree,parent:f.parent,date:f.date,files};
  });
  safe(!seen.has(frames[0].parent));
  if(stop==="root")safe(frames[0].parent===null);
  if(stop==="gap")safe(frames[0].parent!==null);
  return {slug,stop,frames};
}

// Compare exact ordinary-file paths and blob IDs, never names, timestamps or sizes alone.
export function analyze(data){
  const n=data.frames.length;
  const paths=new Map();
  data.frames.forEach((frame,i)=>{
    for(const [path,size,hash] of frame.files){
      if(!paths.has(path))paths.set(path,{path,states:Array(n).fill(null),events:[],peak:0});
      const row=paths.get(path);
      row.peak=Math.max(row.peak,size);
      row.states[i]={size,hash};
    }
  });
  const rows=[...paths.values()];
  let seen=0,endpoints=0;
  for(const row of rows){
    const states=row.states;
    for(let i=1;i<n;i++){
      if(states[i]?.hash!==states[i-1]?.hash)
        row.events.push({i,kind:!states[i-1]?"added":!states[i]?"removed":"edited"});
    }
    if(!row.events.length){row.kind="still";continue;}
    seen++;
    if(states[0]?.hash!==states[n-1]?.hash){row.kind="net";endpoints++;}
    else row.kind=states[0]?"back":"brief";
  }
  const order={brief:0,back:0,net:1,still:2};
  rows.sort((a,b)=>order[a.kind]-order[b.kind] || b.events.length-a.events.length ||
            (a.events[0]?.i??0)-(b.events[0]?.i??0) || (a.path<b.path?-1:a.path>b.path?1:0));
  return {rows,paths,seen,endpoints,hidden:seen-endpoints};
}

export const hidden=r=>r.kind==="brief" || r.kind==="back";
export function highlight(row){
  const earliest=row.events.find(e=>row.states[e.i]);
  return earliest?.i ?? row.states.findIndex(Boolean);
}
