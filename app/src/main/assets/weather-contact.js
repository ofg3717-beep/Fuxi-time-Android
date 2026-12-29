'use strict'
// Local masks are independent of screen position. Only changed plates need rasterizing.
const WeatherContact=(()=>{
 const scratch=document.createElement('canvas'),pen=scratch.getContext('2d',{willReadFrequently:true})
 const masks=new Map()
 let plates=[],root
 function mask(face,value,source){
  const key=face+':'+value
  if(masks.has(key))return masks.get(key)
  const thin=face==='thin',matrix=face==='matrix'
  const width=thin?72*value.length-12:source.width,height=thin?100:source.height
  const scale=thin?2:Math.min(1,220/height)
  const cols=scratch.width=Math.round(width*scale),rows=scratch.height=Math.round(height*scale)
  pen.scale(cols/width,rows/height)
  if(thin){
   pen.lineWidth=2.4;pen.lineCap=pen.lineJoin='round'
   for(const n of value){pen.stroke(new Path2D(strokes[n]));pen.translate(72,0)}
  }else if(matrix){
   for(let i=0;i<value.length;i++)lights[value[i]].forEach((bits,y)=>{
    for(let x=0;x<8;x++)if(bits&(128>>x)){
     pen.beginPath();pen.arc((9*i+x)*28+14,y*28+14,9.9,0,2*Math.PI);pen.fill()
    }
   })
  }else pen.drawImage(source,0,0)
  const rgba=pen.getImageData(0,0,cols,rows).data,ink=new Uint8Array(cols*rows)
  for(let i=0;i<ink.length;i++)ink[i]=rgba[4*i+3]>70?1:0
  if(masks.size>=128)masks.delete(masks.keys().next().value)
  const result={ink,cols,rows,width,height}
  masks.set(key,result);return result
 }
 function sync(){
  if(root!==cards||!plates[0]?.el.isConnected||!cards.contains(plates[0].el)){
   root=cards;plates=Array.from(cards.querySelectorAll('.plate'),el=>({el}))
  }
  for(const p of plates){
   const el=p.el,source=el.firstChild.firstChild,face=root.dataset.face,value=el.dataset.value
   if(p.source!==source||p.value!==value){
    p.source=source;p.value=value;p.mask=mask(face,value,source)
    const style=getComputedStyle(source)
    p.padX=parseFloat(style.paddingLeft)||0;p.padY=parseFloat(style.paddingTop)||0
   }
   const r=source.getBoundingClientRect(),a=p.mask
   const k=Math.min((r.width-2*p.padX)/a.width,(r.height-2*p.padY)/a.height)
   p.w=a.width*k;p.h=a.height*k;p.x=r.left+(r.width-p.w)/2;p.y=r.top+(r.height-p.h)/2
  }
 }
 function inside(p,x,y){
  if(!p||x<p.x||y<p.y||x>=p.x+p.w||y>=p.y+p.h)return false
  const a=p.mask
  return !!a.ink[Math.floor((y-p.y)*a.rows/p.h)*a.cols+Math.floor((x-p.x)*a.cols/p.w)]
 }
 // Sweep the segment instead of sampling just the final position of a fast drop.
 function probe(x,y,u,v){
  const dx=u-x,dy=v-y
  for(const p of plates){
   if(Math.max(y,v)<p.y||Math.min(y,v)>p.y+p.h||Math.max(x,u)<p.x||Math.min(x,u)>p.x+p.w)continue
   const count=Math.ceil(Math.max(Math.abs(dx),Math.abs(dy))*1.6)
   let was=inside(p,x,y)
   for(let i=1;i<=count;i++){
    const px=x+dx*i/count,py=y+dy*i/count,on=inside(p,px,py)
    if(on&&!was){
     let nx=0,ny=0
     for(let d=-2;d<=2;d++){
      nx+=inside(p,px-2,py+d)-inside(p,px+2,py+d)
      ny+=inside(p,px+d,py-2)-inside(p,px+d,py+2)
     }
     return {x:px,y:py,nx:nx/(Math.hypot(nx,ny)||1),p}
    }
    was=on
   }
  }
  return null
 }
 const drops=Array.from({length:220},()=>({life:0})),caps=Array.from({length:320},()=>({life:0}))
 let cursor=0,capCursor=0
 const water=new GlassWater()
 function impact(hit,size,snow,front=false){
  const {x,y,nx,p}=hit
  if(snow){
   const u=(x-p.x)/p.w,v=(y-p.y)/p.h
   const old=caps.find(c=>c.life>0&&c.p===p&&Math.abs(c.u-u)*p.w<4&&Math.abs(c.v-v)*p.h<3)
   const c=old||caps[capCursor++%caps.length]
   Object.assign(c,{p,u,v,life:45,r:old?Math.min(5,old.r+.55):1+size})
   return
  }
  if(front||Math.random()<.135)water.deposit(x,y,size,front)
  const energy=.5+size*.65
  for(let i=0;i<4+size*4;i++){
   const d=drops[cursor++%drops.length],side=i%2?1:-1
   Object.assign(d,{x,y:y-1,vx:(side*(18+Math.random()*79)+nx*45)*energy,
    vy:(front?(Math.random()-.64)*175:-(35+Math.random()*104))*energy,life:.16+Math.random()*.23,r:.62+Math.random()*1.04,age:0,crown:i===0})
  }
 }
 function draw(ctx,dt,light){
  ctx.save();ctx.fillStyle=light?'#7293abbb':'#dcefffd9'
  for(const c of caps){
   if(c.life<=0)continue
   c.life-=dt
   const p=c.p,x=p.x+c.u*p.w,y=p.y+c.v*p.h
   if(!plates.includes(p)||!inside(p,x,y)||inside(p,x,y-2)){c.life=0;continue}
   ctx.beginPath();ctx.ellipse(x,y,c.r*1.65,c.r*Math.max(0,Math.min(1,c.life/4)),0,Math.PI,2*Math.PI);ctx.fill()
  }
  const alpha=ctx.globalAlpha
  ctx.strokeStyle=light?'#527f9b':'#c7ebff';ctx.lineCap='round'
  for(const d of drops){
   if(d.life<=0)continue
   d.age+=dt;d.life-=dt
   ctx.globalAlpha=alpha*Math.max(0,Math.min(1,d.life*8))
   if(d.crown){
    const f=d.age/.105
    if(f>=1){d.life=0;continue}
    const w=2+f*8,h=4*Math.sin(f*Math.PI)
    ctx.globalAlpha*=1-f;ctx.lineWidth=1
    ctx.beginPath();ctx.moveTo(d.x-w,d.y-h);ctx.quadraticCurveTo(d.x,d.y+h*.6,d.x+w,d.y-h);ctx.stroke()
   }else{
    d.vy+=620*dt;d.x+=d.vx*dt;d.y+=d.vy*dt
    ctx.lineWidth=d.r;ctx.beginPath();ctx.moveTo(d.x,d.y);ctx.lineTo(d.x+d.vx*.012,d.y+d.vy*.012);ctx.stroke()
   }
  }
  water.draw(ctx,dt,alpha,light,plates)
  ctx.restore()
 }
 function clear(){water.clear();for(const group of [drops,caps])for(const d of group)d.life=0;plates=[];root=null}
 return {sync,probe,impact,draw,clear}
})()
