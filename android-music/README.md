# WILMEN Música 🎵 — reproductor de música gratis para Android

App de Android para escuchar música **gratis y legal**:

| Pestaña | Qué tiene | De dónde viene |
|---|---|---|
| **Radio** | Miles de emisoras en vivo de todo el mundo: populares, de tu país y por género (reguetón, salsa, bachata, pop, rock…) y búsqueda por nombre | [Radio Browser](https://www.radio-browser.info), directorio comunitario gratuito |
| **Gratis** | Álbumes completos con licencia libre (netlabels, conciertos, música independiente) que puedes buscar por artista o género | [Internet Archive](https://archive.org) |
| **Mi música** | Las canciones guardadas en tu teléfono | Tus archivos |

Funciones del reproductor: sigue sonando en segundo plano y con la pantalla apagada, controles en la notificación y la pantalla de bloqueo, aleatorio, repetir (todo / una), barra para adelantar, y pausa sola si desconectas los audífonos.

## Instalar en tu teléfono

1. Descarga **[`WILMEN-Musica.apk`](WILMEN-Musica.apk)** en tu teléfono Android (8.0 o más nuevo).
2. Ábrelo. Si Android te avisa, permite **"Instalar apps desconocidas"** para tu navegador o el administrador de archivos.
3. Toca **Instalar** y abre **WILMEN Música**.

## Compilar desde el código

Necesitas el Android SDK (o Android Studio) y Java 17 o más nuevo:

```bash
cd android-music
./gradlew assembleRelease
# APK en app/build/outputs/apk/release/app-release.apk
```

Hecho con Kotlin, Jetpack Compose y Media3 (ExoPlayer).
