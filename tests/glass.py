"""Glass-only timing, drag bounds, hit testing and unchanged non-glass bars."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright
from forecast_fixture import attach_weather
out=Path('weather-frames')
out.mkdir(exist_ok=True)
url=(Path(__file__).resolve().parents[1]/'app/src/main/assets/index.html').as_uri()
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.getenv('CHROME'))
    for w,h in [(1280,800),(392,831),(812,375)]:
        p=b.new_page(viewport={'width':w,'height':h},has_touch=True,is_mobile=True)
        attach_weather(p)
        errors=[]
        p.on('pageerror',lambda e:errors.append(str(e)))
        p.goto(url)
        ev=p.evaluate
        ev('s.auto=false;wake();tick(true)')
        p.wait_for_timeout(470)
        assert ev("s.bar==='glass' && !Weather.snapshot()")
        p.screenshot(path=out/f'clock-{w}.png')
        ev("forecast('rain')")
        p.wait_for_timeout(1650)
        p.screenshot(path=out/f'rain-{w}.png')
        assert ev("""()=>{
         const buttons=[...nav.querySelectorAll('button')]
         return buttons.length===5 && buttons.every(b=>{
          const r=b.getBoundingClientRect()
          return b.scrollWidth<=b.clientWidth && document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)===b
         })
        }""")
        r=p.locator('nav').bounding_box()
        x,y=r['x']+6,r['y']+r['height']/2
        p.mouse.move(x+13,y)
        p.mouse.down()
        p.mouse.move(x+(r['width']-12)*.73,y,steps=6)
        p.wait_for_timeout(125)
        assert ev("nav.classList.contains('tracking')")
        p.mouse.move(x+r['width']-8,y)
        p.mouse.up()
        p.wait_for_timeout(540)
        assert ev("""()=>{
          const a=lens.getBoundingClientRect(),z=nav.lastElementChild.getBoundingClientRect()
          return m===4&&!nav.classList.contains('tracking')&&Math.abs(a.x-z.x)<1.1&&Math.abs(a.width-z.width)<1.1
        }""")
        ev('s.light=true;render();tick(true);go(0)')
        p.wait_for_timeout(530)
        p.screenshot(path=out/f'light-{w}.png')
        p.emulate_media(reduced_motion='reduce')
        assert ev("getComputedStyle(lens).transitionDuration==='0s'")
        assert not errors,errors
        p.close()
    print('PASS glass navigation: phone, tablet, landscape, drag, selected label, reduced motion')
    b.close()
