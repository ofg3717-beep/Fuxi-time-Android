'use strict'
const vm=require('node:vm'),assert=require('node:assert/strict'),fs=require('node:fs')
let now=1_800_000_000_000,serial=0
const timers=new Map(),storage=new Map(),calls=[],handlers={},events={}
const defaultConfig={online:true,mode:'immersive',location:{latitude:31,longitude:121}}
storage.set('fuxi.weather',JSON.stringify(defaultConfig))
class Clock extends Date{static now(){return now}}
const badge={append(){},hidden:true},status={},release={},sync={}
let held,fail=false
const window={addEventListener:(e,cb)=>{events[e]=cb}}
const document={hidden:false,addEventListener:(e,cb)=>{handlers[e]=cb},createElement:()=>({}),
 querySelector:s=>({'#weatherBadge':badge,'#weatherStatus':status,'#releaseStatus':release,'#clockSyncStatus':sync}[s])}
const ctx=vm.createContext({window,document,Date:Clock,WeatherEffects:{set(){}},tick(){},notify(){},
 setTimeout:(fn,t)=>{timers.set(++serial,{fn,at:now+t});return serial},clearTimeout:id=>timers.delete(id),
 localStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)}})
const weather=vm.runInContext(fs.readFileSync(__dirname+'/../app/src/main/assets/weather.js','utf8').replace('return {init,networkRow,','return {change,init,networkRow,')+';Weather',ctx)
const result=(id,data)=>window.weatherNativeResult(id,JSON.stringify(data),fail?'查询超时':'')
window.Mobile={setOnline(){},weather(id){calls.push('weather');result(id,{current:{temperature_2m:12,weather_code:0}})},
 timeSync(id){calls.push('time');result(id,{offset:345,delay:28})},
 checkRelease(id){calls.push('update');if(held!==undefined)held=id;else result(id,{tag:'v0.9'})}}
async function advance(minutes){
 now+=minutes*60000
 for(const [id,t] of [...timers])if(t.at<=now&&timers.delete(id))t.fn()
 await new Promise(resolve=>setImmediate(resolve))
}
const take=()=>calls.splice(0).sort()
;(async()=>{
 weather.init()
 await advance(0)
 assert.deepEqual(take(),['time','update','weather'])
 await advance(29)
 assert.deepEqual(take(),[])
 await advance(1)
 assert.deepEqual(take(),['time','weather'])
 weather.change({timeMinutes:7,weatherMinutes:15})
 await advance(7)
 assert.deepEqual(take(),['time'])
 await advance(8)
 assert.deepEqual(take(),['time','weather'])
 window.weatherPause()
 await advance(180)
 assert.deepEqual(take(),[])
 window.weatherResume();window.weatherResume()
 await advance(0)
 assert.deepEqual(take(),['time','weather'])
 weather.change({autoTime:false,autoWeather:false})
 await advance(240)
 assert.deepEqual(take(),[])
 assert.equal(weather.clockDate().getTime(),now)
 fail=true
 weather.change({autoTime:true,autoWeather:true,autoUpdate:false})
 weather.change({autoUpdate:true})
 await advance(0)
 assert.deepEqual(take(),['time','update','weather'])
 assert.ok(weather.snapshot().stale)
 assert.match(release.textContent,/查询超时.*v0.9/)
 assert.match(status.textContent,/查询超时.*更新于/)
 fail=false
 window.weatherNetworkReady();events.online()
 await advance(0)
 assert.deepEqual(take(),['time','update','weather'])
 assert.match(release.textContent,/最新稳定版本/)
 assert.ok(!weather.snapshot().stale)
 weather.change({autoUpdate:false})
 held=0
 weather.change({autoUpdate:true})
 assert.deepEqual(take(),['update'])
 weather.change({online:false})
 result(held,{tag:'v2.3'})
 await advance(360)
 window.weatherNetworkReady()
 assert.deepEqual(take(),[])
 assert.equal(weather.snapshot(),null)
 assert.doesNotMatch(release.textContent,/v2.3/)
 console.log('PASS independent intervals, resume, manual-only, offline cache, reconnect and disabled requests')
})().catch(e=>{console.error(e);process.exitCode=1})
