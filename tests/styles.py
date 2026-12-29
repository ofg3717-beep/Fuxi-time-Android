from pathlib import Path
import os
from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.getenv('CHROME'))
    for w,h in [(392,831),(1200,800)]:
        p=b.new_page(viewport={'width':w,'height':h},has_touch=True,is_mobile=True)
        p.set_default_timeout(3500)
        errors=[]
        p.on('pageerror',lambda e:errors.append(str(e)))
        p.add_init_script("window.Mobile=new Proxy({}, {get:(_,k)=>()=>{window.lastCall=k}})")
        p.goto((Path(__file__).resolve().parents[1]/'app/src/main/assets/index.html').as_uri())
        ev=p.evaluate
        ev("delete s.face;s.dot=true;save()")
        p.reload()
        assert ev("s.face==='matrix'")
        p.locator('#more').tap()
        assert ev("getComputedStyle(document.querySelector('#sound')).boxShadow==='none'")
        p.get_by_text('个性化').tap()
        assert p.locator('article button').count()==3
        for i,(key,count) in enumerate([('face',8),('bar',5),('effect',4)]):
            p.locator('article button').nth(i).tap()
            options=p.locator('.choices button')
            assert options.count()==count
            for j in range(count):
                options.nth(j).tap()
                assert ev('s.'+key)==ev('Object.keys(styles.'+key+')['+str(j)+']')
                assert p.locator('.choices [aria-pressed=true]').count()==1
            p.locator('#close').tap()
        p.reload()
        assert ev("s.face==='split' && s.bar==='icons' && s.effect==='none'")
        assert p.locator('nav svg').count()==5
        p.locator('nav button').nth(2).tap()
        assert ev('m===2')
        ev("""()=>{for(const light of [true,false]){
          s.light=light;render()
          for(const face of Object.keys(styles.face))for(const effect of Object.keys(styles.effect)){
            dialView(cards,['10','29'],face,effect)
            dialView(cards,['10','30'],face,effect)
            if([...cards.querySelectorAll('.plate')].some(el=>!el.offsetWidth||!el.offsetHeight))throw Error(face)
          }
        }}""")
        p.wait_for_timeout(430)
        assert not errors,errors
        print('PASS',w,h)
        p.close()
    b.close()
