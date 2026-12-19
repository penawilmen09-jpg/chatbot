# 📅 Calendarito

Una app de calendario para Android, linda, divertida y animada.

## ✨ Qué tiene

- 🍋 **Mascota personalizable** (toca el ✏️): ponle nombre y elige color, orejitas, ojos, boca y accesorio, o pulsa 🎲 Sorpresa. Parpadea, salta cuando la tocas y te saluda según la hora.
- 🗣️ **¡La mascota habla!** Te saluda una vez al día, dice frases cuando la tocas, celebra tus planes y mueve la boquita al hablar. En las alarmas y el despertador habla por el **volumen de alarma** (baja el timbre mientras habla), y en el despertador su voz va de dormilona a gruñona a ¡enojada! Las voces vienen dentro de la app y funcionan sin internet. Se apaga en ✏️ → “Voz de la mascota”.
- 🗓️ **Calendario mensual** con animaciones: los días aparecen con un “pop”, el día de hoy late y el mes cambia deslizando con el dedo.
- 🎉 **Planes** con emoji, color y hora. Al guardar uno sale confeti.
- ⏰ **Alarmas animadas** según para qué son: 💼 trabajo, 🏋️ ejercicio, 🍽️ comer, 🎉 fiesta o 💊 pastilla. Cada una tiene su propia escena con tu mascota (trabajando en la laptop, levantando pesas, comiendo, bailando o tomándose la pastilla), sale en pantalla completa aunque el teléfono esté bloqueado y tiene “😴 5 min más”. Con “⏱️ Probar en 10 s” compruebas que funciona en tu teléfono.
- ☀️ **Despertador** (botón ⏰): alarmas para despertar con hora y días (lunes a viernes, todos los días, fin de semana o una vez). Tu mascota duerme en su cama y se pone más gruñona cada vez que pospones: 😴 dormida → 😒 gruñona → 😤 ¡enojada! Se repiten solas cada semana, aunque no abras la app.
- 🎂 **Repetir cada año** para cumpleaños y aniversarios.
- 🔔 **Recordatorios con notificación**: a la hora, 10 min antes, 1 hora antes o 1 día antes. Llegan aunque la app esté cerrada y se reprograman solos si reinicias el teléfono. Los planes sin hora avisan a las 9:00.
- ⏳ **Próximos planes** con cuenta regresiva (“¡Hoy!”, “Mañana”, “En 3 días”…).
- 🎨 **4 temas**: Algodón de azúcar, Menta fresca, Atardecer y Noche estrellada.
- 📳 Vibración suave al tocar, y el botón “atrás” de Android cierra el panel.
- 💾 Todo se guarda en el teléfono y funciona sin internet.

## 📲 Instalar en tu Android

1. Descarga [`Calendarito.apk`](Calendarito.apk) en tu teléfono.
2. Ábrelo. Si Android lo pide, permite **“Instalar apps desconocidas”** para tu navegador o gestor de archivos.
3. Pulsa **Instalar**. Necesitas Android 8.0 o más reciente.
4. La primera vez que crees un plan con aviso, la app te pedirá permiso para mostrar notificaciones: pulsa **Permitir**.

> 💡 Si los avisos llegan tarde o no llegan, revisa en *Ajustes → Apps → Calendarito → Batería* que la app no esté restringida (algunas marcas como Xiaomi, Huawei u Oppo la limitan por defecto).

## 🛠️ Compilar tú mismo

Hace falta JDK 17+ y el Android SDK (plataforma 35):

```bash
cd android-calendar
echo "sdk.dir=/ruta/a/tu/android-sdk" > local.properties
./gradlew assembleRelease
# APK: app/build/outputs/apk/release/app-release.apk
```

La interfaz está en `app/src/main/assets/index.html`. También puedes abrir ese archivo en el navegador para probarla.
