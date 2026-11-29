# Hilo a Hilo

Juego de puzzle: deshaz un bordado de punto de cruz con carretes de colores.

- `app/src/main/assets/index.html`: el juego completo (HTML + canvas), con fuentes locales para jugar sin internet.
- `app/src/main/java/.../MainActivity.java`: abre el juego en un WebView de pantalla completa.
- La APK se compila con GitHub Actions (`.github/workflows/hilo-apk.yml`) en cada push a esta carpeta y se publica como pre-release.

Para compilar en tu computadora: abre la carpeta `hilo-a-hilo` en Android Studio y usa *Build → Build APK(s)*.
