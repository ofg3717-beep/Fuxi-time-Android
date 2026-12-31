const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path')
const context=vm.createContext({window:{},localStorage:{getItem(){return null},setItem(){}},Date,JSON,Math,Number,Map,Error,Promise})
vm.runInContext(fs.readFileSync(path.join(__dirname,'../app/src/main/assets/weather.js'),'utf8'),context)
const run=e=>vm.runInContext(e,context)
assert.equal(run("Weather.newer('v0.11')"),true)
assert.equal(run("Weather.newer('v0.9.0')"),false)
assert.equal(run("Weather.newer('v0.10')"),false)
assert.equal(run("Weather.newer('v0.10.1')"),false)
assert.equal(run("Weather.newer('v0.10.2')"),true)
assert.equal(run("Weather.change"),undefined)
assert.equal(run("Weather.newer('v1.0-beta')"),false)
assert.equal(run("Weather.snapshot()"),null)
assert.equal(run("Weather.normalize({current:{temperature_2m:4,weather_code:73,snowfall:1,wind_speed_10m:10,is_day:0}}).kind"),'snow')
assert.equal(run("Weather.normalize({current:{temperature_2m:4,weather_code:95,precipitation:4,wind_speed_10m:10,is_day:0}}).strength"),100)
assert.equal(run("Weather.normalize({current:{temperature_2m:4,weather_code:0,wind_speed_10m:2,is_day:0}}).day"),false)
assert.throws(()=>run("Weather.normalize({current:{temperature_2m:null,weather_code:0}})"))
assert.ok(Math.abs(run('Weather.clockDate().getTime()')-Date.now())<10)
console.log('PASS weather normalization, version ordering, offline default, clock fallback')

// Deterministic wind and water simulation without a GPU.
for(const file of ['weather-water','weather-wind']){
 vm.runInContext(fs.readFileSync(path.join(__dirname,'../app/src/main/assets/'+file+'.js'),'utf8'),context)
}
const [water,wind]=run(`(()=>{
 let seed=379
 const rand=()=>((seed=Math.imul(1664525,seed)+1013904223|0)>>>0)/4294967296
 return [new GlassWater(rand),new WindScene(rand)]
})()`)
for(let i=0;i<32;i++)water.deposit(24+i*25,20,.85,true)
const radii=water.beads.filter(b=>b.life>0).map(b=>b.r)
assert.ok(Math.min(...radii)<1&&Math.max(...radii)>6&&radii.some(r=>r>2&&r<4))
water.clear()
const bead=water.add(40,27,5)
water.add(41,29,4)
water.step(.01,800)
assert.equal(water.beads.filter(b=>b.life>0).length,1)
assert.ok(Math.abs(bead.r**3-189)<.001)
for(let i=0;i<20;i++)water.step(.025,800)
assert.ok(bead.y>32)
const trace=water.film.find(f=>f.life>0)
const anchor=[trace.x,trace.y,trace.life]
for(let i=0;i<12;i++)water.step(.025,800)
assert.ok(trace.x===anchor[0]&&trace.y===anchor[1]&&trace.life<anchor[2])
for(const b of water.beads)b.life=0
assert.ok(water.film.some(t=>t.life>0))
for(let i=0;i<80;i++)water.step(.033,800)
assert.ok(!water.film.some(t=>t.life>0))
for(const [dir,sign] of [[90,-1],[270,1]]){
 wind.clear()
 const speeds=[]
 for(let i=0;i<180;i++){
  wind.step(1/30,392,831,60,dir,.75)
  if(i>30)speeds.push(Math.abs(wind.speed))
 }
 assert.ok(wind.distance*sign>0&&Math.max(...speeds)>1.9*Math.min(...speeds))
 assert.ok(wind.items.every(p=>Number.isFinite(p.u+p.v+p.turn)&&p.vx*sign>=0))
}
console.log('PASS glass size spread, merge volume, fixed drying trails, gusts and direction')
