'use strict'
const reduced=matchMedia('(prefers-reduced-motion: reduce)')
let anchor,opening,closing
const stack=[]
let replacing=false
const panelBody=document.querySelector('#panelBody'),surface=document.querySelector('#surface')
let transitionId=0
function morph(old,back){
 const id=++transitionId
 opening?.cancel()
 for(const el of [surface,panelBody,art])el.getAnimations().forEach(a=>a.cancel())
 if(reduced.matches)return
 // Measure once after the menu builder has populated the new content.
 queueMicrotask(()=>{
  if(closing||!dialog.open||id!==transitionId)return
  const ratio=old/Math.max(1,dialog.offsetHeight)
  const easing='cubic-bezier(.2,.76,.23,1)'
  surface.animate([{transform:'scaleY('+ratio+')'},{transform:'none'}],{duration:245,easing})
  panelBody.animate([{opacity:0,transform:'translate3d('+(back?-12:12)+'px,0,0) scale(.985)'},{opacity:1,transform:'none'}],
   {duration:195,delay:50,fill:'backwards',easing})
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
 let r=el?.closest('button')?.getBoundingClientRect()
 anchor=r?[(r.left+r.width/2)/innerWidth,(r.top+r.height/2)/innerHeight]:[.5,.5]
}
function origin(){
 const a=anchor||[.5,.5]
 return 'translate('+((a[0]-.5)*innerWidth*.42)+'px,'+((a[1]-.5)*innerHeight*.42)+'px) scale(.78)'
}
function openPanel(title){
 const internal=dialog.open
 if(closing){closing.cancel();closing=null;dialog.classList.remove("leaving");document.body.classList.add("present")}
 const old=surface.getBoundingClientRect().height
 if(internal&&(title!=="学习记录"||$("h2").textContent!==title)&&!replacing)stack.push({title:$('h2').textContent,nodes:[...art.childNodes],scroll:panelBody.scrollTop})
 replacing=false;sheet(internal)
 $('h2').textContent=title;art.replaceChildren();panelBody.scrollTop=0
 if(internal)return morph(old,false)
 dialog.showModal();wake()
 document.body.classList.add('present')
 if(!reduced.matches)opening=dialog.animate([
 {transform:origin(),opacity:0},
 {transform:'none',opacity:1}
 ],{duration:265,easing:'cubic-bezier(.18,.75,.24,1)'})
}
function dismissPanel(){
 if(!dialog.open||closing)return
 stack.length=0;transitionId++
 document.body.classList.remove('present')
 if(reduced.matches){dialog.close();return}
 let current=getComputedStyle(dialog).transform
 opening?.cancel()
 dialog.classList.add('leaving')
 closing=dialog.animate([{transform:current,opacity:1},{transform:origin(),opacity:0}],
 {duration:185,easing:'cubic-bezier(.38,.04,.45,1)'})
 closing.onfinish=()=>{closing=null;dialog.classList.remove('leaving');dialog.close()}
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
