export const tutorMarkup = `
<section id="panel" hidden role="dialog" aria-label="问老师">
 <div id="sheet">
  <div class="headline"><strong>想问哪一步？</strong><button id="dismiss">返回</button></div>
  <div id="pre"><canvas id="preview" aria-label="即将发送的板书"></canvas></div>
  <div id="includes"><label><input id="attach" type="checkbox">附预览图</label><label><input id="topic" type="checkbox">附题干</label><label id="priorLabel"><input id="prior" type="checkbox">接着讲</label></div>
  <div id="what"><button id="hint">给提示</button><button id="check">看思路</button><button id="explain">分步讲</button><button id="practice">出同类题</button></div>
  <textarea id="question" maxlength="400" rows="2" placeholder="还想问什么？可以留空" aria-label="补充问题"></textarea>
  <div id="sharing"></div>
  <div id="error" role="alert"></div>
  <div id="sendRow"><button id="model">切换模型</button><button id="submit">发给老师</button></div>
 </div>
</section>`;

export const tutorStyle = `
#sendRow{position:sticky;bottom:-10px;background:white;padding:4px 0}
#submit{background:#224e9d;border-color:#193f85;color:white;font-weight:700}
#selector{position:absolute;pointer-events:none;border:2px dashed #2756aa;background:#2760bf1a;box-shadow:0 0 0 5000px #18325142}
#panel{position:absolute;inset:0;z-index:4;background:#11284055;display:flex;flex-direction:column;overflow:auto;padding:10px;touch-action:pan-y}
#sheet{margin:auto;width:100%;max-width:490px;border-radius:18px;background:white;padding:14px;display:flex;flex-direction:column;gap:10px;box-shadow:0 5px 20px #0b244433}
.headline,#includes,#what,#sendRow{display:flex;align-items:center;gap:5px}
.headline{justify-content:space-between;font-size:18px}
#dismiss{max-width:62px;border:0;color:#315598}
#pre{border-radius:9px;border:1px solid #ccdaea;background:#f2f6ff;text-align:center}
#preview{max-width:100%;max-height:24vh;display:block;margin:auto}
#includes label{display:flex;align-items:center;font-size:14px;min-height:34px;white-space:nowrap}
input{width:17px;height:17px;accent-color:#2756aa}
#question{font:inherit;font-weight:400;font-size:16px;padding:9px;color:#102947;border:1px solid #b3c1d3;border-radius:9px;user-select:text;-webkit-user-select:text;resize:none}
#sendRow button{max-width:none}
#sharing,#error{font-size:13px;font-weight:400;color:#455f7e}
#error{color:#a3351e}#error:empty{display:none}
#what button{font-size:14px;white-space:normal}
#caption{user-select:text;-webkit-user-select:text}
@media(max-height:430px) and (min-width:510px){
 #sheet{padding:8px 12px;gap:5px}
 #panel{padding:5px}#sendRow{bottom:-5px}
 #sheet:has(#pre:not([hidden])){max-width:740px;display:grid;grid-template-columns:33% 1fr}
 #sheet>*{grid-column:2}#pre{grid-column:1;grid-row:1/6;align-self:center}#preview{max-height:58vh}
}
@media(max-width:370px){#includes label,#what button{font-size:12px}#sheet{padding:10px}}
`;

// This document has no network access. Only the user's confirmed selection crosses the bridge.
export const tutorRuntime = String.raw`
let goal='hint', serial=0, waiting=0, recording=0, speaking=false, preparing=false;
let selectedPen='student', stylus=false, goalAI='hint', teaching=false, aiFrames=[], origin=0, returnCamera=null, returnStep=0, returnDiagram=false;
const original=config.frames, geometry=['line','rect','triangle','circle'];
function toolUI(){
 for(const id of ['drag','student','adult','erase'])pressed(id,mode===id);
 const labels={line:'直线',rect:'矩形',triangle:'三角形',circle:'圆',select:'框选',drag:'拖动',adult:'家长笔'};
 const name=labels[mode]||(stylus?'仅用笔':'工具');
 $('toolName').textContent=name;
 $('tools').setAttribute('data-pen',selectedPen);
 $('tools').setAttribute('aria-label','板书工具，当前'+(mode==='student'?'蓝笔':mode==='erase'?'橡皮':name)+(stylus?'，仅用触控笔':''));
 $('erase').textContent=mode===selectedPen?'橡皮':'用笔';
 $('again').hidden=!diagram;
 $('listen').disabled=!diagram;
 $('listen').textContent=speaking?'停朗读':'听讲解';
 $('switch').hidden=!aiFrames.length;
 $('switch').textContent=teaching?'回原题':'看板书';
 pressed('select',mode==='select');pressed('stylus',stylus);
 for(const id of geometry)pressed(id,mode===id);
 $('ask').textContent=teaching?'追问':'问 AI';
}
function stopVoice(){
 if(speaking)send({type:'silence'});
 speaking=false;recording++;toolUI();
}
function speak(){
 if(!diagram)return;
 speaking=true;toolUI();send({type:'speak',id:++recording,text:frames[step].caption});
}
on('listen',()=>speaking?stopVoice():speak());
function switchLesson(ai){
 tray(false);stopVoice();
 if(ai){
  if(!teaching){returnCamera=[cx,cy,zoom];returnStep=step;returnDiagram=diagram}
  teaching=true;frames=aiFrames;diagram=true;step=0;
  view(origin+250,135,1);
 }else{
  teaching=false;frames=original;diagram=returnDiagram;step=returnStep;
  if(returnCamera)view(...returnCamera);
 }
 mode=selectedPen;frame();save();
}
on('switch',()=>switchLesson(!teaching));
function finishSelection(){
 $('selector').hidden=true;choose(selectedPen);
}
on('select',()=>{
 if(mode==='select')return finishSelection();
 stopVoice();choose('select');notice('拖出一个框，预览后再发送');
});
for(const name of geometry)on(name,()=>choose(name));
on('stylus',()=>{stylus=!stylus;choose(selectedPen);notice(stylus?'仅触控笔能写字，双指可移动':'手指也可以写字')});
function shapeLine(from,to){
 const [x,y]=from,[u,v]=to;let points=[from,to];
 if(mode==='rect')points=[from,[u,y],to,[x,v],from];
 if(mode==='triangle')points=[[(u+x)/2,y],to,[x,v],[(u+x)/2,y]];
 if(mode==='circle'){
  const r=Math.hypot(u-x,v-y);
  points=Array.from({length:81},(_,i)=>[x+r*Math.cos(i*Math.PI/40),y+r*Math.sin(i*Math.PI/40)]);
 }
 return [selectedPen==='adult'?1:0,...points.flat().map(v=>Math.round(v*10))];
}
function bounds(p,q){
 const x=clamp(Math.min(p[0],q[0]),0,width),y=clamp(Math.min(p[1],q[1]),0,height);
 return [x,y,clamp(Math.max(p[0],q[0]),0,width)-x,clamp(Math.max(p[1],q[1]),0,height)-y];
}
function mark(rect){
 const box=$('selector');box.hidden=false;
 ['left','top','width','height'].forEach((name,i)=>box.style[name]=rect[i]+'px');
}
function updateForm(){
 const image=$('attach').checked;
 $('pre').hidden=!image;
 $('sharing').textContent='发送至当前学习服务，可能保存在对话里。'+(image?'附上方预览。':'不发送图片。')+($('prior').checked?'附已看步骤。':'');
 $('submit').disabled=preparing||!!waiting;
 $('submit').textContent=waiting?'老师在想…':preparing?'准备中…':'发给老师';
 $('dismiss').textContent=waiting?'取消':'返回';
 for(const id of ['model','question','attach','topic','prior','hint','check','practice','explain'])$(id).disabled=!!waiting;
 for(const id of ['hint','check','practice','explain'])pressed(id,id===goal);
}
for(const id of ['hint','check','explain','practice'])on(id,()=>{goal=id;updateForm()});
for(const id of ['attach','topic','prior'])$(id).onchange=updateForm;
function closePanel(){
 serial++;waiting=0;preparing=false;$('panel').hidden=true;$('question').blur();
 $('preview').width=1;$('preview').height=1;
}
on('dismiss',()=>{if(waiting)send({type:'cancel',id:waiting});closePanel()});
on('model',()=>send({type:'model'}));
function raster(source){
 return new Promise((resolve,reject)=>{
  const image=new Image();image.onload=()=>resolve(image);image.addEventListener('error',reject);image.src=source;
 });
}
function capture(rect){
 const [x,y,w,h]=rect;
 const factor=Math.min(2,1280/Math.max(w,h));
 const ink=document.createElement('canvas');
 ink.width=Math.floor(w*factor);ink.height=Math.floor(h*factor);
 const brush=ink.getContext('2d');
 brush.scale(factor,factor);brush.translate(-x,-y);
 brush.drawImage(canvas,0,0,width,height);
 return {ink,factor,left:dx+(teaching?origin*scale:0),top:dy,scaleAt:scale};
}
async function ask(rect){
 tray(false);stopVoice();
 const run=++serial;
 const [x,y,w,h]=rect||[0,0,width,height];
 if(w<12||h<12){notice('请框选大一点');return}
 preparing=true;$('panel').hidden=false;$('panel').scrollTop=0;$('error').textContent='';
 $('attach').checked=!!rect||lines.length>0||photoVisible();
 $('topic').checked=!rect;$('prior').checked=teaching&&!rect&&diagram;$('priorLabel').hidden=!teaching||!diagram;
 goal=rect?'check':'hint';updateForm();
 const {ink,factor,left,top,scaleAt}=capture([x,y,w,h]);
 const out=$('preview');
 out.width=Math.max(1,Math.floor(w*factor));out.height=Math.max(1,Math.floor(h*factor));
 const c=out.getContext('2d');
 c.fillStyle='white';c.fillRect(0,0,out.width,out.height);
 c.scale(factor,factor);c.translate(-x,-y);
 try{
  if(photoVisible())c.drawImage(photo,dx,dy,500*scale,270*scale);
  if(diagram){
   const copy=fig.cloneNode(true);
   copy.removeAttribute('style');copy.setAttribute('width','500');copy.setAttribute('height','270');
   const svg=new XMLSerializer().serializeToString(copy);
   const layer=await raster('data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg));
   if(run!==serial)return;
   c.drawImage(layer,left,top,500*scaleAt,270*scaleAt);
  }
  c.setTransform(1,0,0,1,0,0);c.drawImage(ink,0,0);
 }catch{
  if(run!==serial)return;
  $('error').textContent='无法生成预览，请重新框选。';$('attach').checked=false;
  out.width=1;
 }finally{if(run===serial){preparing=false;updateForm()}}
}
on('ask',()=>ask());
on('submit',()=>{
 if(waiting||preparing)return;
 const includeTopic=$('topic').checked,ask=$('question').value.trim();
 const context=$('prior').checked?frames.slice(0,step+1).map(f=>f.write+' '+f.caption).join('\n').slice(-1200):'';
 const attach=$('attach').checked;
 if(attach&&$('preview').width<=1){$('error').textContent='请返回画布重新框选';return}
 if(!includeTopic&&!ask&&!attach&&!context){$('error').textContent='请写下问题或附上预览';return}
 const image=attach?$('preview').toDataURL('image/jpeg',.91).split(',')[1]:undefined;
 if(attach&&(!image||image.length>2000000)){$('error').textContent='请缩小选区后再问';return}
 waiting=++serial;$('error').textContent='';updateForm();
 send({type:'ask',id:waiting,question:{goal,ask,image,includeTopic,context}});
});
function receive(e){
 if(typeof e.data!=='string')return;
 let m;try{m=JSON.parse(e.data)}catch{return}
 if(!m||typeof m!=='object')return;
 if(m.type==='muted'){stopVoice();return}
 if(m.type==='modelChanged'){$('error').textContent='已切换模型';return}
 if(m.type==='voiceError'&&m.id===recording){stopVoice();notice(m.message);return}
 if(m.type==='playing'&&m.id===recording&&speaking){frame();return}
 if(m.type==='ended'&&m.id===recording&&speaking){
  if(step+1<frames.length&&!finalAnswer(step+1)){step++;frame();speak()}else stopVoice();
  return;
 }
 if(!waiting||m.id!==waiting)return;
 if(m.type==='failed'){waiting=0;$('error').textContent=m.message;updateForm()}
 if(m.type==='lesson'&&m.frames?.length){
  goalAI=goal;aiFrames=m.frames;$('question').value='';closePanel();
  let edge=500;
  for(const l of lines)for(let i=1;i<l.length;i+=2)edge=Math.max(edge,l[i]/10);
  origin=Math.min(9999200,edge+68);
  switchLesson(true);send({type:'hint'});if(finalAnswer(0))send({type:'answer'});
 }
}
window.addEventListener('message',receive);
document.addEventListener?.('message',receive);
function finalAnswer(index){
 return index===frames.length-1&&(!teaching||goalAI==='explain');
}
const photo=$('photo');
function photoVisible(){return !!config.photo&&!teaching&&!photo.hidden}
if(config.photo){
 const image=new Image();
 image.onload=()=>{
  const c=photo.getContext('2d'),s=Math.min(1500/image.width,810/image.height);
  c.drawImage(image,(1500-s*image.width)/2,(810-s*image.height)/2,s*image.width,s*image.height);
  photo.hidden=false;paint();
 };
 image.src=config.photo;
}
`;
