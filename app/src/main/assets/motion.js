'use strict'
const reduced=matchMedia('(prefers-reduced-motion: reduce)')
let anchor,opening,closing,lastTrigger
document.addEventListener("pointerdown",e=>{if(!e.target.closest("dialog")){const trigger=e.target.closest('button')||e.target.closest('#cards');lastTrigger={rect:trigger?.getBoundingClientRect()??{left:e.clientX-18,top:e.clientY-18,width:36,height:36},at:performance.now()}}},true)
const stack=[]
let replacing=false
const panelBody=document.querySelector('#panelBody'),surface=document.querySelector('#surface')
const sheetWindow=document.querySelector('#sheetWindow')
const largeWindow=()=>Math.min(innerWidth,innerHeight)>=540
let transitionId=0,sheetTimeout,contentTimeout
function stopSheet(){
 clearTimeout(sheetTimeout)
 for(const a of [opening,closing]){
  if(!a)continue
  a.oncancel=a.onfinish=null
  a.cancel()
 }
 opening=closing=null
 dialog.classList.remove('leaving')
}
function stopContent(){
 clearTimeout(contentTimeout)
 for(const el of [surface,panelBody,art])el.getAnimations?.().forEach(a=>a.cancel())
 previousY=null;pull=0;art.style.transform=''
}
function finishClose(){
 stopSheet();stopContent()
 stack.length=0;replacing=false
 document.body.classList.remove('present')
 if(dialog.open)dialog.close()
 WeatherEffects.panel(false)
}
function settleSheet(){
 if(!dialog.open)return
 transitionId++
 if(closing)return finishClose()
 stopSheet();stopContent()
}
// Android can resize the WebView between loading motion.js and app.js.
// Wait for the dialog and article bindings in app.js before handling events.
document.addEventListener('DOMContentLoaded',()=>{
 window.addEventListener('resize',settleSheet)
 document.addEventListener('visibilitychange',settleSheet)
 reduced.addEventListener?.('change',settleSheet)
},{once:true})

function morph(old,back){
 const id=++transitionId
 stopSheet();stopContent()
 if(reduced.matches)return
 // Measure once after the menu builder has populated the new content.
 queueMicrotask(()=>{
  if(closing||!dialog.open||id!==transitionId)return
  if(!surface.animate||!panelBody.animate)return
  const ratio=Math.min(3,Math.max(.32,old/Math.max(1,sheetWindow.offsetHeight)))
  const easing='cubic-bezier(.26,.32,.18,1)'
  try{
   contentTimeout=setTimeout(stopContent,500)
   surface.animate([{transform:'scaleY('+ratio+')'},{transform:'none'}],{duration:284,easing})
   panelBody.animate([{opacity:0,transform:'translate3d('+(back?-34:34)+'px,0,0) scale(.94)'},{opacity:1,transform:'none'}],
    {duration:largeWindow()?190:245,delay:20,fill:'backwards',easing})
  }catch{stopContent()}
 })
}
function returnToList(title){
 while(stack.length){
  if(stack.pop().title===title)break
 }
 replacing=true
}
function backPanel(){
 if(closing)return
 if(!stack.length)return dismissPanel()
 const last=stack.pop(),old=surface.getBoundingClientRect().height
 $('h2').textContent=last.title
 art.replaceChildren(...last.nodes)
 panelBody.scrollTop=last.scroll
 if(document.querySelector('#sound'))M?.audioState()
 morph(old,true)
}
let previousY=null,pull=0,bounce
function releaseEdge(){
 previousY=null;pull=0
 if(!art.style.transform)return
 const from=art.style.transform;art.style.transform=''
 bounce=art.animate([{transform:from},{transform:'none'}],{duration:380,easing:'cubic-bezier(.2,1.42,.35,1)'})
}
panelBody.addEventListener('touchstart',e=>{
 if(reduced.matches||e.touches.length!==1||e.target.closest('.dial,input:not([type=checkbox]),textarea'))return
 bounce?.cancel()
 previousY=e.touches[0].clientY;pull=0
},{passive:true})
panelBody.addEventListener('touchmove',e=>{
 if(previousY==null||e.touches.length!==1)return
 const y=e.touches[0].clientY,delta=y-previousY
 previousY=y
 const atTop=panelBody.scrollTop<=1
 const atEnd=panelBody.scrollTop+panelBody.clientHeight>=panelBody.scrollHeight-1
 if((delta>0&&atTop)||(delta<0&&atEnd))pull+=delta
 else pull=0
 const f=1-Math.exp(-Math.abs(pull)/125)
 art.style.transformOrigin=pull<0?'bottom':'top'
 art.style.transform=pull?'translateY('+Math.sign(pull)*f*9+'px) scaleY('+(1+f*.07)+')':''
},{passive:true})
for(const event of ['touchend','touchcancel'])panelBody.addEventListener(event,releaseEdge)
function sheet(internal){
 if(internal)return
 let el=document.activeElement
 let r=lastTrigger&&performance.now()-lastTrigger.at<650?lastTrigger.rect:el?.closest('button')?.getBoundingClientRect()
 anchor=r?[(r.left+r.width/2)/innerWidth,(r.top+r.height/2)/innerHeight,Math.max(24,r.width),Math.max(24,r.height)]:[.5,.5,44,44]
}
// Keep the native top-layer dialog untransformed. Animate only its inner
// sheet so an interrupted animation cannot strand a clipped modal backdrop.
function sheetFrames(){
 const [ax,ay,aw,ah]=anchor||[.5,.5,44,44]
 const r=dialog.getBoundingClientRect()
 if(!r.width||!r.height)return null
 const dx=ax*innerWidth-r.left-r.width/2,dy=ay*innerHeight-r.top-r.height/2
 if(![dx,dy,aw,ah].every(Number.isFinite))return null
 const tablet=largeWindow()
 const sx=Math.min(.7,Math.max(tablet?.21:.09,aw/r.width))
 const sy=Math.min(.7,Math.max(tablet?.17:.07,ah/r.height))
 const steps=tablet?4:12
 return Array.from({length:steps+1},(_,i)=>{
  const t=i/steps,k=1-t,bend=Math.sin(t*Math.PI)
  const x=dx*k*(1+.25*t),y=dy*k*(1-.15*t)
  const width=sx+(1-sx)*t-.049*bend,height=sy+(1-sy)*t+.041*bend
  const frame={transform:'translate3d('+x+'px,'+y+'px,0) scale('+width+','+height+')',
   opacity:.38+.62*Math.min(1,t*2.6)}
  // Phone-only side curvature. Large windows stick to compositor transforms.
  if(!tablet){
   const left=[],right=[]
   for(let j=0;j<=8;j++){
    const v=j/8,near=dy<0?1-v:v
    const inset=30*bend*near*near*(3-2*near),shift=inset*Math.sign(dx)*.62
    left.push((inset+shift)+'% '+v*100+'%')
    right.unshift((100-inset+shift)+'% '+v*100+'%')
   }
   frame.clipPath='polygon('+left.concat(right).join(',')+')'
  }
  return frame
 })
}
function openPanel(title){
 const internal=dialog.open&&!closing
 if(closing){stopSheet();stopContent();stack.length=0;replacing=false}
 const old=surface.getBoundingClientRect().height
 if(internal&&(title!=='学习记录'||$('h2').textContent!==title)&&!replacing)
  stack.push({title:$('h2').textContent,nodes:[...art.childNodes],scroll:panelBody.scrollTop})
 replacing=false;sheet(internal)
 $('h2').textContent=title;art.replaceChildren();panelBody.scrollTop=0
 if(internal)return morph(old,false)
 stopSheet();stopContent()
 if(!dialog.open)dialog.showModal()
 wake();document.body.classList.add('present')
 WeatherEffects.panel(true)
 const id=++transitionId
 if(reduced.matches||!sheetWindow.animate)return
 queueMicrotask(()=>{
  if(id!==transitionId||closing||!dialog.open)return
  try{
   const frames=sheetFrames()
   if(!frames)return
   const duration=largeWindow()?315:420
   opening=sheetWindow.animate(frames,{duration,easing:'cubic-bezier(.28,.19,.2,1)'})
   // Rendering may stall on a busy WebView. The resting DOM is always visible.
   sheetTimeout=setTimeout(()=>{if(id===transitionId&&opening)stopSheet()},duration+380)
  }catch{stopSheet()}
 })
}
function dismissPanel(){
 if(!dialog.open||closing)return
 const id=++transitionId
 stack.length=0
 if(reduced.matches||!sheetWindow.animate)return finishClose()
 try{
  const current=opening&&opening.playState==='running'?getComputedStyle(sheetWindow):null
  const at=current?{opacity:current.opacity,transform:current.transform,clipPath:current.clipPath}:null
  stopSheet();stopContent()
  const frames=sheetFrames()?.reverse()
  if(!frames)return finishClose()
  if(at){
   frames.splice(0,frames.length-1,at)
  }
  dialog.classList.add('leaving')
  const duration=at?170:largeWindow()?215:248
  closing=sheetWindow.animate(frames,{duration,easing:'cubic-bezier(.46,.05,.4,1)'})
  const done=()=>{if(id===transitionId)finishClose()}
  closing.onfinish=closing.oncancel=done
  sheetTimeout=setTimeout(done,duration+220)
 }catch{finishClose()}
}
// Keep the outgoing dial alive so half-turned cards and lit pixels never reset.
const emptyPage=document.querySelector('main').cloneNode(true)
function swapPage(from,to){
 if(from===to||reduced.matches||dialog.open)return
 const out=$('main'),next=emptyPage.cloneNode(true)
 const dir=s.dock.indexOf(to)>s.dock.indexOf(from)?1:-1
 next.style.transform=out.style.transform
 for(const id of ['title','status','cards']){
  next.querySelector('#'+id).onclick=out.querySelector('#'+id).onclick
 }
 out.querySelectorAll('[id]').forEach(x=>{x.classList.add('ghost-'+x.id);x.removeAttribute('id')})
 out.inert=true;out.classList.add('ghost');out.setAttribute('aria-hidden','true')
 out.before(next)
 cards=next.querySelector('#cards')
 // Translate independently of the burn-in protection transform. An interrupted
 // transition starts from the actual current position, never full opacity.
 out.getAnimations().forEach(a=>a.pause())
 const exit=out.animate([{offset:1,opacity:0,translate:(-dir*6)+'% 0'}],
  {duration:185,easing:'cubic-bezier(.32,0,.62,1)',fill:'forwards'})
 exit.onfinish=exit.oncancel=()=>out.remove()
 next.animate([{opacity:0,translate:(dir*7)+'% 0'},{opacity:1,translate:'0% 0'}],
  {duration:285,easing:'cubic-bezier(.22,.64,.3,1)'})
}

