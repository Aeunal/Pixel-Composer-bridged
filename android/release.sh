#!/usr/bin/env bash
# Sign a trusted Actions build in a private workspace. Never use the test keystore.
set -euo pipefail
umask 077
here=$(cd "$(dirname "$0")" && pwd)
kit=${1:?Provide the extracted Offline-signing folder}
hash=${2:?Provide the SHA-256 from the final build/unsigned.bin line in Actions}
previous=${3:?Provide the last signed release APK}
output=${4:?Provide the new APK path}
[[ "$hash" =~ ^[0-9a-f]{64}$ && "$output" != "$previous" ]]
printf '%s  %s\n' "$hash" "$kit/unsigned.bin" | sha256sum -c -
echo "c070ed1394629d74641aa0906f60b2ffa1ee77e6366a1f93437f59717b1aeb89  $kit/apksig.jar" | sha256sum -c -
pin=$(cat "$here/release-cert.sha256")
[[ "$pin" =~ ^[0-9a-f]{64}$ ]]
store=${MOBILE_STORE_PATH:-"$here/.signing/mobile.p12"}
if [[ -z "${MOBILE_STORE_PASSWORD:-}" ]]; then
  MOBILE_STORE_PASSWORD=$(cat "$here/.signing/password")
fi
export MOBILE_STORE_PASSWORD
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
java -cp "$kit/apksig.jar" "$here/Sign.java" "$kit/unsigned.bin" "$store" "$work/release.apk" "$pin" "$previous"
unset MOBILE_STORE_PASSWORD
unzip -tq "$work/release.apk"
python3 - "$kit/unsigned.bin" "$work/release.apk" "$here/assets" <<'PY'
from pathlib import Path
from zipfile import ZipFile
import sys
with ZipFile(sys.argv[1]) as aligned, ZipFile(sys.argv[2]) as signed:
    names = set(aligned.namelist())
    if names != set(signed.namelist()) or len(names) != len(signed.namelist()):
        raise SystemExit('Unexpected archive entries')
    if not {'classes.dex','AndroidManifest.xml','resources.arsc'} <= names:
        raise SystemExit('Missing Android entry')
    for name in names:
        if aligned.read(name) != signed.read(name):
            raise SystemExit('Changed entry '+name)
    for asset in Path(sys.argv[3]).iterdir():
        if asset.is_file() and asset.read_bytes()!=signed.read('assets/'+asset.name):
            raise SystemExit('Mismatched checkout '+asset.name)
    print('Verified',len(names),'entries and local assets')
PY
mv "$work/release.apk" "$output"
sha256sum "$output"
