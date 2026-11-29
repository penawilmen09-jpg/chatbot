# Hilo a Hilo

Juego de puzzle para Android: deshaz bordados de punto de cruz con ovillos de lana.
300 niveles en 10 mundos, monedas, potenciadores, cofres, objetivos diarios y tienda
con Google Play Billing.

## Estructura

```
app/src/main/assets/            el juego (HTML + canvas, sin motor externo)
  index.html                    pantallas: menú, mapa, partida, ventanas
  css/main.css                  estilo de todas las pantallas
  js/worlds.js                  colores de hilo y los 10 mundos
  js/rules.js                   LAS REGLAS: un solo motor para juego, generador, pista y pruebas
  js/levels.js                  los 300 niveles como datos (generado, no editar a mano)
  js/data.js                    lectura de niveles y textos de mecánicas
  js/storage.js                 guardado v3 (SharedPreferences + localStorage)
  js/economy.js                 monedas, potenciadores, cofres, objetivos, marcos, catálogo de compras
  js/billing.js                 compras con dinero real (lado JavaScript)
  js/game.js                    dibujo y animación del tablero
  js/ui.js                      navegación, mapa, tienda y ventanas
  js/main.js                    arranque y bucle de dibujo
app/src/main/java/.../          MainActivity (WebView), BillingBridge (Google Play Billing), Security
tools/generate-levels.js        crea levels.js; solo guarda niveles que se pueden completar
tools/motifs.js                 dibujos originales (8 de la versión 1.x + 16 nuevos)
tests/levels.js                 valida los 300 niveles
tests/e2e.js                    pruebas de extremo a extremo con toques reales
server/verify-purchase/         servidor opcional que confirma compras con Google
```

## Niveles

```
node hilo-a-hilo/tools/generate-levels.js   # regenera levels.js (determinista)
node hilo-a-hilo/tests/levels.js            # valida estructura, hilo exacto, unicidad y que se puedan completar
```

Cada nivel tiene: número, mundo, tipo (normal, recompensa, difícil, gran bordado),
dificultad 1–10, tablero, nudos, botones, ovillos (con sorpresa y candados), huecos,
objetivos, ovillos a usar y monedas. Un nivel normal se comprueba completable con
**un hueco menos** de los que da; los difíciles y los grandes bordados, con los huecos exactos.

Mecánicas por orden de aparición: ovillos sorpresa (nivel 12), nudos (31),
botones cosidos (61), ovillos con candado (91).

## Pruebas

```
node hilo-a-hilo/tests/levels.js
node hilo-a-hilo/tests/e2e.js     # necesita Playwright con Chromium
```

## Compilar

GitHub Actions (`.github/workflows/hilo-apk.yml`) valida los niveles y compila en cada push.
Sin llave de subida genera una APK de prueba; con llave genera además el AAB para Google Play.

Secretos y variables (Settings → Secrets and variables → Actions):

| Nombre | Tipo | Para qué |
|---|---|---|
| `HILO_KEYSTORE_B64` | secreto | llave de subida (.jks) en base64 |
| `HILO_KEYSTORE_PASSWORD`, `HILO_KEY_ALIAS`, `HILO_KEY_PASSWORD` | secretos | datos de esa llave |
| `HILO_PLAY_LICENSE_KEY` | secreto | clave pública de licencias de Play Console (verifica las compras) |
| `HILO_VERIFY_URL` | variable | dirección del servidor de verificación (opcional) |

## Pendiente en Google Play Console

1. Crear la app con el paquete `com.hiloahilo.juego` y subir el AAB a **Prueba interna**.
2. Crear los productos integrados (Monetización → Productos → Productos integrados), con precios por país:
   - `hilo_pack_principiante` (consumible): 500 monedas + 2 de cada potenciador básico
   - `hilo_pack_avanzado` (consumible): 1 500 monedas + 4 de cada + 1 tijeras
   - `hilo_pack_elite` (consumible): 4 000 monedas + 6 de cada + 4 tijeras
   - `hilo_pack_supremo` (consumible): 10 000 monedas + 10 de cada potenciador
   - `hilo_marcos_premium` (compra única): marcos Aurora y Perla
3. Copiar la clave pública de licencias al secreto `HILO_PLAY_LICENSE_KEY`.
4. Añadir cuentas de prueba de licencias para hacer compras de prueba sin cargo.
5. (Recomendado) Desplegar `server/verify-purchase` y poner su dirección en `HILO_VERIFY_URL`.
6. Política de privacidad, formulario de seguridad de datos y clasificación de contenido.
