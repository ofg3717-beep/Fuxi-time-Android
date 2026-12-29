'use strict'
// The sky sits below the dial. Surface impacts are drawn in a second transparent layer.
const WeatherEffects=(()=>{
 const canvas=document.querySelector('#weatherFx'),ctx=canvas.getContext('2d')
 const glass=document.querySelector('#weatherGlass'),front=glass.getContext('2d')
 const breeze=new WindScene()
 const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)')
 const particles=Array.from({length:180},()=>({x:Math.random(),y:Math.random(),s:.25+Math.random()*.75,phase:Math.random()*6.283}))
 let config={},data=null,suspended=false,frame=0,last=0,w=0,h=0,dpr=1,dt=0,age=0,alpha=0
 let menu=false,previous=null,mix=1
 function resize(){
  WeatherContact.clear()
  w=canvas.clientWidth;h=canvas.clientHeight
  // Bound the two full-screen buffers on high-density tablets.
  dpr=Math.min(devicePixelRatio||1,1.65,Math.sqrt(1900000/Math.max(1,w*h)))
  previous=null;mix=1
  for(const c of [canvas,glass]){
   c.width=Math.max(1,Math.round(w*dpr));c.height=Math.max(1,Math.round(h*dpr))
   c.getContext('2d').setTransform(dpr,0,0,dpr,0,0)
  }
 }
 function active(){return config.mode==='immersive'&&data&&!suspended&&!document.hidden&&!reducedMotion.matches&&canvas.clientWidth>0}
 // Two seamless, pre-lit cloud banks. The weather loop only translates and
 // composites these textures. Height, erosion and lighting are baked once.
 const banks=new Map(),veils=new Map(),litBanks=new Map()
 const unit=x=>Math.min(1,Math.max(0,x))
 function bank(seed){
  if(banks.has(seed))return banks.get(seed)
  const W=640,H=256,count=W*H,key=seed
  const rand=()=>((seed=Math.imul(1664525,seed)+1013904223|0)>>>0)/4294967296
  const smooth=t=>t*t*(3-2*t)
  const noise=new Float32Array(count),z=new Float32Array(count)
  for(let n=10,gain=1;n<=640;n*=2,gain*=.57){
   const rows=Math.ceil(n*H/W),samples=Float32Array.from({length:n*(rows+1)},rand)
   for(let j=0;j<H;j++){
    const y=j*n/W,r=Math.floor(y)*n,v=smooth(y%1)
    for(let i=0;i<W;i++){
     const x=i*n/W,a=Math.floor(x),b=(a+1)%n,u=smooth(x%1)
     noise[j*W+i]+=gain*((samples[r+a]*(1-u)+samples[r+b]*u)*(1-v)+(samples[r+n+a]*(1-u)+samples[r+n+b]*u)*v-.5)
    }
   }
  }
  // Overlapping lobes have smaller satellite lobes on their upper slopes.
  function puff(cx,cy,r,depth){
   const ry=r*(.78+.24*rand())
   for(let y=Math.max(0,Math.floor(cy-ry));y<=Math.min(H-1,cy+ry);y++){
    const edge=1-((y-cy)/ry)**2
    for(let x=Math.floor(cx-r);x<=cx+r;x++){
     const i=y*W+(x+W)%W,t=edge-((x-cx)/r)**2
     if(t<=0)continue
     const height=depth+r*Math.sqrt(t)
     z[i]=Math.max(z[i],height)+Math.max(0,7-Math.abs(height-z[i]))**2/28
    }
   }
  }
  for(let i=0;i<8;i++){
   const x=i*80+40*rand(),y=114+rand()*57,r=53+rand()*34
   puff(x,y,r,0)
   for(let j=0;j<7;j++){
    const a=(j+rand())*.52-.15
    puff(x+Math.cos(a)*r*.74,y-Math.sin(a)*r*.66,r*(.25+.32*rand()),0)
   }
  }
  const relief=new Float32Array(count)
  for(let i=0;i<count;i++){
   const x=i%W,y=Math.floor(i/W)
   const u=(x+W+Math.round(noise[i]*26))%W
   const v=Math.max(0,Math.min(H-1,y+Math.round(noise[(i+17361)%count]*26)))
   relief[i]=z[v*W+u]+noise[i]*14
  }
  const tex=document.createElement('canvas');tex.width=W;tex.height=H
  const c=tex.getContext('2d'),img=c.createImageData(W,H),out=img.data
  for(let i=0;i<count;i++){
   const x=i%W,y=Math.floor(i/W),d=relief[i]
   const near=relief[Math.max(0,y-4)*W+(x+W-2)%W]
   const far=relief[Math.max(0,y-20)*W+(x+W-10)%W]
   const shade=unit(.21+.32*(1-y/H)+.12*noise[i]+.009*(d-far)+.011*(d-near))
   const tone=38+173*shade
   const opacity=smooth(unit((d+4)/40))*smooth(unit(y/35))*smooth(unit((H-y)/98))
   out[4*i]=tone-12;out[4*i+1]=tone+7;out[4*i+2]=tone+25;out[4*i+3]=255*opacity
  }
  c.putImageData(img,0,0);banks.set(key,tex)
  // The same continuous noise, stretched along the horizon, creates a
  // softer distant layer. Keep its phase independent of the cloud deck.
  const veil=document.createElement('canvas');veil.width=W;veil.height=H
  const v=veil.getContext('2d')
  for(let i=0;i<count;i++){
   const y=Math.floor(i/W)/H
   const d=unit(.47+.72*noise[i]-.44*Math.pow((y-.5)*2,2))
   out[4*i]=193;out[4*i+1]=215;out[4*i+2]=231
   out[4*i+3]=255*smooth(d)*Math.sin(y*Math.PI)**2
  }
  v.putImageData(img,0,0);veils.set(key,veil)
  const sunlit=document.createElement('canvas');sunlit.width=W;sunlit.height=H
  const g=sunlit.getContext('2d')
  g.drawImage(tex,0,0);g.globalCompositeOperation='source-atop'
  const top=g.createLinearGradient(0,0,0,H)
  top.addColorStop(0,'#fff6e4eb');top.addColorStop(.46,'#e7f3ffc7');top.addColorStop(1,'#8199c333')
  g.fillStyle=top;g.fillRect(0,0,W,H);litBanks.set(key,sunlit)
  return tex
 }
 // Atmospheric color is set independently of the foreground particles.
 // A brighter scattering band sits below the clock and fades into a
 // cooler foreground. The entire sky, including the horizon, varies by weather.
 const palettes={
  sun:['#145ca9','#3893d6','#85bed9','#a5c5ce','#274a69'],
  cloud:['#214f88','#4583b8','#86aabc','#9eacb9','#283e5b'],
  overcast:['#394c61','#536b83','#718794','#83929b','#233344'],
  rain:['#30445c','#405f80','#38556f','#46667c','#102237'],
  storm:['#192b4c','#344867','#283f60','#385071','#0c192e'],
  snow:['#637d9a','#7d99b7','#a2bacc','#bcd0da','#516f88'],
  fog:['#536574','#8094a1','#99a8ae','#c1c9ce','#627381'],
  wind:['#21486b','#457895','#6e97ac','#859faa','#273f52']
 }
 const twilight={
  sun:'#3860a2',cloud:'#405882',overcast:'#435369',rain:'#354868',
  storm:'#303e68',snow:'#6583a4',fog:'#697d8c',wind:'#446084'
 }
 function atmosphere(k,light,night){
  const bands=night?['#061026','#102343','#203757',twilight[k],'#091326']:palettes[k]
  const gradient=ctx.createLinearGradient(0,0,0,h)
  gradient.addColorStop(0,bands[0]);gradient.addColorStop(.29,bands[1])
  gradient.addColorStop(.51,bands[2]);gradient.addColorStop(.73,bands[3]);gradient.addColorStop(1,bands[4])
  ctx.save();ctx.globalAlpha*=light?(night?.5:.62):.98
  ctx.fillStyle=gradient;ctx.fillRect(0,0,w,h)
  if(!night&&(k==='sun'||k==='cloud')){
   ctx.save();ctx.translate(w*(.32+.085*Math.sin(age*.083)),h*.71)
   ctx.scale(1.65*w/h,.41)
   glow(0,0,h*.49,'255,222,169',k==='sun'?.5:.25)
   ctx.restore()
  }
  ctx.restore()
 }
 function cloudscape(k,light,night,wind){
  const storm=k==='storm',fog=k==='fog',cloud=k==='cloud'
  const base=ctx.globalAlpha*(night?.71:1)*(light?.68:1)
  function layer(tex,y,depth,span,speed,opacity,phase){
   // Preserve rounded cloud shapes in landscape. Pan over several tiles
   // instead of stretching one portrait cloud across an entire wide display.
   const maxSpan=(fog||k==='wind'||k==='sun'?7.2:4.65)*depth*h
   const width=Math.max(Math.min(span*w,maxSpan),depth*h*2.1)
   const shift=k==='wind'?wrap(phase-breeze.distance*speed):wrap(phase+age*speed*(1+Math.abs(wind))*(wind>0?-1:1))
   ctx.globalAlpha=base*opacity
   const top=h*(y-depth*.5+.009*Math.sin(age*.38+phase*12))
   for(let x=-shift*width;x<w;x+=width)ctx.drawImage(tex,x,top,width+.5,h*depth)
  }
  ctx.save()
  const a=bank(127),b=bank(793),aerial=veils.get(127),mist=veils.get(793)
  const fair=k==='sun'||cloud,bright=fair&&!night
  const high=bright?litBanks.get(127):a,low=bright?litBanks.get(793):b
  const drift=k==='wind'?.09:.005
  // Receding banks and foreground haze continue below the dial. Preserve
  // the high contrast of the face, text and controls during a gust.
  layer(aerial,.49,.66,1.74,drift,.24,.13)
  layer(mist,.7,.47,1.42,drift*1.6,fog?.65:.38,.71)
  layer(aerial,.88,.5,1.83,drift*2.2,fog?.52:.25,.38)
  if(!fog){
   layer(low,.74,.18,1.61,drift*.8,fair?.24:.13,.32)
   layer(high,.93,.34,1.82,drift*1.3,cloud?.35:k==='snow'?.31:.19,.51)
  }
  if(fog){
   const haze=ctx.createLinearGradient(0,h*.42,0,h)
   haze.addColorStop(0,'#a2b9c600');haze.addColorStop(1,light?'#c3d8e7bb':'#90a9bca8')
   ctx.fillStyle=haze;ctx.fillRect(0,h*.42,w,h*.58)
   layer(aerial,.21,.31,2.05,.012,.55,.12)
   layer(mist,.59,.41,2.5,.019,.48,.55)
   layer(aerial,.74,.3,2.4,.027,.53,.87)
   layer(mist,.87,.38,2.75,.015,.61,.21)
  }else if(k==='wind'){
   layer(a,.065,.26,1.53,.105,.68,.19)
   layer(b,.18,.19,1.85,.19,.56,.74)
   layer(a,.27,.085,2.14,.29,.27,.34)
   ctx.globalAlpha=base
   glow(w*(.54+.2*Math.sin(breeze.distance)),h*.16,Math.min(w,h)*.82,light?'255,246,217':'191,217,222',.11+.067*breeze.gust)
  }else if(k==='sun'){
   layer(aerial,.14,.23,1.74,.009,.3,.37)
   layer(low,.27,.125,2.12,.006,night?.075:.16,.85)
  }else if(cloud){
   layer(low,.035,.23,1.37,.008,.83,.32)
   layer(high,.205,.25,1.45,.016,.85,.86)
   layer(mist,.32,.2,1.82,.022,.43,.21)
  }else{
   const motion=storm?1.45:k==='snow'?.65:1
   layer(a,.005,.32,1.7,.006*motion,.9,.29)
   layer(b,.092,.31,1.52,.011*motion,.89,.76)
   layer(a,.19,.28,1.72,.017*motion,.78,.51)
   const fade=ctx.createLinearGradient(0,0,0,h*.36)
   fade.addColorStop(0,'#23375000');fade.addColorStop(.61,storm?'#1b304da8':'#334f6960');fade.addColorStop(1,'#23426300')
   ctx.globalAlpha=base;ctx.fillStyle=fade;ctx.fillRect(0,0,w,h*.36)
   if(storm){
    const pulse=Math.pow(.5+.5*Math.sin(age*1.6+.42*Math.cos(age*2.1)),7)
    glow(w*(.56+.23*Math.sin(age*.58)),h*.14,Math.min(w,h)*.64,'184,203,255',.07+.38*pulse)
    glow(w*.31,h*.2,Math.min(w,h)*.31,'204,205,255',.16*pulse)
   }
  }
  ctx.restore()
 }
 // Feather the light shafts across and along the beam. Cache the falloff
 // so each frame needs only a handful of transformed sprite draws.
 let shaft
 function sunbeam(){
  if(shaft)return shaft
  shaft=document.createElement('canvas');shaft.width=72;shaft.height=192
  const g=shaft.getContext('2d'),pixels=g.createImageData(72,192)
  for(let j=0;j<192;j++)for(let i=0;i<72;i++){
   const t=j/192,d=(i-35.5)/(3+13*t)
   pixels.data.set([255,186,91,255*Math.exp(-d*d)*Math.pow(1-t,1.55)],4*(72*j+i))
  }
  g.putImageData(pixels,0,0)
  return shaft
 }
 function sky(light,intensity,wind){
  const k=data.kind,night=!data.day,cloud=k==='cloud'
  const size=Math.min(w,h),strength=.78+.22*intensity
  ctx.save()
  ctx.globalAlpha*=strength
  atmosphere(k,light,night)
  if(k==='sun'||cloud){
   const x=w*(.235+.034*Math.sin(age*.21)),y=h*(.137+.012*Math.cos(age*.34)),r=size*.052
   if(!night){
    const warm=light?'245,144,36':'255,189,95'
    glow(x,y,size*.74,warm,.31)
    ctx.save();ctx.translate(x,y)
    const beamAlpha=ctx.globalAlpha
    ctx.rotate(-1.24+.17*Math.sin(age*.54))
    for(let i=0;i<7;i++){
     ctx.rotate(.221+.043*Math.sin(i*12))
     const len=Math.min(size*1.34,h*.51)*(.87+.13*Math.sin(i*11)),b=len*(.21+.081*Math.sin(i*13))
     ctx.globalAlpha=beamAlpha*(.24+.13*Math.sin(age*1.3+i))*(cloud?.64:1)
     ctx.drawImage(sunbeam(),-b,0,b*2,len)
    }
    ctx.restore()
    glow(x,y,r*3.8,warm,.46+.1*Math.sin(age*1.45))
    glow(x,y,r*1.55,'255,242,190',.95)
    glow(x,y,r*.88,'255,255,243',1)
    glow(x,y,r*.65,'255,255,249',1)
    const core=ctx.createRadialGradient(x,y,0,x,y,r*.87)
    core.addColorStop(0,'#fffef9');core.addColorStop(.74,'#fffdecf8');core.addColorStop(1,'#fff7dc00')
    ctx.fillStyle=core;ctx.fillRect(x-r,y-r,2*r,2*r)
    glow(x+r*1.2,y+r*1.45,r*2.7,'255,205,124',.2)
   }else{
    glow(x,y,size*.57,light?'44,85,152':'88,139,215',.4)
    glow(x,y,r*2.4,'180,214,255',.48)
    ctx.fillStyle=light?'#6584af45':'#8db1da40'
    ctx.beginPath();ctx.arc(x,y,r*.77,0,Math.PI*2);ctx.fill()
    ctx.fillStyle=light?'#41587c':'#e0efff'
    ctx.beginPath();ctx.arc(x,y,r*.77,-Math.PI/2,Math.PI/2,true)
    ctx.bezierCurveTo(x-r*.56,y+r*.36,x-r*.5,y-r*.48,x,y-r*.77);ctx.fill()
    for(let i=0;i<62;i++){
     const p=particles[i]
     ctx.fillStyle='rgba('+(light?'35,62,116':'212,232,255')+','+(.51+.4*Math.sin(age*(1+p.s)+p.phase))+')'
     ctx.beginPath();ctx.arc(wrap(p.x+age*.0015)*w,p.y*h*.55,p.s*1.25,0,Math.PI*2);ctx.fill()
    }
   }
  }
  cloudscape(k,light,night,wind)
  ctx.restore()
 }
 function glow(x,y,r,color,opacity){
  const g=ctx.createRadialGradient(x,y,0,x,y,Math.max(1,r))
  g.addColorStop(0,'rgba('+color+','+opacity+')');g.addColorStop(1,'rgba('+color+',0)');ctx.fillStyle=g;ctx.fillRect(x-r,y-r,2*r,2*r)
 }
 const wrap=n=>(n%1+1)%1
 // Distant rain skips collision probes. Close streaks can impact the actual
 // glyph contours and leave refracting beads on the glass.
 const farRain=Array.from({length:340},()=>({u:Math.random(),v:Math.random(),z:Math.random()}))
 function drizzle(light,intensity,wind){
  const n=Math.floor((88+192*intensity)*(data.kind==='storm'?1.2:1))
  ctx.save();ctx.lineCap='round'
  ctx.strokeStyle=light?'#324e6d':'#d8edff'
  const base=ctx.globalAlpha
  for(let i=0;i<n;i++){
   const p=farRain[i],speed=133+239*p.z
   p.u=wrap(p.u+dt*(wind*93-8)*(.5+p.z)/w);p.v=wrap(p.v+dt*speed/h)
   const x=p.u*w,y=p.v*h
   ctx.globalAlpha=base*(.09+p.z*.2)*(1-.65*p.v)
   ctx.lineWidth=.4+p.z*.63
   ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+(wind*93-8)*.018,y+speed*.018);ctx.stroke()
  }
  ctx.restore()
 }
 function flake(x,y,r,blue,near){
  if(near)glow(x,y,r*2.3,blue,.42)
  ctx.fillStyle='rgba('+blue+','+(near?.68:.54)+')'
  ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill()
 }
 function clear(){
  ctx.clearRect(0,0,w,h);front.clearRect(0,0,w,h)
 }
 function draw(t){
  frame=0
  if(!active()){clear();last=0;return}
  if(!menu)frame=requestAnimationFrame(draw)
  if(!menu&&t-last<1000/(config.fps===60?60:30)-1)return
  if(w!==canvas.clientWidth||h!==canvas.clientHeight)resize()
  dt=last?Math.min(.06,(t-last)/1000):.033;last=t;age+=dt;alpha=menu?1:Math.min(1,alpha+dt*2.35)
  clear()
  const intensity=data.strength/100,light=document.body.classList.contains('light'),study=config.studyReduce&&typeof m!=='undefined'&&m!==0?.6:1
  const factor=alpha*study*Math.min(1,5*intensity),blue=light?'64,94,120':'202,227,248',wind=-Math.sin((data.direction||0)*Math.PI/180)*data.wind/80
  ctx.globalAlpha=factor*(study<1?1.2:1)
  if(data.kind==='wind')breeze.step(dt,w,h,data.wind,data.direction,intensity)
  sky(light,intensity,wind)
  ctx.globalAlpha=factor
  if(data.kind==='wind')breeze.draw(ctx,w,h,light,intensity)
  const rain=data.kind==='rain'||data.kind==='storm'
  if(rain)drizzle(light,intensity,wind)
  if(rain||data.kind==='snow'){
   const snow=data.kind==='snow',n=Math.min(particles.length,Math.floor((14+145*intensity)*study*Math.min(1.5,Math.sqrt(w*h/320000))))
   WeatherContact.sync()
   for(let i=0;i<n;i++){
    const p=particles[i],oldX=p.x*w,oldY=p.y*h
    const vx=wind*(snow?80:215)+(snow?15*Math.sin(age*1.5+p.phase)+11*Math.sin(1.2*age+oldY*.025):-8+4*Math.sin(age*.85))
    const vy=snow?20+p.s*48:(315+p.s*470)*(.8+.35*intensity)
    const x=oldX+dt*vx,y=oldY+dt*vy
    const hit=WeatherContact.probe(oldX,oldY,x,y)
    if(hit){WeatherContact.impact(hit,p.s,snow);p.y=0;p.x=Math.random();continue}
    if(!snow&&Math.random()<dt*.083){
     WeatherContact.impact({x,y,nx:0},p.s,false,true)
     p.y=0;p.x=Math.random();continue
    }
    p.x=wrap(x/w);p.y=wrap(y/h)
    if(y>=h)p.x=Math.random()
    if(snow){
     flake(x,y,.32+p.s**1.5*2.5,blue,p.s>.86)
    }else{
     const exposure=.009+p.s*.019
     const tx=x-vx*exposure,ty=y-vy*exposure
     const g=ctx.createLinearGradient(tx,ty,x,y)
     g.addColorStop(0,'rgba('+blue+',0)');g.addColorStop(1,'rgba('+blue+','+(.09+p.s*.38)+')')
     ctx.strokeStyle=g;ctx.lineWidth=.35+p.s*.89;ctx.beginPath();ctx.moveTo(tx,ty)
     ctx.lineTo(x,y)
     ctx.stroke()
    }
   }
   front.globalAlpha=factor
   WeatherContact.draw(front,dt,light)
   // Keep the glass wet beyond the dial. Cut out just the text and button
   // bounds so a falling bead can reappear below a control without covering it.
   front.globalAlpha=1
   for(const el of [document.querySelector('#heading'),document.querySelector('main:not(.ghost) .timer-controls'),document.querySelector('#stats'),document.querySelector('#weatherBadge'),document.querySelector('#more'),document.querySelector('nav')]){
    if(!el)continue
    const r=el.getBoundingClientRect()
    if(r.width&&r.height)front.clearRect(r.left-7,r.top-4,r.width+14,r.height+8)
   }
  }
  if(previous){
   mix=Math.min(1,mix+dt/0.68)
   ctx.globalAlpha=1-mix*mix*(3-2*mix)
   ctx.drawImage(previous,0,0,w,h)
   if(mix===1)previous=null
  }
  ctx.globalAlpha=1
 }
 function stop(){
  cancelAnimationFrame(frame);frame=0;last=0
 }
 function set(next,value){
  const mode=config.mode,changed=data?.kind!==value?.kind||data?.day!==value?.day
  if(!menu&&changed&&value&&next.mode==='immersive'&&active()&&w&&h){
   const saved=document.createElement('canvas')
   const scale=Math.min(1,900/Math.max(w,h))
   saved.width=Math.ceil(w*scale);saved.height=Math.ceil(h*scale)
   saved.getContext('2d').drawImage(canvas,0,0,saved.width,saved.height)
   previous=saved;mix=0
  }
  config=next;data=value
  if(changed||mode!==config.mode){
   alpha=previous?1:0;WeatherContact.clear();breeze.clear()
  }
  canvas.hidden=config.mode!=='immersive'||!data
  glass.hidden=canvas.hidden||!['rain','storm','snow'].includes(data?.kind)
  document.body.classList.toggle('sky-on',!canvas.hidden&&!reducedMotion.matches)
  if(!active()){
   stop();previous=null
   if(canvas.hidden||reducedMotion.matches)clear()
  }else if(!frame){
   if(w!==canvas.clientWidth||h!==canvas.clientHeight)resize()
   // One still preview when changing weather inside settings. During normal
   // menu animations the weather canvas stays intact without a render loop.
   if(!menu||document.querySelector('#weatherStatus'))frame=requestAnimationFrame(draw)
  }
 }
 function panel(open){
  if(open===menu)return
  menu=open;stop()
  if(open){previous=null;mix=1}
  else if(active())frame=requestAnimationFrame(draw)
 }
 document.addEventListener('visibilitychange',()=>set(config,data))
 reducedMotion.addEventListener?.('change',()=>set(config,data))
 return {set,panel,suspend:paused=>{suspended=paused;set(config,data)}}
})()
