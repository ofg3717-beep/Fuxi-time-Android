"""Touch checks for every dock style on phone and tablet."""
from pathlib import Path
import os
from playwright.sync_api import sync_playwright
url=(Path(__file__).resolve().parents[1]/'app/src/main/assets/index.html').as_uri()
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv('CHROME'))
 p=b.new_page(has_touch=True,is_mobile=True,reduced_motion='reduce')
 p.set_default_timeout(2500)
 errors=[]
 p.on('pageerror',lambda e:errors.append(str(e)))
 p.add_init_script("window.calls=[];window.Mobile=new Proxy({},{get:(_,key)=>(...args)=>{calls.push([key,...args])}})")
 p.goto(url)
 ev=p.evaluate
 client=p.context.new_cdp_session(p)
 def touch(kind,x=0,y=0):
  client.send('Input.dispatchTouchEvent',dict(type='touch'+kind,touchPoints=[] if kind in ['End','Cancel'] else [dict(x=x,y=y)]))
 def center(selector):
  r=p.locator(selector).bounding_box()
  assert r and r['x']>=0 and r['x']+r['width']<=w+1 and r['y']+r['height']<=h+1,(selector,r)
  return r['x']+r['width']/2,r['y']+r['height']/2
 def drag(selector,dx,dy):
  x,y=center(selector)
  touch('Start',x,y);touch('Move',x+dx,y+dy);touch('End')
 for w,h in [(392,831),(831,392),(1200,800),(800,1200)]:
  p.set_viewport_size(dict(width=w,height=h))
  p.wait_for_timeout(120)
  for style in ev('Object.keys(styles.bar)'):
   ev("s.bar='"+style+"';s.dock=defaults.slice();drawDock();go(1);toggle()")
   touch('Start',*center('nav [data-mode="1"]'))
   p.wait_for_timeout(515);touch('End')
   assert ev('editing'),(style,errors)
   drag('#visibleRow [data-id="1"]',0,-94)
   assert ev('dialog.open&&t.start>0'),(style,errors,ev('s.dock'))
   p.get_by_text('取消',exact=True).tap()
   p.locator('dialog').wait_for(state='hidden')
   assert ev('t.start>0&&s.dock.includes(1)')
   drag('#visibleRow [data-id="1"]',0,-94)
   p.get_by_text('停止并移除',exact=True).tap()
   p.locator('dialog').wait_for(state='hidden')
   assert ev('!s.ts[1].start&&!s.dock.includes(1)&&calls.some(a=>a[0]==="alarm"&&a[1]===1&&a[2]===0)')
   drag('#hiddenRow [data-id="1"]',0,95)
   assert ev('s.dock.length===5')
   x,y=center('#visibleRow [data-id="0"]')
   end,_=center('#visibleRow [data-id="4"]')
   drag('#visibleRow [data-id="0"]',end-x,0)
   assert ev('s.dock[4]===0'),ev('s.dock')
   p.locator('#done').tap()
   p.locator('#editor').wait_for(state='hidden')
   assert ev('!editing&&nav.dataset.bar===s.bar')
   assert not errors,errors
  print('PASS',w,h,'all five styles')
 b.close()
