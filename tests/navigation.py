"""Run with Python Playwright and an installed Chromium."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

url = (Path(__file__).resolve().parents[1] / 'app/src/main/assets/index.html').as_uri()
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv('CHROME'))
    for w,h in [(1200,800),(392,871)]:
        p = browser.new_page(viewport={'width':w,'height':h},has_touch=True)
        p.set_default_timeout(3000)
        errors=[]
        p.on('pageerror',lambda e: errors.append(str(e)))
        p.goto(url)
        ev=p.evaluate
        buttons=p.locator('nav button')
        for i in [1,2,4,3,1,0,2,0]:
            buttons.nth(i).tap()
            assert ev("m")==i
            assert p.locator('footer').is_visible()
            assert ev("getComputedStyle(document.querySelector('footer')).opacity")== '1'
        p.locator('#more').tap()
        ev('opening?.finished.then(()=>true)')
        r=p.locator('dialog').bounding_box()
        p.touchscreen.tap(r['x']+7,r['y']+42)
        assert ev('dialog.open')
        p.touchscreen.tap(3,h//2)
        p.locator('dialog').wait_for(state='hidden',timeout=1600)
        assert ev("!dialog.open && m===0 && !document.body.classList.contains('hide')")
        buttons.nth(1).tap()
        p.locator('#title').tap()
        ev('opening?.finished.then(()=>true)')
        p.locator('input').nth(1).fill('23')
        p.touchscreen.tap(3,h//2)
        p.locator('dialog').wait_for(state='hidden',timeout=1600)
        assert ev('!dialog.open && s.count===600 && m===1'),ev('[dialog.open,s.count,m]')
        if w==1200:
            buttons.first.tap()
            p.wait_for_timeout(600)
            box=p.locator('nav').bounding_box()
            p.mouse.move(box['x']+24,box['y']+21)
            p.mouse.down()
            p.wait_for_timeout(5500)
            assert ev("!document.body.classList.contains('hide')")
            p.mouse.move(box['x']+box['width']*.51,box['y']+21,steps=10)
            p.mouse.up()
            assert ev('m===0 && s.dock.join()==="1,2,0,3,4"')
            p.locator('#done').tap();p.locator('#editor').wait_for(state='hidden')
            buttons.first.tap()
            p.wait_for_timeout(6100)
            assert ev("document.body.classList.contains('hide')")
            p.touchscreen.tap(30,250)
            assert p.locator('footer').is_visible()
        assert not errors,errors
        print('PASS',w,h)
        p.close()
    browser.close()

