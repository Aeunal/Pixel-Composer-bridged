#!/usr/bin/env bash
# Build with JDK 17 and the standard Android command-line SDK, without Gradle.
set -euo pipefail
cd "$(dirname "$0")"
sdk="${ANDROID_HOME:?Set ANDROID_HOME to the Android SDK directory}"
tools="$sdk/build-tools/35.0.0"
platform="$sdk/platforms/android-35/android.jar"
out=build
apk="$out/Pixel-Composer-Mobile-0.3.0.apk"
rm -rf "$out"
mkdir -p "$out"/{classes,dex}
"$tools/aapt2" compile --dir res -o "$out/resources.zip"
"$tools/aapt2" link -I "$platform" --manifest AndroidManifest.xml \
  -A assets -o "$out/base.zip" "$out/resources.zip"
javac --release 8 -classpath "$platform" -d "$out/classes" src/io/github/aeunal/composer/*.java
jar cf "$out/classes.jar" -C "$out/classes" .
"$tools/d8" --min-api 26 --lib "$platform" --output "$out/dex" "$out/classes.jar"
(cd "$out/dex" && zip -q ../base.zip classes.dex)
"$tools/zipalign" -f -p 4 "$out/base.zip" "$out/aligned.zip"
key="$HOME/.android/pixel-composer-debug.jks"
mkdir -p "$(dirname "$key")"
if [[ ! -f "$key" ]]; then
  keytool -genkeypair -keystore "$key" -alias androiddebugkey -keyalg RSA -keysize 2048 \
    -validity 10000 -storepass android -keypass android -dname 'CN=Android Debug,O=Android,C=US'
fi
"$tools/apksigner" sign --ks "$key" --ks-pass pass:android --out "$apk" "$out/aligned.zip"
"$tools/apksigner" verify --verbose "$apk"
"$tools/aapt" dump badging "$apk" | grep -E '^package:|^launchable-activity:'
unzip -tq "$apk"
sha256sum "$apk"
