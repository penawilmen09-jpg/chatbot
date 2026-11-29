# Hilo a Hilo

Juego de puzzle: deshaz un bordado de punto de cruz con carretes de colores.

Versión 1.2 · estilo "3D casual": azul noche y morado, coral para la acción principal,
dorado para recompensas y turquesa para elementos especiales.

## Estructura

- `app/src/main/assets/index.html`: pantallas (menú, mapa de niveles, partida) y ventanas.
- `app/src/main/assets/css/main.css`: estilo de todas las pantallas.
- `app/src/main/assets/js/`
  - `data.js`: los 8 dibujos y el generador de niveles (igual en todos los teléfonos).
  - `storage.js`: progreso guardado (SharedPreferences en Android + localStorage).
  - `audio.js`: efectos y música, con volumen separado.
  - `game.js`: reglas y dibujo de la partida.
  - `ui.js`: navegación, mapa, pausa, victoria, derrota, tienda y ajustes.
  - `main.js`: arranque, bucle de dibujo y recuperación de errores.
- `app/src/main/java/.../MainActivity.java`: abre el juego en un WebView a pantalla completa.

## Pruebas

```
node hilo-a-hilo/tests/e2e.js
```

69 comprobaciones. Juega los niveles con toques reales en un teléfono simulado, cierra y vuelve a abrir el navegador
para comprobar el guardado, y prueba varios tamaños de pantalla. Necesita Playwright con Chromium.

## APK

GitHub Actions (`.github/workflows/hilo-apk.yml`) compila la APK en cada push a esta carpeta
y la publica como pre-release. En tu computadora: abre `hilo-a-hilo` en Android Studio y usa
*Build → Build APK(s)*.
