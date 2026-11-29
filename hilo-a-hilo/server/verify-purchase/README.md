# Servidor de verificación de compras (opcional)

La app ya comprueba la firma de cada compra con la clave pública de Google Play.
Este servidor añade una segunda comprobación, la recomendada para producción:
pregunta a Google Play si la compra es real y está pagada, y rechaza un token
que ya se aceptó antes (evita que una misma compra se use dos veces).

## Cómo se usa

1. En Google Cloud, crea una cuenta de servicio y dale acceso a la app en
   Play Console (Usuarios y permisos → "Ver información financiera" y "Gestionar pedidos").
2. Despliega esta carpeta en un servicio con HTTPS (por ejemplo Cloud Run) usando
   esa cuenta de servicio como identidad. **No subas archivos de claves al repositorio
   ni los pongas en la app.**
3. Cambia el `Map` de `accepted` por una base de datos.
4. En GitHub → Settings → Secrets and variables → Actions → Variables, crea
   `HILO_VERIFY_URL` con la dirección pública, terminada en `/verify`.

Si `HILO_VERIFY_URL` está vacío, la app solo usa la verificación de firma.

Este código no se ha ejecutado contra Google Play desde aquí: necesita la cuenta de
servicio y la app publicada en Play Console.
