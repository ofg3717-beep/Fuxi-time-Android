package cn.fuxi.study;
import android.app.*;
import android.appwidget.*;
import android.content.*;
import android.widget.*;
public class ClockWidget extends AppWidgetProvider {
 public void onUpdate(Context c,AppWidgetManager manager,int[] ids){
  RemoteViews view=new RemoteViews(c.getPackageName(),R.layout.widget);
  view.setOnClickPendingIntent(R.id.clock,PendingIntent.getActivity(c,0,new Intent(c,Main.class),PendingIntent.FLAG_IMMUTABLE));
  manager.updateAppWidget(ids,view);
 }
}
