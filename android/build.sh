#!/usr/bin/env bash
# Build with JDK 17 and the standard Android command-line SDK, without Gradle.
set -euo pipefail
cd "$(dirname "$0")"
sdk="${ANDROID_HOME:?Set ANDROID_HOME to the Android SDK directory}"
tools="$sdk/build-tools/35.0.0"
platform="$sdk/platforms/android-35/android.jar"
out=build
apk="$out/Pixel-Composer-Mobile-0.12.0.apk"
rm -rf "$out"
mkdir -p "$out"/{classes,dex}
cp -R assets "$out/assets"
"${PYTHON:-python3}" pack.py "$out/assets/archive.js"
if [[ -f "${SEALED_ASSISTANT:-}" ]]; then cp "$SEALED_ASSISTANT" "$out/assets/assistant.pca"; fi
"$tools/aapt2" compile --dir res -o "$out/resources.zip"
"$tools/aapt2" link -I "$platform" --manifest AndroidManifest.xml \
  --version-code "${BUILD_CODE:-12000}" --replace-version -A "$out/assets" -o "$out/base.zip" "$out/resources.zip"
javac --release 8 -classpath "$platform" -d "$out/classes" src/io/github/aeunal/composer/*.java
jar cf "$out/classes.jar" -C "$out/classes" .
"$tools/d8" --min-api 26 --lib "$platform" --output "$out/dex" "$out/classes.jar"
(cd "$out/dex" && zip -q ../base.zip classes.dex)
"$tools/zipalign" -f -p 4 "$out/base.zip" "$out/aligned.zip"
cp "$out/aligned.zip" "$out/unsigned.bin"
if [[ -n "${MOBILE_KEYSTORE_B64:-}" || -n "${MOBILE_STORE_PASSWORD:-}" ]]; then
  : "${MOBILE_KEYSTORE_B64:?Set the PKCS12 signing keystore}"
  pin=$(cat release-cert.sha256)
  : "${MOBILE_STORE_PASSWORD:?Set the signing password}"
  key="$(mktemp)"
  trap 'rm -f "$key"' EXIT
  printf '%s' "$MOBILE_KEYSTORE_B64" | base64 --decode > "$key"
  unset MOBILE_KEYSTORE_B64
else
  key="$HOME/.android/pixel-composer-debug.jks"
  mkdir -p "$(dirname "$key")"
  export MOBILE_STORE_PASSWORD=android
  if [[ ! -f "$key" ]]; then
    keytool -genkeypair -keystore "$key" -alias androiddebugkey -keyalg RSA -keysize 2048 \
      -validity 10000 -storepass android -keypass android -dname 'CN=Android Debug,O=Android,C=US'
  fi
  apk="$out/Pixel-Composer-Mobile-0.12.0-test.apk"
fi
"$tools/apksigner" sign --ks "$key" --ks-pass env:MOBILE_STORE_PASSWORD --out "$apk" "$out/aligned.zip"
"$tools/apksigner" verify --verbose --print-certs "$apk" | tee "$out/cert.txt"
if [[ -n "${pin:-}" ]]; then
  [[ "$pin" =~ ^[0-9a-f]{64}$ ]]
  grep -Fqx "Signer #1 certificate SHA-256 digest: $pin" "$out/cert.txt" || {
    echo 'Release certificate mismatch. Refusing to publish an incompatible update.' >&2
    exit 1
  }
fi
"$tools/aapt" dump badging "$apk" | grep -E '^package:|^launchable-activity:'
unzip -tq "$apk"
sha256sum "$apk" "$out/unsigned.bin"
