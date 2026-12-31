#!/usr/bin/env bash
set -euo pipefail
export PATH="$ANDROID_HOME/emulator:$ANDROID_HOME/platform-tools:$ANDROID_HOME/cmdline-tools/latest/bin:$PATH"
image='system-images;android-35;google_apis;x86_64'
sdkmanager emulator platform-tools "$image"
export ANDROID_USER_HOME="$HOME/.android"
export ANDROID_AVD_HOME="$ANDROID_USER_HOME/avd"
mkdir -p "$ANDROID_AVD_HOME"
avdmanager create avd --name phone --package "$image" --device pixel_6 \
  --path "$ANDROID_AVD_HOME/phone.avd" --force </dev/null
test -s "$ANDROID_AVD_HOME/phone.avd/config.ini"
if [[ ! -f "$ANDROID_AVD_HOME/phone.ini" ]]; then
  printf 'avd.ini.encoding=UTF-8\npath=%s/phone.avd\ntarget=android-35\n' "$ANDROID_AVD_HOME" > "$ANDROID_AVD_HOME/phone.ini"
fi
emulator -list-avds | grep -x phone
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
adb install "$RUNNER_TEMP/previous.apk"
app=io.github.aeunal.composer.mobile
launch_editor() {
  adb shell am start -W -n "$app/io.github.aeunal.composer.Editor"
}
wait_for_control() {
  for i in {1..12}; do
    sleep 2
    adb shell rm -f /sdcard/window.xml
    adb shell uiautomator dump /sdcard/window.xml || continue
    adb exec-out cat /sdcard/window.xml > window.xml || continue
    # Cold emulators can put a Pixel Launcher ANR over a healthy app.
    if grep -q "Pixel Launcher isn" window.xml; then
      echo 'Closing the unresponsive emulator launcher'
      tap_control 'Close app'
      launch_editor
      continue
    fi
    if grep -Eiq "$1" window.xml; then echo "Found $1"; return 0; fi
  done
  adb logcat -d -t 500 | grep -E 'AndroidRuntime|chromium|aeunal' || true
  cat window.xml || true
  return 1
}
tap_control() {
  python3 - "$1" <<'PYTHON'
import re, subprocess, sys, xml.etree.ElementTree as ET
for element in ET.parse('window.xml').iter('node'):
    if any(sys.argv[1] in element.get(attr,'') for attr in ('text','content-desc')):
        l,t,r,b = map(int,re.findall(r'-?\d+',element.get('bounds')))
        if l < r and t < b:
            subprocess.run(['adb','shell','input','tap',str((l+r)//2),str((t+b)//2)],check=True)
            break
else:
    raise SystemExit('Control unavailable: '+sys.argv[1])
PYTHON
}
launch_editor
wait_for_control 'Add node'
grep -q 'Export' window.xml
adb exec-out screencap -p > android15.png
tap_control 'Add node'
wait_for_control 'Solid color'
tap_control 'Solid color'
wait_for_control 'NODES */ *11'
# Some WebViews expose only the parent button's label for the
# live region. Allow the IndexedDB transaction to finish, then verify
# the persisted document from the restarted process.
sleep 3
adb shell am force-stop "$app"
adb install -r android/build/Pixel-Composer-Mobile-*.apk
launch_editor
wait_for_control 'NODES */ *11'
grep -q 'Add node' window.xml
grep -q 'Project settings' window.xml
wait_for_control 'Background renderer'
# A renderer status alone cannot distinguish real pixels from a silent
# all-zero GPU readback. Check the sky and the disconnected Solid card
# independently in the actual, composited Android screenshot.
/usr/bin/python3 - <<'PIXELS'
from pathlib import Path
from PIL import Image
import subprocess,time
for attempt in range(6):
    png=subprocess.check_output(['adb','exec-out','screencap','-p'])
    Path('android15.png').write_bytes(png)
    with Image.open('android15.png') as screen:
        w,h=screen.size
        def region(l,t,r,b):
            return screen.crop((int(l*w),int(t*h),int(r*w),int(b*h))).convert('RGB').getdata()
        sky=sum(r>130 and b>65 and r>g+35 for r,g,b in region(.15,.18,.85,.40))
        solid=sum(r>235 and 120<g<170 and 80<b<130 for r,g,b in region(.72,.51,1,.61))
        print('Visible artwork pixels',sky,'solid thumbnail pixels',solid)
        if sky>w*h*.003 and solid>300:
            break
    time.sleep(1)
else:
    raise SystemExit('Missing Android preview or layer thumbnail')
PIXELS
echo 'The 11-node draft survived the 0.22.0 to 0.46.0 update and the background renderer started.'
adb shell dumpsys meminfo "$app" | grep -E 'TOTAL|Graphics'
echo "Android 15 launched the editor and exposed the node and export controls."

# Exercise the real WebView bridge and the system document picker.
tap_control 'Project settings'
wait_for_control 'Export'
tap_control 'Export'
wait_for_control 'Animated GIF'
tap_control 'Animated GIF'
wait_for_control 'composition.gif'
adb exec-out screencap -p > picker.png
/usr/bin/python3 - <<'PYTHON'
import re, subprocess, xml.etree.ElementTree as ET
for element in ET.parse('window.xml').iter('node'):
    if element.get('text','').strip().lower()=='save' and element.get('enabled')=='true':
        l,t,r,b=map(int,re.findall(r'-?\d+',element.get('bounds')))
        subprocess.run(['adb','shell','input','tap',str((l+r)//2),str((t+b)//2)],check=True)
        break
else:
    print([(n.get('text'),n.get('resource-id')) for n in ET.parse('window.xml').iter('node') if n.get('text')])
    raise SystemExit('Save button not found')
PYTHON
# DocumentsUI creates the URI before the app starts copying bytes. Wait
# for the GIF trailer, then validate the complete animation independently.
/usr/bin/python3 - <<'PYTHON'
import subprocess, time
from pathlib import Path
from PIL import Image
path = Path('/tmp/device.gif')
for _ in range(20):
    time.sleep(2)
    if subprocess.run(['adb', 'pull', '/sdcard/Download/composition.gif', str(path)],
                      capture_output=True).returncode:
        continue
    data = path.read_bytes()
    print('Android document size', len(data), 'bytes')
    if data.startswith(b'GIF89a') and data.endswith(b'\x3b'):
        break
else:
    raise SystemExit('No complete GIF appeared in Downloads after 40 seconds')
with Image.open(path) as image:
    assert image.size == (128, 80), image.size
    assert image.n_frames == 24, image.n_frames
    for frame in range(image.n_frames):
        image.seek(frame)
        image.load()
print('Streamed Android GIF export passed',len(data),'bytes, 24 decoded frames')
PYTHON

# Verify that the local assistant opens without an endpoint. No data is sent.
wait_for_control 'Project assistant'
tap_control 'Project assistant'
wait_for_control 'Set up connection'
adb exec-out screencap -p > chat-android.png
tap_control 'Set up connection'
wait_for_control 'Connect a model'
tap_control 'Connect a model'
wait_for_control 'API key'
grep -q 'android.widget.EditText' window.xml
echo 'Android native model settings passed'
if compgen -G 'android/build/Pixel-Composer-Preview-*.apk' >/dev/null; then
  adb install android/build/Pixel-Composer-Preview-*.apk
  app=io.github.aeunal.composer.preview
  launch_editor
  wait_for_control 'Background renderer'
  wait_for_control 'NODES */ *10'
  adb shell pm path io.github.aeunal.composer.mobile
  echo 'Preview and Mobile installed side by side with separate drafts'
fi
bash android/tests/absence/run.sh
