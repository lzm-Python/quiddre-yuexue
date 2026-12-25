# 粤学 · 安卓版

网页版套原生 WebView 外壳，页面与 216 条粤语发音音频全部内嵌在 APK 里，离线可用。

- 包名：`com.quiddre.yuexue`
- 最低系统：Android 5.0（API 21）
- 目标 SDK：34
- 版本：1.7.0（versionCode 17）

## 实现要点

- 页面通过 `https://yuexue.local/` 加载，`WebViewClient.shouldInterceptRequest` 拦截后从 `assets/web/` 直接返回文件。用 https 源是为了让页面处于安全上下文，跟读录音（`getUserMedia` + `MediaRecorder`）才能工作。
- 关闭 Service Worker（拦截层返回空 `sw.js`），避免缓存与本地资源冲突。
- `onPermissionRequest` 直接放行页面申请的录音权限；启动时申请 `RECORD_AUDIO` 运行时权限。
- `setMediaPlaybackRequiresUserGesture(false)`，保证点一下就出声。
- 清单里 `usesCleartextTraffic="false"`，全部走拦截层，不产生真实网络请求。

## 构建

不依赖 Gradle，用 aapt2 + ecj + d8 + apksigner 手工打包：

```bash
export ANDROID_HOME=$HOME/android-sdk
export KS_PASS='<keystore 口令>'
export WEB_SRC=/path/to/web      # 网页版源码（index.html + audio/ + icon）
./build.sh
```

产物输出到 `android/dist/YueXue-1.7.0-android.apk`。

签名使用 Quiddre 统一密钥（`quiddre.jks`，别名 `quiddre`），必须沿用同一把密钥，否则装过旧包的手机无法覆盖升级。密钥本体与口令不入库。

## 目录

```
android/
├── AndroidManifest.xml
├── build.sh                    构建脚本
├── res/                        图标与字符串
└── src/com/quiddre/yuexue/MainActivity.java
```
