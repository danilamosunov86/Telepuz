#!/usr/bin/env bash
set -euo pipefail
umask 077
apk=${1:?Pass the path to Telepuz-unsigned.apk}
test -f "$apk"
dir="$HOME/.telepuz-signing"
mkdir -p "$dir"
key="$dir/telepuz.p12"
signer="${ANDROID_HOME:?Set ANDROID_HOME}/build-tools/35.0.0/apksigner"
test -x "$signer"
if [[ ! -f "$key" ]]; then
  read -r -p "Create a NEW key? For updates restore the original instead. Type NEW: " answer
  [[ "$answer" == NEW ]]
  keytool -genkeypair -keystore "$key" -storetype PKCS12 -alias telepuz -keyalg RSA -keysize 4096 -validity 12000 -dname "CN=Telepuz"
fi
"$signer" sign --ks "$key" --ks-key-alias telepuz --out Telepuz.apk "$apk"
"$signer" verify --verbose --print-certs Telepuz.apk
