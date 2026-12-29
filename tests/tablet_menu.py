"""Repeated tablet open/backdrop/open, rotation and deliberately stalled animations."""
import os
from pathlib import Path
from forecast_fixture import attach_weather
from playwright.sync_api import sync_playwright
out=Path('weather-frames')
out.mkdir(exist_ok=True)
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.getenv('CHROME'))
    p=b.new_page(viewport={'width':1280,'height':800},has_touch=True,is_mobile=True)
    errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.set_default_timeout(4000)
    attach_weather(p)
    # Recreate an orientation event between parser-blocking scripts.
    p.add_init_script("""document.addEventListener('load',e=>{
      if(e.target.src?.endsWith('/motion.js'))window.dispatchEvent(new Event('resize'))
    },true)""")
    p.goto((Path(__file__).resolve().parents[1]/'app/src/main/assets/index.html').as_uri())
    ev=p.evaluate
    ev("s.auto=false;wake();forecast('rain')")
    p.wait_for_timeout(900)
    def check_sheet():
        assert ev("""()=>{
         const r=sheetWindow.getBoundingClientRect(),style=getComputedStyle(sheetWindow)
         const middle=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)
         return dialog.open && style.opacity==='1'&& style.clipPath==='none' &&
            r.width>400 && r.height>100 && r.x>=0 && r.right<=innerWidth+1 &&
            sheetWindow.contains(middle) && !!document.querySelector('#findSetting')
        }""")
    for w,h in [(1280,800),(800,1280),(1536,960)]:
        p.set_viewport_size({'width':w,'height':h})
        for i in range(3):
            p.locator('#more').tap()
            p.wait_for_timeout(480)
            check_sheet()
            if i==0:
                p.screenshot(path=out/f'tablet-menu-{w}.png')
                p.locator('article button').first.tap()
                p.locator('#close').tap()
                p.wait_for_timeout(330)
                check_sheet()
            p.touchscreen.tap(4,h//2)
            p.locator('dialog').wait_for(state='hidden')
            assert ev("!closing&&!stack.length&&!document.body.classList.contains('present')")
    # Pause before paint, the menu must be usable after the safety timeout.
    ev("settings()")
    ev("opening.pause();opening.currentTime=0")
    p.wait_for_timeout(920)
    check_sheet()
    ev('dismissPanel();closing.pause()')
    p.locator('dialog').wait_for(state='hidden')
    ev('settings()')
    p.set_viewport_size({'width':960,'height':1536})
    p.wait_for_timeout(410)
    check_sheet()
    ev('dismissPanel();settings()')
    p.wait_for_timeout(490)
    check_sheet()
    ev('dismissPanel();closing.cancel()')
    p.locator('dialog').wait_for(state='hidden')
    # No Web Animations support still leaves a working modal.
    ev('sheetWindow.animate=()=>{throw Error("animation unavailable")};settings()')
    check_sheet()
    ev('()=>{panelBody.animate=sheetWindow.animate}')
    p.locator('article button').first.tap()
    p.locator('#close').tap()
    check_sheet()
    ev('dismissPanel()')
    assert ev("!dialog.open && !closing")
    assert not errors,errors
    print('PASS tablet modal: repeated taps, interruption, rotation and backdrop recovery')
    b.close()
