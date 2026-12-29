"""Test collision geometry, transparent counters, deposited snow and impact particles."""
import os
from pathlib import Path
from forecast_fixture import attach_weather
from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.getenv('CHROME'))
    p=b.new_page(viewport={'width':392,'height':831})
    errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)))
    attach_weather(p)
    p.goto((Path(__file__).resolve().parents[1]/'app/src/main/assets/index.html').as_uri())
    for width,height in [(392,831),(1200,800),(831,392)]:
        p.set_viewport_size({'width':width,'height':height})
        p.evaluate("""()=>{
          const fx=WeatherContact, c=document.createElement('canvas')
          c.width=innerWidth;c.height=innerHeight
          const ctx=c.getContext('2d',{willReadFrequently:true})
          for(const face of Object.keys(styles.face)){
            dialView(cards,['00','00','00'],face,'none')
            fx.clear();fx.sync()
            const r=cards.querySelector('.plate').getBoundingClientRect()
            let hit
            for(let x=r.left;x<r.right&&!hit;x+=.5)hit=fx.probe(x,r.top-1,x,r.bottom+1)
            if(!hit)throw Error(face+' missed')
            if(fx.probe(r.left+.1,r.top,r.left+.1,r.bottom))throw Error(face+' rectangular boundary')
            const x=r.left+r.width*(face==='split'?.5:.25),y=r.top+r.height/2
            if(fx.probe(x,y-1,x,y+1))throw Error(face+' counter')
            const drawn=()=>ctx.getImageData(0,0,c.width,c.height).data.some(v=>v)
            for(const snow of [true,false]){
              ctx.clearRect(0,0,c.width,c.height)
              fx.impact(hit,1,snow);fx.draw(ctx,.03,false)
              if(!drawn())throw Error(face+' missing impact '+snow)
              fx.clear()
            }
          }
        }""")
    for kind in ['rain','storm','snow','sun','cloud','overcast','fog','wind']:
        p.evaluate("kind=>forecast(kind)",kind)
        p.wait_for_timeout(130)
    p.emulate_media(reduced_motion="reduce")
    assert p.locator('#weatherFx').is_hidden()
    assert not errors,errors
    print('PASS 8 faces and weather effects, snow and splash rendering')
    b.close()
