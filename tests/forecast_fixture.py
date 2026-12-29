"""Inject test responses at the native boundary. Only test code chooses the weather."""
def attach_weather(page):
    page.add_init_script("""(()=>{
      localStorage.setItem('fuxi.weather',JSON.stringify({online:true,mode:'immersive',
        autoTime:false,autoUpdate:false,autoWeather:false,location:{latitude:31,longitude:121}}))
      const codes={sun:0,moon:0,cloud:2,overcast:3,fog:45,rain:61,storm:95,snow:73,wind:0}
      let kind='rain'
      window.Mobile=new Proxy({
        weather(id){
          weatherNativeResult(id,JSON.stringify({current:{temperature_2m:18,
            weather_code:codes[kind],wind_speed_10m:kind==='wind'?57:12,
            wind_direction_10m:kind==='wind'?270:0,precipitation:1.2,
            cloud_cover:55,snowfall:1.6,is_day:kind==='moon'?0:1}}),'')
        }
      },{get:(t,k)=>t[k]||(()=>{})})
      window.forecast=async k=>{
        kind=k;await Weather.refresh(true)
        if(Weather.snapshot()?.kind!==(kind==='moon'?'sun':kind))throw Error('forecast not applied: '+kind)
      }
    })()""")
