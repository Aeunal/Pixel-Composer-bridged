#!/usr/bin/env bash
# Validate the offline signing path with a disposable key on every build.
set -euo pipefail
cd android
base=https://dl.google.com/dl/android/maven2/com/android/tools/build/apksig/8.7.3/apksig-8.7.3.jar
curl -fsSL --retry 3 "$base" -o build/apksig.jar
echo "c070ed1394629d74641aa0906f60b2ffa1ee77e6366a1f93437f59717b1aeb89  build/apksig.jar" | sha256sum -c -
export MOBILE_STORE_PASSWORD=temporary
testkey="$RUNNER_TEMP/mobile-test.p12"
keytool -genkeypair -keystore "$testkey" -storetype PKCS12 -alias mobile -keyalg RSA -keysize 2048 \
  -validity 1 -storepass:env MOBILE_STORE_PASSWORD -dname 'CN=CI'
java -cp build/apksig.jar Sign.java build/unsigned.bin "$testkey" "$RUNNER_TEMP/verify.apk"
"$ANDROID_HOME/build-tools/35.0.0/apksigner" verify "$RUNNER_TEMP/verify.apk"
# Two builds signed with the same temporary certificate must pass verification.
pin=$("$ANDROID_HOME/build-tools/35.0.0/apksigner" verify --print-certs "$RUNNER_TEMP/verify.apk" | sed -n 's/^Signer #1 certificate SHA-256 digest: //p')
java -cp build/apksig.jar Sign.java build/unsigned.bin "$testkey" "$RUNNER_TEMP/update.apk" "$pin" "$RUNNER_TEMP/verify.apk"
if java -cp build/apksig.jar Sign.java build/unsigned.bin "$testkey" "$RUNNER_TEMP/bad.apk" "$(cat release-cert.sha256)" "$RUNNER_TEMP/verify.apk" 2>"$RUNNER_TEMP/rejected.log"; then
  echo 'Test key was accepted as the release signer' >&2
  exit 1
fi
grep -q 'Unexpected release certificate' "$RUNNER_TEMP/rejected.log"
echo 'Release certificate mismatch check passed'
rm -f "$testkey" "$RUNNER_TEMP/verify.apk" "$RUNNER_TEMP/update.apk"
