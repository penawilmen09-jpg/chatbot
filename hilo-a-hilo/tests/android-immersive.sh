#!/usr/bin/env bash
# Real-device check of immersive full screen (runs in an Android emulator in CI).
# Usage: tests/android-immersive.sh <apk> <api-level> <output-dir>
# It plays like a person (taps, Back, swipe from the edge, Home and back,
# notification shade) and reads the state the app logs from Android's own
# WindowInsets ("HiloImmersive: nav=… status=…"). Fails if the bars stay visible.
set -u
APK="$1"; API="$2"; OUT="$3"; PKG=com.hiloahilo.juego
mkdir -p "$OUT"
shot(){ adb exec-out screencap -p > "$OUT/api$API-$1.png"; echo "captura $1"; }
state(){ adb logcat -d -s HiloImmersive:I | grep -o 'nav=[a-z]* status=[a-z]*' | tail -1; }
check(){ local s; s=$(state); echo "[$1] barras: ${s:-sin datos}"; echo "$1 ${s:-sin-datos}" >> "$OUT/api$API-estados.txt"; }

adb install -r "$APK" || exit 1
adb logcat -c
SIZE=$(adb shell wm size | grep -o '[0-9]*x[0-9]*' | tail -1); W=${SIZE%x*}; H=${SIZE#*x}
echo "Pantalla ${W}x${H}, API $API"

adb shell am start -W -n $PKG/.MainActivity
sleep 15; shot 1-menu; check menu

adb shell input tap $((W/2)) $((H*565/1000)); sleep 5; shot 2-nivel-ayuda; check "nivel (ayuda abierta)"
adb shell input keyevent KEYCODE_BACK; sleep 2; shot 3-jugando; check jugando

# swipe in from the bottom edge: Android shows the bars for a moment
adb shell input swipe $((W/2)) $((H-3)) $((W/2)) $((H*7/10)) 250; sleep 1; shot 4-gesto-barras; check "durante el gesto"
sleep 6; shot 5-tras-gesto; check "tras el gesto"

adb shell input keyevent KEYCODE_BACK; sleep 2; shot 6-pausa; check "pausa abierta"
adb shell input keyevent KEYCODE_BACK; sleep 2; check "pausa cerrada"

adb shell input keyevent KEYCODE_HOME; sleep 3
adb shell am start -n $PKG/.MainActivity; sleep 6; shot 7-regreso; check "tras volver de Inicio"

adb shell cmd statusbar expand-notifications >/dev/null 2>&1 || true; sleep 2
adb shell cmd statusbar collapse >/dev/null 2>&1 || true; sleep 4; shot 8-tras-notificaciones; check "tras las notificaciones"

adb logcat -d -s HiloImmersive:I > "$OUT/api$API-immersive.log"
adb logcat -d | grep -E "HILO pantalla|FATAL|AndroidRuntime" > "$OUT/api$API-juego.log" || true
echo "--- pantallas del juego ---"; cat "$OUT/api$API-juego.log"
echo "--- estados ---"; cat "$OUT/api$API-estados.txt"

ok=1
adb shell pidof $PKG >/dev/null || { echo "FALLO: la app no sigue abierta"; ok=0; }
grep -q "FATAL" "$OUT/api$API-juego.log" && { echo "FALLO: la app se cerró con un error"; ok=0; }
grep -q "HILO pantalla=game" "$OUT/api$API-juego.log" || { echo "FALLO: no se pudo entrar a un nivel tocando JUGAR"; ok=0; }
# every checkpoint after the swipe has settled must report hidden bars
while read -r line; do
  case "$line" in "durante el gesto"*) continue;; esac
  echo "$line" | grep -q "nav=false status=false" || { echo "FALLO: barras visibles en: $line"; ok=0; }
done < "$OUT/api$API-estados.txt"
[ $ok = 1 ] && echo "OK: pantalla completa inmersiva en API $API" || exit 1
