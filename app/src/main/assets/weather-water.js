'use strict'
// Screen-space water. The film samples are fixed to the glass and continue
// drying even if the parent drop merges, evaporates or slides out of view.
class GlassWater {
 constructor(random=Math.random){
  this.rand=random
  this.beads=Array.from({length:124},()=>({life:0}))
  this.film=Array.from({length:420},()=>({life:0}))
  this.lenses=new Map()
  this.clear()
 }
 clear(){
  this.cursor=this.tail=0
  for(const pool of [this.beads,this.film])for(const b of pool)b.life=0
 }
 deposit(x,y,size,front){
  // Many pinned droplets, fewer heavy ones. The length of a falling streak
  // is only a weak predictor of the amount of water remaining after impact.
  const u=this.rand(),r=(.8+size*.29)*(.75+Math.pow(u,2.9)*(front?7.9:5.95))
  this.add(x,y,r)
  if(r>2.75){
   const n=1+Math.floor(this.rand()*4)
   for(let i=0;i<n;i++){
    const angle=this.rand()*Math.PI*2,d=r+2+this.rand()*r*2.3
    this.add(x+Math.cos(angle)*d,y+Math.sin(angle)*d*.73,.47+this.rand()*1.09)
   }
  }
 }
 add(x,y,r){
  const rnd=this.rand
  let b=null
  for(let i=0;i<this.beads.length;i++){
   const slot=this.beads[this.cursor++%this.beads.length]
   if(slot.life<=0){b=slot;break}
  }
  if(!b){
   // Never evict pinned beads just because a larger drop has landed.
   // Only recycle a drop already fading out.
   b=this.beads.reduce((a,c)=>a.life<c.life?a:c)
   if(b.life>.54)return
  }
  Object.assign(b,{x,y,r,age:0,life:2.4+Math.min(r,4)*.51+rnd()*3.1,seed:rnd()*6.28,
   lastX:x,lastY:y,hold:.15+rnd()*(r>5?.95:2.2),threshold:3.45+rnd()*2.15,
   speed:0,bias:0,run:12+rnd()*34,shape:Math.floor(rnd()*7),width:.72+.22*rnd()})
  return b
 }
 trace(b){
  const rnd=this.rand
  // Approximate a narrowing, slightly uneven meniscus with contiguous
  // trapezoids. Each segment inherits its predecessor's exact endpoint.
  const dx=b.x-b.lastX,dy=b.y-b.lastY
  if(dy<3)return
  const film=this.film[this.tail++%this.film.length]
  const width=.6*b.width+.4*(.17+.71*rnd())
  const duration=.45+.88*rnd()+.32*Math.sin(b.y*.16+b.seed)
  Object.assign(film,{x:b.lastX,y:b.lastY,u:b.x,v:b.y,left:b.width*b.r*.54,
   right:width*b.r*.54,life:duration,duration,shine:.5+rnd()*.5})
  b.width=width;b.lastX=b.x;b.lastY=b.y
  if(rnd()<1-Math.exp(-dy/19)){
   const side=rnd()<.5?-1:1
   const r=.56+rnd()*Math.min(1.15,b.r*.19)
   if(this.beads.some(a=>a.life<=0))this.add(film.x+dx*.4+side*film.left,film.y+dy*.4,r)
   b.r=Math.cbrt(Math.max(.3,b.r**3-r**3))
  }
  b.r*=Math.exp(-dy*.00232)
 }
 step(dt,height){
  const rnd=this.rand
  for(const t of this.film)if(t.life>0)t.life-=dt
  for(let i=0;i<this.beads.length;i++){
   const b=this.beads[i]
   if(b.life<=0)continue
   b.age+=dt;b.life-=dt;b.hold-=dt
   const moving=b.hold<=0&&b.r>=b.threshold
   const target=moving?Math.min(152,19+16*(b.r-b.threshold)**1.5+5*b.r):0
   b.speed+=(target-b.speed)*(1-Math.exp(-dt*(moving?5:14)))
   if(b.speed>1){
    const ds=dt*b.speed
    b.bias+=(Math.sin(b.y*.106+b.seed)*.136+Math.sin(b.y*.037-b.seed)*.14-b.bias)*(1-Math.exp(-dt*7))
    b.y+=ds;b.x+=ds*b.bias;b.run-=ds
    if(b.run<0){
     b.run=14+rnd()*42
     if(rnd()<.82)b.hold=.12+rnd()*.54
    }
    this.trace(b)
   }
   if(b.y>height+18)b.life=0
  }
  // One comparison per pair. Merge approximate liquid volumes, not radii.
  for(let i=0;i<this.beads.length;i++){
   const b=this.beads[i];if(b.life<=0)continue
   for(let j=i+1;j<this.beads.length;j++){
    const a=this.beads[j];if(a.life<=0)continue
    const d=(b.r+a.r)*.93,dx=a.x-b.x,dy=a.y-b.y
    if(Math.abs(dx)>d||Math.abs(dy)>d||dx*dx+dy*dy>d*d)continue
    const big=b.r>=a.r?b:a,small=big===a?b:a
    const volume=big.r**3+small.r**3
    big.x+=(small.x-big.x)*small.r**3/volume
    big.y+=(small.y-big.y)*small.r**3/volume
    big.r=Math.min(9.8,Math.cbrt(volume))
    big.life=Math.max(big.life,small.life,2)
    if(small.r>1.5)big.hold=0
    big.speed=Math.max(big.speed,small.speed)
    big.threshold=Math.min(big.threshold,small.threshold)
    small.life=0
    if(small===b)break
   }
  }
 }
 // A refractive bead has a dark upper rim, mostly transparent body, bright
 // lower caustic and a small off-centre reflection of the sky. Shape variants
 // change the boundary and highlights together, independently of its scale.
 lens(shape,sliding){
  const key=shape+(sliding?7:0)
  if(this.lenses.has(key))return this.lenses.get(key)
  const img=document.createElement('canvas');img.width=img.height=64
  const g=img.getContext('2d'),pixels=g.createImageData(64,64),out=pixels.data
  const phase=shape*2.4,tilt=Math.cos(phase)*.1
  for(let j=0;j<64;j++)for(let i=0;i<64;i++){
   const y=(j-32)/27
   const x=((i-32)/27+tilt*y)/(1+(sliding?.33:.095)*y)
   const a=Math.atan2(y,x)
   const r=Math.hypot(x,y)*(1+.048*Math.sin(3*a+phase)+.034*Math.cos(5*a-phase))
   const index=4*(j*64+i)
   if(r>1){
    out[index+3]=74*Math.exp(-(r-1)*16)*Math.max(0,y)
    continue
   }
   const glint=Math.exp(-((x+.34+tilt)**2*24+(y+.54-.32*x)**2*100))
   const caustic=Math.exp(-((r-.79)**2*89+(x-.19)**2*3.5))*Math.max(0,y)
   const edge=Math.exp(-((r-.94)**2*240))
   const brightness=1.4*glint+1.04*caustic+edge*Math.max(0,-x*.31-y*.23)
   const shade=.085+.32*Math.max(0,-y)+.5*r**5
   const t=Math.min(1,brightness/(shade+.015))
   out[index]=14+241*t;out[index+1]=28+227*t;out[index+2]=42+213*t
   out[index+3]=255*Math.min(1,shade+brightness)
  }
  g.putImageData(pixels,0,0)
  this.lenses.set(key,img)
  return img
 }
 draw(ctx,dt,alpha,light,plates){
  this.step(dt,ctx.canvas.height/ctx.getTransform().d)
  ctx.save()
  ctx.lineCap='round'
  for(const t of this.film){
   if(t.life<=0)continue
   const f=t.life/t.duration,scale=f**.72,l=t.left*scale,r=t.right*scale
   ctx.globalAlpha=alpha*f*t.shine
   ctx.fillStyle=light?'#2a50642c':'#9bbdda27'
   ctx.beginPath();ctx.moveTo(t.x-l,t.y);ctx.lineTo(t.u-r,t.v);ctx.lineTo(t.u+r,t.v);ctx.lineTo(t.x+l,t.y);ctx.fill()
   ctx.lineWidth=.46;ctx.strokeStyle=light?'#ffffffac':'#d8efff88'
   ctx.beginPath();ctx.moveTo(t.x-l,t.y);ctx.lineTo(t.u-r,t.v);ctx.stroke()
   ctx.strokeStyle='#09172268';ctx.beginPath();ctx.moveTo(t.x+l,t.y);ctx.lineTo(t.u+r,t.v);ctx.stroke()
  }
  for(const b of this.beads){
   if(b.life<=0)continue
   const splash=Math.max(0,1-b.age/.135),stretch=Math.min(.58,b.speed*.005)
   const rx=b.r*(1+.48*splash-.22*stretch),ry=b.r*(1-.35*splash+stretch+.09*Math.sin(b.seed))
   ctx.globalAlpha=alpha*Math.min(1,b.life*1.34)
   if(b.r<1.65){
    ctx.fillStyle=light?'#174261a8':'#a6c6d880'
    ctx.beginPath();ctx.arc(b.x,b.y,b.r,0,Math.PI*2);ctx.fill()
    ctx.fillStyle='#f0fbffdf';ctx.fillRect(b.x-b.r*.57,b.y-b.r*.7,b.r*.86,b.r*.76)
    continue
   }
   ctx.save();ctx.translate(b.x,b.y);ctx.rotate(-b.bias+.09*Math.cos(b.seed))
   for(const p of plates){
    if(b.x+rx<p.x||b.x-rx>p.x+p.w||b.y+ry<p.y||b.y-ry>p.y+p.h||p.source.tagName!=='CANVAS')continue
    ctx.save();ctx.beginPath();ctx.ellipse(0,ry*.09,rx*.82,ry*.81,0,0,Math.PI*2);ctx.clip()
    ctx.fillStyle=light?'#ffffffaa':'#101c2aaa';ctx.fillRect(-rx,-ry,rx*2,ry*2)
    ctx.rotate(b.bias-.09*Math.cos(b.seed));ctx.scale(1.38,1.27)
    ctx.drawImage(p.source,p.x-b.x,p.y-b.y+ry*.15,p.w,p.h);ctx.restore()
   }
   ctx.drawImage(this.lens(b.shape,b.speed>22),-rx*1.19,-ry*1.19,rx*2.38,ry*2.38)
   ctx.restore()
  }
  ctx.restore()
 }
}
