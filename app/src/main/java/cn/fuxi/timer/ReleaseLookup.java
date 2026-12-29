package cn.fuxi.study;

import java.io.IOException;
import java.net.*;
import javax.net.ssl.SSLException;

/** Read only the stable tag of the public Android project. Never follow a supplied URL. */
final class ReleaseLookup {
 static final String REPO="ofg3717-beep/Fuxi-time-Android";
 static final String API="https://api.github.com/repos/"+REPO+"/releases/latest";
 static final String PAGE="https://github.com/"+REPO+"/releases/latest";
 private static final String PREFIX="/"+REPO+"/releases/tag/";
 interface ReadTag { String read() throws Exception; }
 static final class Status extends IOException {
  final int code;
  Status(int code){super("HTTP "+code);this.code=code;}
 }
 static final class Failure extends IOException {Failure(String message){super(message);}}

 static String stable(String tag) throws IOException {
  if(tag==null||tag.length()>48||!tag.matches("v?[0-9]+(\\.[0-9]+){1,2}"))throw new IOException("Invalid release tag");
  return tag;
 }
 static String fromRedirect(int status,String location) throws IOException {
  if(status!=301&&status!=302&&status!=303&&status!=307&&status!=308)throw new Status(status);
  if(location==null)throw new IOException("Missing stable release");
  URI uri=URI.create(PAGE).resolve(location);
  String path=uri.getRawPath();
  if(!"https".equals(uri.getScheme())||!"github.com".equals(uri.getRawAuthority())||
     path==null||!path.startsWith(PREFIX)||uri.getRawQuery()!=null||uri.getRawFragment()!=null)
   throw new IOException("Unexpected release location");
  return stable(path.substring(PREFIX.length()));
 }
 static String resolve(ReadTag api,ReadTag page) throws Failure {
  try{return stable(api.read());}
  catch(Exception primary){
   try{return stable(page.read());}
   catch(Exception secondary){
    if(primary instanceof Status){
     int code=((Status)primary).code;
     if(code==429||code==403)throw new Failure("GitHub 限制了更新查询，请稍后重试");
     if(code==404)throw new Failure("未找到公开的稳定版本，请稍后重试");
     if(code>=500)throw new Failure("GitHub 更新服务暂时异常（HTTP "+code+"）");
    }
    if(primary instanceof SSLException||secondary instanceof SSLException)
     throw new Failure("更新连接验证失败，请检查设备日期和网络");
    if(primary instanceof SocketTimeoutException||secondary instanceof SocketTimeoutException)
     throw new Failure("连接 GitHub 更新服务超时，请稍后重试");
    if(primary instanceof UnknownHostException||secondary instanceof UnknownHostException)
     throw new Failure("无法解析 GitHub 地址，请检查网络或 DNS");
    if(primary instanceof SocketException||secondary instanceof SocketException)
     throw new Failure("无法连接 GitHub 更新服务，请尝试切换网络");
    throw new Failure("无法读取稳定版本信息，可点「查看最新版本」核对");
   }
  }
 }
}
