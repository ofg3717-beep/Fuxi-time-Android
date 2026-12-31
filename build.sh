#!/bin/bash
set -eu
umask 077
cd "$(dirname "$0")"
B="${ANDROID_HOME:?Set ANDROID_HOME}/build-tools/35.0.0"
A="$ANDROID_HOME/platforms/android-35/android.jar"
D="$PWD/build"
mkdir -p "$D" "$HOME/.android"
if [ "${FUXI_UNSIGNED:-0}" = 1 ]; then
 : # Build only the aligned input for offline signing.
elif [ -n "${FUXI_KEY:-}" ]; then
 K=$(realpath -e "$FUXI_KEY")
 P=$(realpath -e "${FUXI_PASS_FILE:?Set FUXI_PASS_FILE to a private password file}")
 case "$K" in "$PWD"/*) echo "Keep signing files outside the repository" >&2; exit 1;; esac
 case "$P" in "$PWD"/*) echo "Keep signing files outside the repository" >&2; exit 1;; esac
else
 K="$HOME/.android/fuxi-local.p12"
 P="$HOME/.android/fuxi-local.pass"
 if [ ! -e "$K" ]; then
  python3 -c 'import secrets;print(secrets.token_urlsafe(42))' >"$P"
  keytool -genkeypair -keystore "$K" -storetype PKCS12 -alias local -keyalg RSA -keysize 2048 -validity 3650 -dname "CN=Local Build" -storepass:file "$P"
 fi
fi
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
mkdir "$work/classes"
cd app/src/main
"$B/aapt2" compile --dir res -o "$work/res.zip"
"$B/aapt2" link --java "$work/gen" -o "$work/base.apk" -I "$A" --manifest AndroidManifest.xml -A assets "$work/res.zip"
find java "$work/gen" -name '*.java' -print0 | xargs -0 java -m jdk.compiler/com.sun.tools.javac.Main -source 8 -target 8 -cp "$A" -d "$work/classes"
cd "$work"
"$B/d8" --min-api 26 --lib "$A" --output . $(find classes -name '*.class')
python3 -c 'import zipfile;zipfile.ZipFile("base.apk","a").write("classes.dex")'
"$B/zipalign" -f 4 base.apk aligned.apk
if [ "${FUXI_UNSIGNED:-0}" = 1 ]; then
 cp aligned.apk "$D/Fuxi-time-0.10.1-unsigned.apk"
 exit 0
fi
"$B/apksigner" sign --ks "$K" --ks-pass "file:$P" --out "$D/Fuxi-time-0.10.1.apk" aligned.apk
"$B/apksigner" verify --verbose "$D/Fuxi-time-0.10.1.apk"
