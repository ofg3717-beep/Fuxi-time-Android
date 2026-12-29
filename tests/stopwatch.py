from playwright.sync_api import sync_playwright
from pathlib import Path
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=__import__('os').getenv('CHROME'))
 p=b.new_page(viewport={'width':392,'height':831},has_touch=True,reduced_motion='reduce')
 p.goto((Path(__file__).resolve().parents[1]/'app/src/main/assets/index.html').as_uri())
 p.evaluate('go(3)')
 for w,h in [(392,831),(831,392),(1200,800),(800,1200)]:
  p.set_viewport_size({'width':w,'height':h})
  p.evaluate("""()=>{
    for(const face of Object.keys(styles.face)){
     s.face=face;t.ms=18620;tick()
     const tiles=[...cards.children]
     if(tiles.map(el=>el.dataset.v).join()!=='00,18,62')throw Error(face)
     for(const i of [1,2]){
      const r=tiles[i].getBoundingClientRect(),q=tiles[i-1].getBoundingClientRect(),mark=getComputedStyle(tiles[i],'::before')
      if(mark.display==='none'||parseFloat(mark.width)>=r.left-q.right||parseFloat(mark.height)<=0||r.right>innerWidth)throw Error(face+' mark')
     }
    }
  }""")
  print(w,h,'all faces OK')
 p.evaluate('s.face="matrix";toggle();window.digits=new Set();function frame(){digits.add(cards.lastChild.dataset.v[1]);if(t.start)requestAnimationFrame(frame)}frame()')
 p.wait_for_timeout(1200)
 p.evaluate('toggle()')
 print('hundredths',p.evaluate('[...digits]'))
 assert p.evaluate('digits.size>4')
 b.close()
