#!/usr/bin/env bash
# Standalone SDK build for this dependency-free app. Run from android/.
set -euo pipefail
tools="${ANDROID_HOME:?}/build-tools/35.0.0"
platform="$ANDROID_HOME/platforms/android-35/android.jar"
src=app/src/main
out="$(pwd)/../out"
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
mkdir -p "$work"/{classes,dex,res/mipmap-nodpi} "$out"
cp ../IMG_0755.png "$work/res/mipmap-nodpi/telepuz.png"
"$tools/aapt2" compile --dir "$work/res" -o "$work/res.zip"
sed 's/<manifest /<manifest package="com.telepuz.app" /' "$src/AndroidManifest.xml" > "$work/AndroidManifest.xml"
javac --release 11 -encoding UTF-8 -cp "$platform" -d "$work/classes" "$src"/java/com/telepuz/app/*.java
jar cf "$work/app.jar" -C "$work/classes" .
"$tools/d8" --min-api 26 --lib "$platform" --output "$work/dex" "$work/app.jar"
for variant in unsigned test; do
    flags=()
    if [[ $variant == test ]]; then flags+=(--debug-mode); fi
    "$tools/aapt2" link -I "$platform" --manifest "$work/AndroidManifest.xml" \
        --min-sdk-version 26 --target-sdk-version 35 --version-code "${GITHUB_RUN_NUMBER:-1}" \
        --version-name 1.0.0 "${flags[@]}" -o "$work/$variant.apk" "$work/res.zip"
    zip -qj "$work/$variant.apk" "$work/dex/classes.dex"
    "$tools/zipalign" -f 4 "$work/$variant.apk" "$out/Telepuz-$variant.apk"
done
# This disposable debug key never signs release builds.
keytool -genkeypair -keystore "$work/test.p12" -storepass android -alias androiddebugkey \
    -keyalg RSA -keysize 2048 -validity 365 -dname "CN=Android Debug,O=Android,C=US"
"$tools/apksigner" sign --ks "$work/test.p12" --ks-pass pass:android "$out/Telepuz-test.apk"
