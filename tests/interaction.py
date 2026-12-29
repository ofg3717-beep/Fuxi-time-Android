from pathlib import Path
from playwright.sync_api import sync_playwright
import os
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv('CHROME'))
 for w,h in [(392,831),(831,392),(1200,800),(800,1200)]:
  p=b.new_page(viewport={'width':w,'height':h},has_touch=True,is_mobile=True)
  p.set_default_timeout(3000)
  errors=[]
  p.on('pageerror',lambda e:errors.append(str(e)))
  p.add_init_script('window.Mobile=new Proxy({},{get:()=>()=>{}})')
  p.goto((Path(__file__).resolve().parents[1]/'app/src/main/assets/index.html').as_uri())
  ev=p.evaluate
  ev("""()=>{
   for(const face of Object.keys(styles.face))for(const mode of [0,1,2,3,4]){
    s.face=face;go(mode);tick(true)
    const tiles=[...cards.children]
    for(let i=1;i<tiles.length;i++){
     const a=tiles[i-1].getBoundingClientRect(),b=tiles[i].getBoundingClientRect()
     const mark=getComputedStyle(tiles[i],'::before')
     if(mark.content==='none'||mark.display==='none'||parseFloat(mark.height)<=0||
        parseFloat(mark.width)>=b.left-a.right||Math.abs(parseFloat(mark.left)+(b.left-a.right)/2)>1)
      throw Error([face,mode,mark.left,b.left-a.right])
    }
   }
  }""")
  p.locator('#more').tap()
  find=p.locator('#findSetting')
  for term,expected in [('系统亮度','夜间降低亮度'),('明文','数据备份'),('圆矩','时钟表盘'),('防屏','防烧屏模式'),('轻移数字','防烧屏模式')]:
   find.fill(term)
   assert expected in p.locator('#hits').inner_text()
  p.locator('#hits button').first.tap()
  assert ev("!!document.querySelector('label.found')")
  p.locator('#close').tap()
  assert find.input_value()=='轻移数字'
  find.fill('')
  p.locator('#close').tap()
  p.locator('dialog').wait_for(state='hidden')
  ev("""()=>{
   for(const style of Object.keys(styles.bar)){
    s.bar=style;s.dock=defaults.slice();drawDock();enterEditor()
    if(editor.dataset.bar!==style||!editor.querySelector('.spark'))throw Error(style)
    const b=visibleRow.children[0],r=b.getBoundingClientRect()
    removeMode(+b.dataset.id,()=>land(+b.dataset.id,r,1,-5))
    const flight=hiddenRow.firstChild.getAnimations()[0]
    if(!flight||flight.effect.getKeyframes().length<20||flight.effect.getTiming().duration>730)throw Error('trajectory')
    flight.finish()
   }
  }""")
  # Wait for actual particle cleanup, including delayed frame delivery on CI.
  for _ in range(40):
   if ev("!editor.querySelector('.spark')"):break
   p.wait_for_timeout(30)
  assert ev("!editor.querySelector('.spark')") and not errors,errors
  print('PASS',w,h)
  p.close()
 b.close()

