"""Freeze a real compositor animation at the hinge and test interruption."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.getenv('CHROME'))
    for w,h in [(392,831),(831,392),(1200,800),(800,1200)]:
        p=b.new_page(viewport=dict(width=w,height=h),device_scale_factor=1.5)
        p.goto((Path(__file__).resolve().parents[1]/'app/src/main/assets/index.html').as_uri())
        p.evaluate("""()=>{
          const el=cards.cloneNode(false)
          cards.replaceWith(el)
          const rect=n=>n.getBoundingClientRect()
          for(const face of Object.keys(styles.face)){
           for(const [a,b] of [['08','09'],['09','10'],['59','00'],['10','09'],['00','59']]){
            dialView(el,['12',a],face,'none')
            dialView(el,['12',b],face,'flip')
            const plates=el.lastChild.children
            if(face==='split'&&a[0]===b[0]&&plates[0].childElementCount!==1)throw Error('still tens')
            const plate=el.lastChild.lastChild
            const [base,old,upper,lower]=plate.children
            if(a[0]===b[0]&&face!=='split'&&!upper.style.clipPath.endsWith('50%)'))throw Error('clip '+face)
            for(const t of [.01,.22,.44,.66,.83,.90,.99]){
             for(const motion of plate.getAnimations({subtree:true})){
              motion.pause();motion.currentTime=motion.effect.getTiming().duration*t
             }
             const ref=rect(base)
             for(const layer of [old,upper,lower]){
              const q=rect(layer)
              if(Math.abs(q.left-ref.left)>.2||Math.abs(q.width-ref.width)>.2||
                 Math.abs(q.top+q.bottom-ref.top-ref.bottom)>.3)throw Error('misaligned '+face+' '+t)
             }
            }
            dialView(el,['12','37'],face,'flip')
            dialView(el,['12','26'],face,'none')
            if(el.querySelector('.flap'))throw Error('stale leaf')
           }
          }
        }""")
        print('PASS hinge',w,h)
        p.close()
    b.close()
