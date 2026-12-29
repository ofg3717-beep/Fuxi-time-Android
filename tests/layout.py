"""Measure painted digit bounds and menu spacing at tablet and phone sizes."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import os
url=(Path(__file__).resolve().parents[1]/'app/src/main/assets/index.html').as_uri()
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.getenv('CHROME'))
    for w,h in [(1200,800),(800,1200),(1440,960),(960,1440),(392,831),(831,392),(360,760),(812,330),(740,320),(640,360),(960,540)]:
        p=browser.new_page(viewport={'width':w,'height':h},has_touch=True,is_mobile=True,reduced_motion='reduce')
        p.goto(url)
        ev=p.evaluate
        ev("s.auto=false;s.effect='none';s.face='classic';s.seconds=true;render();tick()")
        if os.getenv('SHOTS'):
            p.screenshot(path=f'/tmp/clock-{w}.png')
        ev("""()=>{
         const bounds=el=>el.getBoundingClientRect()
         for(const face of Object.keys(styles.face)){
          s.face=face
          for(const mode of [0,2,1,3,4]){
           for(const seconds of [true,false]){
            s.seconds=seconds;go(mode)
            const r=bounds(cards),heading=bounds($('#heading')),buttons=bounds($('#actions'))
            if(r.left<0||r.right>innerWidth+1||r.top<heading.bottom-1||r.bottom>bounds($('footer')).top||
               (mode&&r.bottom>buttons.top))throw Error([face,mode,seconds,r.top,heading.bottom,r.bottom,buttons.top])
            if(mode===4){
              const status=bounds($('#status')),nav=bounds($('nav'))
              const gap=Math.max(status.left-buttons.right,buttons.left-status.right,buttons.top-status.bottom,status.top-buttons.bottom)
              const label=$('#status')
              if(label.textContent!=='下一题型 →'||label.scrollWidth>label.clientWidth||label.scrollHeight>label.clientHeight)
                throw Error('clipped exam control: '+label.textContent)
              if(gap<6||status.top<r.bottom||Math.max(status.bottom,buttons.bottom)>nav.top||
                 document.elementFromPoint(status.x+status.width/2,status.y+status.height/2)!==$('#status'))
                throw Error(JSON.stringify({w:innerWidth,h:innerHeight,face,status,buttons,nav,r,gap}))
            }
            for(const plate of cards.querySelectorAll('.plate')){
             const q=bounds(plate),d=bounds(plate.querySelector('canvas,svg'))
             if(!q.width||!q.height||d.left<q.left-1||d.right>q.right+1||d.top<q.top-1||d.bottom>q.bottom+1)
              throw Error('invalid plate '+face)
            }
           }
          }
         }
         go(0)
         for(const face of ['classic','mechanical','split','swiss','bare']){
          for(const digits of [['01','26','56'],['88','00','99'],['23','45','67']]){
           dialView(cards,digits,face,'none')
           for(const c of cards.querySelectorAll('canvas')){
            const w=c.width,h=c.height,a=c.getContext('2d').getImageData(0,0,w,h).data
            let l=w,r=0,t=h,b=0
            for(let i=3;i<a.length;i+=4)if(a[i]>32){
             const x=(i>>2)%w,y=Math.floor((i>>2)/w)
             l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);b=Math.max(b,y)
            }
            if(l<w*.03||r>w*.97||t<h*.06||b>h*.94||Math.abs(t+b-h)>h*.05||l>=r)
             throw Error([face,l,r,t,b,w,h])
           }
          }
         }
        }""")
        p.locator('#more').tap()
        p.get_by_text('外观与屏幕',exact=False).tap()
        ev("""()=>{
         for(const row of document.querySelectorAll('article label')){
          const r=row.getBoundingClientRect(),c=row.firstElementChild.getBoundingClientRect()
          const top=c.top-r.top,bottom=r.bottom-c.bottom-1
          if(top<18||Math.abs(top-bottom)>1||Math.abs(top-20)>1)throw Error([top,bottom])
         }
        }""")
        if os.getenv('SHOTS'):
            p.screenshot(path=f'/tmp/menu-{w}.png')
        print('PASS',w,h)
        p.close()
    browser.close()

