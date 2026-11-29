#!/usr/bin/env bash
# Real-device check of immersive full screen (runs in an Android emulator in CI).
# Usage: tests/android-immersive.sh <apk> <api-level> <output-dir>
# It plays like a person: finds and taps JUGAR, closes the help with Back,
# swipes down from the top edge (Android shows the bars for a moment), opens and
# closes the pause menu, goes Home and back, opens the notification shade.
# At each step it checks that Hilo a Hilo is the app in front and reads the bar
# state the app logs from Android's own WindowInsets ("HiloImmersive: nav=… status=…").
# Fails if the bars stay visible while the game is in front.
set -u
APK="$1"; API="$2"; OUT="$3"; PKG=com.hiloahilo.juego
mkdir -p "$OUT"; : > "$OUT/api$API-estados.txt"
# no adb call may hang the job: if the emulator stops answering, the step fails instead
ADB_BIN=$(command -v adb); adb(){ timeout 60 "$ADB_BIN" "$@"; }
shot(){ adb exec-out screencap -p > "$OUT/api$API-$1.png"; }
state(){ adb logcat -d -s HiloImmersive:I | grep -o 'nav=[a-z]* status=[a-z]*' | tail -1; }
front(){ adb shell dumpsys window | grep -E "mCurrentFocus|mFocusedApp" | grep -q "$PKG" && echo juego || echo "otra-app"; }
check(){ local s f; s=$(state); f=$(front); echo "[$1] app al frente: $f · barras: ${s:-sin-datos}"; echo "$1 | $f | ${s:-sin-datos}" >> "$OUT/api$API-estados.txt"; }
# tap the on-screen element whose text matches (WebView content is in the accessibility tree)
tapText(){
  local k; for k in 1 2 3; do     # uiautomator can fail once while the screen is still settling
    adb shell uiautomator dump /sdcard/ui.xml >/dev/null 2>&1 && adb shell cat /sdcard/ui.xml > "$OUT/ui.xml" 2>/dev/null && grep -q '<node' "$OUT/ui.xml" && break
    sleep 2
  done
  local b; b=$(python3 - "$1" "$OUT/ui.xml" <<'PY'
import re,sys
t=sys.argv[1].lower();x=open(sys.argv[2],encoding='utf-8',errors='ignore').read()
for m in re.finditer(r'<node [^>]*>',x):
    n=m.group(0);txt=(re.search(r'text="([^"]*)"',n) or [0,''])[1] or (re.search(r'content-desc="([^"]*)"',n) or [0,''])[1]
    if re.match(r'\s*'+re.escape(t)+r'\b',txt.strip().lower()):   # text STARTS with the word (not 'Cómo jugar')
        b=re.search(r'bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"',n)
        if b:
            x1,y1,x2,y2=map(int,b.groups());print((x1+x2)//2,(y1+y2)//2);break
PY
)
  if [ -n "$b" ]; then adb shell input tap $b; echo "toque en '$1' ($b)"; return 0; fi
  echo "no se encontró '$1' en pantalla"; return 1
}

adb root >/dev/null 2>&1; sleep 2          # google_apis images allow root: needed to read ANR traces
# let Android finish its own post-boot work before measuring anything
for i in $(seq 1 60); do [ "$(adb shell getprop sys.boot_completed | tr -d '\r')" = 1 ] && break; sleep 2; done
sleep 20
adb install -r "$APK" || exit 1
adb logcat -c
# full log streamed to the host: if the emulator dies, its last lines are kept
"$ADB_BIN" logcat -v time > "$OUT/api$API-logcat.log" 2>&1 &
SIZE=$(adb shell wm size | grep -o '[0-9]*x[0-9]*' | tail -1); W=${SIZE%x*}; H=${SIZE#*x}
echo "Pantalla ${W}x${H}, API $API"

adb shell am start -W -n $PKG/.MainActivity
# wait until the game says its menu is on screen (real readiness, not a fixed time)
for i in $(seq 1 60); do adb logcat -d | grep -q "HILO pantalla=menu" && break; sleep 1; done
echo "menú listo tras ~${i}s"; sleep 3
tapText "got it" && sleep 2          # Android's one-time "Viewing full screen" notice (API 30+)
shot 1-menu; check menu

tapText "jugar" || adb shell input tap $((W/2)) $((H*56/100))
sleep 5; shot 2-nivel-ayuda; check "nivel (ayuda abierta)"
adb logcat -d | grep -q "HILO pantalla=game" && echo "entró al nivel" || echo "AVISO: no entró al nivel"
adb shell input keyevent KEYCODE_BACK; sleep 2; shot 3-jugando; check jugando

# swipe down from the top edge: in immersive mode Android shows the bars for a moment
adb shell input swipe $((W/2)) 2 $((W/2)) $((H/4)) 200; sleep 1; shot 4-gesto-barras; check "durante el gesto"
sleep 6; shot 5-tras-gesto; check "tras el gesto"

adb shell input keyevent KEYCODE_BACK; sleep 2; shot 6-pausa; check "pausa abierta"
adb shell input keyevent KEYCODE_BACK; sleep 2; shot 7-pausa-cerrada; check "pausa cerrada"

adb shell input keyevent KEYCODE_HOME; sleep 3
adb shell am start -n $PKG/.MainActivity; sleep 6; shot 8-regreso; check "tras volver de Inicio"

adb shell cmd statusbar expand-notifications >/dev/null 2>&1 || true; sleep 2
adb shell cmd statusbar collapse >/dev/null 2>&1 || true; sleep 4; shot 9-tras-notificaciones; check "tras las notificaciones"

# "app not responding" diagnostics, if Android reported any
adb logcat -d | grep -E "ANR in|am_anr|Input dispatching timed out" > "$OUT/api$API-anr.txt" || true
if [ -s "$OUT/api$API-anr.txt" ]; then
  echo "--- ANR ---"; cat "$OUT/api$API-anr.txt"
  adb shell 'ls -t /data/anr/ 2>/dev/null | head -1' | tr -d '\r' | while read -r f; do [ -n "$f" ] && adb shell cat "/data/anr/$f" > "$OUT/api$API-anr-traces.txt"; done
  grep -A 40 '"main"' "$OUT/api$API-anr-traces.txt" 2>/dev/null | head -60
fi
[ -s "$OUT/api$API-anr.txt" ] || rm -f "$OUT/api$API-anr.txt"   # no ANR: no empty file (releases reject empty files)
adb logcat -d -s HiloImmersive:I > "$OUT/api$API-immersive.log"
adb logcat -d | grep -E "HILO pantalla|FATAL EXCEPTION|E AndroidRuntime" > "$OUT/api$API-juego.log" || true
echo "--- pantallas del juego ---"; grep -o "HILO pantalla=[a-z]*" "$OUT/api$API-juego.log"
echo "--- estados ---"; cat "$OUT/api$API-estados.txt"

ok=1
adb shell pidof $PKG >/dev/null || { echo "FALLO: la app no sigue abierta"; ok=0; }
grep -q "FATAL EXCEPTION" "$OUT/api$API-juego.log" && { echo "FALLO: la app se cerró con un error"; ok=0; }
grep -q "$PKG" "$OUT/api$API-anr.txt" 2>/dev/null && { echo "FALLO: Android informó que Hilo a Hilo no respondía (ANR)"; ok=0; }
grep -q "HILO pantalla=game" "$OUT/api$API-juego.log" || { echo "FALLO: no se pudo entrar a un nivel tocando JUGAR"; ok=0; }
while IFS='|' read -r step who bars; do
  case "$step" in "durante el gesto"*) continue;; esac
  echo "$who" | grep -q juego || { echo "FALLO: el juego no estaba al frente en: $step"; ok=0; continue; }
  echo "$bars" | grep -q "nav=false status=false" || { echo "FALLO: barras visibles en: $step"; ok=0; }
done < "$OUT/api$API-estados.txt"
[ $ok = 1 ] && echo "OK: pantalla completa inmersiva en API $API" || exit 1
