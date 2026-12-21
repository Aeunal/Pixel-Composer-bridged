#!/usr/bin/env bash
set -euo pipefail
export PATH="$ANDROID_HOME/emulator:$ANDROID_HOME/platform-tools:$ANDROID_HOME/cmdline-tools/latest/bin:$PATH"
image='system-images;android-35;google_apis;x86_64'
sdkmanager emulator platform-tools "$image"
echo no | avdmanager create avd -n phone -k "$image" --force
df -h "$HOME"
adb start-server
"$ANDROID_HOME/emulator/emulator" -avd phone -no-metrics -cores 2 -memory 2048 -partition-size 2048 -no-window -no-snapshot -no-audio -no-boot-anim -gpu swiftshader > emulator.log 2>&1 &
pid=$!
trap 'tail -100 emulator.log; kill "$pid" 2>/dev/null || true' EXIT
for i in {1..60}; do
  kill -0 "$pid" || exit 1
  if adb devices | grep -q '^emulator-'; then break; fi
  sleep 2
done
timeout 60 adb wait-for-device
for i in {1..100}; do
  if [[ "$(adb shell getprop sys.boot_completed | tr -d '\r')" == 1 ]]; then break; fi
  sleep 2
done
adb shell input keyevent 82
adb install android/build/*.apk
app=io.github.aeunal.composer.v5
adb shell am start -W -n "$app/io.github.aeunal.composer.Editor"
for i in {1..12}; do
  sleep 3
  adb shell uiautomator dump /sdcard/window.xml || continue
  adb exec-out cat /sdcard/window.xml > window.xml
  if grep -q 'Add node' window.xml && grep -q 'Export' window.xml; then
    adb shell dumpsys meminfo "$app" | grep -E 'TOTAL|Graphics'
    echo "Android 15 launched the editor and exposed the node and export controls."
    exit 0
  fi
done
adb logcat -d -t 500 | grep -E 'AndroidRuntime|chromium|aeunal' || true
cat window.xml || true
exit 1
