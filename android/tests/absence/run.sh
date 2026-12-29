#!/usr/bin/env bash
# Test the production progress bridge in its own package and signing domain.
# This APK contains no editor, endpoint, user graph, credential or network permission.
set -euo pipefail
work="$(mktemp -d)"
tools="$ANDROID_HOME/build-tools/35.0.0"
platform="$ANDROID_HOME/platforms/android-35/android.jar"
probe=io.github.aeunal.composer.testdecision
trap 'rm -rf "$work"' EXIT
cat > "$work/AndroidManifest.xml" <<'XML'
<manifest xmlns:android="http://schemas.android.com/apk/res/android" package="io.github.aeunal.composer.testdecision">
  <uses-sdk android:minSdkVersion="26" android:targetSdkVersion="35" />
  <uses-permission android:name="android.permission.FOREGROUND_SERVICE"/>
  <uses-permission android:name="android.permission.FOREGROUND_SERVICE_DATA_SYNC"/>
  <uses-permission android:name="android.permission.POST_NOTIFICATIONS"/>
  <application android:label="Decision test">
    <service android:name="io.github.aeunal.composer.AgentService" android:exported="false" android:foregroundServiceType="dataSync"/>
    <activity android:name="io.github.aeunal.composer.Editor" android:exported="true"/>
  </application>
</manifest>
XML
mkdir -p "$work"/{classes,dex}
"$tools/aapt2" link -I "$platform" --manifest "$work/AndroidManifest.xml" -o "$work/base.zip"
javac --release 8 -classpath "$platform" -d "$work/classes" android/src/io/github/aeunal/composer/{Assistant,AgentService}.java android/tests/absence/Editor.java
jar cf "$work/classes.jar" -C "$work/classes" .
"$tools/d8" --min-api 26 --lib "$platform" --output "$work/dex" "$work/classes.jar"
(cd "$work/dex" && zip -q "$work/base.zip" classes.dex)
keytool -genkeypair -keystore "$work/test.p12" -alias timer -keyalg RSA -storepass android -keypass android -dname 'CN=Decision Test'
"$tools/zipalign" -f -p 4 "$work/base.zip" "$work/aligned.zip"
"$tools/apksigner" sign --ks "$work/test.p12" --ks-pass pass:android --out "$work/test.apk" "$work/aligned.zip"
adb install -g "$work/test.apk"
adb shell am start -W -n "$probe/io.github.aeunal.composer.Editor"
wait_log(){
  for i in $(seq 1 "$2"); do
    adb logcat -d -s DecisionTest:I > "$work/log"
    if grep -q "$1" "$work/log"; then return 0; fi
    sleep 2
  done
  adb logcat -d -t 800 | grep -E 'DecisionTest|AndroidRuntime|testdecision|AgentService' | tail -45 || true
  exit 1
}
wait_log ready 15
adb shell input keyevent HOME
wait_log background 10
wait_log 'confirmed after' 45
grep 'confirmed after' "$work/log"
adb uninstall "$probe"
