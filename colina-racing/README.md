# Colina Racing

Juego de carreras de montaña 2D estilo Hill Climb Racing, en un solo archivo HTML (sin dependencias).
Abrir `index.html` en el navegador, o servir la carpeta: `python3 -m http.server -d colina-racing 8000`.

## Contenido
- **8 vehículos jugables** (Jeep clásico gratis, Buggy, Camioneta 4x4, Monster Truck, Moto de motocross, Auto deportivo, Camión todoterreno, Vehículo futurista), cada uno con su diseño y sus parámetros de física.
- **8 mundos** (Campo verde gratis, Desierto, Montañas nevadas, Bosque tropical, Volcán, Ciudad, Luna, Planeta extraterrestre) con terreno, gravedad, agarre, decoración y ambiente propios.
- **Economía con las monedas recogidas en carrera**: vehículos y mundos se compran solo con monedas (nunca se desbloquean por distancia o progreso).
- **Mejoras por vehículo**: Motor, Aceleración, Suspensión, Neumáticos y Combustible, 10 niveles cada una, que modifican la física real.
- **Guardado** en `localStorage` (clave `colinaRacing.v1`, formato v2). Migra automáticamente el guardado anterior (monedas, récord y mejoras pasan al Jeep).

## Controles
→ / D acelerar · ← / A frenar · Espacio pausa · R reiniciar · M silenciar. En móvil: mitad derecha = acelerar, mitad izquierda = frenar.
En el aire acelerar/frenar inclinan el vehículo: encadena volteretas para ganar monedas extra.
