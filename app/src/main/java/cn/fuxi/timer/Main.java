package cn.fuxi.study;
import android.app.*;
import android.content.*;
import android.os.*;
import android.view.*;
import android.webkit.*;
import android.net.Uri;
import android.provider.Settings;
public class Main extends Activity {
 WebView web;
 View shade;
 boolean dimmed;
 android.media.MediaPlayer player;
 String out;
 void clearPlayer(){if(player!=null){player.release();player=null;}}
 public void onDestroy(){clearPlayer();super.onDestroy();}
 public void onActivityResult(int req,int code,Intent data){
  super.onActivityResult(req,code,data);
  if(code!=RESULT_OK||data==null||data.getData()==null)return;
  Uri uri=data.getData();
  if(!"content".equals(uri.getScheme()))return;
  try{
   if(req==21){clearPlayer();player=android.media.MediaPlayer.create(this,uri);player.setLooping(true);player.start();syncAudio();}
   if(req==22&&out!=null){try(java.io.OutputStream os=getContentResolver().openOutputStream(uri,"wt")){os.write(out.getBytes("UTF-8"));}out=null;web.evaluateJavascript("notify('导出完成')",null);}
   if(req==23){
    try(java.io.InputStream in=getContentResolver().openInputStream(uri)){
     java.io.ByteArrayOutputStream buf=new java.io.ByteArrayOutputStream();
     byte[] b=new byte[8192];int n;
     while((n=in.read(b))!=-1){buf.write(b,0,n);if(buf.size()>4000000)throw new Exception();}
     web.evaluateJavascript("restoreData("+org.json.JSONObject.quote(buf.toString("UTF-8"))+")",null);
    }
   }
  }catch(Exception ex){android.widget.Toast.makeText(this,"文件无法读取或写入",0).show();}
 }
 public void onCreate(Bundle b){
  super.onCreate(b);
  getWindow().getDecorView().setSystemUiVisibility(0);getWindow().setStatusBarColor(0xff000000);getWindow().setNavigationBarColor(0xff000000);
  web=new WebView(this);
  android.widget.FrameLayout root=new android.widget.FrameLayout(this);
  root.addView(web,new android.widget.FrameLayout.LayoutParams(-1,-1));
  if(Build.VERSION.SDK_INT>=30)getWindow().setDecorFitsSystemWindows(false);
  root.setBackgroundColor(android.graphics.Color.BLACK);if(Build.VERSION.SDK_INT>=30) root.setOnApplyWindowInsetsListener((v,i)->{
    android.graphics.Insets p=i.getInsets(WindowInsets.Type.systemBars()|WindowInsets.Type.displayCutout()|WindowInsets.Type.ime());
    v.setPadding(p.left,p.top,p.right,p.bottom);return WindowInsets.CONSUMED;});
  // Composite over the WebView without overriding system or automatic brightness.
  shade=new View(this);
  shade.setBackgroundColor(android.graphics.Color.BLACK);
  shade.setAlpha(0f);
  shade.setClickable(false);
  shade.setImportantForAccessibility(View.IMPORTANT_FOR_ACCESSIBILITY_NO);
  root.addView(shade,new android.widget.FrameLayout.LayoutParams(-1,-1));
  setContentView(root);
  getSystemService(NotificationManager.class).createNotificationChannel(new NotificationChannel("active","进行中的计时",NotificationManager.IMPORTANCE_LOW));
  WebSettings s=web.getSettings();s.setJavaScriptEnabled(true);s.setDomStorageEnabled(true);s.setAllowContentAccess(false);s.setAllowFileAccess(false);s.setBlockNetworkLoads(true);
  web.setWebViewClient(new WebViewClient(){public boolean shouldOverrideUrlLoading(WebView w,WebResourceRequest r){return true;}});
  getSystemService(NotificationManager.class).createNotificationChannel(new NotificationChannel("clock","计时结束",NotificationManager.IMPORTANCE_HIGH));
  web.addJavascriptInterface(new Bridge(),"Mobile");
  web.loadUrl("file:///android_asset/index.html");
 }
 public void onResume(){super.onResume();if(web!=null) web.evaluateJavascript("window.refreshApp && refreshApp()",null);}
 public void onRequestPermissionsResult(int r,String[] p,int[] g){super.onRequestPermissionsResult(r,p,g);if(g.length>0&&g[0]==0)web.evaluateJavascript("refreshApp()",null);}
 public void onBackPressed(){web.evaluateJavascript("if(document.querySelector('dialog[open]'))backPanel();else if(editing)leaveEditor();else Mobile.home()",null);}
 void syncAudio(){web.evaluateJavascript("soundState("+(player!=null&&player.isPlaying())+")",null);}
 public class Bridge{
  @JavascriptInterface public void dim(boolean night){runOnUiThread(()->{
   if(dimmed==night)return;
   dimmed=night;
   shade.animate().cancel();
   shade.animate().alpha(night ? .35f : 0f).setDuration(250).start();
  });}
  @JavascriptInterface public void quiet(){runOnUiThread(()->{try{startActivity(new Intent("android.settings.ZEN_MODE_SETTINGS"));}catch(Exception e){startActivity(new Intent(Settings.ACTION_SOUND_SETTINGS));}});}
  @JavascriptInterface public void audio(){runOnUiThread(()->startActivityForResult(new Intent(Intent.ACTION_OPEN_DOCUMENT).setType("audio/*").addCategory(Intent.CATEGORY_OPENABLE),21));}
  @JavascriptInterface public void audioState(){runOnUiThread(()->syncAudio());}
  @JavascriptInterface public void toggleAudio(){runOnUiThread(()->{
   if(player==null){audio();return;}
   if(player.isPlaying())player.pause();else player.start();
   syncAudio();
  });}
  @JavascriptInterface public void latest(){runOnUiThread(()->{
   try{startActivity(new Intent(Intent.ACTION_VIEW,Uri.parse("https://github.com/ofg3717-beep/Fuxi-time-Android/releases/latest")));}
   catch(ActivityNotFoundException ex){android.widget.Toast.makeText(Main.this,"未找到浏览器",0).show();}
  });}
  @JavascriptInterface public void live(int id,boolean on,String msg,long time,boolean down){
   NotificationManager nm=getSystemService(NotificationManager.class);
   if(!on){nm.cancel(100+id);return;}
   PendingIntent open=PendingIntent.getActivity(Main.this,0,new Intent(Main.this,Main.class).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP),PendingIntent.FLAG_IMMUTABLE);
   Notification n=new Notification.Builder(Main.this,"active").setSmallIcon(android.R.drawable.ic_lock_idle_alarm).setContentTitle(msg).setOngoing(true).setOnlyAlertOnce(true).setUsesChronometer(true).setChronometerCountDown(down).setWhen(time).setContentIntent(open).build();
   nm.notify(100+id,n);
  }
  @JavascriptInterface public void backup(String json){runOnUiThread(()->{out=json;startActivityForResult(new Intent(Intent.ACTION_CREATE_DOCUMENT).setType("application/json").putExtra(Intent.EXTRA_TITLE,"Fuxi-backup.json"),22);});}
  @JavascriptInterface public void restore(){runOnUiThread(()->startActivityForResult(new Intent(Intent.ACTION_OPEN_DOCUMENT).setType("application/json"),23));}
  @JavascriptInterface public void home(){runOnUiThread(()->moveTaskToBack(true));}
  @JavascriptInterface public void awake(boolean on){runOnUiThread(()->web.setKeepScreenOn(on));}
  @JavascriptInterface public void permit(){if(Build.VERSION.SDK_INT>=33 && checkSelfPermission("android.permission.POST_NOTIFICATIONS")!=0)runOnUiThread(()->requestPermissions(new String[]{"android.permission.POST_NOTIFICATIONS"},1));}
  @JavascriptInterface public boolean exact(){return Build.VERSION.SDK_INT<31||getSystemService(AlarmManager.class).canScheduleExactAlarms();}
  @JavascriptInterface public void settings(){runOnUiThread(()->{try{if(!exact())startActivity(new Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM,Uri.parse("package:"+getPackageName())));else startActivity(new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE,getPackageName()));}catch(Exception e){}});}
  @JavascriptInterface public void alarm(int id,long end,String msg){
    AlarmManager m=getSystemService(AlarmManager.class);
    PendingIntent pi=PendingIntent.getBroadcast(Main.this,id,new Intent(Main.this,Bell.class).putExtra("id",id).putExtra("msg",msg),PendingIntent.FLAG_IMMUTABLE|PendingIntent.FLAG_UPDATE_CURRENT);
    m.cancel(pi);if(end<=0)return;
    try{if(exact()){m.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP,end,pi);return;}}catch(SecurityException ignored){}
    m.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP,end,pi);
  }
 }
}
