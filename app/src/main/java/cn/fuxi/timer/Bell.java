package cn.fuxi.study;
import android.app.*;
import android.content.*;
public class Bell extends BroadcastReceiver {
 public void onReceive(Context c,Intent i){
  PendingIntent open=PendingIntent.getActivity(c,0,new Intent(c,Main.class).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP),PendingIntent.FLAG_IMMUTABLE);
  c.getSystemService(NotificationManager.class).cancel(100+i.getIntExtra("id",0));
  Notification n=new Notification.Builder(c,"clock").setContentTitle("Fuxi time").setContentText(i.getStringExtra("msg")).setSmallIcon(android.R.drawable.ic_lock_idle_alarm).setAutoCancel(true).setContentIntent(open).build();
  c.getSystemService(NotificationManager.class).notify(i.getIntExtra("id",0),n);
 }
}
