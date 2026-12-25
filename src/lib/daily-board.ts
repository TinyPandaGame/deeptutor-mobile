import { tutorMarkup, tutorRuntime, tutorStyle } from "./board-tools.ts";
import { diagramFrames, type BoardSpec } from "./daily-diagrams.ts";
export type { BoardSpec } from "./daily-diagrams.ts";

type Stored = { v: 1; camera: number[]; lines: number[][] };
const limit = 830000;
function parseBoard(raw: string): Stored {
  const blank: Stored = { v: 1, camera: [250, 135, 1], lines: [] };
  if (typeof raw !== "string" || !raw || raw.length > limit) return blank;
  try {
    const s = JSON.parse(raw);
    if (
      s?.v !== 1 ||
      !Array.isArray(s.camera) ||
      s.camera.length !== 3 ||
      !s.camera.every(
        (n: unknown) =>
          typeof n === "number" && Number.isFinite(n) && Math.abs(n) <= 1e7,
      ) ||
      s.camera[2] < 0.1 ||
      s.camera[2] > 16 ||
      !Array.isArray(s.lines) ||
      s.lines.length > 6000
    )
      return blank;
    let points = 0;
    for (const l of s.lines) {
      if (
        !Array.isArray(l) ||
        l.length < 3 ||
        l.length % 2 !== 1 ||
        (l[0] !== 0 && l[0] !== 1) ||
        !l.every(
          (n: unknown) =>
            typeof n === "number" &&
            Number.isInteger(n) &&
            Math.abs(n) <= 110000000,
        )
      )
        return blank;
      points += (l.length - 1) / 2;
      if (points > 34000) return blank;
    }
    return { v: 1, camera: s.camera, lines: s.lines };
  } catch {
    return blank;
  }
}

export function dailyBoardHtml(
  spec: BoardSpec | null,
  initial: string,
  writing: boolean,
  photo?: string,
): string {
  const config = JSON.stringify({
    frames: diagramFrames(spec),
    state: parseBoard(initial),
    photo:
      photo &&
      photo.length < 10500000 &&
      /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(photo)
        ? photo
        : undefined,
    writing: !!writing,
    limit,
  })
    .replace(/</g, "\\u003c")
    .replace(/>/g, "\\u003e")
    .replace(/&/g, "\\u0026");
  return `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'nonce-dt-board'; img-src data:; connect-src 'none'; frame-src 'none'; object-src 'none'; form-action 'none'; base-uri 'none'">
<meta name="viewport" content="width=device-width,initial-scale=1">
<style>${styles}${tutorStyle}</style></head><body>
<div id="surface">
<nav id="steps" aria-label="图解步骤" hidden>
 <button id="prev" aria-label="上一步">‹</button><div id="caption" aria-live="polite"></div>
 <button id="listen">听讲解</button><button id="next">下一步</button>
</nav>
<main id="paper"><canvas hidden id="photo" width="1500" height="810"></canvas><svg id="figure" viewBox="0 0 500 270" role="img"></svg><canvas id="ink" aria-label="双指缩放平移，单指书写或拖动"></canvas>
 <div id="selector" hidden></div><output id="notice" hidden></output>
</main>
<div id="reading" hidden>
 <section role="dialog" aria-label="完整讲解">
  <div id="fullCaption"></div>
  <button id="fold">收起讲解</button>
 </section>
</div>
<div id="tray" hidden>
 <section id="palette" aria-label="板书工具">
  <div role="group" aria-label="用笔"><button id="student">蓝笔</button><button id="adult">家长笔</button><button id="stylus">仅用笔</button><button id="drag">拖动</button></div>
  <div role="group" aria-label="画图"><button id="line">直线</button><button id="rect">矩形</button><button id="triangle">三角形</button><button id="circle">圆</button></div>
  <div role="group" aria-label="视图"><button id="out" aria-label="缩小">−</button><span id="zoom"></span><button id="in" aria-label="放大">＋</button><button id="home">回原点</button><button id="fit">看全图</button></div>
  <div role="group" aria-label="操作"><button id="select">框选问</button><button id="again">重播</button><button id="redo">重做</button><button id="clear">清空</button></div>
  <small>双指移动或缩放 · 点工具栏上方空白处收起</small>
 </section>
</div>
</div>
<nav id="bar" aria-label="互动板书">
 <button id="undo" aria-label="撤销"><span aria-hidden="true">↶</span>撤销</button>
 <button id="tools" aria-expanded="false" aria-controls="tray"><span id="toolName">工具</span></button>
 <button id="erase">橡皮</button><button id="show" hidden>图解</button>
 <button id="switch" hidden>回原题</button><button id="ask">问 AI</button>
</nav>
${tutorMarkup}
<script nonce="dt-board">(()=>{'use strict';const config=${config};${runtime}})();</script></body></html>`;
}

const styles = `
*{box-sizing:border-box;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none}
body{margin:0;height:100vh;display:flex;flex-direction:column;background:#fffefa;color:#192c44;font:600 15px/1.45 system-ui,sans-serif;overflow:hidden}
[hidden]{display:none!important}
nav,#steps{display:flex;gap:4px;align-items:center;justify-content:center}
nav{padding:4px 5px;flex:none;border-bottom:1px solid #ccd7e5}
button{min-width:0;border:1px solid #b4c4db;border-radius:10px;background:white;min-height:42px;font:inherit;font-size:14px;color:inherit;flex:1;max-width:128px;padding:0 3px;white-space:nowrap;touch-action:manipulation}
button[aria-pressed=true],#next{background:#ffdf72;border-color:#192c44;box-shadow:1px 1px #192c44}
button:disabled{opacity:.42;box-shadow:none!important}
#student{color:#2057bc}#adult,#clear{color:#ad440c}
#student[aria-pressed=true]{background:#deeaff}#adult[aria-pressed=true]{background:#ffe6d0}
#paper{position:relative;flex:1;min-height:0;overflow:hidden;isolation:isolate;touch-action:none;background-color:white;background-image:linear-gradient(#366db515 1px,transparent 1px),linear-gradient(90deg,#366db515 1px,transparent 1px)}
#photo{position:absolute;top:0;left:0;width:500px;height:270px;transform-origin:0 0;pointer-events:none}#figure,#ink{position:absolute;top:0;left:0}#figure{transform-origin:0 0;width:500px;height:270px;pointer-events:none}
#ink{width:100%;height:100%;touch-action:none}
#notice{pointer-events:none;background:#192c44;color:white;position:absolute;bottom:10px;left:50%;transform:translateX(-50%);padding:8px 12px;border-radius:12px;white-space:nowrap;font-size:13px}
#surface{flex:1;min-height:0;position:relative;display:flex;flex-direction:column}
#bar{padding:4px 6px max(4px,env(safe-area-inset-bottom));border:0;border-top:1px solid #cbd7e6;gap:5px;background:#fffefa}
#bar button{height:44px;border:1px solid transparent;font-weight:700;border-radius:12px;background:transparent}
#bar button:active,#bar #tools[aria-expanded=true]{background:#e6edf9}
#bar #undo{background:#fff0b8;color:#202f47;border-color:#e2bc56;display:flex;align-items:center;justify-content:center;gap:4px}
#undo span{font:700 22px/1 system-ui}
#bar #tools{flex:1.15;color:#2057bc;background:#eef4ff}
#bar #tools[data-pen=adult]{color:#a84011;background:#fff0e2}
#tools:after{content:"";display:inline-block;width:6px;height:6px;border:solid currentColor;border-width:2px 2px 0 0;transform:rotate(-45deg);margin:0 1px 0 7px}
#tools[aria-expanded=true]:after{transform:rotate(135deg);vertical-align:3px}
#bar #erase[aria-pressed=true]{background:#ffe1a2;border-color:#b57714;box-shadow:none}
#bar #ask{background:#224e9d;color:white}
#bar #switch{color:#224e9d;border-color:#bccde5}
#steps{border:0;border-bottom:1px solid #cbd7e6;padding:4px 6px}
#steps button{flex:none;padding:0 10px;min-width:44px}
#steps #prev{font:26px/1 system-ui;padding:0}
#caption{flex:1;min-width:0;max-width:750px;text-align:center;color:#253e64;overflow-wrap:anywhere;max-height:3em;overflow:hidden;line-height:1.5;position:relative;touch-action:manipulation}
#caption[role=button]{cursor:pointer}
#caption[role=button]:after{content:"展开";position:absolute;right:0;bottom:0;padding-left:1em;background:linear-gradient(90deg,transparent,#fffefa 30%);font-weight:700;color:#174fa3}
#reading{position:absolute;inset:0;z-index:2;background:#172f4c30;padding:6px;display:flex;align-items:flex-start;justify-content:center}
#reading section{display:flex;flex-direction:column;align-items:center;gap:10px;padding:14px;background:#fffefa;width:min(100%,600px);max-height:100%;border:1px solid #aebed3;border-radius:16px;box-shadow:0 3px 16px #213b5e24}
#fullCaption{width:100%;overflow:auto;overscroll-behavior:contain;touch-action:pan-y;overflow-wrap:anywhere;line-height:1.65;font-size:16px}
#fold{flex:none;width:100%;min-height:44px;color:#224e9d}
#tray{position:absolute;inset:0;z-index:2;background:#172f4c20;display:flex;align-items:flex-end;justify-content:center;padding:6px}
#palette{background:#fffefa;padding:10px;border:1px solid #aebed3;box-shadow:0 3px 16px #213b5e24;border-radius:18px;width:min(100%,430px);max-height:100%;overflow:auto;overscroll-behavior:contain;touch-action:pan-y;display:grid;gap:7px}
#palette div{display:flex;gap:5px;align-items:center}
#palette button{min-height:44px;max-width:none}
#palette small{font-weight:500;text-align:center;color:#51647d}
#out,#in{font-size:21px;flex:0 0 44px}#zoom{min-width:46px;text-align:center;font-size:13px}
#clear[data-confirm=true]{color:white;background:#a53618}
@media(max-width:400px){
 #bar{gap:2px;padding-left:3px;padding-right:3px}
 #bar button{font-size:13px;padding:0 1px}
 #tools:after{margin-left:4px;width:5px;height:5px}
 #bar #undo{gap:1px}#undo span{font-size:18px}
 #steps button{padding:0 5px;font-size:13px}
 #caption{font-size:14px}
}
@media(max-width:350px){#undo span{display:none}#bar button{font-size:12px}#bar #tools{flex:1.2}}
@media(max-height:430px) and (min-width:600px){
 #palette{grid-template-columns:1fr 1fr;width:min(100%,730px);gap:8px 14px}
 #palette small{grid-column:1/-1}
}
@media(max-height:360px){
 #steps,#bar{padding-top:1px;padding-bottom:1px}
 #steps button,#bar button{min-height:40px;height:40px}
 #caption{font-size:13px}
}
.slide{animation:arrive .78s ease-out}.trace{animation:draw .88s ease both}
@keyframes arrive{from{transform:translateY(var(--dy));opacity:.5}}
@keyframes draw{from{stroke-dashoffset:100}to{stroke-dashoffset:0}}
@media(prefers-reduced-motion:reduce){*{animation:none!important}}
`;

const runtime = String.raw`
const $=id=>document.getElementById(id),paper=$('paper'),canvas=$('ink'),ctx=canvas.getContext('2d'),fig=$('figure');
const {state,limit}=config;let frames=config.frames;
const send=m=>window.ReactNativeWebView?.postMessage(JSON.stringify(m));
let [cx,cy,zoom]=state.camera, lines=state.lines;
let diagram=!!frames.length&&!config.writing, mode=diagram?'drag':'student', step=0;
let width,height,base,scale,dx,dy,ratio,active=null,gesture=null,pending=0,clearUntil=0,timer;
const back=[],forward=[],touches=new Map(),clamp=(n,l,h)=>Math.max(l,Math.min(h,n));
const on=(id,f)=>$(id).onclick=f;
const pressed=(id,on)=>$(id).setAttribute('aria-pressed',String(on));
function notice(text){clearTimeout(timer);$('notice').textContent=text;$('notice').hidden=false;timer=setTimeout(()=>$('notice').hidden=true,2100)}
function save(){
 const data=JSON.stringify({v:1,camera:(teaching&&returnCamera?returnCamera:[cx,cy,zoom]).map(v=>+v.toFixed(5)),lines});
 if(data.length<=limit)send({type:'save',data});
}
function commit(next){
 if(next.length>6000||next.reduce((n,l)=>n+(l.length-1)/2,0)>34000||JSON.stringify(next).length>limit-150){
   notice('这块板已写满，擦去一些再写');return;
 }
 back.push(lines);if(back.length>36)back.shift();forward.length=0;lines=next;
}
function stroke(l){
 ctx.strokeStyle=l[0]?'#c34e16':'#214ebd';ctx.lineWidth=4;ctx.lineCap='round';ctx.lineJoin='round';ctx.beginPath();
 ctx.moveTo(l[1]/10,l[2]/10);
 for(let i=3;i<l.length;i+=2)ctx.lineTo(l[i]/10,l[i+1]/10);
 if(l.length===3)ctx.lineTo(l[1]/10+.01,l[2]/10);
 ctx.stroke();
}
function paint(){
 pending=0;scale=base*zoom;dx=width/2-cx*scale;dy=height/2-cy*scale;
 const grid=24*scale*Math.pow(2,Math.round(-Math.log2(scale)));
 paper.style.backgroundSize=grid+'px '+grid+'px';
 paper.style.backgroundPosition=(dx%grid)+'px '+(dy%grid)+'px';
 photo.style.transform='translate('+dx+'px,'+dy+'px) scale('+scale+')';
 photo.style.display=photoVisible()?'block':'none';
 fig.style.transform='translate('+(dx+(teaching?origin*scale:0))+'px,'+dy+'px) scale('+scale+')';
 ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,canvas.width,canvas.height);
 ctx.setTransform(ratio*scale,0,0,ratio*scale,ratio*dx,ratio*dy);
 lines.forEach(l=>{if(!active?.removed?.has(l))stroke(l)});
 if(active?.line)stroke(active.line);
 $('zoom').textContent=Math.round(zoom*100)+'%';
 $('undo').disabled=!back.length;$('redo').disabled=!forward.length;$('clear').disabled=!lines.length;
}
function redraw(){if(!pending)pending=requestAnimationFrame(paint)}
function closeReading(){
 $('reading').hidden=true;
 const cap=$('caption');
 if(diagram&&cap.scrollHeight>cap.clientHeight+1)cap.setAttribute('aria-expanded','false');
 else cap.removeAttribute('aria-expanded');
}
function syncCaption(){
 const cap=$('caption');
 if(diagram&&cap.scrollHeight>cap.clientHeight+1){
  cap.setAttribute('role','button');cap.setAttribute('tabindex','0');
  cap.setAttribute('aria-label','展开完整讲解。'+cap.textContent);
  cap.setAttribute('aria-expanded',String(!$('reading').hidden));
  if($('fullCaption').textContent!==cap.textContent){
   $('fullCaption').textContent=cap.textContent;$('fullCaption').scrollTop=0;
  }
 }else{
  closeReading();
  for(const attr of ['role','tabindex','aria-label'])cap.removeAttribute(attr);
  $('fullCaption').textContent='';
 }
}
on('caption',()=>{
 const cap=$('caption');
 if(!diagram||cap.scrollHeight<=cap.clientHeight+1)return;
 $('reading').hidden=false;$('fullCaption').scrollTop=0;
 cap.setAttribute('aria-expanded','true');$('fold').focus?.();
});
on('fold',()=>{closeReading();$('caption').focus?.()});
on('reading',e=>{if(e.target===$('reading'))closeReading()});
$('caption').onkeydown=e=>{
 if(e.key==='Enter'||e.key===' '){e.preventDefault();$('caption').onclick()}
};
function resize(){
 syncCaption();
 width=Math.max(1,paper.clientWidth);height=Math.max(1,paper.clientHeight);
 ratio=Math.min(window.devicePixelRatio||1,2,4096/Math.max(width,height));
 base=Math.max(.04,Math.min(width/510,height/282,2));
 canvas.width=Math.round(width*ratio);canvas.height=Math.round(height*ratio);paint();
}
function show(){
 $('show').hidden=!frames.length;$('show').textContent=diagram?'白板':'图解';
 $('show').setAttribute('aria-label',diagram?'纯板书':'看图解');
 fig.style.display=diagram?'block':'none';$('steps').hidden=!diagram;
 $('prev').disabled=!diagram||step===0;$('next').disabled=!diagram||step===frames.length-1;
 $('next').textContent=finalAnswer(step+1)?'看答案':'下一步';
 const caption=diagram?(step+1)+' / '+frames.length+'  '+frames[step].caption:'';
 if($('caption').textContent!==caption){$('caption').textContent=caption;$('caption').scrollTop=0}
 toolUI();resize();
}
function frame(){
 if(diagram){
  fig.innerHTML=frames[step].svg;fig.setAttribute('aria-label',frames[step].caption);
 }else{
  fig.innerHTML='';fig.removeAttribute('aria-label');
 }
 show();
}
function view(x,y,z){
 cx=clamp(x,-1e7,1e7);cy=clamp(y,-1e7,1e7);zoom=clamp(z,.1,16);redraw();
}
function reset(){view((teaching?origin:0)+250,135,1);save()}
let confirmTimer;
function disarmClear(){
 clearUntil=0;clearTimeout(confirmTimer);
 $('clear').textContent='清空';$('clear').removeAttribute('data-confirm');
}
function tray(open){
 closeReading();disarmClear();
 $('tray').hidden=!open;
 $('tools').setAttribute('aria-expanded',String(open));
 if(open)$('palette').scrollTop=0;
}
on('tools',()=>tray($('tray').hidden));
on('tray',e=>{if(e.target===$('tray'))tray(false)});
window.addEventListener('keydown',e=>{if(e.key==='Escape')tray(false)});
function choose(id){
 tray(false);
 if(id==='student'||id==='adult')selectedPen=id;
 mode=id;toolUI();
}
on('home',()=>{tray(false);reset()});
on('fit',()=>{
 tray(false);
 if(!lines.length)return reset();
 const left=teaching?origin:0, art=diagram||photoVisible();
 let x0=art?left:Infinity,y0=art?0:Infinity,x1=art?left+500:-Infinity,y1=art?270:-Infinity;
 for(const l of lines)for(let i=1;i<l.length;i+=2){
  const x=l[i]/10,y=l[i+1]/10;
  x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y);
 }
 view((x0+x1)/2,(y0+y1)/2,Math.min(2,width/(x1-x0+34)/base,height/(y1-y0+34)/base));save();
});
for(const id of ['in','out'])on(id,()=>{disarmClear();view(cx,cy,zoom*(id==='in'?1.35:1/1.35));save()});
on('show',()=>{
 if(!frames.length)return;
 tray(false);stopVoice();diagram=!diagram;
 if(diagram)send({type:'hint'});
 else {step=0;mode=selectedPen}
 frame();save();
});
for(const id of ['drag','student','adult'])on(id,()=>choose(id));
on('erase',()=>choose(mode===selectedPen?'erase':selectedPen));
for(const id of ['undo','redo'])on(id,()=>{
 tray(false);
 const [from,to]=id==='undo'?[back,forward]:[forward,back];
 if(!from.length)return;to.push(lines);lines=from.pop();paint();save();
});
on('clear',()=>{
 if(!lines.length)return;
 if(Date.now()>clearUntil){
  clearUntil=Date.now()+2600;
  $('clear').textContent='确认清空';$('clear').setAttribute('data-confirm','true');
  clearTimeout(confirmTimer);confirmTimer=setTimeout(disarmClear,2600);return;
 }
 tray(false);commit([]);paint();save();
});
for(const id of ['prev','next','again'])on(id,()=>{
 if(!diagram)return;
 tray(false);
 const next=clamp(step+(id==='prev'?-1:id==='next'?1:0),0,frames.length-1);
 if(next===step&&id!=='again')return;
 const reveal=next!==step&&finalAnswer(next);
 step=next;frame();if(speaking)speak();
 if(reveal)send({type:'answer'});
 save();
});
const local=e=>{const r=paper.getBoundingClientRect();return [e.clientX-r.left,e.clientY-r.top]};
const world=([x,y])=>[(x-width/2)/(base*zoom)+cx,(y-height/2)/(base*zoom)+cy];
function pinch(){
 const [a,b]=touches.values();
 return {mid:[(a[0]+b[0])/2,(a[1]+b[1])/2],dist:Math.max(2,Math.hypot(a[0]-b[0],a[1]-b[1]))};
}
function drawPoint(p){
 const [x,y]=world(p);
 if(active.box){mark(bounds(active.box,p));return}
 if(active.start){active.line=shapeLine(active.start,[x,y]);redraw();return}
 if(active.line){
  const l=active.line, X=Math.round(10*x),Y=Math.round(10*y);
  if(l.length<68001&&(l.length===1||Math.hypot(X-l.at(-2),Y-l.at(-1))*base*zoom>=9))l.push(X,Y);
 }else if(active.removed){
  const radius=11/(base*zoom)+2;
  for(const l of lines){
   if(active.removed.has(l))continue;
   for(let i=1;i<l.length;i+=2){
    const a=l[i]/10,b=l[i+1]/10,u=i>1?l[i-2]/10-a:0,v=i>1?l[i-1]/10-b:0;
    const t=clamp(((x-a)*u+(y-b)*v)/(u*u+v*v||1),0,1);
    if(Math.hypot(x-a-t*u,y-b-t*v)<=radius){active.removed.add(l);break}
   }
  }
 }
 redraw();
}
canvas.onpointerdown=e=>{
 if(e.button!==0)return;
 canvas.setPointerCapture(e.pointerId);
 const p=local(e);touches.set(e.pointerId,p);
 if(touches.size>1){
  $('selector').hidden=true;active=null;const g=pinch();gesture={anchor:world(g.mid),dist:g.dist,z:zoom};redraw();return;
 }
 if(stylus&&e.pointerType!=='pen'&&mode!=='drag'&&mode!=='select')return;
 active=mode==='select'?{box:p}:geometry.includes(mode)?{start:world(p)}:mode==='drag'?{point:p,cx,cy}:mode==='erase'?{removed:new Set()}:{line:[mode==='adult'?1:0]};
 drawPoint(p);
};
canvas.onpointermove=e=>{
 if(!touches.has(e.pointerId))return;
 const p=local(e);touches.set(e.pointerId,p);
 if(gesture&&touches.size>=2){
  const g=pinch(),z=clamp(gesture.z*g.dist/gesture.dist,.1,16);
  view(gesture.anchor[0]-(g.mid[0]-width/2)/(base*z),gesture.anchor[1]-(g.mid[1]-height/2)/(base*z),z);
 }else if(active?.point)view(active.cx-(p[0]-active.point[0])/(base*zoom),active.cy-(p[1]-active.point[1])/(base*zoom),zoom);
 else if(active)drawPoint(p);
};
function end(e){
 if(!touches.delete(e.pointerId))return;
 if(touches.size)return;
 if(active&&e.type==='pointerup'){
  if(active.box){
   const rect=bounds(active.box,local(e));void ask(rect);finishSelection();
  }else if(active.line){
   drawPoint(local(e));commit(lines.concat([active.line]));
   if(active.line[0])send({type:'parent'});
  }else if(active.removed?.size)commit(lines.filter(l=>!active.removed.has(l)));
 }
 $('selector').hidden=true;gesture=null;active=null;redraw();save();
}
canvas.onpointercancel=canvas.onlostpointercapture=canvas.onpointerup=end;
${tutorRuntime}
window.addEventListener('resize',resize);window.addEventListener('pagehide',save);
if(window.ResizeObserver)new ResizeObserver(resize).observe(paper);
tray(false);frame();if(diagram)send({type:'hint'});
`;
