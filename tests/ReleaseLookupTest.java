package cn.fuxi.study;

import java.io.IOException;
import java.net.SocketTimeoutException;
import java.net.UnknownHostException;

public final class ReleaseLookupTest {
 static void check(boolean ok){if(!ok)throw new AssertionError();}
 public static void main(String[] args) throws Exception {
  String tag="v0.10.2",path="/"+ReleaseLookup.REPO+"/releases/tag/"+tag;
  check(ReleaseLookup.resolve(()->tag,()->{throw new AssertionError("unneeded fallback");}).equals(tag));
  for(String url:new String[]{path,"https://github.com"+path}){
   check(ReleaseLookup.resolve(()->{throw new ReleaseLookup.Status(403);},
      ()->ReleaseLookup.fromRedirect(302,url)).equals(tag));
  }
  for(String url:new String[]{"http://github.com"+path,"https://example.org"+path,path+"-rc1",path+"?a=1",
    "/another/repo/releases/tag/v2.0",path+"/apk",null}){
   try{ReleaseLookup.fromRedirect(302,url);throw new AssertionError("accepted "+url);}catch(IOException expected){}
  }
  for(Exception e:new Exception[]{new SocketTimeoutException(),new UnknownHostException(),new ReleaseLookup.Status(429)}){
   try{ReleaseLookup.resolve(()->{throw e;},()->{throw new IOException();});throw new AssertionError();}
   catch(ReleaseLookup.Failure expected){check(expected.getMessage().contains("GitHub"));}
  }
  System.out.println("PASS stable API, alternate release redirect, invalid destinations and failure details");
 }
}
