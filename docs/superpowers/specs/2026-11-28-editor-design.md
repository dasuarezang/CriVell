# CriVell: editor de la hoja

Complementa `2026-11-28-crivell-design.md` y la especificación. En lo relativo al editor, manda este documento.

## Intención

Que montar el CV se sienta como Mario Maker: coger piezas, soltarlas donde quieras y ver al instante dónde encajan, sin que nada se rompa.

**Éxito:** se rellena el cuestionario, los apartados aparecen solos en la hoja, y moverlos, redimensionarlos o decorar se entiende sin explicaciones.

**No objetivos:** ser un programa de maquetación general; que Word y `.tex` reproduzcan la hoja al milímetro.

**Sería un fracaso:** texto tapado sin querer por otro texto, bloques que "saltan" solos de forma incomprensible, sensación de estar encorsetado, o perder lo escrito.

## Enfoques considerados

- **A, rejilla con encaje (elegida):** columnas y alineación automática; los bloques no se pisan. Aguanta que el texto crezca.
- **B, posición totalmente libre:** máxima libertad, pero el texto que crece tapa lo de abajo.

El usuario eligió A con la condición de que dentro haya mucha libertad.

## Qué es "mucha libertad"

- **Cualquier sitio:** un bloque empieza en cualquiera de 12 columnas y a cualquier altura, en pasos de 2 mm. Se pueden dejar huecos; nada se amontona hacia arriba solo.
- **Cualquier ancho:** de 3 a 12 columnas, tirando de los bordes.
- **Alto automático:** según el contenido.
- **Sin pisarse:** si dos bloques chocan, el de abajo baja. Si el de arriba encoge, vuelve a su sitio.
- **Piezas dentro de piezas:** una experiencia o un proyecto concreto se puede sacar de su apartado y colocar aparte, y devolverlo.
- **Aspecto por bloque:** con o sin recuadro, color de acento y alineación del título.
- **Capa libre:** foto, logos, pegatinas, textos sueltos y dibujos van a cualquier punto, se giran, se redimensionan y pueden solaparse. Una pegatina soltada sobre un bloque se mueve con él.
- **Herramientas:** paleta abajo (Texto, Apartados, Dibujo, Pegatinas, Fondo), sellos, borrador, duplicar, ocultar, deshacer y rehacer.
- **Guías:** al arrastrar se ven las columnas, las líneas de alineación con otros bloques, los márgenes, el centro y el hueco donde caerá.
- **Siempre se puede volver:** "volver a la hoja original".

## Reglas para que funcione

- Los apartados no se pierden: se ocultan, no se borran.
- Margen mínimo de 10 mm para el texto y letra nunca por debajo de 8 pt.
- Un bloque no se parte entre dos páginas salvo que sea más alto que una; si no cabe, pasa a la siguiente.
- Se puede hacer todo con teclado: coger, mover por columnas y pasos, soltar.
- En pantallas táctiles se arrastra con el dedo y las guías son las mismas.

## Igual en las cuatro plantillas

Mismo editor, mismos apartados y misma paleta. La plantilla cambia tipografía, colores, estilo de títulos y recuadros, y la colocación de partida.

Al cambiar de plantilla: si no has movido nada, se usa su colocación; si has movido algo, se respeta la tuya y un botón ofrece la de la plantilla.

**ATS-LaTeX** empieza a una columna. Ponerlo en paralelo, o añadir foto, logos, pegatinas, dibujos o fondo, muestra un aviso de que los filtros de empresa pueden leerlo peor. No se impide.

## Apartados

Los de la especificación, más lo visto en los CV de ejemplo: enlaces en la cabecera, logo por entrada (lo sube la persona), varios cargos dentro de una misma entidad, recomendación citada, etiquetas de tecnologías y enlace por proyecto, certificados agrupados por entidad, habilidades agrupadas y premios.

Todo se rellena desde el cuestionario de la izquierda. También se puede hacer doble clic en un bloque para ir a su pregunta.

## Exportación

- **PDF:** igual que en pantalla, con texto real, escrito en orden de lectura (de arriba abajo y, a igual altura, de izquierda a derecha).
- **Word y `.tex`:** respetan orden, columnas y estilo de forma aproximada. Se avisa antes de descargar.

## Decisiones técnicas

- El modelo guarda contenido y colocación por separado: cada bloque tiene página, columna, ancho y altura deseada. La altura visible se calcula: la deseada, o justo debajo de lo que la empuje.
- Editor con HTML y SVG en lugar de Konva: el teclado y los lectores de pantalla funcionan mejor. Sustituye la decisión anterior.
- Las líneas las parte nuestro código, no el navegador: pantalla y PDF dibujan lo mismo con la misma letra.

## Orden de las fases

| Fase | Contenido |
|---|---|
| 1 | Modelo de contenido y colocación, migraciones, guardado, deshacer y rehacer |
| 2 | Cuestionario, editor con rejilla, guías y foto, y PDF con la plantilla ATS-LaTeX |
| 3 | Importar y exportar con datos adjuntos, privacidad |
| 4 | Plantillas Moderna, Word y artística; `.docx` y `.tex` |
| 5 | Paleta completa: dibujo, pegatinas, sellos, borrador y fondos |
| 6 | Pack de Telecomunicaciones, mascotas y pulido |

## A criterio de quien construya

Aspecto de las guías, distancias de atracción, animaciones, atajos de teclado y nombres internos.
