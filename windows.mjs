// A contiguous range of visited windows for one live PR head. Offsets grow
// towards older commits. Keep only changed paths and their outermost states.
// The original trees can be discarded as the user pages through the history.
export class Windows {
  constructor(){
    this.pages=new Map();
    this.paths=new Map();
    this.chars=0;
  }

  add(data,report){
    const {offset,number,head,total,depth}=data.pull;
    const key=JSON.stringify([data.slug,number,head,total,depth]);
    if(this.key && key!==this.key)throw Error("changed");
    const first=data.frames[0].sha,last=data.frames.at(-1).sha;
    const saved=this.pages.get(offset);
    if(saved){
      if(saved.first!==first || saved.last!==last)throw Error("changed");
      return;
    }
    const older=this.pages.get(offset+11),later=this.pages.get(offset-11);
    if(this.pages.size && !older && !later)throw Error("changed");
    if((older && older.last!==first) || (later && later.first!==last))throw Error("changed");
    this.key=key;
    this.pages.set(offset,{first,last});
    if(this.full)return;
    for(const row of report.rows){
      if(!row.events.length)continue;
      const before=row.states[0]?.hash,after=row.states.at(-1)?.hash;
      const previous=this.paths.get(row.path);
      if(previous){
        if(offset>previous.oldest){previous.oldest=offset;previous.before=before;}
        if(offset<previous.newest){previous.newest=offset;previous.after=after;}
      }else{
        this.chars+=row.path.length;
        if(this.paths.size>=100000 || this.chars>8000000){
          this.full=true;
          this.paths.clear();
          return;
        }
        this.paths.set(row.path,{oldest:offset,newest:offset,before,after});
      }
    }
  }

  counts(depth){
    if(this.full)return null;
    const end=depth-Math.min(...this.pages.keys());
    const start=Math.max(1,depth-Math.max(...this.pages.keys())-10);
    const seen=this.paths.size;
    let net=0;
    for(const path of this.paths.values())if(path.before!==path.after)net++;
    return {start,end,seen,net,hidden:seen-net};
  }
}
