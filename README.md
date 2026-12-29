<div align="center">

<img src="docs/icon.svg" alt="Fuxi time 应用图标" width="88" height="88">

# Fuxi time

**让学习有节奏，让专注有记录。**

面向 Android 手机和平板的离线学习计时与时间管理工具。

![Version](https://img.shields.io/badge/version-0.9-blue)
![Android](https://img.shields.io/badge/Android-8.0%2B-green)
![Offline](https://img.shields.io/badge/Offline-本地运行-lightgrey)

[**下载 Android 安装包**](https://github.com/ofg3717-beep/Fuxi-time-Android/releases/download/v0.9/Fuxi-time-0.9.apk) · [版本发布](https://github.com/ofg3717-beep/Fuxi-time-Android/releases) · [问题反馈](https://github.com/ofg3717-beep/Fuxi-time-Android/issues)

</div>

## 界面展示

<p align="center">
  <img src="docs/screenshots/v0.9/tablet-clock.png" alt="平板横屏 · 翻页时钟" width="720">
</p>
<p align="center">平板横屏 · 翻页时钟</p>
<p align="center">
  <img src="docs/screenshots/v0.9/phone-pomodoro.png" alt="手机竖屏 · 番茄钟" width="240">
  <img src="docs/screenshots/v0.9/phone-stopwatch.png" alt="手机竖屏 · 点阵秒表" width="240">
</p>
<p align="center">手机竖屏 · 番茄钟与点阵秒表</p>

以上为 0.9 版本实际界面在浏览器模拟手机和平板尺寸时的截图，不含个人学习数据。

## 核心功能

| 功能 | 简介 |
| --- | --- |
| 时钟 | 全屏时间显示、日期与农历、多款表盘 |
| 倒计时 | 自定义时长与超时选项 |
| 番茄钟 | 学习项目、专注与休息、实际时长记录 |
| 秒表 | 百分秒计时与分段记录 |
| 考试模式 | 自定义考试模板、题型切换与时间提醒 |
| 学习统计 | 日、周、月、年学习记录 |
| 个性化 | 8 款表盘、5 款导航栏、4 种数字动画 |
| 数据备份 | JSON 导出与跨设备手动合并 |

## 下载与安装

**[下载 Android 安装包 · Fuxi time 0.9](https://github.com/ofg3717-beep/Fuxi-time-Android/releases/download/v0.9/Fuxi-time-0.9.apk)**

手机和平板使用同一个 APK。**0.9 可覆盖安装 0.3 至 0.8，桌面名称为 Fuxi time。** 从 0.2 迁移时两个应用并存，请先保留旧版。 在旧版导出学习记录与模板，再在新版「更多 → 数据备份」合并。

<details><summary>安装包校验信息</summary>

- 文件大小 53,932 字节
- SHA-256 `b36a408457d32d1e0fc584140365836068967c9f3ad634c3c115d01da71236c0`

</details>

Android 手机和平板的离线学习时钟。0.9 为个人测试版本，使用 Java 与应用内置的 HTML、CSS、JavaScript，无网络权限，无第三方统计服务。建议使用已更新的 Android System WebView（Chromium 110 或更新版本）。最低 Android 8。

## 使用指南

- 所有表盘统一时间分隔符。更多支持按标题、说明和不连续关键词搜索。长按底栏时各导航样式独立显示，快速上抛可撞边回弹，松手后自动吸附。

- 秒表按分、秒和百分秒显示，例如 00:18.62 表示 18.62 秒。菜单顶部和底部均支持拉伸回弹。

- 更多 → 个性化提供 8 款表盘、5 款导航栏和 4 种数字动画，可分别选择，自动保存。秒表为保持快速读数不播放数字动画。系统减少动态效果开启时关闭动画。

- 更多 → 控制盘管理可隐藏或恢复底栏入口，至少保留一项。长按底栏按钮约半秒进入编辑，左右拖动排序，上滑移除，下滑加回，点完成退出。移除运行中的入口前需要确认，确认后停止计时并取消相关提醒。快速滑动仍然切换页面。

- 底部点击或拖动切换时钟、倒计时、番茄钟、秒表和考试。控制栏隐藏后轻触空白处。顶部右侧的三横线打开考试模板与设置。
- 点击时钟日期进入设置。可切换黑白、点阵、秒数、12 小时制、日期及农历。22 点至次日 7 点可仅调暗应用画面，不修改系统亮度。小幅移动数字只能减少长时间静止显示。
- 点击倒计时标题设置时分秒和超时选项。计时在其他页面也继续，重置需确认。
- 点击番茄钟名称创建或选取项目。结束并记录后进入休息，手动开始下一阶段。默认超时继续，主动完成时将实际时长计入统计。开始前可编辑项目参数。
- 秒表用旗帜记录分段，方形键结束并保存。考试模板按每行一个题型和分钟数填写，手动切换题型，提醒按原计划时间触发。剩余 30、15、5 分钟时另有提醒。
- 左上角查看记录，点击累计时间切换日、周、月、年。记录按结束时间归属，点击记录可编辑或删除。普通倒计时不计入学习时长。
- 系统桌面添加 Fuxi time 小组件，点击打开应用。通知和精确闹钟由系统授权，系统勿扰、通知音及振动由用户在系统设置中管理。本地音频使用系统选择器，循环播放至停止或活动被销毁。

## 数据与限制

应用按时间戳恢复进度。手动更改系统时间会影响结果。强制停止、重启、厂商省电或拒绝精确闹钟可能导致提醒延迟或丢失，重新打开可重算。不要仅依赖测试版提醒安排重要考试。未在小米 14、平板 6S Pro 真机验证。使用 Android 常规计时通知，未接入小米专属通知接口。

切换设备前在设置中导出 JSON，再在另一设备选择合并。合并项目、考试模板与记录，不同步进行中的任务。请仅导入自己导出的文件。同名模板保留本机版本，同名且结束时间相同的记录跳过。备份为明文，勿提交到代码仓库。卸载前请先备份。

## 本地构建

Linux、Bash、JDK 21、Python 3、Android SDK Platform 35 和 Build Tools 35.0.0。将 ANDROID_HOME 指向 SDK 后在项目根目录运行 ./build.sh。输出 build/Fuxi-time-0.9.apk。默认在本机用户目录创建独立的测试密钥和随机口令文件。发布构建需在仓库外保管签名材料，使用 FUXI_KEY 和 FUXI_PASS_FILE 指定密钥与口令文件路径。自行构建的 APK 与其他设备签名不同，无法互相覆盖安装。

请勿上传签名文件、口令、个人备份或学习记录。项目尚未指定开源许可证。

## 反馈与建议

欢迎通过 [Issues](https://github.com/ofg3717-beep/Fuxi-time-Android/issues) 提交问题或功能建议。反馈时建议注明应用版本、设备型号、Android 版本及复现步骤，请勿附带私人学习记录或备份文件。
