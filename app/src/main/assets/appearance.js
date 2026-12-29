'use strict'
const styles={
 face:{classic:'经典翻页',mechanical:'机械翻页',bare:'无边界翻页',swiss:'瑞士极简',thin:'超细数字',matrix:'圆点矩阵',pixel:'像素方阵',split:'分体翻页'},
 bar:{glass:'液态玻璃',minimal:'极简悬浮',capsule:'黑白胶囊',line:'细线导航',icons:'图标导航'},
 effect:{flip:'翻页',slide:'滑动',fade:'淡入淡出',none:'无动画'}
}
const sections={face:'时钟表盘',bar:'导航栏',effect:'动画效果'}
function initStyle(){
 for(const key of Object.keys(styles)){
  if(!Object.hasOwn(styles[key],s[key]))s[key]=key==='face'&&s.dot?'matrix':Object.keys(styles[key])[0]
 }
 delete s.dot
}
const paths=[
 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 6v6l4 2',
 'M5 3h14M5 21h14M7 3c0 6 2 7 5 9-3 2-5 3-5 9M17 3c0 6-2 7-5 9 3 2 5 3 5 9',
 'M12 7C-1 2 0 22 12 21 24 22 25 2 12 7ZM12 7Q11 3 7 3M12 7l1-5M12 7q3-4 6-4',
 'M20 13.5a8 8 0 1 1-16 0 8 8 0 1 1 16 0M10 2h4M12 2v3M18 7l2-2M12 13.5V9',
 'M11 21H5a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h12a1 1 0 0 1 1 1v5M8 8h6M8 12h4M13 21l1-4 6-6 2 2-6 7z'
]
function tabLabel(button,id,bar){
 button.setAttribute('aria-label',names[id])
 if(bar==='icons')button.innerHTML='<svg viewBox="0 0 24 24" width="22" height="22" stroke="currentColor" fill="none" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round"><path d="'+paths[id]+'"/></svg>'
 else button.textContent=names[id]
}
// Round LEDs use eight columns and nine rows per digit, with two-dot stems.
const lights=[
 [60,102,195,195,195,195,195,102,60],
 [24,56,120,24,24,24,24,24,126],
 [60,102,195,3,14,56,112,224,255],
 [126,195,3,6,28,6,3,195,126],
 [6,14,30,54,102,198,255,6,6],
 [255,192,192,252,6,3,3,198,124],
 [30,60,96,192,252,198,195,102,60],
 [255,195,6,12,24,48,48,48,48],
 [60,102,195,102,60,102,195,102,60],
 [60,102,195,195,103,63,3,6,124]
]
const pixels=[[14,17,17,17,17,17,14],[4,12,4,4,4,4,14],[14,17,1,2,4,8,31],[30,1,1,14,1,1,30],[2,6,10,18,31,2,2],[31,16,16,30,1,1,30],[14,16,16,30,17,17,14],[31,1,2,4,8,8,8],[14,17,17,14,17,17,14],[14,17,17,15,1,1,14]]
function drawGrid(canvas,v,round){
 const cols=round?8:5,rows=round?9:7,step=round?28:24
 const width=((cols+1)*v.length-1)*step
 if(canvas.width!==width){canvas.width=width;canvas.height=rows*step}
 const ctx=canvas.getContext('2d')
 ctx.clearRect(0,0,width,canvas.height)
 for(let i=0;i<v.length;i++){
  const pattern=(round?lights:pixels)[v[i]]
  for(let y=0;y<rows;y++)for(let x=0;x<cols;x++){
   const on=pattern[y]&(1<<(cols-1-x)),left=(i*(cols+1)+x)*step
   ctx.fillStyle=on?(s.light?'#121212':'#fafafa'):(s.light?'#d9dadd':'#282b30')
   if(round){
    ctx.beginPath();ctx.arc(left+14,y*step+14,9.9,0,Math.PI*2);ctx.fill()
   }else if(on)ctx.fillRect(left,y*step,step,step)
  }
 }
}
// A monoline face with consistent strokes even on devices without thin fonts.
const strokes=[
 'M30 3C-4 3-4 97 30 97S64 3 30 3Z',
 'M9 24L34 4V97',
 'M5 25C9-7 58-3 54 27Q53 41 37 57L5 96H56',
 'M6 5H53L24 45C72 36 62 100 27 97Q9 96 4 80',
 'M44 97V4L2 71H57',
 'M54 4H12L7 46C26 29 57 39 55 67S12 110 4 79',
 'M48 4C32 17 7 43 5 66C1 105 55 109 55 69C55 36 9 35 5 66',
 'M3 5H56L18 97',
 'M30 47C-2 47-1 3 30 3S62 47 30 47C-5 47-5 97 30 97S65 47 30 47',
 'M12 96C28 83 53 57 55 34C59-5 5-9 5 31C5 64 51 65 55 34'
]
// Fit actual glyph ink rather than Android's text line box. Shared metrics
// keep all digits on the same baseline and at the same scale across ticks.
const digitMetrics=new Map()
function drawNumbers(layer,value,face){
 const font=face==='swiss'?'500 256px system-ui, sans-serif':'900 256px Arial, sans-serif'
 const canvas=layer.firstChild||layer.appendChild(document.createElement('canvas'))
 const w=270,h=460
 if(canvas.width!==w*value.length){canvas.width=w*value.length;canvas.height=h}
 const ctx=canvas.getContext('2d')
 ctx.font=font
 if(!digitMetrics.has(font)){
  const glyphs=Array.from('0123456789',n=>ctx.measureText(n))
  const width=Math.max(...glyphs.map(g=>g.actualBoundingBoxLeft+g.actualBoundingBoxRight))
  const ascent=Math.max(...glyphs.map(g=>g.actualBoundingBoxAscent))
  const descent=Math.max(...glyphs.map(g=>g.actualBoundingBoxDescent))
  digitMetrics.set(font,{glyphs,width,ascent,descent})
 }
 const {glyphs,width,ascent,descent}=digitMetrics.get(font)
 const height=ascent+descent
 const sy=h*(face==='swiss' ? .72 : .80)/height
 const sx=Math.min(w*(face==='split' ? .78 : face==='mechanical' ? .80 : .84)/width,sy)
 ctx.clearRect(0,0,canvas.width,h)
 ctx.fillStyle=s.light?'#111':'#fafafa'
 for(let i=0;i<value.length;i++){
  const g=glyphs[value[i]]
  const center=(g.actualBoundingBoxRight-g.actualBoundingBoxLeft)/2
  ctx.setTransform(sx,0,0,sy,w*(i+.5)-sx*center,(h+sy*(ascent-descent))/2)
  ctx.fillText(value[i],0,0)
 }
 ctx.resetTransform()
}
function paintLayer(layer,v,face){
 if(face==='thin'){
  layer.innerHTML='<svg viewBox="0 0 '+(v.length*72-12)+' 100" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">'+Array.from(v,(n,i)=>'<path transform="translate('+72*i+' 0)" d="'+strokes[n]+'"/>').join('')+'</svg>'
  return
 }
 if(face==='matrix'||face==='pixel'){
  if(!layer.firstChild)layer.append(document.createElement('canvas'))
  drawGrid(layer.firstChild,v,face==='matrix')
 }else drawNumbers(layer,v,face)
}
// A stable full-size face stays behind the hinge. The two leaves use the
// exact same source pixels as their corresponding stationary halves.
function animateValue(plate,v,face,effect){
 const prev=plate.dataset.value
 if(prev===v)return
 plate.dataset.value=v
 plate.setAttribute('aria-label',v)
 let base=plate.firstChild
 if(!base){base=document.createElement('div');base.className='digit';plate.append(base)}
 for(const a of plate.getAnimations({subtree:true}))a.cancel()
 while(plate.childElementCount>1)plate.lastChild.remove()
 if(!prev||effect==='none'||reduced.matches||document.hidden){
  paintLayer(base,v,face);return
 }
 function copy(){
  const layer=base.cloneNode(true)
  if(base.firstChild.tagName==='CANVAS')layer.firstChild.getContext('2d').drawImage(base.firstChild,0,0)
  plate.append(layer)
  return layer
 }
 const old=copy()
 if(effect!=='flip'){
  paintLayer(base,v,face)
  const timing={duration:260,easing:'cubic-bezier(.25,.7,.3,1)'}
  const slide=effect==='slide'
  old.animate([{opacity:1},{opacity:0,transform:slide?'translateY(-90%)':'none'}],timing).onfinish=()=>old.remove()
  base.animate([{opacity:0,transform:slide?'translateY(90%)':'none'},{opacity:1,transform:'none'}],timing)
  return
 }
 const upper=copy()
 paintLayer(base,v,face)
 const lower=copy()
 // Keep a stationary tens digit still when only the units change.
 const left=prev[0]===v[0]&&v.length===2?'50%':'0'
 const right=prev[1]===v[1]&&v.length===2?'50%':'0'
 for(const layer of [old,upper,lower]){
  layer.classList.add('flap')
  layer.style.clipPath=layer===upper?'inset(0 '+right+' 50% '+left+')':'inset(50% '+right+' 0 '+left+')'
 }
 const duration=face==='mechanical'?386:346
 const timing={duration,fill:'both'}
 const frame=(angle,offset,easing='linear')=>({transform:'rotateX('+angle+'deg)',offset,easing})
 upper.animate([frame(0,0,'cubic-bezier(.42,.03,.82,.48)'),frame(-90,.44),frame(-90,1)],timing)
 const fall=lower.animate([frame(90,0),frame(90,.44,'cubic-bezier(.18,.58,.31,1)'),
  frame(0,.83,'ease-out'),frame(8,.9,'ease-in'),frame(0,1)],timing)
 for(const leaf of [upper,lower]){
  const shadow=document.createElement('i')
  leaf.append(shadow)
  shadow.animate(leaf===upper?[{opacity:0},{opacity:.36,offset:.44},{opacity:.36}]:
   [{opacity:.36},{opacity:.36,offset:.44},{opacity:0,offset:.83},{opacity:.035,offset:.9},{opacity:0}],timing)
 }
 fall.onfinish=()=>{old.remove();upper.remove();lower.remove()}
}
function dialView(root,values,face,effect,watch=false){
 const layout=face+':'+values.map(x=>x.length).join(',')+':'+watch
 if(root.dataset.layout!==layout){
  root.replaceChildren()
  root.dataset.layout=layout
  root.dataset.face=face
  root.classList.toggle('two',values.length===2)
  root.classList.toggle('dot',face==='matrix')
  root.classList.toggle('watch',watch)
  for(const v of values){
   const tile=document.createElement('div');tile.className='tile'
   for(let i=0;i<(face==='split'?v.length:1);i++){
    const plate=document.createElement('div');plate.className='plate'
    tile.append(plate)
   }
   root.append(tile)
  }
 }
 values.forEach((v,i)=>{
  const tile=root.children[i]
  if(tile.dataset.v===v)return
  tile.dataset.v=v
  if(face==='split')Array.from(v).forEach((digit,j)=>animateValue(tile.children[j],digit,face,effect))
  else animateValue(tile.firstChild,v,face,effect)
 })
}
function personalize(){
 panel('个性化')
 for(const [key,title] of Object.entries(sections)){
  const row=btn(title,()=>chooseStyle(key,caption))
  const caption=document.createElement('small')
  caption.textContent=styles[key][s[key]]+'  ›'
  row.append(caption)
 }
}
function chooseStyle(key,caption){
 panel(sections[key])
 const grid=add('div','');grid.className='choices '+key
 const samples=[]
 for(const [id,title] of Object.entries(styles[key])){
  const option=document.createElement('button')
  option.setAttribute('aria-pressed',s[key]===id)
  option.setAttribute('aria-label',title)
  const sample=document.createElement('div')
  sample.setAttribute('aria-hidden','true')
  option.append(sample,document.createTextNode(title));grid.append(option)
  if(key==='bar'){
   sample.className='barDemo';sample.dataset.bar=id
   for(let i=0;i<5;i++){
    const tab=document.createElement('span')
    tabLabel(tab,i,id);tab.classList.toggle('on',i===2);sample.append(tab)
   }
  }else{
   sample.className='dialDemo'
   const face=key==='face'?id:s.face
   dialView(sample,key==='face'?['12','58']:['08'],face,'none')
   if(key==='effect')samples.push([sample,id])
  }
  option.onclick=()=>{
   s[key]=id;save()
   for(const b of grid.children)b.setAttribute('aria-pressed',b===option)
   caption.textContent=title+'  ›'
   if(key==='bar')drawDock()
   else tick(true)
  }
 }
 if(samples.length&&!reduced.matches){
  let n=8
  const loop=setInterval(()=>{
   if(!grid.isConnected||!dialog.open){clearInterval(loop);return}
   n=n===9?7:n+1
   for(const [sample,id] of samples)dialView(sample,[pad(n)],s.face,id)
  },1000)
 }
}
