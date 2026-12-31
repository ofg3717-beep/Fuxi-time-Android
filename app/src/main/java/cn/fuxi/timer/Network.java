package cn.fuxi.study;

import android.Manifest;
import android.content.pm.PackageManager;
import android.location.*;
import android.net.ConnectivityManager;
import android.net.NetworkCapabilities;
import android.os.*;
import org.json.*;
import java.io.*;
import java.net.*;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.*;
import javax.net.ssl.HttpsURLConnection;

/** Fixed-purpose native bridge. Local WebView remains network-blocked. */
final class Network {
 static final int LOCATION_PERMISSION=42;
 private final Main activity;
 private final ExecutorService pool=Executors.newFixedThreadPool(2);
 private final Handler handler=new Handler(Looper.getMainLooper());
 private volatile boolean closed,online;
 private volatile int epoch;
 private ConnectivityManager connectivity;
 private ConnectivityManager.NetworkCallback watcher;

 // Only listen while the master switch is enabled. A validated network may
 // appear well after Wi-Fi connects, e.g. after signing into a captive portal.
 private void watchConnectivity(){
  if(!enabled()){
   if(watcher!=null)try{connectivity.unregisterNetworkCallback(watcher);}catch(RuntimeException ignored){}
   watcher=null;
   return;
  }
  if(watcher!=null)return;
  try{
   connectivity=activity.getSystemService(ConnectivityManager.class);
   watcher=new ConnectivityManager.NetworkCallback(){
    private android.net.Network ready;
    @Override public void onLost(android.net.Network n){if(n.equals(ready))ready=null;}
    @Override public void onCapabilitiesChanged(android.net.Network n,NetworkCapabilities caps){
     if(!enabled()||watcher!=this)return;
     if(!caps.hasCapability(NetworkCapabilities.NET_CAPABILITY_VALIDATED)){ready=null;return;}
     if(n.equals(ready))return;
     ready=n;
     if(activity.web!=null)activity.web.evaluateJavascript("window.weatherNetworkReady && window.weatherNetworkReady()",null);
    }
   };
   connectivity.registerDefaultNetworkCallback(watcher,handler);
  }catch(RuntimeException ignored){watcher=null;} // Timed and manual retries remain available.
 }
 private final ConcurrentHashMap<Closeable,Boolean> active=new ConcurrentHashMap<>();
 private final ThreadLocal<Integer> ticket=new ThreadLocal<>();
 boolean enabled(){return online&&!closed;}
 void setOnline(boolean enabled){
  if(closed||online==enabled)return;
  online=enabled;
  handler.post(this::watchConnectivity);
  if(enabled)return;
  epoch++;
  handler.post(()->finishLocation(null,"联网功能已关闭"));
  for(Closeable stream:active.keySet()){
   try{stream.close();}catch(Exception ignored){}
  }
 }
 private void requireOnline() throws IOException {
  if(!enabled()||ticket.get()!=epoch)throw new IOException("offline");
 }
 private int locationId=-1;
 private LocationListener listener;
 private LocationManager locations;
 Network(Main activity){this.activity=activity;}
 interface Job {JSONObject run() throws Exception;}
 void result(int id,JSONObject data,String error){
  handler.post(()->{
   if(closed||activity.web==null)return;
   activity.web.evaluateJavascript("window.weatherNativeResult && weatherNativeResult("+id+","+
    (data==null?"null":JSONObject.quote(data.toString()))+","+JSONObject.quote(error==null?"":error)+")",null);
  });
 }
 void run(int id,Job job){
  if(!enabled())return;
  final int session=epoch;
  try{pool.execute(()->{
   ticket.set(session);
   try{requireOnline();JSONObject data=job.run();requireOnline();result(id,data,null);}
   catch(Exception e){
    if(!enabled()||session!=epoch)return;
    String msg=e instanceof ReleaseLookup.Failure?e.getMessage():
     e instanceof SocketTimeoutException?"连接超时，请稍后重试":
     e instanceof UnknownHostException?"无法解析服务地址，请检查网络":
     e instanceof ReleaseLookup.Status?"服务暂不可用（"+e.getMessage()+"）":"网络请求未成功，请稍后重试";
    result(id,null,msg);
   }
   finally{ticket.remove();}
  });}catch(RejectedExecutionException ignored){}
 }
 private interface Response<T> { T read(HttpsURLConnection c,int status) throws Exception; }
 private <T> T request(String url,int timeout,String accept,Response<T> response) throws Exception {
  requireOnline();
  HttpsURLConnection c=(HttpsURLConnection)new URL(url).openConnection();
  c.setConnectTimeout(timeout);c.setReadTimeout(timeout);c.setInstanceFollowRedirects(false);
  c.setUseCaches(false);
  c.setRequestProperty("User-Agent","Fuxi-time/0.10.1");c.setRequestProperty("Accept",accept);
  Closeable cancel=c::disconnect;
  active.put(cancel,true);
  try{
   requireOnline();
   return response.read(c,c.getResponseCode());
  }finally{active.remove(cancel);c.disconnect();}
 }
 private JSONObject json(String url) throws Exception {
  return request(url,url.equals(ReleaseLookup.API)?5000:9000,"application/json",(c,status)->{
   if(status!=200)throw new ReleaseLookup.Status(status);
   try(InputStream in=c.getInputStream();ByteArrayOutputStream out=new ByteArrayOutputStream()){
    byte[] buf=new byte[4096];int n;while((n=in.read(buf))!=-1){out.write(buf,0,n);if(out.size()>512000)throw new IOException("Response too large");}
    return new JSONObject(new String(out.toByteArray(),StandardCharsets.UTF_8));
   }
  });
 }
 void weather(int id,double lat,double lon){
  if(!Double.isFinite(lat)||!Double.isFinite(lon)||Math.abs(lat)>90||Math.abs(lon)>180){result(id,null,"无效位置");return;}
  run(id,()->json("https://api.open-meteo.com/v1/forecast?latitude="+lat+"&longitude="+lon+
   "&current=temperature_2m,is_day,weather_code,precipitation,rain,snowfall,cloud_cover,wind_speed_10m,wind_direction_10m&timezone=auto"));
 }
 void cities(int id,String name){
  if(name==null||name.trim().length()<2||name.length()>100){result(id,null,"请输入至少两个字符的城市名称");return;}
  run(id,()->json("https://geocoding-api.open-meteo.com/v1/search?name="+URLEncoder.encode(name.trim(),"UTF-8")+"&count=8&language=zh&format=json"));
 }
 void release(int id){run(id,()->{
  String tag=ReleaseLookup.resolve(()->{
   JSONObject r=json(ReleaseLookup.API);
   if(r.optBoolean("prerelease")||r.optBoolean("draft"))throw new IOException("Not stable");
   return r.getString("tag_name");
  },()->request(ReleaseLookup.PAGE,5000,"text/html",
    (c,status)->ReleaseLookup.fromRedirect(status,c.getHeaderField("Location"))));
  return new JSONObject().put("tag",tag);
 });}
 // SNTP: no change to system time, timers or alarms. Reject unmatched/invalid packets.
 private static final double NTP_EPOCH=2208988800d;
 private static double stamp(byte[] b,int p){
  long sec=0,frac=0;for(int i=0;i<4;i++){sec=(sec<<8)|(b[p+i]&255L);frac=(frac<<8)|(b[p+4+i]&255L);}
  return (sec+frac/4294967296d-NTP_EPOCH)*1000d;
 }
 private static void putStamp(byte[] b,int p,double ms){
  double t=ms/1000d+NTP_EPOCH;long sec=(long)t,frac=(long)((t-sec)*4294967296d);
  for(int i=3;i>=0;i--){b[p+i]=(byte)sec;b[p+4+i]=(byte)frac;sec>>>=8;frac>>>=8;}
 }
 void time(int id){run(id,()->{
  byte[] req=new byte[48];req[0]=0x23;
  DatagramSocket socket=new DatagramSocket();
  active.put(socket,true);
  try{
   requireOnline();
   socket.connect(InetAddress.getByName("time.cloudflare.com"),123);socket.setSoTimeout(5000);
   double t1=System.currentTimeMillis();long start=SystemClock.elapsedRealtime();putStamp(req,40,t1);
   requireOnline();
   socket.send(new DatagramPacket(req,req.length));byte[] data=new byte[512];DatagramPacket packet=new DatagramPacket(data,data.length);socket.receive(packet);
   double t4=t1+(SystemClock.elapsedRealtime()-start);
   if(packet.getLength()<48||(data[0]&7)!=4||((data[0]&0xc0)==0xc0)||(data[1]&255)<1||(data[1]&255)>15)throw new IOException("NTP invalid");
   for(int i=0;i<8;i++)if(data[24+i]!=req[40+i])throw new IOException("NTP origin");
   double t2=stamp(data,32),t3=stamp(data,40),delay=(t4-t1)-(t3-t2),offset=((t2-t1)+(t3-t4))/2;
   if(t2<=0||t3<t2||delay< -10||delay>3000||Math.abs(offset)>86400000d)throw new IOException("NTP sample");
   return new JSONObject().put("offset",Math.round(offset)).put("delay",Math.max(0,Math.round(delay)));
  }finally{active.remove(socket);socket.close();}
 });}
 void locate(int id){
  if(!enabled())return;
  if(locationId!=-1){result(id,null,"定位正在进行");return;}
  locationId=id;
  if(activity.checkSelfPermission(Manifest.permission.ACCESS_COARSE_LOCATION)!=PackageManager.PERMISSION_GRANTED){
   activity.requestPermissions(new String[]{Manifest.permission.ACCESS_COARSE_LOCATION},LOCATION_PERMISSION);return;
  }
  startLocation();
 }
 void permissionResult(int[] grants){if(locationId==-1)return;if(grants.length==0||grants[0]!=PackageManager.PERMISSION_GRANTED){finishLocation(null,"未授权定位，请选择城市");return;}startLocation();}
 @SuppressWarnings("deprecation")
 private void startLocation(){
  try{
   locations=activity.getSystemService(LocationManager.class);
   String provider=LocationManager.NETWORK_PROVIDER;
   Location cached=locations.getLastKnownLocation(provider);
   if(cached!=null&&System.currentTimeMillis()-cached.getTime()<1800000){finishLocation(cached,null);return;}
   if(!locations.isProviderEnabled(provider)){finishLocation(null,"定位服务未开启，请选择城市");return;}
   listener=new LocationListener(){
    public void onLocationChanged(Location loc){finishLocation(loc,null);}
    public void onProviderEnabled(String p){}
    public void onProviderDisabled(String p){finishLocation(null,"定位服务已关闭");}
    public void onStatusChanged(String p,int s,Bundle b){}
   };
   int pending=locationId;
   locations.requestSingleUpdate(provider,listener,Looper.getMainLooper());
   handler.postDelayed(()->{if(locationId==pending)finishLocation(null,"定位超时，请选择城市");},15000);
  }catch(Exception e){finishLocation(null,"定位不可用，请选择城市");}
 }
 private void finishLocation(Location loc,String error){
  int id=locationId;locationId=-1;
  if(listener!=null&&locations!=null){try{locations.removeUpdates(listener);}catch(Exception ignored){}listener=null;}
  if(id<0)return;
  try{result(id,loc==null?null:new JSONObject().put("latitude",Math.round(loc.getLatitude()*100d)/100d).put("longitude",Math.round(loc.getLongitude()*100d)/100d),error);}
  catch(JSONException e){result(id,null,"定位失败");}
 }
 void close(){setOnline(false);closed=true;watchConnectivity();finishLocation(null,"");pool.shutdownNow();handler.removeCallbacksAndMessages(null);}
}
