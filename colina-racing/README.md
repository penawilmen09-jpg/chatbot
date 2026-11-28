# Colina Racing

Juego de conducción estilo Hill Climb Racing, en un solo archivo HTML (sin dependencias).

Abrir `index.html` en el navegador, o servir la carpeta: `python3 -m http.server -d colina-racing 8000`.

- **Controles:** → / D acelerar · ← / A frenar · Espacio pausa · R reiniciar · M silenciar.
  En móvil: mitad derecha de la pantalla = acelerar, mitad izquierda = frenar.
- **En el aire** acelerar/frenar inclina el coche: encadena volteretas para ganar monedas extra.
- Recoge monedas (5 / 100 / 500) y bidones de combustible; la partida acaba sin gasolina, al romperte el cuello, al volcar o si te quedas atascado.
- Tienda de mejoras (motor, tanque, neumáticos); el progreso se guarda en `localStorage`.
