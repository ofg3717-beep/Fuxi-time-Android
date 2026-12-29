'use strict'
let editing=false,grip=null
const editor=document.querySelector('#editor'),visibleRow=document.querySelector('#visibleRow'),hiddenRow=document.querySelector('#hiddenRow')
function changeDock(next){
 s.dock=next
 if(!next.includes(m)){m=s.mode=next[0];t=s.ts[m];render();tick(true)}
 save();drawDock()
 if(editing)paintEditor()
}
// A WebView can suppress the first compatibility click immediately after a drag.
function directTap(button){
 let start
 button.onpointerdown=e=>{
  start=e.isPrimary&&e.pointerType==='touch'?{x:e.clientX,y:e.clientY,id:e.pointerId}:null
 }
 button.onpointercancel=()=>{start=null}
 button.onpointerup=e=>{
  const down=start;start=null
  if(!down||down.id!==e.pointerId||Math.hypot(e.clientX-down.x,e.clientY-down.y)>9)return
  if(!button.contains(document.elementFromPoint(e.clientX,e.clientY)))return
  e.preventDefault();e.stopPropagation()
  consumedTap={x:e.clientX,y:e.clientY,time:performance.now()}
  button.onclick()
 }
}
function removeMode(id,refresh=()=>{}){
 if(!s.dock.includes(id))return
 if(s.dock.length===1){$('#hint').textContent='至少保留一个入口';return}
 const timer=s.ts[id]
 function remove(){
  changeDock(s.dock.filter(k=>k!==id))
  refresh()
 }
 if(!timer.start){remove();return}
 panel('停止并移除'+names[id]+'？')
 const message=add('p',names[id]+'正在进行。移除入口将停止本次计时'+(id===1||timer.rest?'。':'并保存记录。'))
 message.className='stopMessage'
 const actions=add('div','');actions.className='stopActions'
 actions.append(btn('取消',backPanel),btn('停止并移除',()=>{
  if(actions.inert)return
  actions.inert=true
  storeSession(id,timer,elapsed(timer))
  s.ts[id]=fresh()
  alarm(id)
  remove()
  backPanel()
 }))
 for(const button of actions.children)directTap(button)
}
function manageDock(){
 panel('控制盘管理')
 add('small','至少保留一个入口。长按首页底栏可拖动排序，上滑移除，下滑加回。移除正在计时的入口前会先请你确认。')
 const rows=[]
 function sync(){
  rows.forEach((input,id)=>{
   input.checked=s.dock.includes(id)
   input.disabled=input.checked&&s.dock.length===1
  })
 }
 names.forEach((name,id)=>{
  field(name,s.dock.includes(id),'checkbox')
  const input=art.lastChild.querySelector('input')
  rows.push(input)
  input.onchange=()=>{
   if(input.checked){changeDock([...s.dock,id]);sync()}
   else{sync();removeMode(id,sync)}
  }
 })
 btn('恢复默认布局',()=>{changeDock(defaults.slice());sync()})
 sync()
}
function paintEditor(){
 for(const [row,ids] of [[visibleRow,s.dock],[hiddenRow,defaults.filter(id=>!s.dock.includes(id))]]){
  row.replaceChildren(...ids.map(id=>{
   const button=document.createElement('button')
   button.dataset.id=id
   button.setAttribute('aria-label',(row===visibleRow?'移除':'添加')+names[id])
   const pill=document.createElement('span')
   tabLabel(pill,id,s.bar==='icons'?'icons':'minimal')
   button.append(pill)
   button.onpointerdown=e=>startDrag(e,button,row===hiddenRow)
   button.onclick=e=>{
    if(e.detail===0&&!grip){
     if(row===visibleRow)removeMode(id)
     else changeDock([...s.dock,id])
    }
   }
   return button
  }))
 }
 $('#hint').textContent=hiddenRow.childElementCount?'已隐藏 · 下滑加回':'上滑移除 · 左右拖动排序'
}
function fly(button,from,to,reverse){
 const shift='translate('+(from.left-to.left+(from.width-to.width)/2)+'px,'+(from.top-to.top+(from.height-to.height)/2)+'px) scale('+(from.width/to.width)+',1)'
 const frames=[{transform:shift,opacity:.35},{transform:'none',opacity:1}]
 return button.animate(reverse?frames.reverse():frames,{duration:250,easing:'cubic-bezier(.2,.76,.25,1)'})
}
function enterEditor(){
 editing=true;wake()
 editor.dataset.bar=s.bar
 editor.hidden=false
 document.body.classList.add('editing')
 $('main').inert=$('header').inert=true
 paintEditor()
 if(!reduced.matches){
  sparks(grip?.x??innerWidth/2,grip?.y??innerHeight-50)
  const origins=Array.from(nav.querySelectorAll('button'),b=>b.getBoundingClientRect())
  Array.from(visibleRow.children).forEach((b,i)=>fly(b,origins[i],b.getBoundingClientRect(),false))
 }
}
function leaveEditor(){
 if(!editing||editor.classList.contains('closing')||dialog.open)return
 endGrip()
 editor.classList.add('closing')
 const done=()=>{
  editor.classList.remove('closing');editor.hidden=true
  editing=false
  $('main').inert=$('header').inert=false
  document.body.classList.remove('editing')
  wake()
 }
 if(reduced.matches)return done()
 const origins=Array.from(nav.querySelectorAll('button'),b=>b.getBoundingClientRect())
 const moves=Array.from(visibleRow.children,(b,i)=>fly(b,origins[i],b.getBoundingClientRect(),true))
 Promise.allSettled(moves.map(a=>a.finished)).then(done)
}
function position(x){
 const r=nav.getBoundingClientRect()
 return Math.max(0,Math.min(s.dock.length-1,(x-r.left-6)*s.dock.length/(r.width-12)-.5))
}
function startDrag(e,button,hidden){
 if(!e.isPrimary||e.button!==0||dialog.open||grip||editor.classList.contains('closing'))return
 button.getAnimations().forEach(a=>a.cancel())
 e.preventDefault()
 nav.setPointerCapture(e.pointerId)
 grip={id:e.pointerId,x:e.clientX,y:e.clientY}
 attachDrag(button,hidden)
}
function attachDrag(button,hidden){
 const g=grip
 g.samples=[[performance.now(),g.x,g.y]]
 const rect=button.getBoundingClientRect(),row=visibleRow.getBoundingClientRect()
 Object.assign(g,{button,hidden,mode:+button.dataset.id,from:s.dock.indexOf(+button.dataset.id),row,
  middle:rect.y+rect.height/2,divider:$('#divider').getBoundingClientRect().top})
}
function movePill(e){
 const g=grip,dx=e.clientX-g.x,dy=e.clientY-g.y
 if(!g.moved&&Math.hypot(dx,dy)<7)return
 const time=performance.now()
 g.samples.push([time,e.clientX,e.clientY])
 while(g.samples.length>2&&time-g.samples[0][0]>95)g.samples.shift()
 g.moved=true
 g.button.getAnimations().forEach(a=>a.cancel())
 g.button.classList.add('dragging')
 g.crossed=g.hidden?g.middle+dy>g.divider:g.middle+dy<g.divider
 editor.classList.toggle('crossed',g.crossed)
 g.button.style.transform='translate3d('+dx+'px,'+dy+'px,0) scale(1.07)'
 const count=s.dock.length
 const u=(e.clientX-g.row.left)/g.row.width
 g.to=Math.max(0,Math.min(count-(g.hidden?0:1),g.hidden?Math.round(u*count):Math.floor(u*count)))
 for(const [i,b] of Array.from(visibleRow.children).entries()){
  if(g.button===b)continue
  let offset=0
  if(!g.hidden&&!g.crossed)offset=i>g.from&&i<=g.to?-1:i<g.from&&i>=g.to?1:0
  if(g.hidden&&g.crossed)offset=(i<g.to?-1:1)*.12
  b.style.transform='translateX('+offset*100+'%)'
 }
}
function endGrip(commit=false){
 if(!grip)return
 const g=grip;grip=null;clearTimeout(g.timer)
 nav.classList.remove('tracking')
 lens.style.transition=''
 if(g.button){
  const origin=g.button.getBoundingClientRect()
  const [at,x,y]=g.samples[0], [last,endX,endY]=g.samples.at(-1)
  const dt=Math.max(18,last-at)
  const vx=(endX-x)/dt,vy=(endY-y)/dt
  editor.classList.remove('crossed')
  g.button.classList.remove('dragging')
  for(const b of editor.querySelectorAll('[data-id]'))b.style.transform=''
  if(commit&&g.moved){
   if(!g.hidden&&(g.crossed||(vy<-.85&&endY-g.y<-20))){
    removeMode(g.mode,()=>land(g.mode,origin,vx,vy))
   }
   else if((g.hidden===g.crossed)&&g.to!==g.from){
    const next=s.dock.filter(id=>id!==g.mode)
    next.splice(g.to,0,g.mode);changeDock(next);land(g.mode,origin,vx,vy)
   }
  }
 }else if(commit)go(s.dock[g.to])
 else selectTab()
 wake()
}
function bindEditor(){
 $('#done').onclick=leaveEditor
 directTap($('#done'))
 editor.onclick=e=>{if(e.target===editor)leaveEditor()}
 nav.oncontextmenu=editor.oncontextmenu=e=>e.preventDefault()
 nav.onpointerdown=e=>{
  if(editing||!e.isPrimary||e.button!==0||grip)return
  nav.setPointerCapture(e.pointerId)
  const from=Math.round(position(e.clientX))
  const g=grip={from,to:from,x:e.clientX,y:e.clientY,id:e.pointerId}
  g.timer=setTimeout(()=>{
   if(grip!==g||dialog.open)return
   enterEditor()
   attachDrag(visibleRow.children[from],false)
  },450)
 }
 nav.onpointermove=e=>{
  const g=grip
  if(!g||g.id!==e.pointerId)return
  if(g.button)return movePill(e)
  if(Math.hypot(e.clientX-g.x,e.clientY-g.y)<8&&!g.sliding)return
  clearTimeout(g.timer);g.sliding=true
  const pos=position(e.clientX)
  g.to=Math.round(pos)
  if(s.bar==='glass'){
   // Stay within the capsule at either end. The active tab follows the
   // finger without rescaling text, sampling extra filters or a JS frame loop.
   nav.classList.add('tracking')
   const edge=Math.min(1,pos*2,(s.dock.length-1-pos)*2)
   const stretch=reduced.matches?1:1+.095*edge
   lens.style.transition=reduced.matches?'none':'transform 68ms linear'
   lens.style.transform='translate3d('+100*pos+'%,0,0) scale('+stretch+','+(reduced.matches?1:1.025)+')'
  }else{
   lens.style.transition='transform .09s'
   lens.style.transform='translateX('+100*pos+'%) scale(1.1,1.06)'
  }
 }
 nav.onpointerup=e=>{
  if(grip?.id!==e.pointerId)return
  if(grip.button)movePill(e)
  else if(grip.sliding)grip.to=Math.round(position(e.clientX))
  endGrip(true)
 }
 nav.onpointercancel=nav.onlostpointercapture=e=>{if(grip?.id===e.pointerId)endGrip()}
 for(const event of ['blur','resize','pagehide'])window.addEventListener(event,()=>endGrip())
 window.addEventListener('keydown',e=>{if(e.key==='Escape'&&editing&&!dialog.open)leaveEditor()})
}

function sparks(x,y){
 for(let i=0;i<16;i++){
  const p=document.createElement('i'),angle=i*Math.PI/8+Math.random()*.18
  const d=30+Math.random()*48,size=2+Math.random()*3
  p.className='spark'
  Object.assign(p.style,{left:x+'px',top:y+'px',width:size+'px',height:size+'px'})
  editor.append(p)
  const frames=[0,.28,.65,1].map(t=>({
   opacity:(1-t)*.88,transform:'translate('+(Math.cos(angle)*d*t)+'px,'+((Math.sin(angle)-.8)*d*t+35*t*t)+'px) scale('+(1-t*.85)+')'
  }))
  p.animate(frames,{duration:360+Math.random()*120,easing:'ease-out'}).finished.then(()=>p.remove(),()=>p.remove())
 }
}
// Sample in CSS pixels at 120 Hz, then hand the entire trajectory to the compositor.
function land(id,origin,vx,vy){
 if(reduced.matches||!editing)return
 const button=editor.querySelector('[data-id="'+id+'"]')
 if(!button)return
 const r=button.getBoundingClientRect(),tx=r.left+r.width/2,ty=r.top+r.height/2
 const clamp=(n,b)=>Math.max(-b,Math.min(b,n))
 let x=origin.left+origin.width/2,y=origin.top+origin.height/2
 const launch=vy<-.9&&button.parentNode===hiddenRow
 const far=y<ty-68
 const dt=1/120,frames=[],w=r.width/2,h=r.height/2
 let spin=0,squash=0
 vx=clamp(vx*940,innerWidth*3)
 vy=launch?clamp(vy*1170,innerHeight*5):clamp(vy*550,500)
 const turn=(vx<0?-1:1)*(launch?2.3:1.1)
 let free=launch||far
 for(let i=0;i<86;i++){
  const time=i*dt
  const stretch=1+squash+.07*Math.exp(-time*13)
  frames.push({transform:`translate3d(${x-tx}px,${y-ty}px,0) rotate(${spin}rad) scale(${stretch*origin.width/r.width*Math.exp(-time*15)+stretch*(1-Math.exp(-time*15))},${1/stretch})`})
  squash*=.79
  if(free){
   vy+=innerHeight*12*dt
   spin+=turn*dt
   if(time>.30||(time>.065&&vy>0&&y>=ty-65))free=false
  }else{
   vx+=((tx-x)*740-35*vx)*dt
   vy+=((ty-y)*740-35*vy)*dt
   spin*=.86
   if(Math.hypot(x-tx,y-ty)<.4&&Math.hypot(vx,vy)<24&&Math.abs(spin)<.01)break
  }
  x+=vx*dt;y+=vy*dt
  if(x<w||x>innerWidth-w){x=Math.min(innerWidth-w,Math.max(w,x));vx*=-.59;squash=-.12}
  if(y<h||y>innerHeight-h){y=Math.min(innerHeight-h,Math.max(h,y));vy*=-.52;squash=.15}
 }
 frames.push({transform:'translate3d(0,0,0) rotate(0rad) scale(1,1)'})
 button.classList.add('airborne')
 const flight=button.animate(frames,{duration:(frames.length-1)*dt*1000})
 flight.onfinish=flight.oncancel=()=>button.classList.remove('airborne')
}
