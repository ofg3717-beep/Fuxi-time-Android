"""Release settings and native bridge tests using offline fixtures."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.getenv('CHROME'))
    p=b.new_page(viewport={'width':392,'height':870},has_touch=True)
    p.set_default_timeout(5000)
    errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.add_init_script("""window.calls=[];window.Mobile={
      setOnline(v){window.online=v},
      checkRelease(id){calls.push('checkRelease');setTimeout(()=>weatherNativeResult(id,JSON.stringify({tag:'v0.9'}),''),15)},
      weather(id,lat,lon){calls.push('weather');setTimeout(()=>weatherNativeResult(id,JSON.stringify({current:{temperature_2m:22,is_day:1,weather_code:61,rain:1,precipitation:1,wind_speed_10m:12,wind_direction_10m:90}}),''),10)},
      timeSync(id){calls.push('timeSync');setTimeout(()=>weatherNativeResult(id,JSON.stringify({offset:2000,delay:25}),''),15)},
      cities(id){calls.push('cities');setTimeout(()=>weatherNativeResult(id,JSON.stringify({results:[{name:'杭州',latitude:30.27,longitude:120.15}]}),''),10)},
      locate(id){calls.push('locate');setTimeout(()=>weatherNativeResult(id,JSON.stringify({latitude:30.27,longitude:120.15}),''),10)},
      audioState(){},awake(){},dim(){},alarm(){},live(){},permit(){},exact(){return true},toggleAudio(){},latest(){}
    }""")
    p.goto((Path(__file__).resolve().parents[1]/'app/src/main/assets/index.html').as_uri())
    ev=p.evaluate
    def wait_until(condition, timeout=3000):
        # Poll via the DevTools evaluation path; wait_for_function may use eval
        # under the document CSP, which deliberately forbids unsafe-eval.
        for _ in range(timeout//50):
            if ev(condition):
                return
            p.wait_for_timeout(50)
        assert ev(condition), condition
    assert not p.locator('#weatherBadge').is_visible()
    p.locator('#more').tap()
    master=p.locator('#networkMaster')
    assert not master.is_checked() and ev('!online && !calls.length')
    p.get_by_role('button',name='联网功能').tap()
    p.get_by_role('button',name='天气设置').tap()
    assert p.get_by_role('button',name='手动选择城市').is_disabled()
    p.locator('select').nth(0).select_option('immersive')
    assert not p.locator('#weatherBadge').is_visible() and not p.locator('#weatherFx').is_visible()
    assert p.locator('#weatherMinutes').input_value()=='30'
    p.locator('#weatherMinutes').select_option('custom')
    p.locator('.interval-entry input').fill('23')
    p.locator('.interval-entry input').press('Enter')
    assert ev("JSON.parse(localStorage.getItem('fuxi.weather')).weatherMinutes===23")
    assert not p.locator('#weatherKind,#weatherSource,input[type=range]').count()
    assert '模拟' not in p.inner_text('article') and '开发版' not in p.inner_text('article')
    assert ev('Weather.snapshot()===null && !Weather.change')
    assert not ev('calls.length')
    def back():
        p.locator('#close').tap()
        p.wait_for_timeout(320)
    back()
    back()
    master.tap()
    assert ev("online && calls.includes('checkRelease')") and p.inner_text('h2')=='Fuxi time'
    p.get_by_role('button',name='联网功能').tap()
    p.locator('article button').first.tap()
    p.get_by_role('button',name='手动选择城市').tap()
    p.locator('input').fill('杭州')
    p.get_by_role('button',name='搜索',exact=True).tap()
    p.get_by_role('button',name='杭州',exact=True).tap()
    wait_until("Weather.snapshot()?.temp===22")
    assert p.locator('#weatherBadge').inner_text()=='22°' and p.locator('#weatherFx').is_visible()
    p.locator('select').nth(0).select_option('simple')
    assert not p.locator('#weatherFx').is_visible() and p.locator('#weatherBadge').is_visible()
    p.locator('select').nth(0).select_option('off')
    assert not p.locator('#weatherBadge').is_visible()
    p.locator('#close').tap()
    p.wait_for_timeout(300)
    p.get_by_role('button',name='检查更新').tap()
    assert "当前版本 0.10.1" in p.inner_text("article")
    ev("Mobile.checkRelease=id=>weatherNativeResult(id,null,'连接 GitHub 更新服务超时')")
    p.locator('#checkNow').tap()
    assert '超时' in p.inner_text('#releaseStatus') and 'v0.9' in p.inner_text('#releaseStatus')
    ev('''Mobile.checkRelease=id=>weatherNativeResult(id,JSON.stringify({tag:'v0.11'}),'')''')
    p.locator('#checkNow').tap()
    assert '发现新版本 v0.11' in p.inner_text('#releaseStatus')
    back()
    p.get_by_role('button',name='网络校时').tap()
    assert p.locator('#timeMinutes').input_value()=='30'
    p.locator('#timeMinutes').select_option('60')
    assert ev("JSON.parse(localStorage.getItem('fuxi.weather')).timeMinutes===60")
    p.get_by_role('button',name='立即校准').tap()
    wait_until("Weather.clockDate()-Date.now()>=1995")
    assert ev("Math.abs(now()-Date.now())")<10
    assert ev("Weather.newer('v0.11')&&!Weather.newer('v0.9')&&!Weather.newer('v1.0-beta')")
    p.get_by_role('button',name='清除本次校准').tap()
    assert ev("Math.abs(Weather.clockDate()-Date.now())")<10
    p.get_by_role('button',name='立即校准').tap()
    wait_until("Weather.clockDate()-Date.now()>=1995")
    back()
    back()
    master.tap()
    assert ev("!online && Math.abs(Weather.clockDate()-Date.now())<10")
    p.reload()
    assert ev("!online && !calls.length")
    assert ev("JSON.parse(localStorage.getItem('fuxi.weather')).timeMinutes===60 && JSON.parse(localStorage.getItem('fuxi.weather')).weatherMinutes===23")
    p.locator('#more').tap()
    p.locator('#findSetting').fill('校准时间')
    p.locator('#hits button').first.tap()
    assert p.inner_text('h2')=='网络校时' and p.get_by_role('button',name='立即校准').is_disabled()
    assert not p.locator('#weatherBadge').is_visible()
    assert not errors,errors
    print('PASS production weather, settings, native mocks, cache, version and clock isolation')
    b.close()
