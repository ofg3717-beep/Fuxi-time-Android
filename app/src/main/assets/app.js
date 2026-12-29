'use strict'
const $=q=>document.querySelector(q), M=window.Mobile, now=()=>Date.now(), pad=n=>String(n).padStart(2,'0')
const names=['时钟','倒计时','番茄钟','秒表','考试']
const fresh=()=>({start:0,ms:0,alerted:false,laps:[],stage:0,rest:false})
const s=JSON.parse(localStorage.fuxi||'null')||{mode:0,seconds:true,date:true,awake:true,auto:true,projects:[{name:'自习',time:25,rest:5,rounds:4,free:false,over:true}],exams:[{name:'模拟考试',steps:'选择题 20\n填空题 20\n计算题 60\n简答题 20'}],pi:0,ei:0,count:600,over:true,ts:names.map(fresh),logs:[]}
let m=s.mode, t=s.ts[m], hideTimer,toastTimer,dialog=$('dialog'),art=$('article'),nav=$('nav'),lens=$('#lens'),cards=$('#cards')
const save=()=>localStorage.fuxi=JSON.stringify(s),proj=()=>s.projects[s.pi],exam=()=>s.exams[s.ei]
function steps(){return exam().steps.split('\n').map(x=>{let i=x.lastIndexOf(' ');return [x.slice(0,i),Number(x.slice(i+1))]})}
function limit(i){let r=s.ts[i],p=proj();return 1000*([0,s.count,60*(r.rest?p.rest:p.free?0:p.time),0,60*steps().reduce((a,b)=>a+b[1],0)][i])}
function elapsed(r){return r.ms+(r.start?Math.max(0,now()-r.start):0)}
function notify(msg){$('#toast').textContent=msg;clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('#toast').textContent='',2600)}
function parts(n){return [Math.floor(n/3600),Math.floor(n/60)%60,n%60].map(pad)}
function duration(ms){return parts(Math.floor(ms/1000)).join(':')}
function alarm(i){
 let r=s.ts[i],n=limit(i),end=r.start&&n&&!r.alerted?r.start+n-r.ms:0
 M?.alarm(i,end,names[i]+'时间到')
 if(i===4){
  let last=0
  steps().forEach((v,j)=>{last+=v[1]*60000;let when=end-n+last
    if(j<steps().length-1)M?.alarm(50+j,when>now()?when:0,'已到第 '+(j+1)+' 阶段计划结束时间')
  })
 }
 if(i===4) [30,15,5].forEach((v,j)=>M?.alarm(10+j,end-v*60000>now()?end-v*60000:0,'考试剩余 '+v+' 分钟'))
 if(M)M.live(i,r.start>0,names[i],end||r.start-r.ms,!!end)
}
function update(i){save();alarm(i);if(i===m){t=s.ts[i];render();tick(true)}}
function toggle(){
 if(t.start){t.ms=elapsed(t);t.start=0}
 else{if(t.alerted&&!(m===1?s.over:m===2&&!t.rest&&proj().over))return finish();M?.permit();t.start=now()}
 update(m);wake()
}
function storeSession(id,r,ms){
 if(!ms)return
 const item={ms,at:now()}
 if(id===2&&!r.rest)item.name=proj().name
 else if(id===4){
  const a=steps()
  item.name=exam().name
  item.detail=r.laps.concat(ms).map((v,i)=>a[i][0]+' '+duration(v-(r.laps[i-1]||0))).join(' · ')
 }else if(id===3){
  item.name='秒表';item.detail=r.laps.map((x,i)=>'#'+(i+1)+' '+duration(x)).join(' · ')
 }else return
 s.logs.unshift(item)
}
function finish(){
 let ms=elapsed(t),r=fresh(),p=proj()
 storeSession(m,t,ms)
 if(m===2){
  if(t.rest){r.stage=t.stage+1}
  else if(t.stage+1<p.rounds){r.stage=t.stage;r.rest=true}
  else notify('本组专注已完成')
 }
 s.ts[m]=r;update(m);dismissPanel()
}
function tick(force=false){
 for(let i of [1,2,4]){
  let r=s.ts[i],n=limit(i)
  if(!r.start||!n||r.alerted||elapsed(r)<n)continue
  r.alerted=true
  if(i===4||(i===1&&!s.over)||(i===2&&(r.rest||!proj().over))){r.ms=n;r.start=0}
  notify(names[i]+'时间到');update(i);wake()
 }
 if(dialog.open&&!force)return
 let d=new Date(),a=elapsed(t),n=limit(m),q=n?Math.abs(n-a):a,
 arr=parts(n&&a<n?Math.ceil(q/1000):Math.floor(q/1000)),desc='',status='',title=names[m]
 if(!m){
  arr=[pad(s.h12?d.getHours()%12||12:d.getHours()),pad(d.getMinutes()),pad(d.getSeconds())]
  if(!s.seconds)arr.pop()
  title=s.date?d.toLocaleDateString('zh-CN',{month:'long',day:'numeric',weekday:'long'}):''
  if(s.lunar)desc=d.toLocaleDateString('zh-CN-u-ca-chinese',{month:'long',day:'numeric'})
  if(s.h12)desc+=' '+(d.getHours()<12?'AM':'PM')
 }else{
  desc=t.alerted?(a>n?'已超时':'时间到'):t.start?'计时中':t.ms?'已暂停':''
  if(m===2){
   title=proj().name+' ﹀'
   desc=(t.rest?'休息':proj().free?'自由专注':'专注')+' · 第 '+(t.stage+1)+' / '+proj().rounds+' 轮 '+desc
   status=t.rest?'跳过休息':(a?'结束并记录':'')
  }
  if(m===1){title='倒计时 ﹀';if(t.start&&!t.alerted)desc='预计 '+new Date(now()+n-a).toTimeString().slice(0,5)+' 结束'}
  if(m===3){arr=watchParts(a);status=t.laps.length?'分段记录 · '+t.laps.length:''}
  if(m===4){title=exam().name+' ﹀';let step=steps()[t.stage];desc=step[0]+' · '+duration(a-(t.laps[t.laps.length-1]||0))+' / '+step[1]+' 分钟';status=t.alerted?'结束并记录':t.stage+1<steps().length?'下一题型 →':'完成考试'}
  if(m!==3&&arr[0]==='00'&&m===2)arr.shift()
 }
 for(let [id,v] of Object.entries({title,desc,status}))if($('#'+id).textContent!==v)$('#'+id).textContent=v
 dialView(cards,arr,s.face,m===3?'none':s.effect,m===3)
 syncWatch()

}
function render(){
 syncWatch()
 document.body.classList.toggle('light',!!s.light);M?.awake(s.awake)
 cards.replaceChildren();delete cards.dataset.layout
 let box=$('#actions');box.innerHTML=''
 function icon(label,path,fn,primary=false){
  let e=document.createElement('button');e.ariaLabel=label;e.className=primary?'primary':''
  e.innerHTML='<svg viewBox="0 0 24 24"><path d="'+path+'" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2.4"/></svg>'
  e.onclick=fn;box.append(e)
 }
 if(m){
  icon(t.start?'暂停':'开始',t.start?'M8 5V19M16 5V19':'M6 4L19 12L6 20Z',toggle,true)
  if(m===3&&t.start)icon('分段','M5 21V4H19L16 9L19 14H5',()=>{t.laps.push(elapsed(t));save()})
  if(m===3&&(elapsed(t)||t.start))icon('保存','M5 5H19V19H5Z',finish)
  icon('重置','M20 10A8 8 0 1 0 19 16M20 4V10H14',()=>{panel('清空本次计时？');btn('确认重置',()=>{s.ts[m]=fresh();update(m);dismissPanel()},1)})
 }
}
// Start the full idle interval only after an interaction or page transition.
const touches=new Set()
let switchingUntil=0
function wake(){
 clearTimeout(hideTimer)
 document.body.classList.remove('hide')
 if(editing||!s.auto||dialog.open||touches.size||document.hidden)return
 hideTimer=setTimeout(()=>{
  if(!editing&&s.auto&&!dialog.open&&!document.hidden&&!touches.size)
   document.body.classList.add('hide')
 },5000+Math.max(0,switchingUntil-performance.now()))
}
document.addEventListener('pointerdown',e=>{touches.add(e.pointerId);wake()},true)
function releaseTouch(e){touches.delete(e.pointerId);wake()}
for(const type of ['pointerup','pointercancel'])document.addEventListener(type,releaseTouch,true)
function resetInteraction(){touches.clear();wake()}
window.addEventListener('blur',resetInteraction)
window.addEventListener('focus',resetInteraction)
window.addEventListener('resize',wake)
document.addEventListener('visibilitychange',resetInteraction)
initStyle()
const defaults=names.map((_,id)=>id)
if(!Array.isArray(s.dock)||!s.dock.length||new Set(s.dock).size!==s.dock.length||
   !s.dock.every(id=>defaults.includes(id)))s.dock=defaults.slice()

// Do not orphan counters that were hidden in previous versions.
for(const id of defaults)if(s.ts[id].start&&!s.dock.includes(id))s.dock.push(id)
function selectTab(){
 const at=s.dock.indexOf(m)
 lens.style.opacity=at<0?0:1
 lens.style.transform='translateX('+100*Math.max(0,at)+'%)'
 nav.querySelectorAll('button').forEach(b=>{
  const active=+b.dataset.mode===m
  b.classList.toggle('on',active)
  b.setAttribute('aria-pressed',active)
 })
}
function drawDock(){
 nav.dataset.bar=s.bar
 nav.style.setProperty('--count',s.dock.length)
 nav.replaceChildren(lens,...s.dock.map(id=>{
  const button=document.createElement('button')
  tabLabel(button,id,s.bar);button.dataset.mode=id
  button.onclick=e=>{if(e.detail===0)go(id)}
  return button
 }))
 selectTab()
}
function go(i){
 if(!s.dock.includes(i)){s.dock.push(i);drawDock()}
 switchingUntil=performance.now()+(reduced.matches?0:285)
 const changed=m!==i
 swapPage(m,i)
 m=s.mode=i;t=s.ts[i];save();dismissPanel();wake()
 selectTab()
 if(changed||!cards.childElementCount||dialog.open)render()
 tick(true)
}
bindEditor()
drawDock()
function panel(title){openPanel(title)}
dialog.oncancel=e=>{e.preventDefault();backPanel()}
$('#close').onclick=backPanel
// A backdrop press must also end outside, with no scroll or drag.
let outsideTap=null,consumedTap=null
// Android may dispatch a compatibility click to the newly restored parent.
window.addEventListener('pointerdown',()=>{consumedTap=null},true)
window.addEventListener('click',e=>{
 const tap=consumedTap
 if(!tap||performance.now()-tap.time>800)return
 if(Math.hypot(e.clientX-tap.x,e.clientY-tap.y)>20)return
 e.preventDefault()
 e.stopImmediatePropagation()
},true)
function outside(e){
 const r=dialog.getBoundingClientRect()
 return e.target===dialog&&(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)
}
dialog.addEventListener('pointerdown',e=>{
 outsideTap=e.isPrimary&&e.button===0&&outside(e)?{id:e.pointerId,x:e.clientX,y:e.clientY}:null
})
dialog.addEventListener('pointercancel',()=>{outsideTap=null})
dialog.addEventListener('pointermove',e=>{
 if(outsideTap&&Math.hypot(e.clientX-outsideTap.x,e.clientY-outsideTap.y)>10)outsideTap=null
})
dialog.addEventListener('pointerup',e=>{
 const tap=outsideTap
 outsideTap=null
 if(tap&&tap.id===e.pointerId&&outside(e)&&Math.hypot(e.clientX-tap.x,e.clientY-tap.y)<=10){
  consumedTap={time:performance.now(),x:e.clientX,y:e.clientY}
  e.preventDefault()
  e.stopPropagation()
  backPanel()
 }
})
dialog.onclose=()=>{outsideTap=null;tick();wake()}
function add(tag,str){let el=document.createElement(tag);el.textContent=str;art.append(el);return el}
function btn(label,fn,primary){let el=add('button',label);el.onclick=fn;if(primary)el.className='go';return el}
function field(label,value,type='number',max=999){
 let row=add('label',''),copy=document.createElement('div'),e=document.createElement('input');e.type=type;copy.textContent=label;row.append(copy)
 if(type==='checkbox')e.checked=!!value;else e.value=value
 e.maxLength=16;e.min=0;e.max=max;row.append(e);
 return ()=>type==='checkbox'?e.checked:type==='number'?Math.min(max,Math.max(0,Math.floor(+e.value))):e.value.trim()
}
function comfort(){
 let d=new Date();$('main').style.transform=s.drift?'translate('+Math.round(4*Math.sin(d/60000))+'px,'+Math.round(4*Math.cos(d/60000))+'px)':''
 M?.dim(!!s.night&&(d.getHours()>=22||d.getHours()<7))
}
function countdown(){
 panel('设置倒计时')
 if(t.start||elapsed(t)){add('p','请先重置本次计时。');return}
 let a=parts(s.count),[h,min,sec]=wheels([['小时',a[0],23],['分钟',a[1],59],['秒',a[2],59]]),o=field('结束后继续计时',s.over,'checkbox')
 btn('保存',()=>{s.count=Math.max(1,h()*3600+min()*60+sec());s.over=o();save();dismissPanel();tick()},1)
}
function projects(ex){
 const list=ex?s.exams:s.projects,key=ex?'ei':'pi',mode=ex?4:2
 panel(ex?'考试模板':'专注项目')
 let r=s.ts[mode]
 if(r.start||r.ms||r.stage||r.rest){
  add('p','当前有未结束的计时。切换前请先完成或重置。');btn('返回计时',()=>go(mode),1);return
 }
 list.forEach((p,i)=>{
  btn((i===s[key]?'●  ':'')+p.name+'   ·   '+(ex?p.steps.split('\n').length+' 个阶段':p.free?'自由专注':p.time+' 分钟'),()=>{s[key]=i;go(mode)})
 })
 btn(ex?'编辑当前模板':'编辑当前项目',()=>edit(s[key]))
 btn(ex?'新建考试模板':'新建专注项目',()=>edit(-1),1)
 function edit(i){
  panel(i<0?'新建':'编辑')
  let p=list[i]||{},name=field('名称',p.name||'','text'),read
  if(ex){
   add('p','每行填写题型和分钟数，中间用空格隔开。考试总时长为各阶段之和。剩余 30、15、5 分钟时发送系统提醒。')
   let e=add('textarea',p.steps||'选择题 20\n填空题 20\n计算题 60\n简答题 20');e.style='width:100%;font:inherit;line-height:2;background:transparent;color:inherit;border:1px solid #888;border-radius:12px;padding:10px';e.rows=5
   read=()=>({steps:e.value.trim()})
  }else{
   let [time,rest,rounds]=wheels([['专注 · 分',p.time||25,999,1],['休息 · 分',p.rest||5,999,1],['轮数',p.rounds||4,99,1]]),free=field('自由正计时',p.free,'checkbox'),over=field('结束后继续计时',p.over??true,'checkbox')
   read=()=>({time:time()||25,rest:rest()||5,rounds:rounds()||1,free:free(),over:over()})
  }
  let error=add('p','')
  btn('保存并使用',()=>{
   let item={name:name(),...read()}
   if(!item.name||list.some((v,j)=>j!==i&&v.name===item.name)){error.textContent='请输入不重复的名称';return}
   if(ex&&item.steps.split('\n').length>20){error.textContent='最多 20 个阶段';return}
   if(ex&&!item.steps.split('\n').every(x=>/^.{1,20} [1-9][0-9]{0,2}$/.test(x))){error.textContent='格式示例：选择题 20';return}
   let j=i<0?list.length:i;list[j]=item;s[key]=j;go(mode)
  },1)
  if(i>=0&&list.length>1)btn('删除此项',()=>{panel('删除此项？');btn('确认删除',()=>{list.splice(i,1);s[key]=0;save();returnToList(ex?"考试模板":"专注项目");projects(ex)},1)})
 }
}
function stats(period=0){
 panel('学习记录')
 let d=new Date();d.setHours(0,0,0,0)
 if(period===1)d.setDate(d.getDate()-(d.getDay()+6)%7)
 if(period===2)d.setDate(1)
 if(period===3)d.setMonth(0,1)
 let a=s.logs.filter(x=>x.at>=+d),total=0,groups=new Map(),hours=Array(24).fill(0)
 for(let r of a){total+=r.ms;groups.set(r.name,(groups.get(r.name)||0)+r.ms);hours[new Date(r.at).getHours()]+=r.ms}
 btn(['今日','本周','本月','今年'][period]+'   '+duration(total)+'   ↻',()=>stats((period+1)%4))
 add('small','点击上方切换周期 · 按记录结束时间统计')
 for(let [k,v] of groups)add('p',k+'   '+duration(v)+'   '+Math.round(100*v/total)+'%')
 if(total)add('small','记录最集中的结束时段  '+hours.indexOf(Math.max(...hours))+' 时')
 add('h3','近 56 天')
 let heat=add('div','');heat.id='heat'
 for(let i=55;i>=0;i--){let q=new Date();q.setDate(q.getDate()-i);let sum=s.logs.reduce((n,r)=>n+(new Date(r.at).toDateString()===q.toDateString()?r.ms:0),0);let el=document.createElement('i');el.style.opacity=.09+Math.min(.91,sum/7200000);el.title=q.toLocaleDateString()+' '+duration(sum);heat.append(el)}
 btn('＋ 补录',()=>record())
 for(let r of a){btn(new Date(r.at).toLocaleString('zh-CN')+' · '+r.name+' '+duration(r.ms),()=>record(r));if(r.detail)add('small',r.detail)}
 function record(r){
  panel('编辑记录')
  let name=field('名称',r?.name||proj().name,'text'),minutes=field('分钟',r?Math.floor(r.ms/60000):25,'number',1440),sec=field('秒',r?Math.floor(r.ms/1000)%60:0,'number',59)
  let d=new Date(r?.at||now()),date=field('日期',d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate()),'date')
  btn('保存',()=>{let ms=minutes()*60000+sec()*1000,at=+new Date(date()+'T'+d.toTimeString().slice(0,8));if(!ms||!at||!name()||at>now()){add('small','请检查日期、名称和时长');return}let item={...r,name:name(),ms,at};if(r)s.logs.splice(s.logs.indexOf(r),1);s.logs.unshift(item);s.logs.sort((x,y)=>y.at-x.at);save();returnToList("学习记录");stats(period)},1)
  if(r)btn('删除',()=>{panel('删除记录？');btn('确认删除',()=>{s.logs.splice(s.logs.indexOf(r),1);save();returnToList("学习记录");stats(period)},1)})
 }
}
$('#title').onclick=()=>[settings,countdown,()=>projects(false),()=>$('#status').click(),()=>projects(true)][m]()
$('#status').onclick=()=>{
 if(m===3){panel('分段记录');t.laps.forEach((v,i)=>add('p',(i+1)+'　'+duration(v-(t.laps[i-1]||0))+'　累计 '+duration(v)));return}
 if(m===4&&!t.alerted&&t.stage+1<steps().length){if(!t.start)return notify('请先开始计时');t.laps.push(elapsed(t));t.stage++;save();return}
 if(m===2||m===4){if(!elapsed(t)&&!t.rest)return;panel(t.rest?'结束休息？':'结束本次并保存？');btn('确认',finish,1)}
}
$('#stats').onclick=()=>stats();$('#more').onclick=settings
function refreshApp(){resetInteraction();tick();comfort();for(let i of [1,2,3,4])if(s.ts[i].start)alarm(i)}
function watchParts(ms){
 return [pad(Math.floor(ms/60000)),pad(Math.floor(ms/1000)%60),pad(Math.floor(ms/10)%100)]
}
let watchFrame=0
function syncWatch(){
 if(!watchFrame&&m===3&&t.start)watchFrame=requestAnimationFrame(paintWatch)
}
function paintWatch(){
 watchFrame=0
 if(m!==3||!t.start||dialog.open||editing||document.hidden)return
 dialView(cards,watchParts(elapsed(t)),s.face,'none',true)
 syncWatch()
}
fitScreen();go(m);refreshApp()
setInterval(tick,200);setInterval(comfort,60000)
function restoreData(raw){
 try{
  let data=JSON.parse(raw)
  if(data.version!==1)throw Error()
  const valid=(v,max)=>Number.isInteger(v)&&v>0&&v<=max
  const label=x=>typeof x==='string'&&x.length>0&&x.length<=16
  const P=data.projects.map(({name,time,rest,rounds,free,over})=>{
   if(!label(name)||!valid(time,999)||!valid(rest,999)||!valid(rounds,99))throw Error()
   return {name,time,rest,rounds,free:!!free,over:!!over}
  })
  const E=data.exams.map(({name,steps})=>{
   if(!label(name)||typeof steps!=='string'||steps.split('\n').length>20||!steps.split('\n').every(x=>/^.{1,20} [1-9][0-9]{0,2}$/.test(x)))throw Error()
   return {name,steps}
  })
  const L=data.logs.map(({name,ms,at,detail})=>{
   if(!label(name)||!valid(ms,1e12)||!valid(at,1e13))throw Error()
   return {name,ms,at,detail:typeof detail==='string'?detail:''}
  })
  panel('合并本地数据？')
  add('p',L.length+' 条记录，'+P.length+' 个项目，'+E.length+' 个考试模板。已有同名模板保持不变。')
  btn('确认合并',()=>{
   let next=JSON.parse(JSON.stringify(s))
   for(let [list,items,key] of [[next.projects,P,x=>x.name],[next.exams,E,x=>x.name],[next.logs,L,x=>x.at+'|'+x.name]]){
    let keys=new Set(list.map(key));for(let item of items)if(!keys.has(key(item))){keys.add(key(item));list.push(item)}
   }
   next.logs.sort((a,b)=>b.at-a.at)
   try{localStorage.fuxi=JSON.stringify(next);s.projects=next.projects;s.exams=next.exams;s.logs=next.logs;stats()}catch{add('p','空间不足，未合并')}
  },1)
 }catch{panel('无法读取');add('p','请使用 Fuxi time 导出的 JSON 备份。')}
}

function fitScreen(){
 const resize=()=>document.body.style.setProperty('--screen',Math.min(innerHeight,window.visualViewport?.height||innerHeight)+'px')
 resize()
 window.visualViewport?.addEventListener('resize',resize)
 window.addEventListener('resize',resize)
 cards.onclick=()=>{
  if(m===1)countdown()
  if(m!==2)return
  if(t.start||t.ms||t.stage||t.rest)return notify('请先结束或重置本组专注')
  const p=proj()
  panel(p.name)
  const [time,rest,rounds]=wheels([['专注 · 分',p.time,999,1],['休息 · 分',p.rest,999,1],['轮数',p.rounds,99,1]])
  const free=field('自由正计时',p.free,'checkbox'),over=field('结束后继续计时',p.over,'checkbox')
  btn('保存',()=>{Object.assign(p,{time:time(),rest:rest(),rounds:rounds(),free:free(),over:over()});save();dismissPanel();tick()},1)
 }
}
function wheels(columns){
 const group=add('div','');group.className='wheels'
 return columns.map(([label,initial,max,min=0])=>{
  const col=document.createElement('div')
  group.append(col)
  col.innerHTML='<small></small><div class="dial"><div><span></span><span></span><input type="number" inputmode="numeric"><span></span><span></span></div></div>'
  col.firstChild.textContent=label
  const dial=col.lastChild,rail=dial.firstChild,input=rail.children[2]
  input.setAttribute('aria-label',label);input.min=min;input.max=max
  let value=+initial,start,from,drag=false
  const clamp=v=>Math.max(min,Math.min(max,Math.floor(v)))
  function paint(v){
   value=clamp(v)
   for(let i of [-2,-1,1,2])rail.children[2+i].textContent=clamp(value+i)===value+i?pad(value+i):''
   input.value=pad(value)
  }
  paint(value)
  dial.ondragstart=e=>e.preventDefault()
  input.onmousedown=e=>e.preventDefault()
  input.onfocus=()=>input.select()
  input.onchange=()=>paint(+input.value)
  dial.onpointerdown=e=>{
   if(!e.isPrimary)return
   start=e.clientY;from=clamp(+input.value);drag=false
   rail.style.transition='none'
  }
  dial.onpointermove=e=>{
   if(start==null||!e.isPrimary)return
   let dy=e.clientY-start
   if(!drag&&Math.abs(dy)<6)return
   drag=true;dial.setPointerCapture(e.pointerId);input.blur()
   paint(from-Math.round(dy/44))
   rail.style.transform='translateY('+Math.min(22,Math.max(-22,dy+(value-from)*44))+'px)'
  }
  dial.onpointercancel=dial.onpointerup=()=>{
   start=null;rail.style.transition=reduced.matches?'none':'transform .24s cubic-bezier(.2,.9,.3,1.2)';rail.style.transform=''
  }
  dial.onclick=e=>{
   if(drag)return
   if(e.target===input){input.focus();input.select()}
   else paint(value+Math.sign(e.clientY-dial.getBoundingClientRect().top-66))
  }
  dial.onwheel=e=>{e.preventDefault();paint(value+Math.sign(e.deltaY))}
  return ()=>clamp(+input.value)
 })
}
function soundState(playing){
 const b=$('#sound')
 if(b){b.innerHTML='<svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" d="'+(playing?'M8 5v14M16 5v14':'M7 4L20 12L7 20Z')+'"/></svg>';b.ariaLabel=playing?'暂停白噪音':'播放白噪音'}
}
function settings(){
 panel('Fuxi time')
 const find=add('input','');find.id='findSetting';find.type='search';find.placeholder='搜索设置和说明';find.setAttribute('aria-label',find.placeholder);find.autocomplete='off'
 const sub=(label,fn)=>btn(label+'   ›',fn)
 function options(items){
  for(const [k,label] of Object.entries(items)){
   const f=field(label,s[k],'checkbox'),row=art.lastChild
   if(k==='drift'||k==='night'){
    const copy=row.firstElementChild
    copy.append(document.createElement('small'))
    copy.lastChild.textContent=k==='night'?'22:00 至次日 07:00 仅调暗应用画面，不改变系统亮度。':'每分钟轻移数字，减少长时间固定显示。'
   }
   row.onchange=()=>{s[k]=f();save();render();comfort();wake();tick()}
  }
 }
 sub('学习模式',()=>{panel('学习模式');sub('番茄钟项目',()=>projects(false));sub('考试模板',()=>projects(true));sub('学习统计',()=>stats())})
 sub('个性化',personalize)
 sub('控制盘管理',manageDock)
 sub('时钟与日期',()=>{panel('时钟与日期');options({seconds:'时钟显示秒',h12:'12 小时制',date:'显示日期',lunar:'显示农历'})})
 sub('外观与屏幕',()=>{panel('外观与屏幕');options({light:'浅色主题',awake:'屏幕常亮',drift:'防烧屏模式',night:'夜间降低亮度'})})
 if(M){
  const row=add('div','');row.className='row'
  row.append(sub('白噪音',()=>{panel('白噪音');btn('选择本地白噪音',()=>M.audio());add('p','选中后循环播放。回到更多，轻点播放键可暂停或继续。')}))
  const play=btn('',()=>M.toggleAudio());play.id='sound';row.append(play);soundState(false);M.audioState()
  sub('通知与勿扰',()=>{panel('通知与勿扰');btn(M.exact()?'系统通知、声音与振动':'允许精准闹钟',()=>M.settings());btn('系统勿扰设置',()=>M.quiet())})
  sub('数据备份',()=>{panel('数据备份')
   btn('导出学习记录与模板',()=>M.backup(JSON.stringify({version:1,logs:s.logs,projects:s.projects,exams:s.exams})))
   btn('从另一设备合并记录与模板',()=>M.restore())
   add('p','明文备份，请保存在个人设备上。同名模板保留本机版本。')
  })
 }
 options({auto:'5 秒后隐藏控制栏'})
 sub('检查更新',()=>{
  panel('检查更新')
  add('p','当前版本 0.9')
  add('p','在 GitHub 发布页核对最新版本号。需要更新时，在 Assets 中选择 APK 下载。')
  btn('查看最新版本',()=>M?M.latest():window.open('https://github.com/ofg3717-beep/Fuxi-time-Android/releases/latest','_blank','noopener'),1)
  btn('暂不更新',backPanel)
 })
 bindSearch(find)
}
function bindSearch(input){
 const original=[...art.children].slice(1)
 const index=[]
 const groups={
  学习模式:[['番茄钟项目','专注项目、休息、轮数、自由正计时、结束后继续计时'],['考试模板','每行填写题型和分钟数，中间用空格隔开。考试总时长为各阶段之和。剩余 30、15、5 分钟时发送系统提醒。'],['学习统计','学习记录']],
  个性化:Object.entries(sections).map(([key,title])=>[title,Object.values(styles[key]).join('、')]),
  控制盘管理:[['控制盘管理','至少保留一个入口。长按首页底栏可拖动排序，上滑移除，下滑加回。移除正在计时的入口前会先请你确认。'+names.join('、')]],
  时钟与日期:['时钟显示秒','12 小时制','显示日期','显示农历'],
  外观与屏幕:['浅色主题','屏幕常亮',['防烧屏模式','每分钟轻移数字，减少长时间固定显示。'],['夜间降低亮度','22:00 至次日 07:00 仅调暗应用画面，不改变系统亮度。']],
  白噪音:[['选择本地白噪音','选中后循环播放。回到更多，轻点播放键可暂停或继续。']],
  通知与勿扰:[['系统通知、声音与振动','允许精准闹钟'],'系统勿扰设置'],
  数据备份:['导出学习记录与模板','从另一设备合并记录与模板',['数据备份','明文备份，请保存在个人设备上。同名模板保留本机版本。']],
  检查更新:[['检查更新','当前版本 0.9。在 GitHub 发布页核对最新版本号。需要更新时，在 Assets 中选择 APK 下载。']]
 }
 for(const row of original){
  const source=row.querySelector('button')||row
  const group=source.textContent.split('›')[0].trim()
  const entries=groups[group]||[]
  if(!entries.some(v=>v[0]===group))index.push({source,group,title:group,detail:''})
  for(const item of entries){
   const [title,detail='']=Array.isArray(item)?item:[item]
   index.push({source,group,title,detail})
  }
 }
 const norm=v=>v.normalize('NFKC').toLowerCase().replace(/[\s，。、·:]/g,'')
 function score({title,detail,group},q){
  const head=norm(title),body=norm(detail)
  if(head===q)return 5
  if(head.includes(q))return 4
  if(body.includes(q))return 3
  for(const text of [head,body,norm(group)+head+body]){
   let i=0
   for(const c of text)if(c===q[i]&&++i===q.length)return text===head?2:1
  }
  return 0
 }
 input.oninput=()=>{
  const q=norm(input.value)
  for(const node of [...art.children])if(node!==input)node.remove()
  panelBody.scrollTop=0
  if(!q){art.append(...original);M?.audioState();return}
  const results=add('div','');results.id='hits'
  const matches=index.map(item=>({...item,rank:score(item,q)})).filter(x=>x.rank).sort((a,b)=>b.rank-a.rank)
  if(!matches.length)results.textContent='未找到相关设置'
  for(const {source,title,detail,group} of matches){
   if(source.tagName==='LABEL'){results.append(source);continue}
   const hit=document.createElement('button')
   hit.textContent=title
   const hint=document.createElement('small')
   hint.textContent=[group===title?'':group,detail].filter(Boolean).join(' · ')
   if(hint.textContent)hit.append(hint)
   results.append(hit)
   hit.onclick=()=>{
    input.blur()
    source.onclick()
    if(group===title)return
    const target=[...art.children].find(el=>el.textContent.startsWith(title))
    if(!target)return
    if(group==='学习模式'||group==='个性化'){target.click();return}
    target.classList.add('found')
    target.scrollIntoView({block:'center'})
    setTimeout(()=>target.classList.remove('found'),1100)
   }
  }
 }
}
