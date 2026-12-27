# Movimiento en la web pública

El movimiento acompaña la lectura y conserva la portada de una sola escena. Se usan las fuentes, las imágenes y la paleta ya publicadas. La navegación mantiene los enlaces HTML y el historial del navegador.

## Comportamiento

- En la portada, la escultura se desplaza hasta un 7 % de su alto y se amplía hasta 1,045 veces al salir del encuadre. El dibujo de líneas avanza en sentido opuesto. La referencia del desplazamiento es la ventana. En `.home-visual` se usa `overflow:clip` para evitar que el contenedor capture la línea de tiempo.
- Los títulos principales entran por etapas. Los encabezados de sección se animan una vez al aparecer desde abajo. El texto está disponible desde el HTML inicial.
- El corte diagonal entre documentos dura menos de medio segundo. La foto seleccionada viaja entre el listado y la ficha en 550 ms. Ambas páginas deben ser públicas y compatibles con View Transitions. El navegador resuelve el cambio convencional en los demás casos.
- El puntero mueve ligeramente el encuadre de las tarjetas. En pantallas táctiles un toque abre el proyecto. El visor ofrece ampliación de 2,5 veces, desplazamiento táctil, arrastre con ratón, flechas y cierre con Escape. Al cerrarlo, el foco vuelve al botón de apertura.

## Mantenimiento

Las curvas y las animaciones están en `src/motion.css`. Las etiquetas de navegación se generan en `src/seo.js` solo para las rutas indexables. `src/motion.js` gestiona la preferencia de movimiento reducido, la pausa de portada, las imágenes vinculadas y la alternativa para navegadores sin líneas de tiempo de desplazamiento. Esta última usa un observador de visibilidad y agrupa el trabajo en un fotograma. Mantener las duraciones cortas y evitar animar el ancho, el alto o la posición del texto durante la lectura.

El visor de `src/art-viewer.js` y su CSS se cargan solo cuando existe una portada de proyecto. Para añadir un caso se debe mantener el enlace de la tarjeta, el título y una figura con imagen, dimensiones, texto alternativo y pie que identifique si es un concepto. Se reutilizan las imágenes responsivas. La ampliación permite solicitar la variante grande.

## Verificación

Ejecutar `npm test` y `npm run test:browser` con Chromium disponible en `CHROMIUM_PATH` o en `/usr/bin/chromium`. El recorrido local usa una base desechable. Comprueba la escultura, el cambio de preferencias, los filtros al volver, el visor, el teclado, los controles táctiles y la accesibilidad. Antes de publicar conviene comprobar también un iPhone y un Android físicos, con y sin movimiento reducido.
