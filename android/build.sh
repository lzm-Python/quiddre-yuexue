#!/usr/bin/env bash
# 粤学安卓版构建脚本（不依赖 Gradle）
#
# 依赖：
#   - Android SDK：build-tools 34.0.0、platforms/android-34
#   - JDK 11 的运行环境 + ecj.jar（Eclipse 编译器，代替 javac）
#
# 用法：
#   ANDROID_HOME=/path/to/android-sdk ./build.sh
#
# 产物：dist/YueXue-<version>-android.apk
set -euo pipefail

HERE="$(cd "$(dirname "$0")" && pwd)"
ANDROID_HOME="${ANDROID_HOME:-$HOME/android-sdk}"
BT="$ANDROID_HOME/build-tools/34.0.0"
PLATFORM="$ANDROID_HOME/platforms/android-34/android.jar"
WEB_SRC="${WEB_SRC:-$HERE/../web}"          # 网页版源码目录
ECJ="${ECJ:-/tmp/ecj.jar}"                  # Eclipse 编译器
KS="${KS:-$HOME/.quiddre/quiddre.jks}"      # 签名密钥（不入库）
KS_ALIAS="${KS_ALIAS:-quiddre}"
KS_PASS="${KS_PASS:?请通过环境变量 KS_PASS 提供签名口令}"

OUT="$HERE/dist"
WORK="$HERE/.build"
rm -rf "$WORK" "$OUT"
mkdir -p "$WORK/gen" "$WORK/classes" "$WORK/dex" "$OUT"

# 1. 归集网页资源
mkdir -p "$WORK/assets/web"
cp "$WEB_SRC/index.html" "$WORK/assets/web/"
cp "$WEB_SRC/manifest.webmanifest" "$WORK/assets/web/" 2>/dev/null || true
cp "$WEB_SRC"/icon-*.png "$WORK/assets/web/" 2>/dev/null || true
cp -r "$WEB_SRC/audio" "$WORK/assets/web/audio"

# 2. 编译资源
"$BT/aapt2" compile --dir "$HERE/res" -o "$WORK/res.zip"
"$BT/aapt2" link \
  -o "$WORK/base.apk" \
  -I "$PLATFORM" \
  --manifest "$HERE/AndroidManifest.xml" \
  -A "$WORK/assets" \
  --java "$WORK/gen" \
  --min-sdk-version 21 --target-sdk-version 34 \
  "$WORK/res.zip"

# 3. 编译 Java（用 ecj，无 javac 也能跑）
java -jar "$ECJ" -source 1.8 -target 1.8 -nowarn \
  -bootclasspath "$PLATFORM" \
  -d "$WORK/classes" \
  $(find "$HERE/src" -name '*.java') $(find "$WORK/gen" -name '*.java')

# 4. 转 dex 并入包
"$BT/d8" --release --min-api 21 --lib "$PLATFORM" \
  --output "$WORK/dex" $(find "$WORK/classes" -name '*.class')
(cd "$WORK/dex" && zip -q "$WORK/base.apk" classes.dex)

# 5. 对齐与签名
"$BT/zipalign" -p -f 4 "$WORK/base.apk" "$WORK/aligned.apk"
VERSION="${VERSION:-1.7.0}"
"$BT/apksigner" sign \
  --ks "$KS" --ks-key-alias "$KS_ALIAS" \
  --ks-pass "pass:$KS_PASS" --key-pass "pass:$KS_PASS" \
  --v1-signing-enabled true --v2-signing-enabled true --v3-signing-enabled true \
  --out "$OUT/YueXue-$VERSION-android.apk" "$WORK/aligned.apk"

"$BT/apksigner" verify --print-certs "$OUT/YueXue-$VERSION-android.apk" | head -4
echo "完成：$OUT/YueXue-$VERSION-android.apk"
