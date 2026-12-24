#!/usr/bin/env bash
# Gera build/RetroBox.apk sem Gradle: aapt -> javac -> dx -> zipalign -> apksigner.
# Requer (Ubuntu): aapt dalvik-exchange android-sdk-platform-23 apksigner zipalign, JDK, clang+lld, python3-pil.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"
B="$ROOT/build"
JAR=/usr/lib/android-sdk/platforms/android-23/android.jar
KS="${KEYSTORE:-$ROOT/android/retrobox.jks}"
rm -rf "$B/res" "$B/assets" "$B/classes" "$B/apk" "$B/gen"
mkdir -p "$B/res" "$B/assets/web" "$B/classes" "$B/apk" "$B/gen"

echo "-> motor nativo"
bash scripts/build-native.sh

echo "-> ícones e site"
python3 scripts/make_icons.py "$B/res" >/dev/null
cp -r web/. "$B/assets/web/"

echo "-> aapt"
aapt package -f -m -J "$B/gen" -M android/AndroidManifest.xml -S "$B/res" -A "$B/assets" -I "$JAR" \
  -F "$B/apk/unsigned.apk" --min-sdk-version 24 --target-sdk-version 34

echo "-> javac"
javac -nowarn -Xlint:-options --release 8 -encoding UTF-8 -cp "$JAR" -d "$B/classes" \
  $(find "$B/gen" android/src -name '*.java') 2>&1 | grep -v "^Note" || true
test -f "$B/classes/com/retrobox/arcade/MainActivity.class"

echo "-> dex"
dalvik-exchange --dex --min-sdk-version=24 --output="$B/apk/classes.dex" "$B/classes"
(cd "$B/apk" && aapt add unsigned.apk classes.dex >/dev/null)

echo "-> bibliotecas nativas"
for abi in arm64-v8a armeabi-v7a; do
  mkdir -p "$B/apk/lib/$abi"
  cp "$B/native/$abi/libretrobox.so" "$B/apk/lib/$abi/"
  (cd "$B/apk" && aapt add unsigned.apk "lib/$abi/libretrobox.so" >/dev/null)
done

echo "-> assinatura"
if [ ! -f "$KS" ]; then
  keytool -genkeypair -keystore "$KS" -storepass retrobox -keypass retrobox -alias retrobox \
    -keyalg RSA -keysize 2048 -validity 20000 -dname "CN=RetroBox" >/dev/null 2>&1
fi
zipalign -f -p 16 "$B/apk/unsigned.apk" "$B/apk/aligned.apk"
apksigner sign --ks "$KS" --ks-pass pass:retrobox --key-pass pass:retrobox --out "$B/RetroBox.apk" "$B/apk/aligned.apk"
apksigner verify "$B/RetroBox.apk"
echo "APK: $B/RetroBox.apk ($(du -h "$B/RetroBox.apk" | cut -f1))"
