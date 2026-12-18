# 📅 Calendarito

Una app de calendario para Android, linda, divertida y animada.

## ✨ Qué tiene

- 🍋 **Mascota** que parpadea, salta cuando la tocas y te saluda según la hora del día.
- 🗓️ **Calendario mensual** con animaciones: los días aparecen con un “pop”, el día de hoy late y el mes cambia deslizando con el dedo.
- 🎉 **Planes** con emoji, color y hora. Al guardar uno sale confeti.
- 🎂 **Repetir cada año** para cumpleaños y aniversarios.
- ⏳ **Próximos planes** con cuenta regresiva (“¡Hoy!”, “Mañana”, “En 3 días”…).
- 🎨 **4 temas**: Algodón de azúcar, Menta fresca, Atardecer y Noche estrellada.
- 📳 Vibración suave al tocar, y el botón “atrás” de Android cierra el panel.
- 💾 Todo se guarda en el teléfono y funciona sin internet.

## 📲 Instalar en tu Android

1. Descarga [`Calendarito.apk`](Calendarito.apk) en tu teléfono.
2. Ábrelo. Si Android lo pide, permite **“Instalar apps desconocidas”** para tu navegador o gestor de archivos.
3. Pulsa **Instalar**. Necesitas Android 8.0 o más reciente.

## 🛠️ Compilar tú mismo

Hace falta JDK 17+ y el Android SDK (plataforma 35):

```bash
cd android-calendar
echo "sdk.dir=/ruta/a/tu/android-sdk" > local.properties
./gradlew assembleRelease
# APK: app/build/outputs/apk/release/app-release.apk
```

La interfaz está en `app/src/main/assets/index.html`. También puedes abrir ese archivo en el navegador para probarla.
