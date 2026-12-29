'use strict'
// A moving gust front carries the high clouds, suspended dust and tumbling
// leaves together. The smaller airborne particles follow faster than the leaves.
class WindScene {
 constructor(random=Math.random){
  this.rand=random
  this.items=Array.from({length:92},(_,i)=>({leaf:i<19}))
  this.clear()
 }
 clear(){
  this.distance=this.time=this.speed=this.gust=this.visibility=0
  for(const p of this.items)this.seed(p,true,1)
 }
 seed(p,initial,sign){
  const r=this.rand
  p.u=initial?r():sign>0?-.05:1.05
  p.v=r()*.96+.02;p.z=.18+.82*r()**1.6
  p.phase=r()*6.283;p.turn=r()*6.283;p.tilt=r()-.5
  p.scale=(.62+r()*.54)*(p.leaf?3+10*p.z:1.7*p.z)
  p.tone=Math.floor(r()*3);p.vx=0;p.vy=0
 }
 step(dt,w,h,kmh,degrees,strength){
  const a=degrees*Math.PI/180
  // Weather reports the direction of origin. Project the north/south
  // component onto the receding plane of the sky.
  const lateral=-Math.sin(a),depth=Math.cos(a)
  const sign=Math.abs(lateral)<.01?Math.sign(depth):Math.sign(lateral)
  const projected=sign*(.67+.33*Math.abs(lateral))
  const power=Math.sqrt(Math.min(1,kmh/80))*(.46+.86*strength)
  this.visibility+=(Math.min(1,kmh/6)-this.visibility)*(1-Math.exp(-dt*5))
  this.time+=dt*power
  const t=this.time
  const wave=Math.sin(2.37*t+.76*Math.sin(1.38*t))+.44*Math.sin(5.18*t+.51)
  this.gust=.36+1.27*Math.max(0,Math.min(1,.49+.43*wave))**2
  this.speed+=(projected*power*this.gust-this.speed)*(1-Math.exp(-dt*4.2))
  this.distance+=dt*this.speed
  const scale=Math.max(320,Math.min(w,850))
  for(const p of this.items){
   const x=p.u,y=p.v,z=p.z
   const curl=Math.sin(9*y+5*t-3*x)+.46*Math.sin(9*x-7*t+4*y)
   const roll=Math.cos(7*y-4*t+3*x)+.48*Math.sin(6*x-2.3*t+p.phase)
   const lift=power*scale*(.083+.15*z)
   const targetX=scale*this.speed*(.54+z*1.2+.135*curl)
   const targetY=lift*(roll+.42*depth+(p.leaf?.22:0))
   const response=1-Math.exp(-dt*(p.leaf?3.2+z*2:9))
   p.vx+=(targetX-p.vx)*response;p.vy+=(targetY-p.vy)*response
   p.turn+=dt*(power*(2.7+4*z)+Math.abs(p.vx)*.012)*(p.tilt>0?1:-1)
   p.u+=p.vx*dt/w;p.v+=p.vy*dt/h
   if(p.u<-.075||p.u>1.075||p.v<-.08||p.v>1.08)this.seed(p,false,this.speed>=0?1:-1)
  }
 }
 draw(ctx,w,h,light,intensity){
  const alpha=ctx.globalAlpha*this.visibility
  ctx.save()
  const leaves=Math.round(5+13*intensity)
  const tones=light?['#78572a','#575f38','#946137']:['#e1b06a','#afb481','#d99559']
  for(let i=0;i<this.items.length;i++){
   const p=this.items[i]
   if(p.leaf&&i>=leaves||!p.leaf&&i>42+49*intensity)continue
   const edge=Math.max(0,Math.min(1,p.u*10,(1-p.u)*10,p.v*15,(1-p.v)*15))
   const focus=.23+.69*p.z
   if(edge===0)continue
   ctx.globalAlpha=alpha*edge*focus
   const x=p.u*w,y=p.v*h
   if(!p.leaf){
    ctx.globalAlpha*=.35+.23*(1+Math.cos(p.turn))
    ctx.fillStyle=light?'#5a5a48':'#e7e6cf'
    ctx.beginPath()
    ctx.ellipse(x,y,p.scale*(1+Math.abs(p.vx)*.003),Math.max(.32,p.scale*.52),Math.atan2(p.vy,p.vx),0,Math.PI*2)
    ctx.fill()
    continue
   }
   // Project a twisting, folded blade. Near edge-on it becomes a sliver.
   ctx.save()
   ctx.translate(x,y)
   ctx.rotate(Math.atan2(p.vy,p.vx)+p.tilt+.68*Math.sin(p.phase+p.turn*.67))
   ctx.scale(p.scale,p.scale*(.13+.87*Math.abs(Math.cos(p.turn))))
   ctx.fillStyle=tones[p.tone]
   ctx.beginPath();ctx.moveTo(-1,0)
   ctx.bezierCurveTo(-.47,-.61,.28,-.44,1,-.18)
   ctx.bezierCurveTo(.36,.13,-.12,.65,-1,0);ctx.fill()
   ctx.fillStyle=Math.sin(p.turn)>0?'#fff3c672':'#34241799'
   ctx.beginPath();ctx.moveTo(-1,0);ctx.bezierCurveTo(-.47,-.61,.28,-.44,1,-.18)
   ctx.quadraticCurveTo(.25,-.12,-1,0);ctx.fill()
   ctx.strokeStyle=light?'#422d1b99':'#faedbe99';ctx.lineWidth=.049
   ctx.beginPath();ctx.moveTo(-1.26,.075);ctx.quadraticCurveTo(-.65,-.076,.74,-.135);ctx.stroke()
   ctx.restore()
  }
  ctx.restore()
 }
}
