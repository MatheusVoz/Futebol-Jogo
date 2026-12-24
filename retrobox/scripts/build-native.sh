#!/usr/bin/env bash
# Compila o frontend libretro nativo (android/jni/retro.c) para ARM 64 e 32 bits, sem o NDK:
# clang + lld e bibliotecas "stub" só para linkar (no celular entram as reais do Android).
# Saída: build/native/<abi>/libretrobox.so
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
J="$ROOT/android/jni"
OUT="$ROOT/build/native"
RES="$(clang -print-resource-dir)/include"
JDK_INC="$(dirname "$(readlink -f "$(command -v javac)")")/../include"
rm -rf "$OUT"
for abi in arm64-v8a armeabi-v7a; do
  case $abi in
    arm64-v8a)   T=aarch64-linux-android24; EXTRA="-Wl,-z,max-page-size=16384" ;;
    armeabi-v7a) T=armv7a-linux-androideabi24; EXTRA="-mthumb -mfloat-abi=softfp -mfpu=neon" ;;
  esac
  S="$OUT/$abi/stubs"; mkdir -p "$S"
  for lib in libc libdl liblog libandroid; do
    clang --target=$T $EXTRA -w -fno-builtin -fPIC -nostdlib -shared -fuse-ld=lld -Wl,-soname,$lib.so -o "$S/$lib.so" "$J/stubs/$lib.c"
  done
  clang --target=$T $EXTRA -DRB_ANDROID -O2 -fPIC -fvisibility=hidden -fno-stack-protector -ffreestanding -fno-builtin-printf \
    -nostdinc -isystem "$RES" -isystem "$J/stubs/include" -I "$JDK_INC" -I "$JDK_INC/linux" -I "$J" \
    -nostdlib -shared -fuse-ld=lld -Wl,-soname,libretrobox.so -Wl,--hash-style=both -Wl,-z,noexecstack -Wl,--no-undefined \
    -L "$S" -lc -ldl -llog -landroid \
    -o "$OUT/$abi/libretrobox.so" "$J/retro.c"
  rm -rf "$S"
  echo "  $abi: $(stat -c %s "$OUT/$abi/libretrobox.so") bytes"
done
