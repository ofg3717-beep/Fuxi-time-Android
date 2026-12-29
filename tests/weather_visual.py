"""Check motion in the actual overlay after its initial fade, plus sheet geometry."""
import os
from pathlib import Path
from forecast_fixture import attach_weather
from playwright.sync_api import sync_playwright

out=Path('weather-frames')
out.mkdir(exist_ok=True)
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.getenv('CHROME'))
    p=browser.new_page(viewport={'width':392,'height':831},has_touch=True,is_mobile=True)
    errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)))
    attach_weather(p)
    p.goto((Path(__file__).resolve().parents[1]/'app/src/main/assets/index.html').as_uri())
    ev=p.evaluate
    p.locator('#more').tap()
    # Replay the actual sheet keyframes on a separate paused animation so
    # slow CI screenshots do not rely on a production timeout.
    ev("window.previewSheet=new Animation(opening.effect,document.timeline);previewSheet.pause()")
    widths=[]
    for ms in [60,180,450]:
        ev("t=>previewSheet.currentTime=t",ms)
        widths.append(p.locator('#sheetWindow').bounding_box()['width'])
        p.screenshot(path=out/f'menu-{ms}.png')
    assert widths[0]<widths[1]<widths[2],widths
    ev("previewSheet.cancel();dismissPanel()")
    p.locator('dialog').wait_for(state='hidden')
    sample="""()=>{
        const small=document.createElement('canvas');small.width=65;small.height=132
        const c=small.getContext('2d')
        c.drawImage(document.querySelector('#weatherFx'),0,0,65,132)
        return Array.from(c.getImageData(0,0,65,132).data)
    }"""
    for light in [False,True]:
        ev("v=>{s.light=v;render();tick(true)}",light)
        for kind in ['sun','moon','cloud','overcast','fog','wind','storm','rain']:
            ev("""k=>forecast(k)""",kind)
            p.wait_for_timeout(950)
            start=ev(sample)
            p.wait_for_timeout(610)
            end=ev(sample)
            changed=sum(abs(a-b)>3 for a,b in zip(start,end))
            print('overlay',kind,light,max(end),changed,flush=True)
            p.screenshot(path=out/f'{kind}-{light}.png')
            assert max(end)>35 and changed>25,(kind,light,max(end),changed)
    ev("s.light=false;render();tick(true);forecast('rain')")
    p.wait_for_timeout(2900)
    p.screenshot(path=out/'wet-glass.png')
    p.wait_for_timeout(6200)
    p.screenshot(path=out/'wet-steady.png')
    assert ev("""()=>{
      const c=document.querySelector('#weatherGlass')
      const bounds=document.querySelector('#heading').getBoundingClientRect()
      const g=c.getContext('2d'),d=c.width/innerWidth
      return !g.getImageData(bounds.x*d,bounds.y*d,bounds.width*d,bounds.height*d).data.some(v=>v)
         && g.getImageData(0,0,c.width,c.height).data.some(v=>v)
    }""")
    p.set_viewport_size({'width':812,'height':330})
    ev("s.light=false;s.auto=false;go(4);wake();forecast('sun')")
    p.wait_for_timeout(800)
    p.screenshot(path=out/'exam-sun.png')
    p.locator('#actions button').first.tap()
    p.locator('#status').tap()
    assert ev('t.stage')==1
    p.locator('#actions button').first.tap()
    ev("forecast('storm')")
    p.wait_for_timeout(1400)
    p.screenshot(path=out/'exam-storm.png')
    ev("forecast('wind')")
    p.wait_for_timeout(1300)
    p.screenshot(path=out/'exam-wind.png')
    assert p.locator('#weatherGlass').is_hidden()
    p.emulate_media(reduced_motion='reduce')
    p.locator('#weatherFx').wait_for(state='hidden')
    p.emulate_media(reduced_motion='no-preference')
    p.locator('#weatherFx').wait_for(state='visible')
    p.wait_for_timeout(600)
    assert max(ev(sample))>35
    assert not errors,errors
    browser.close()
