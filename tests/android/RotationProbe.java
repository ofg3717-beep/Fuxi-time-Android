package cn.fuxi.study;

import android.app.*;
import android.content.*;
import android.content.res.Configuration;
import android.os.*;
import android.view.*;

public class RotationProbe extends Instrumentation {
 private volatile Main current;
 @Override public void callActivityOnResume(Activity activity){
  super.callActivityOnResume(activity);
  if(activity instanceof Main)current=(Main)activity;
 }
 public void onCreate(Bundle args){super.onCreate(args);start();}
 public void onStart(){
  Bundle result=new Bundle();
  try{
   Intent launch=new Intent(getTargetContext(),Main.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
   startActivitySync(launch);
   for(int rotation:new int[]{0,1,3,0}){
    if(!getUiAutomation().setRotation(rotation))throw new AssertionError("rotation failed");
    check(rotation!=0);
    if(rotation==1){
     try(java.io.InputStream stream=new ParcelFileDescriptor.AutoCloseInputStream(
         getUiAutomation().executeShellCommand("am start -W -a android.settings.SETTINGS"))){
      while(stream.read()!=-1){}
     }
     boolean[] focused={true};
     for(int n=0;n<30 && focused[0];n++){
      SystemClock.sleep(300);
      runOnMainSync(()->focused[0]=current.hasWindowFocus());
     }
     if(focused[0])throw new AssertionError("settings not opened");
     getUiAutomation().performGlobalAction(android.accessibilityservice.AccessibilityService.GLOBAL_ACTION_BACK);
     check(true);
    }
   }
   result.putString("rotation","PASS");
   finish(Activity.RESULT_OK,result);
  }catch(Throwable t){
   result.putString("error",t.toString());
   finish(Activity.RESULT_CANCELED,result);
  }
 }
 void check(boolean wide){
  SystemClock.sleep(1600);
  String[] report={""};
  boolean[] ok={false};
  for(int attempt=0;attempt<20;attempt++){
   runOnMainSync(()->{
    Main main=current;
    View decor=main.getWindow().getDecorView();
    WindowInsets i=decor.getRootWindowInsets();
    if(i==null){report[0]="detached, destroyed="+main.isDestroyed();return;}
    boolean orientation=main.getResources().getConfiguration().orientation==Configuration.ORIENTATION_LANDSCAPE;
    boolean bars;
    if(Build.VERSION.SDK_INT>=30){
     bars=i.isVisible(WindowInsets.Type.statusBars())==!wide &&
          i.isVisible(WindowInsets.Type.navigationBars())==!wide;
    }else{
     int flags=View.SYSTEM_UI_FLAG_FULLSCREEN|View.SYSTEM_UI_FLAG_HIDE_NAVIGATION;
     bars=(decor.getSystemUiVisibility()&flags)==(wide?flags:0);
    }
    boolean fills=main.web.getWidth()==decor.getWidth() && main.web.getHeight()==decor.getHeight();
    ok[0]=main.hasWindowFocus() && orientation==wide && bars && (!wide||fills);
    report[0]="wide="+wide+" orientation="+orientation+" bars="+bars+" focus="+main.hasWindowFocus()+
      " web="+main.web.getWidth()+"x"+main.web.getHeight()+" decor="+decor.getWidth()+"x"+decor.getHeight();
   });
   if(ok[0])return;
   SystemClock.sleep(350);
  }
  throw new AssertionError(report[0]);
 }
}
