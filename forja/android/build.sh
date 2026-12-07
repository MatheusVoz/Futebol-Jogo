#!/usr/bin/env bash
# =============================================================================
# android/build.sh — Gera o APK da Forja (release/Forja.apk na raiz do repo).
#
# Sem Gradle: esbuild -> aapt2 -> javac -> d8 -> zipalign -> apksigner.
#  1. player-template.apk: o "motor" dos jogos exportados (vai dentro da Forja)
#  2. Forja.apk: o editor + o modelo + o exportador de APK (apksig)
#  3. teste: gera um APK de jogo no computador com o mesmo código do celular
#     e confere com apksigner verify e aapt2 dump badging
#
# Requer: Android SDK em $ANDROID_HOME (padrão /opt/android-sdk) com
# platforms;android-35 e build-tools;35.0.0, JDK 17+, Node 18+ e Playwright.
# =============================================================================
set -euo pipefail
cd "$(dirname "$0")/.."
FORJA="$(pwd)"
REPO="$(cd .. && pwd)"
SDK="${ANDROID_HOME:-/opt/android-sdk}"
BT="$SDK/build-tools/35.0.0"
JAR="$SDK/platforms/android-35/android.jar"
B="$FORJA/android/build"
VERSION_NAME="${VERSION_NAME:-1.0.0}"
VERSION_CODE="${VERSION_CODE:-$(date +%y%m%d%H)}"
KS="${KEYSTORE:-$FORJA/android/keystore/forja.jks}"
KS_PASS="${KEYSTORE_PASS:-forjaengine}"
OUT="${OUT:-$REPO/release/Forja.apk}"

echo "== 1/8 bundle JS"
node tools/build.mjs
rm -rf "$B"
mkdir -p "$B"

# ---------------------------------------------------------------- modelo dos jogos
P="$B/player"
mkdir -p "$P/res" "$P/classes" "$P/dex" "$P/assets/www"
echo "== 2/8 modelo: recursos e ícones"
cp -r android/player/res/. "$P/res/"
node android/make_icons.mjs "$P/res" player
cp dist/player/index.html dist/player/player.js dist/player/game-data.js "$P/assets/www/"
"$BT/aapt2" compile --dir "$P/res" -o "$P/res.zip"
"$BT/aapt2" link -o "$P/template.apk" -I "$JAR" \
  --manifest android/player/AndroidManifest.xml \
  --min-sdk-version 24 --target-sdk-version 35 \
  -A "$P/assets" "$P/res.zip" --auto-add-overlay

echo "== 3/8 modelo: código"
javac --release 11 -nowarn -classpath "$JAR" -d "$P/classes" $(find android/player/src -name '*.java')
"$BT/d8" --release --min-api 24 --lib "$JAR" --output "$P/dex" $(find "$P/classes" -name '*.class')
(cd "$P/dex" && zip -q -j "$P/template.apk" classes.dex)

# ---------------------------------------------------------------- Forja
A="$B/app"
mkdir -p "$A/res" "$A/classes" "$A/dex" "$A/assets/www" "$A/apksig"
echo "== 4/8 Forja: recursos e ícones"
cp -r android/app/res/. "$A/res/"
node android/make_icons.mjs "$A/res" forja
cp -r dist/www/. "$A/assets/www/"
cp "$P/template.apk" "$A/assets/player-template.apk"
"$BT/aapt2" compile --dir "$A/res" -o "$A/res.zip"
"$BT/aapt2" link -o "$A/unsigned.apk" -I "$JAR" \
  --manifest android/app/AndroidManifest.xml \
  --min-sdk-version 26 --target-sdk-version 35 \
  --version-code "$VERSION_CODE" --version-name "$VERSION_NAME" \
  -0 apk -A "$A/assets" "$A/res.zip" --auto-add-overlay

echo "== 5/8 Forja: código (+ apksig, a biblioteca de assinatura do Android SDK)"
(cd "$A/apksig" && unzip -q -o "$BT/lib/apksigner.jar" 'com/android/apksig/*' && zip -q -r ../apksig.jar com)
javac --release 11 -nowarn -classpath "$JAR:$A/apksig.jar" -d "$A/classes" $(find android/app/src -name '*.java')
"$BT/d8" --release --min-api 26 --lib "$JAR" --output "$A/dex" $(find "$A/classes" -name '*.class') "$A/apksig.jar"
(cd "$A/dex" && zip -q -j "$A/unsigned.apk" classes*.dex)

echo "== 6/8 zipalign + assinatura"
"$BT/zipalign" -p -f 4 "$A/unsigned.apk" "$A/aligned.apk"
if [ ! -f "$KS" ]; then
  mkdir -p "$(dirname "$KS")"
  keytool -genkeypair -keystore "$KS" -alias forja -keyalg RSA -keysize 2048 -validity 10000 \
    -storepass "$KS_PASS" -keypass "$KS_PASS" -dname "CN=Forja, O=Forja, C=BR" >/dev/null 2>&1
fi
mkdir -p "$(dirname "$OUT")"
"$BT/apksigner" sign --ks "$KS" --ks-key-alias forja --ks-pass "pass:$KS_PASS" --key-pass "pass:$KS_PASS" \
  --v1-signing-enabled true --v2-signing-enabled true --v3-signing-enabled true --v4-signing-enabled false \
  --out "$OUT" "$A/aligned.apk"
"$BT/apksigner" verify "$OUT"

# ---------------------------------------------------------------- teste do exportador
echo "== 7/8 teste: exportar um jogo com o código do celular"
T="$B/test"
mkdir -p "$T/classes"
javac --release 11 -nowarn -classpath "$A/apksig.jar" -d "$T/classes" \
  android/app/src/com/forja/app/apk/*.java android/test/ExportTest.java
node android/make_icons.mjs --png "$T/icon.png" forja 512
LC_ALL=C.UTF-8 java -Dfile.encoding=UTF-8 -cp "$T/classes:$A/apksig.jar" ExportTest "$P/template.apk" dist/player/game-data.js "$T/icon.png" \
  "$T/jogo-teste.apk" "$T/chave" "Meu Jogo Ação" com.exemplo.meujogo portrait

echo "== 8/8 conferindo o APK exportado"
"$BT/apksigner" verify --min-sdk-version 24 --verbose "$T/jogo-teste.apk" | grep -E "Verifies|v1|v2" | head -4
BADGE="$("$BT/aapt2" dump badging "$T/jogo-teste.apk")"
echo "$BADGE" | grep -E "^package:|^application-label:|^application:|^launchable-activity:|^sdkVersion|^densities" || true
echo "$BADGE" | grep -q "name='com.exemplo.meujogo' versionCode='7' versionName='2.3'" || { echo "FALHOU: pacote/versão"; exit 1; }
echo "$BADGE" | grep -q "application-label:'Meu Jogo Ação'" || { echo "FALHOU: nome do app"; exit 1; }
MANI="$("$BT/aapt2" dump xmltree --file AndroidManifest.xml "$T/jogo-teste.apk")"
echo "$MANI" | grep -q "screenOrientation.*=7" || { echo "FALHOU: orientação"; exit 1; }
"$BT/zipalign" -c -p 4 "$T/jogo-teste.apk" && echo "alinhamento ok"

ls -la "$OUT"
echo "APK pronto: $OUT"
