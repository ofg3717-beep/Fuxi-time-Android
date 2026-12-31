# 横屏沉浸显示开发记录

2026-12-31 · 基于公开版 0.10（4a26f45），正式版 0.10.1（versionCode 15）沿用 cn.fuxi.study 包名和原签名证书。

## 窗口与布局

原先 Main 只在创建时将系统栏设为可见。清单已声明由 Activity 自行处理旋转，因此旋转时不会靠重建窗口更新显示状态。

- 在创建、方向变化、恢复前台和重新获得焦点时，按当前 Configuration 同步系统栏。五个工具共用一个 WebView，切换工具或打开页面内的设置不会替换窗口。
- Android 11 及以上使用平台 WindowInsetsController。横屏允许从边缘滑出临时系统栏，由系统自动收起。竖屏显式恢复两栏和常规滑动行为。
- 横屏忽略临时状态栏和导航栏的边距，保留键盘、窗口标题栏和屏幕开孔安全区。左右采用相同的安全距离，使表盘与底部功能栏对齐屏幕中线。竖屏沿用各边原有安全距离。
- Android 8 至 10 使用 IMMERSIVE_STICKY 及全屏布局标记，竖屏清除这些标记。旧系统的开孔避让由窗口管理器负责。
- 沿用 build.sh 的平台 SDK 构建方式，无新增依赖。未改动表盘、导航、动画或计时逻辑。

## 验证记录

[0.10.1 正式包构建与更新检查](https://github.com/ofg3717-beep/Fuxi-time-Android/actions/runs/52873627863)通过。版本比较已覆盖 0.10、0.10.1、0.10.2。离线签名后验证 APK v2、v3 签名，证书指纹与 0.10 一致，签名前后 19 个文件内容相同。

[测试包与界面回归](https://github.com/ofg3717-beep/Fuxi-time-Android/actions/runs/52871740950)通过。测试包仅在构建时改用 cn.fuxi.study.preview 和独立签名，与正式版分开存储数据。安装包内 assets 与 0.10 一致。

- tests/layout.py 在 Chromium 运行 11 组手机和平板尺寸，覆盖五个工具、各表盘、秒显示开关、考试控件间距及菜单行布局。
- tests/navigation.py 验证底部切换、菜单交互。tests/tablet_menu.py 验证平板菜单重复点击、动画中断、旋转和遮罩恢复。
- [Android 10 和 15 模拟器回归](https://github.com/ofg3717-beep/Fuxi-time-Android/actions/runs/52872890893)均通过。竖屏启动 → 横屏 → 系统设置 → 返回应用 → 反向横屏 → 竖屏。检查窗口焦点、系统栏状态及横屏内容宽高。测试跟踪当前恢复的 Activity，避免在旧窗口上读取边距。模拟器预先确认首次沉浸提示，未模拟手势滑出后的超时收起。

### 复现原生测试

使用空白、已解锁、自然方向为竖屏的 Android 模拟器。在临时源码副本的根目录执行以下命令。探针仅编入测试构建，不进入交付 APK。测试会切换屏幕方向并打开系统设置。

```bash
cp tests/android/RotationProbe.java app/src/main/java/cn/fuxi/timer/
sed -i 's@</manifest>@<instrumentation android:name=".RotationProbe" android:targetPackage="cn.fuxi.study"/></manifest>@' app/src/main/AndroidManifest.xml
bash build.sh
adb install build/Fuxi-time-0.10.1.apk
adb shell input keyevent KEYCODE_WAKEUP
adb shell wm dismiss-keyguard
adb shell settings put secure immersive_mode_confirmations confirmed
adb shell am instrument -w cn.fuxi.study/.RotationProbe
```

成功时输出 `rotation=PASS`。Android 10 检查全屏和隐藏导航标记，Android 11 起直接检查两种系统栏的可见性。横屏还要求 WebView 宽高和窗口一致，因此此探针适用于无屏幕开孔、无键盘弹出的全屏模拟器。

## 真机待验

1. 手机和平板各用一次手势导航和三键导航，依次进入时钟、倒计时、番茄钟、秒表、考试。左右横屏时检查顶栏和底部系统栏消失，应用内五项仍可点击。
2. 横屏从边缘轻扫一次，等待系统栏自动收起。检查表盘不跳动，开孔不遮挡控件。完全拉开通知抽屉时先关闭抽屉。
3. 打开更多、数字输入、系统选择器后返回，确认键盘收起后恢复全屏。计时中转回竖屏，两栏恢复，计时连续。
4. 仍需覆盖 Android 8/9、平板多窗口、带开孔的厂商系统及 Android 16 以上设备。自由窗口可能保留系统标题栏。
