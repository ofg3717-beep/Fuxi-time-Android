'use strict'
// Persist only supported preferences. All conditions come from the native forecast service.
const appVersion='0.10.1'
const Weather = (() => {
 const kinds={sun:'晴天',cloud:'多云',overcast:'阴天',rain:'下雨',storm:'雷雨',snow:'下雪',fog:'大雾',wind:'大风'}
 const defaults={online:false,mode:'off',fps:30,studyReduce:true,location:null,autoWeather:true,weatherMinutes:30,autoTime:true,timeMinutes:30,autoUpdate:true}
 const read=(key,fallback)=>{try{return JSON.parse(localStorage.getItem(key))??fallback}catch{return fallback}}
 const write=(key,v)=>{try{localStorage.setItem(key,JSON.stringify(v))}catch{}}
 const preferences=v=>Object.fromEntries(Object.keys(defaults).map(k=>[k,v?.[k]??defaults[k]]))
 let config=preferences(read('fuxi.weather',{})), cache=read('fuxi.weather.cache',null), error='', pending=false, generation=0
 const validMinutes=v=>Number.isSafeInteger(v*60000)&&Number.isInteger(v)&&v>0
 for(const key of ['weatherMinutes','timeMinutes'])if(!validMinutes(config[key]))config[key]=30
 let offset=0,syncedAt=0,delay=0,lastTimeAttempt=0,timeBusy=false,timeError='',timeToken=0
 let release=read('fuxi.release',null),updateBusy=false,updateError='',updateToken=0
 let paused=false,timer=0
 const retries={weather:{},time:{},update:{}}
 function resetRetry(job){job.at=0;job.count=0}
 function failed(job){
  const n=job.count||0
  job.count=n+1
  // Space out persistent failures. Version checks resume on reconnect or a manual retry.
  job.at=job===retries.update&&n>=3?Infinity:Date.now()+[1,5,15][Math.min(2,n)]*60000
 }
 const foreground=()=>config.online&&!paused&&!document.hidden
 function due(last,minutes,job){
  if(job.at)return job.at
  return !last||last>Date.now()?0:last+minutes*60000
 }
 function weatherDue(){
  if(!config.autoWeather||config.mode==='off'||!config.location||pending)return Infinity
  const last=cache?.key===locationKey(config.location)?cache.at:0
  return due(last,config.weatherMinutes,retries.weather)
 }
 function timeDue(){return config.autoTime&&!timeBusy?due(lastTimeAttempt,config.timeMinutes,retries.time):Infinity}
 function updateDue(){return config.autoUpdate&&window.Mobile&&!updateBusy?retries.update.at??0:Infinity}
 // Use a single deadline, not separate polling loops. A wake-up never replays
 // missed periods or queues duplicate requests during slow network calls.
 function schedule(){
  clearTimeout(timer)
  if(!foreground())return
  const next=Math.min(weatherDue(),timeDue(),updateDue())
  if(Number.isFinite(next))timer=setTimeout(runDue,Math.max(0,Math.min(2147483647,next-Date.now())))
 }
 function runDue(){
  if(!foreground())return
  const now=Date.now()
  if(weatherDue()<=now)refresh()
  if(timeDue()<=now)syncTime()
  if(updateDue()<=now)checkUpdate()
  schedule()
 }
 function networkReady(){
  if(!config.online)return
  for(const job of Object.values(retries))if(job.count)resetRetry(job)
  runDue()
 }
 let serial=0;const requests=new Map()
 window.weatherNativeResult=(id,data,err)=>{
  const p=requests.get(id);if(!p)return
  requests.delete(id);clearTimeout(p.timer)
  if(err)p.reject(Error(err));else try{p.resolve(JSON.parse(data))}catch(e){p.reject(e)}
 }
 function native(method,...args){
  return new Promise((resolve,reject)=>{
   if(!config.online)return reject(Error('联网功能已关闭'))
   const bridge=window.Mobile
   if(!bridge||typeof bridge[method]!=='function')return reject(Error('请在 Android 应用中使用联网功能'))
   const id=++serial,timer=setTimeout(()=>{requests.delete(id);reject(Error('请求超时'))},35000)
   requests.set(id,{resolve,reject,timer})
   try{bridge[method](id,...args)}catch(e){clearTimeout(timer);requests.delete(id);reject(e)}
  })
 }
 const clamp=(v,min,max)=>Math.min(max,Math.max(min,Number(v)||0))
 function kindFor(code,wind){
  if(code===0)return wind>=40?'wind':'sun'
  if(code===1||code===2)return 'cloud'
  if(code===3)return 'overcast'
  if(code===45||code===48)return 'fog'
  if([71,73,75,77,85,86].includes(code))return 'snow'
  if(code>=95)return 'storm'
  if(code>=51&&code<=82)return 'rain'
  return wind>=40?'wind':'cloud'
 }
 function snapshot(){
  if(!config.online||config.mode==='off')return null
  if(cache&&config.location&&cache.key===locationKey(config.location))return {...cache.value,stale:Date.now()-cache.at>config.weatherMinutes*60000||!!error}
  return null
 }
 const locationKey=l=>l?l.latitude+','+l.longitude:''
 function normalize(data){
  const c=data.current
  if(!c||!Number.isFinite(c.temperature_2m)||!Number.isFinite(c.weather_code))throw Error('天气数据不完整')
  const code=c.weather_code,w=clamp(c.wind_speed_10m,0,200),k=kindFor(code,w)
  let intensity=k==='snow'?Number(c.snowfall||0)*25+25:k==='rain'||k==='storm'?Number(c.precipitation||0)*38+20:k==='cloud'||k==='overcast'?c.cloud_cover:45
  return {kind:k,temp:c.temperature_2m,strength:clamp(intensity,10,100),wind:w,direction:clamp(c.wind_direction_10m,0,360),day:c.is_day!==0}
 }
 async function refresh(force=false){
  if(!config.online||config.mode==='off'||!config.location||pending)return
  const key=locationKey(config.location)
  if(!force&&(!foreground()||weatherDue()>Date.now()))return
  const token=++generation;pending=true;paint();updateStatus()
  try{
   const data=await native('weather',config.location.latitude,config.location.longitude)
   if(token!==generation)return
   cache={key,at:Date.now(),value:normalize(data)};error='';resetRetry(retries.weather);write('fuxi.weather.cache',cache)
  }catch(e){if(token===generation){error=e.message;failed(retries.weather)}}
  finally{if(token===generation){pending=false;paint();updateStatus();schedule()}}
 }
 function change(patch){
  const before=locationKey(config.location),wasOnline=config.online,prev=config
  const oldMode=config.mode
  config=preferences({...config,...patch});write('fuxi.weather',config)
  if(wasOnline!==config.online){
   window.Mobile?.setOnline?.(config.online)
   if(!config.online){
    for(const req of requests.values()){clearTimeout(req.timer);req.reject(Error('联网功能已关闭'))}
    requests.clear()
    updateToken++;timeToken++;timeBusy=updateBusy=false
    updateError=timeError='';offset=syncedAt=lastTimeAttempt=0;tick(true)
    for(const job of Object.values(retries))resetRetry(job)
   }
  }
  if(wasOnline!==config.online||before!==locationKey(config.location)||(oldMode==='off')!==(config.mode==='off')){
   generation++;pending=false;error='';resetRetry(retries.weather)
  }
  if(prev.autoWeather!==config.autoWeather||prev.weatherMinutes!==config.weatherMinutes)resetRetry(retries.weather)
  if(prev.autoTime!==config.autoTime||prev.timeMinutes!==config.timeMinutes)resetRetry(retries.time)
  if(prev.autoTime&&!config.autoTime)clearTime(false)
  if(prev.autoUpdate!==config.autoUpdate){
   resetRetry(retries.update)
   if(!config.autoUpdate){updateToken++;updateBusy=false}
  }
  paint();updateStatus();runDue();schedule()
 }
 async function locate(){
  const loc=await native('locate')
  change({location:{name:'当前位置',latitude:loc.latitude,longitude:loc.longitude}})
  return loc
 }
 function clearTime(defer=true){
  timeToken++;timeBusy=false;offset=syncedAt=delay=0;timeError=''
  lastTimeAttempt=defer?Date.now():0
  resetRetry(retries.time);tick(true);updateStatus();schedule()
 }
 async function syncTime(manual=false){
  if(!config.online||timeBusy)return
  const token=++timeToken;timeBusy=true;updateStatus()
  try{
   const a=await native('timeSync')
   if(token!==timeToken)return
   if(!Number.isFinite(a.offset)||!Number.isFinite(a.delay))throw Error('校时数据无效')
   offset=a.offset;delay=a.delay;lastTimeAttempt=syncedAt=Date.now()
   timeError='';resetRetry(retries.time);tick(true)
   if(manual)notify('校准成功 · '+(offset>=0?'+':'')+offset+' ms')
  }catch(e){
   if(token!==timeToken)return
   timeError=e.message;failed(retries.time);if(manual)notify(timeError)
  }finally{if(token===timeToken){timeBusy=false;updateStatus();schedule()}}
 }
 function newer(remote,local=appVersion){
  const parse=x=>/^v?\d+(\.\d+)*$/i.test(x)?x.replace(/^v/i,'').split('.').map(Number):null
  const a=parse(remote),b=parse(local);if(!a||!b)return false
  for(let i=0;i<Math.max(a.length,b.length);i++){if((a[i]||0)!==(b[i]||0))return (a[i]||0)>(b[i]||0)}
  return false
 }
 async function checkUpdate(manual=false){
  if(!config.online||updateBusy)return
  const token=++updateToken;updateBusy=true;updateStatus()
  try{
   const data=await native('checkRelease')
   if(token!==updateToken)return
   if(typeof data?.tag!=='string'||!/^v?\d+(\.\d+){1,2}$/.test(data.tag))throw Error('更新服务未返回有效的稳定版本')
   release={tag:data.tag,at:Date.now()};write('fuxi.release',release)
   updateError='';resetRetry(retries.update);retries.update.at=Infinity
   if(newer(release.tag))notify('发现新版本 '+release.tag+'，可在更多中查看')
   else if(manual)notify('已是最新稳定版本')
  }catch(e){
   if(token!==updateToken)return
   updateError=e.message;failed(retries.update)
   if(manual)notify(updateError)
  }finally{if(token===updateToken){updateBusy=false;updateStatus();schedule()}}
 }
 const icons={
  sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3M5 5l2 2m10 10 2 2m0-14-2 2M7 17l-2 2"/>',
  moon:'<path d="M20 15A8.5 8.5 0 0 1 9 4a9 9 0 1 0 11 11Z"/>',
  cloud:'<path d="M6 17a4 4 0 1 1 .6-8 6 6 0 0 1 11.1 1A3.5 3.5 0 1 1 19 17Z"/>',
  rain:'<path d="M6 14a4 4 0 1 1 .6-8 6 6 0 0 1 11.1 1A3.5 3.5 0 1 1 19 14ZM8 17l-1 3m5-3-1 3m5-3-1 3"/>',
  snow:'<path d="M12 3v18M4.2 7.5l15.6 9M4.2 16.5l15.6-9M9 5l3 3 3-3M9 19l3-3 3 3"/>',
  fog:'<path d="M3 7h15M6 11h15M3 15h15M6 19h15"/>',
  storm:'<path d="M6 14a4 4 0 1 1 .6-8 6 6 0 0 1 11.1 1A3.5 3.5 0 1 1 19 14M13 12l-4 5h4l-2 5"/>',
  wind:'<path d="M3 8h13a3 3 0 1 0-3-3M3 12h18M3 16h11a3 3 0 1 1-3 3"/>'
 }
 function paint(){
  const data=snapshot(),badge=document.querySelector('#weatherBadge')
  if(!badge)return
  badge.hidden=config.mode==='off'||!config.online
  if(!badge.hidden){
   const icon=data?(data.kind==='sun'&&!data.day?'moon':data.kind==='overcast'?'cloud':data.kind):'cloud'
   badge.innerHTML='<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round">'+icons[icon]+'</svg>'
   const text=document.createElement('span');text.textContent=data?Math.round(data.temp)+'°'+(data.stale?' · 缓存':''):'天气';badge.append(text)
   badge.title=data?kinds[data.kind]:'设置天气'
  }
  WeatherEffects.set(config,data)
 }
 function stamp(at){
  const date=new Date(at)
  return date.toLocaleString('zh-CN',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'})
 }
 function updateStatus(){
  const e=document.querySelector('#weatherStatus')
  const lastWeather=cache?.key===locationKey(config.location)?'更新于 '+stamp(cache.at):''
  if(e)e.textContent=config.mode==='off'?'开启简洁或沉浸模式后即可显示天气':!config.online?'联网已关闭，真实天气已暂停':
   pending?'正在获取天气…':!config.location?'尚未选择城市':[error,lastWeather].filter(Boolean).join(' · ')||(config.autoWeather?'等待刷新':'请点「刷新真实天气」')
  const t=document.querySelector('#clockSyncStatus')
  if(t)t.textContent=timeBusy?'校准中…':[timeError,syncedAt?'上次校准 '+stamp(syncedAt)+' · 偏差 '+offset+' ms · 往返 '+delay+' ms':'未校准'].filter(Boolean).join(' · ')
  const u=document.querySelector('#releaseStatus')
  if(u){
   const cached=release?.at?'上次成功检查 '+stamp(release.at)+' · '+release.tag:''
   const status=release?.at&&!updateError&&retries.update.at===Infinity?
    (newer(release.tag)?'发现新版本 '+release.tag:'已是最新稳定版本'):''
   u.textContent=updateBusy?'正在检查 GitHub 稳定版本…':[updateError||status,cached].filter(Boolean).join(' · ')||'尚未检查更新'
  }
  const checkNow=document.querySelector('#checkNow')
  if(checkNow)checkNow.disabled=updateBusy||!config.online
 }
 function select(label,options,value,onchange){
  const row=add('label',label),el=document.createElement('select')
  for(const [id,name] of options){const o=document.createElement('option');o.value=id;o.textContent=name;el.append(o)}
  el.value=String(value);el.onchange=()=>onchange(el.value);row.append(el);return el
 }
 function check(label,key,fn){
  const get=field(label,config[key],'checkbox');art.lastChild.onchange=()=>{change({[key]:get()});fn?.(get())}
 }
 function intervalControl(label,key,enabledKey){
  const options=[[15,'15 分钟'],[30,'30 分钟'],[60,'1 小时'],[180,'3 小时'],[360,'6 小时']]
  const custom=!options.some(([minutes])=>config[key]===minutes)
  const dropdown=select(label,[...options,['custom','自定义']],custom?'custom':config[key],v=>{
   if(v==='custom'){edit.hidden=false;input.value=config[key];input.focus();input.select();return}
   edit.hidden=true;change({[key]:Number(v)})
  })
  dropdown.id=key
  const edit=add('label','自定义分钟数'),input=document.createElement('input')
  edit.className='interval-entry';edit.hidden=!custom
  input.type='number';input.inputMode='numeric';input.min=1;input.step=1;input.value=config[key]
  input.onchange=()=>{
   const v=Number(input.value)
   if(!validMinutes(v)){input.value=config[key];return}
   change({[key]:v})
  }
  input.onkeydown=e=>{if(e.key==='Enter')input.blur()}
  edit.append(input)
  const refreshControl=()=>{
   dropdown.disabled=input.disabled=!config[enabledKey]
   if(dropdown.value==='custom'&&edit.hidden===false)input.value=config[key]
  }
  refreshControl()
  return refreshControl
 }
 function citySearch(){
  panel('选择城市')
  const get=field('城市名称','','text'),input=art.lastChild.querySelector('input');input.maxLength=100;input.placeholder='例如 杭州'
  const info=add('p',''),results=add('div','')
  let version=0
  const search=async()=>{
   const name=get(),id=++version;results.replaceChildren();info.textContent='搜索中…'
   try{
    const data=await native('cities',name)
    if(id!==version||!results.isConnected)return
    info.textContent=data.results?.length?'选择城市':'未找到城市'
    for(const c of data.results||[]){
     if(!Number.isFinite(c.latitude)||!Number.isFinite(c.longitude))continue
     const b=document.createElement('button');b.textContent=[c.name,c.admin1,c.country].filter(Boolean).join(' · ')
     b.onclick=()=>{change({location:{name:c.name,latitude:c.latitude,longitude:c.longitude}});backPanel();const existing=document.querySelector('#weatherLocation');if(existing)existing.textContent='当前：'+c.name;updateStatus()};results.append(b)
    }
   }catch(e){if(id===version)info.textContent=e.message}
  }
  btn('搜索',search,1);input.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();search()}}
 }
 function networkRow(){
  const row=add('div','');row.className='row'
  const open=btn('联网功能   ›',networkSettings)
  const toggle=document.createElement('input')
  toggle.id='networkMaster';toggle.type='checkbox';toggle.checked=config.online
  toggle.setAttribute('aria-label','联网功能总开关')
  toggle.onchange=()=>change({online:toggle.checked})
  row.append(open,toggle)
 }
 function networkSettings(){
  panel('联网功能')
  add('small',config.online?'已开启 · 应用在前台时按各项间隔刷新，返回时补一次到期的请求。':'总开关已关闭。可先设置各项功能，开启联网后生效。')
  btn('天气设置   ›',settings)
  btn('网络校时   ›',timeSettings)
  btn('检查更新   ›',updateSettings)
 }
 function onlineButton(label,fn,primary){
  const b=btn(label,fn,primary)
  b.disabled=!config.online
  return b
 }
 function offlineHint(){
  if(!config.online)add('small','请在「更多」打开「联网功能」右侧的开关。')
 }
 function settings(){
  panel('天气设置')
  select('显示模式',[['off','关闭'],['simple','简洁'],['immersive','沉浸']],config.mode,v=>change({mode:v}))
  offlineHint()
  const place=add('p','当前：'+(config.location?.name||'未选城市'));place.id='weatherLocation'
  onlineButton('自动定位（近似位置）',async()=>{try{await locate();place.textContent='当前：当前位置'}catch(e){notify(e.message)}})
  onlineButton('手动选择城市',citySearch)
  onlineButton('刷新真实天气',()=>{if(config.mode==='off'||!config.location)return notify('请选择显示模式和城市或当前位置');refresh(true)})
  add('small','天气数据由 Open-Meteo 提供。手动选城市无需定位权限。仅点「自动定位」时请求近似位置。')
  add('small','').id='weatherStatus'
  check('自动刷新天气','autoWeather',()=>refreshControl())
  const refreshControl=intervalControl('天气刷新间隔','weatherMinutes','autoWeather')
  add('small','关闭自动刷新后，仅在点击「刷新真实天气」时获取天气。')
  select('渲染帧率',[['30','30 FPS · 省电'],['60','60 FPS · 流畅']],config.fps,v=>change({fps:+v}))
  check('学习模式减弱天气效果','studyReduce')
  updateStatus()
 }
 function timeSettings(){
  panel('网络校时');offlineHint()
  check('自动校准时间','autoTime',()=>refreshControl())
  const refreshControl=intervalControl('自动校准间隔','timeMinutes','autoTime')
  add('small','仅修正时钟显示；不修改设备时间、倒计时、番茄钟、秒表或考试计时。')
  add('p','').id='clockSyncStatus'
  onlineButton('立即校准',()=>syncTime(true),1)
  btn('清除本次校准',()=>clearTime())
  updateStatus()
 }
 function updateSettings(){
  panel('检查更新');offlineHint()
  check('自动检查更新','autoUpdate')
  add('small','当前版本 '+appVersion)
  add('p','').id='releaseStatus'
  onlineButton('立即检查',()=>checkUpdate(true),1).id='checkNow'
  onlineButton('查看最新版本',()=>window.Mobile?.latest())
  add('small','只读取公开仓库的稳定发布信息，不自动下载安装。')
  updateStatus()
 }
 function init(){
  window.Mobile?.setOnline?.(config.online)
  document.querySelector('#weatherBadge').onclick=settings
  window.weatherNetworkReady=networkReady
  window.weatherPause=()=>{paused=true;clearTimeout(timer)}
  window.weatherResume=()=>{paused=false;runDue();paint()}
  window.addEventListener('online',networkReady)
  document.addEventListener('visibilitychange',()=>{
   if(document.hidden)clearTimeout(timer)
   else{runDue();paint()}
  })
  paint();runDue()
 }
 return {init,networkRow,clockDate:()=>new Date(Date.now()+offset),snapshot,normalize,newer,refresh}
})()
