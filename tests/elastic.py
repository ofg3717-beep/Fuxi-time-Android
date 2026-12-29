import os
from pathlib import Path
from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.getenv('CHROME'))
    p=b.new_page(viewport={'width':390,'height':760},has_touch=True,is_mobile=True)
    p.goto((Path(__file__).resolve().parents[1]/'app/src/main/assets/index.html').as_uri())
    ev=p.evaluate
    client=p.context.new_cdp_session(p)
    def touch(kind,y):
        client.send('Input.dispatchTouchEvent',dict(type='touch'+kind,touchPoints=[] if kind=='End' else [dict(x=w/2,y=y)]))
    for w,h in [(390,760),(1200,800)]:
        p.set_viewport_size({'width':w,'height':h})
        ev("settings();for(let i=0;i<15;i++)add('p','test')")
        p.wait_for_timeout(480)
        for direction in [1,-1]:
            ev('panelBody.scrollTop='+('0' if direction==1 else 'panelBody.scrollHeight'))
            p.wait_for_timeout(80)
            touch('Start',350)
            for i in range(1,6):touch('Move',350+direction*22*i)
            assert ev("art.style.transform.includes('scaleY')"),(direction,ev('panelBody.scrollTop'))
            touch('End',0)
            p.wait_for_timeout(450)
            assert ev("art.style.transform===''")
        ev('dismissPanel()')
        p.wait_for_timeout(300)
        print('PASS',w,h,'both edges')
    b.close()
