import * as T from "three";
import {OrbitControls} from "three/addons/controls/OrbitControls.js";
import {hidden} from "./paths.mjs";

// Put the most informative paths closer to the camera, leaving stable files
// in the background. A plot never moves during playback.
function lots(n){
  const k=Math.ceil(Math.sqrt(n));
  const positions=Array.from({length:k*k},(_,i)=>[i%k-(k-1)/2,Math.floor(i/k)-(k-1)/2]);
  positions.sort(([x,z],[a,b])=>x*x+z*z-a*a-b*b);
  const front=(k-1)*.23;
  const distance=([x,z])=>(x-front)**2+(z-front)**2;
  return positions.slice(0,n).sort((a,b)=>distance(a)-distance(b));
}
// Distinguish identical leaf names while keeping the label legible on phones.
function pairLabel(a,b){
  const left=a.split("/"),right=b.split("/");
  let i=0;
  while(i<left.length-1 && i<right.length-1 && left[i]===right[i])i++;
  const part=parts=>{
    const segment=parts[i];
    const name=segment.length>16?Array.from(segment).slice(0,13).join("")+"…":segment;
    return name+(i<parts.length-1?"/":"");
  };
  return "× "+part(left)+"  ↔  "+part(right);
}
export function skyline(stage,marker,pick,failed){
  const canvas=document.createElement("canvas");
  const gl=canvas.getContext("webgl2",{antialias:true,alpha:true});
  if(!gl)return null;
  const renderer=new T.WebGLRenderer({canvas,context:gl,alpha:true,antialias:true});
  stage.append(canvas);
  canvas.addEventListener("webglcontextlost",failed);
  const camera=new T.PerspectiveCamera(34,1,0.1,600);
  const controls=new OrbitControls(camera,canvas);
  controls.maxPolarAngle=1.43;
  controls.minDistance=4;controls.maxDistance=150;
  controls.enablePan=false;
  const scene=new T.Scene(),matrix=new T.Matrix4(),color=new T.Color();
  const material=new T.ShaderMaterial({
    vertexShader:`
      varying vec3 tone;
      varying vec3 local;
      varying vec3 side;
      varying float height;
      void main(){
        tone=instanceColor;
        side=normal;
        local=position;
        height=instanceMatrix[1][1];
        gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec3 tone;
      varying vec3 local;
      varying vec3 side;
      varying float height;
      void main(){
        float x=abs(side.x)>.5 ? local.z : local.x;
        float y=(local.y+.5)*height;
        float bright=abs(side.x)>.5 ? .72 : .43;
        vec3 col=tone*(.12+bright*(.45+local.y*.7));
        vec2 window=fract(vec2((x+.5)*5.,y*4.));
        float lit=step(.32,window.x)*step(.32,window.y)*step(window.y,.75);
        col+=lit*tone*bright*.28;
        if(local.y>.5-.04/max(height,.05))col=tone*1.2;
        if(abs(side.y)>.5){
          float rim=step(.453,max(abs(local.x),abs(local.z)));
          col=tone*(.80+.65*rim);
        }
        gl_FragColor=vec4(col,1.);
        #include <colorspace_fragment>
      }`,
  });
  const box=new T.BoxGeometry(1,1,1);
  const towers=new T.InstancedMesh(box,material,300);
  const slabs=new T.InstancedMesh(box,new T.MeshBasicMaterial(),300);
  towers.setColorAt(0,color);slabs.setColorAt(0,color);
  towers.count=slabs.count=0;
  towers.frustumCulled=slabs.frustumCulled=false;
  const grid=new T.GridHelper(132,88,0x264354,0x1a3346);
  grid.position.set(.75,-.055,.75);
  grid.material.transparent=true;grid.material.opacity=.33;
  const outline=new T.LineSegments(new T.EdgesGeometry(box),new T.LineBasicMaterial({color:0xffffff,transparent:true,opacity:.95,depthTest:false}));
  const line=new T.LineSegments(new T.EdgesGeometry(box),new T.LineBasicMaterial({color:0xffffff,transparent:true,opacity:.65,depthTest:false}));
  const ring=new T.Mesh(new T.RingGeometry(.83,.88,48),new T.MeshBasicMaterial({color:0xffffff,side:T.DoubleSide}));
  ring.rotation.x=-Math.PI/2;
  // One arc for the selected blob. Reuse the buffers as the towers animate.
  const violet=new T.LineBasicMaterial({color:0xc2a5ff,transparent:true,opacity:1,depthTest:false,depthWrite:false});
  const matchBox=new T.LineSegments(new T.EdgesGeometry(box),violet);
  const arc=new T.InstancedMesh(box,new T.MeshBasicMaterial({
    color:0xe2c1ff,transparent:true,depthWrite:false,depthTest:false,
  }),48);
  arc.frustumCulled=false;
  arc.renderOrder=2;
  const from=new T.Vector3(),to=new T.Vector3(),dir=new T.Vector3(),axis=new T.Vector3(0,0,1);
  const bridge=new T.Object3D(),peak=new T.Vector3();
  const beacon=new T.Mesh(new T.SphereGeometry(.16,12,8),
    new T.MeshBasicMaterial({color:0xdac7ff,transparent:true,depthTest:false}));
  let paired=-1;
  scene.add(grid,slabs,towers,outline,line,ring,matchBox,arc,beacon);
  const ray=new T.Raycaster(),anchor=new T.Vector3();
  let entries=[],selected=-1,width=1,height=1,pending=false,active=true;
  function draw(){
    if(pending || !active)return;
    pending=true;
    requestAnimationFrame(()=>{
      pending=false;
      if(!active)return;
      let moving=false;
      for(let i=0;i<entries.length;i++){
        const item=entries[i],diff=item.end-item.h;
        moving ||= Math.abs(diff)>.005;
        item.h=Math.abs(diff)>.005?item.h+diff*.19:item.end;
        towers.setMatrixAt(i,matrix.makeScale(1.13,item.h,1.13).setPosition(item.x,item.h/2,item.z));
      }
      towers.instanceMatrix.needsUpdate=true;
      const focus=entries[selected],target=entries[paired];
      arc.visible=matchBox.visible=beacon.visible=!!focus && !!target;
      if(arc.visible){
        const y=focus.alive?focus.h:focus.ghost;
        matchBox.position.set(target.x,target.h/2,target.z);
        matchBox.scale.set(1.23,target.h+.08,1.23);
        const lift=3.9+.16*Math.hypot(target.x-focus.x,target.z-focus.z);
        from.set(focus.x,y+.12,focus.z);
        let top=Infinity;
        for(let k=1;k<=48;k++){
          const t=k/48;
          to.set(focus.x+(target.x-focus.x)*t,
            y+(target.h-y)*t+.12+4*t*(1-t)*lift,focus.z+(target.z-focus.z)*t);
          dir.subVectors(to,from);
          bridge.position.lerpVectors(from,to,.5);
          bridge.scale.set(.105,.105,dir.length()+.012);
          bridge.quaternion.setFromUnitVectors(axis,dir.normalize());
          bridge.updateMatrix();
          arc.setMatrixAt(k-1,bridge.matrix);
          from.copy(to);
          const screen=anchor.copy(to).project(camera);
          if(screen.y>1 || screen.z>1)continue;
          if(-screen.y<top){top=-screen.y;peak.copy(screen);}
        }
        if(top===Infinity)peak.set(0,-2,2);
        arc.instanceMatrix.needsUpdate=true;
        beacon.position.set(target.x,target.h+.12,target.z);
      }
      outline.visible=ring.visible=!!focus;
      line.visible=!!focus && !focus.alive;
      marker.hidden=!focus;
      if(focus){
        const y=focus.alive?focus.h:focus.ghost;
        ring.position.set(focus.x,.028,focus.z);
        outline.scale.set(1.17,y,1.17);
        outline.position.set(focus.x,y/2,focus.z);
        line.scale.set(1.23,y,1.23);
        line.position.copy(outline.position);
        anchor.set(focus.x,y+.28,focus.z).project(camera);
        if(arc.visible && peak.z<=1 && Math.abs(peak.x)<=1)anchor.copy(peak);
        marker.hidden=anchor.z>1 || Math.abs(anchor.x)>1 || Math.abs(anchor.y)>1;
        marker.style.left=Math.max(8,Math.min(width-marker.offsetWidth-8,(anchor.x+1)*width/2-marker.offsetWidth/2))+"px";
        marker.style.top=Math.max(8,Math.min(height-36,(1-anchor.y)*height/2-32))+"px";
      }
      renderer.render(scene,camera);
      if(moving)draw();
    });
  }
  function reset(){
    const n=Math.ceil(Math.sqrt(entries.length));
    const dist=(2.85*n+5)*Math.max(1,1.04/camera.aspect);
    controls.target.set(0,1.3,0);
    camera.position.set(.43*dist,.75*dist+1,.52*dist);
    controls.update();draw();
  }
  function resize(){
    width=Math.max(1,stage.clientWidth);height=Math.max(1,stage.clientHeight);
    renderer.setPixelRatio(Math.min(devicePixelRatio,2));
    renderer.setSize(width,height);
    camera.aspect=width/height;camera.updateProjectionMatrix();reset();
  }
  function update(rows,frame,chosen,rebuild,partner){
    if(rebuild){
      const positions=lots(rows.length);
      entries=rows.map((row,i)=>({x:1.5*positions[i][0],z:1.5*positions[i][1],row,h:.01}));
      towers.count=slabs.count=entries.length;
    }
    selected=rows.indexOf(chosen);paired=rows.indexOf(partner);
    const altitude=size=>.23+Math.min(5.7,Math.log2(1+size/340)*.63);
    entries.forEach((item,i)=>{
      const row=rows[i],state=row.states[frame];
      item.row=row;
      item.alive=!!state;
      item.ghost=altitude(row.peak);
      item.end=state?altitude(state.size):.022;
      const tint=hidden(row) ? 0xffa65e : row.kind==="net"?0x48d7c7:0x436583;
      towers.setColorAt(i,color.set(!state?0x23394a:tint));
      slabs.setMatrixAt(i,matrix.makeScale(1.32,.045,1.32).setPosition(item.x,-.024,item.z));
      slabs.setColorAt(i,color.set(tint).multiplyScalar(hidden(row) ? .55 : .19));
    });
    towers.boundingSphere=slabs.boundingSphere=null;
    if(entries.length){
      towers.instanceColor.needsUpdate=slabs.instanceColor.needsUpdate=true;
      slabs.instanceMatrix.needsUpdate=true;
    }
    marker.classList.toggle("matchLabel",!!partner);
    if(chosen)marker.textContent=(partner?pairLabel(chosen.path,partner.path):
      (chosen.states[frame]?"":"× ")+chosen.path.split("/").at(-1)).replace(/[\u202a-\u202e\u2066-\u2069\u200e\u200f]/g,"�");
    if(rebuild)reset();
    draw();
  }
  let start;
  canvas.onpointerdown=e=>{start=[e.clientX,e.clientY];};
  canvas.onclick=e=>{
    if(!start || Math.hypot(e.clientX-start[0],e.clientY-start[1])>5)return;
    const r=canvas.getBoundingClientRect();
    ray.setFromCamera(new T.Vector2(2*(e.clientX-r.left)/r.width-1,1-2*(e.clientY-r.top)/r.height),camera);
    towers.boundingSphere=null;
    const hit=ray.intersectObjects([towers,slabs],false)[0];
    if(hit && entries[hit.instanceId])pick(entries[hit.instanceId].row);
  };
  controls.addEventListener("change",draw);
  new ResizeObserver(resize).observe(stage);
  return {update,reset,setVisible(visible){
    active=visible;canvas.hidden=!active;
    if(!active)marker.hidden=true;
    else draw();
  }};
}
