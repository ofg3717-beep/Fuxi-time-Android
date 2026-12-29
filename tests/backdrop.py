"""Return to the parent without activating a row under the user's finger."""
from pathlib import Path
import os
from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.getenv('CHROME'))
    for w,h in [(392,831),(1200,800)]:
        p=b.new_page(viewport={'width':w,'height':h},has_touch=True,is_mobile=True)
        errors=[]
        p.on('pageerror',lambda e:errors.append(str(e)))
        p.add_init_script("window.Mobile=new Proxy({}, {get:(_,k)=>()=>{window.lastCall=k}})")
        p.goto((Path(__file__).resolve().parents[1]/'app/src/main/assets/index.html').as_uri())
        p.locator('#more').tap()
        p.wait_for_timeout(510)
        sound=p.locator('#sound').bounding_box()
        assert sound['width']==sound['height']==40,sound
        for label in ['学习模式','数据备份','学习模式','数据备份']:
            r=p.get_by_text(label,exact=False).first.bounding_box()
            x,y=round(w/2),round(r['y']+r['height']/2)
            p.locator('article button').first.tap()
            p.wait_for_timeout(290)
            child=p.locator('dialog').bounding_box()
            assert y<child['y'] or y>child['y']+child['height'],(y,child)
            p.touchscreen.tap(x,y)
            # Simulate a delayed compatibility click dispatched to the restored row.
            p.evaluate("""([x,y])=>document.elementFromPoint(x,y).dispatchEvent(
             new MouseEvent('click',{clientX:x,clientY:y,bubbles:true,cancelable:true,detail:1}))""",[x,y])
            p.wait_for_timeout(280)
            assert p.inner_text('h2')=='Fuxi time'
            assert p.evaluate('stack.length')==0
        p.locator('article button').first.tap()
        assert p.inner_text('h2')=='学习模式'
        assert not errors,errors
        print('PASS',w,h)
        p.close()
    b.close()

