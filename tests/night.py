from pathlib import Path
import os
from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.getenv('CHROME'))
    p=b.new_page(timezone_id="Asia/Shanghai")
    p.add_init_script("window.Mobile=new Proxy({dim:v=>window.dim=v},{get:(o,k)=>o[k]||(()=>{})})")
    p.goto((Path(__file__).resolve().parents[1]/'app/src/main/assets/index.html').as_uri())
    for time,expected in [('21:59',False),('22:00',True),('00:57',True),('06:59',True),('07:00',False)]:
        p.clock.set_fixed_time('2026-12-29T'+time+':00+08:00')
        assert p.evaluate('s.night=true;comfort();window.dim')==expected
        assert p.evaluate('s.night=false;comfort();window.dim')==False
    print('PASS night mode schedule and disable')
    b.close()
