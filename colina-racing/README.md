# Colina Racing

Juego de carreras de montaña 2D estilo cartoon, en un solo archivo HTML (sin dependencias ni conexión).
Abrir `index.html` en el navegador, o servir la carpeta: `python3 -m http.server -d colina-racing 8000`.

## Contenido
- **Menú tipo garaje**: el vehículo seleccionado, grande y animado sobre un podio iluminado, con vistas a la montaña.
- **8 vehículos jugables** con diseño y física propios (Jeep clásico gratis; el resto se compra con monedas).
- **8 mundos** con capas de fondo en parallax, terreno, gravedad, agarre, decoración y ambiente propios (Campo verde gratis; el resto se compra con monedas, nunca se desbloquean por distancia).
- **Mejoras por vehículo**: Motor, Aceleración, Suspensión, Neumáticos y Combustible, 10 niveles cada una, que cambian la física real.
- **Monedas sobre la trayectoria real del vehículo**: se generan simulando su recorrido (velocidad típica y gravedad del mundo), siempre a altura alcanzable.
- **Efectos**: polvo y tierra de las ruedas, humo de escape, aterrizajes con sacudida, destellos al recoger monedas, amortiguadores visibles, faros en mundos oscuros.
- **Ajustes**: música, efectos, zona táctil (toda la pantalla o solo pedales), tamaño de pedales y calidad gráfica (Alta / Rendimiento; se ajusta sola si el móvil va lento).
- **Guardado** en `localStorage` (clave `colinaRacing.v1`); migra automáticamente los guardados de versiones anteriores.

## Controles
→ / D acelerar · ← / A frenar · Espacio pausa · R reiniciar · M silenciar. En los menús: ← → cambian de vehículo o mundo, Escape vuelve.
En el aire acelerar/frenar inclinan el vehículo: encadena volteretas para ganar monedas extra.

## Créditos
Fuente «Lilita One» (Juan Montoreano), incrustada en el HTML bajo la SIL Open Font License 1.1 (ver `OFL-LilitaOne.txt`).
