from pathlib import Path
import os
from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.getenv('CHROME'))
    p=b.new_page(viewport={'width':368,'height':768},has_touch=True,is_mobile=True)
    p.set_default_timeout(3500)
    errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.add_init_script("window.Mobile=new Proxy({}, {get:(_,k)=>()=>{window.lastCall=k}})")
    p.goto((Path(__file__).resolve().parents[1]/'app/src/main/assets/index.html').as_uri())
    def tap(selector):
        p.locator(selector).first.tap()
        p.wait_for_timeout(530)
    for w,h in [(368,768),(1280,853),(812,375),(392,870)]:
        p.set_viewport_size({'width':w,'height':h})
        for i in [4,0,1,2]:
            p.locator('nav button').nth(i).tap()
            box=p.locator('nav').bounding_box()
            assert box['y']+box['height']<h and abs(box['x']+box['width']/2-w/2)<1 and p.evaluate('m')==i,(w,h,box,i,p.evaluate('m'))
    p.wait_for_timeout(5600)
    assert p.evaluate("document.body.classList.contains('hide')")
    p.touchscreen.tap(8,130)
    tap('#more')
    tap('text=学习模式')
    tap('text=学习统计')
    tap('#close')
    assert p.inner_text('h2')=='学习模式'
    tap('#close')
    assert p.inner_text('h2')=='Fuxi time'
    tap('#sound')
    assert p.evaluate('lastCall')=='toggleAudio'
    tap('text=白噪音')
    assert p.get_by_text('选择本地白噪音').is_visible()
    tap('#close')
    tap('#networkMaster')
    tap('text=联网功能')
    tap('text=检查更新')
    tap('text=查看最新版本')
    assert p.evaluate('lastCall')=='latest'
    tap('#close')
    tap('#close')
    tap('#close')
    tap('#cards')
    field=p.locator('.dial input').first
    box=field.bounding_box()
    p.mouse.move(box['x']+22,box['y']+22);p.mouse.down()
    p.mouse.move(box['x']+22,box['y']-66,steps=15);p.mouse.up()
    assert field.input_value()=='27',field.input_value()
    field.tap()
    assert field.evaluate('(el)=>el===document.activeElement')
    field.fill('31')
    tap('.go')
    assert p.evaluate('proj().time')==31
    tap('nav button:has-text("倒计时")')
    tap('#cards')
    p.locator('.dial input').nth(1).fill('17')
    tap('.go')
    assert p.evaluate('s.count')==1020
    assert not errors,errors
    print('PASS dimensions, idle, nested sheets, audio & update bridge calls, wheel, input')
    b.close()

