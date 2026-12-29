"""Exercise long-press and quick swipe as distinct touchscreen gestures."""
from pathlib import Path
import os
from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.getenv('CHROME'))
    for w,h in [(392,831),(1200,800)]:
        p=browser.new_page(viewport={'width':w,'height':h},has_touch=True,is_mobile=True)
        p.set_default_timeout(3500)
        errors=[]
        p.on('pageerror',lambda e:errors.append(str(e)))
        p.goto((Path(__file__).resolve().parents[1]/'app/src/main/assets/index.html').as_uri())
        ev=p.evaluate
        client=p.context.new_cdp_session(p)
        def touch(kind,slot):
            r=p.locator('nav button').nth(slot).bounding_box()
            pts=[dict(x=r['x']+r['width']/2,y=r['y']+r['height']/2)] if kind in ['Start','Move'] else []
            client.send('Input.dispatchTouchEvent',dict(type='touch'+kind,touchPoints=pts))
        touch('Start',1)
        p.wait_for_timeout(550)
        assert ev('editing')
        touch('Move',4);touch('End',4)
        assert ev('s.dock')==[0,2,3,4,1] and ev('m')==0
        p.locator('#done').tap();p.locator('#editor').wait_for(state='hidden')
        touch('Start',0);touch('Move',2);touch('End',2)
        assert ev('m')==3
        p.reload()
        assert ev('s.dock')==[0,2,3,4,1] and ev('m')==3
        touch('Start',0);p.wait_for_timeout(510);touch('Move',3);touch('Cancel',3)
        assert ev('s.dock')==[0,2,3,4,1]
        p.locator('#done').tap();p.locator('#editor').wait_for(state='hidden')
        p.locator('#actions button').first.tap()
        assert ev('t.start>0')
        p.locator('#more').tap()
        p.get_by_text('控制盘管理',exact=False).tap()
        items=p.locator('article input')
        items.nth(3).tap()
        p.get_by_text('停止并移除',exact=True).tap()
        p.wait_for_timeout(330)
        for i in [1,2,4]: items.nth(i).tap()
        assert ev('s.dock')==[0] and ev('s.ts[3].start===0 && m===0')
        assert items.first.is_disabled()
        items.nth(3).tap()
        assert ev('s.dock')==[0,3]
        p.reload()
        assert ev('s.dock')==[0,3]
        p.locator('#more').tap()
        p.get_by_text('控制盘管理',exact=False).tap()
        p.get_by_text('恢复默认布局').tap()
        assert ev('s.dock')==list(range(5))
        p.reload()
        # Confirm that page changes leave the real cards in place until fade-out.
        assert ev('''()=>{let old=cards;go(1);return old.isConnected && old.closest("main").inert && cards!==old}''')
        ev('s.face="matrix";s.drift=true;comfort();for(let i of [2,4,1,3,0])go(i)')
        p.wait_for_timeout(450)
        assert p.locator('main').count()==1 and p.locator('#cards .digit:first-child canvas').count()==3
        assert not errors,errors
        print('PASS',w,h)
        p.close()
    browser.close()
