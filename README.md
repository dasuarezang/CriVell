# CriVell

Web para crear un CV: eliges una hoja, la rellenas y la descargas. Nació en la ETSETB y sirve para cualquiera. Sin cuentas, sin servidor y sin recoger datos.

Interfaz en castellano, catalán e inglés.

**Web:** https://dasuarezang.github.io/CriVell/ (se publica sola al subir cambios a `main`).

## Estado

Fases 0 a 6 hechas. Se elige una hoja entre cuatro, se rellena pregunta a pregunta, se ve la hoja real mientras se escribe, se mueven y redimensionan los bloques, se pone foto y logotipos, se decora y se descarga. Todo se guarda solo en el navegador, con deshacer y rehacer.

| Hoja     | Para qué                                 | Descargas                         |
| -------- | ---------------------------------------- | --------------------------------- |
| Clásica  | La que mejor leen los filtros de empresa | PDF, `.tex` (y abrir en Overleaf) |
| Compacta | Mucho en poco sitio                      | PDF, Word (`.docx`)               |
| Moderna  | Dos columnas, para una persona           | PDF                               |
| Cuaderno | Hecha a mano, con tres estilos           | PDF                               |

Word y `.tex` se parecen a la hoja pero no son idénticos: ponen las columnas una detrás de otra.

Lo descargado se puede volver a abrir en la web (botón en la primera pantalla o soltándolo en la página) si se incluyeron los datos para editar, y también hay copia de seguridad. Al descargar se elige para qué es: "Guardar para mí" lleva todos los datos (el archivo termina en "(editable)"); "Enviar a una empresa" no lleva ninguno y, si se piden, solo lo que se ve en la hoja. A Overleaf solo se envía lo que se ve, y la web pregunta antes.

### Sobre la hoja

- Textos sueltos, dibujo a mano (lápiz, boli, resaltador y goma), pegatinas y sello, imágenes, fondos y hojas de más. Lo pegado a un apartado se mueve con él.
- «Probar» enseña la hoja limpia y avisa de texto tapado o que se lee mal, sin impedir nada.
- La hoja artística tiene tres estilos: Cuaderno, Máquina de escribir y Collage.
- Word y `.tex` no llevan dibujos, pegatinas, fondo ni logotipos.

### Packs

Quien es de telecomunicaciones o electrónica tiene apartados propios (TFG/TFM, hackatones, Erasmus, patentes), consejos y ejemplos. Los packs son datos: `src/packs/*.json`.

### Sin comprobar todavía

Un teléfono real, el `.docx` en Microsoft Word, un envío real a Overleaf y la prueba con una persona nueva (un CV en menos de 5 minutos).

### Medidas

- Lighthouse sobre la build (Fase 6): móvil, rendimiento 91; escritorio, 99. Accesibilidad, buenas prácticas y SEO, 100 en los dos.
- Una pulsación con foto y 40 experiencias (6 hojas, Fase 2): mediana 7,5 ms; p90 20 ms. Con la CPU 4 veces más lenta, mediana 48 ms. Se nota solo en CV muy largos en equipos modestos; el arreglo propuesto es repintar solo los bloques que cambian.

| Fase | Contenido                                                                |
| ---- | ------------------------------------------------------------------------ |
| 0    | Estructura, herramientas, idiomas, diseño                                |
| 1    | Modelo de contenido y colocación, migraciones, guardado                  |
| 2    | Cuestionario, editor con rejilla y guías, PDF con la plantilla ATS-LaTeX |
| 3    | Importar y exportar con datos adjuntos, privacidad                       |
| 4    | Plantillas Moderna, Word y artística; `.docx` y `.tex`                   |
| 5    | Dibujo, pegatinas, sellos, borrador y fondos                             |
| 6    | Pack de Telecomunicaciones, mascotas y pulido                            |

## Arrancar

Hace falta Node 22 o posterior.

```bash
npm install
npm run dev
```

| Comando         | Para qué                              |
| --------------- | ------------------------------------- |
| `npm test`      | Pruebas unitarias                     |
| `npm run lint`  | Revisar el código                     |
| `npm run build` | Comprobar tipos y generar `dist/`     |
| `npm run e2e`   | Pruebas en navegador, tras el `build` |

Si cambia el aspecto de alguna hoja, las miniaturas de la primera pantalla se rehacen con `node scripts/thumbs.mjs` (una prueba avisa).

La primera vez, `npm run e2e` necesita `npx playwright install chromium`.

## Documentos

- [Especificación](docs/especificacion.md)
- [Diseño](docs/superpowers/specs/2026-11-28-crivell-design.md)
- [Diseño del editor](docs/superpowers/specs/2026-11-28-editor-design.md)
- [Plan de la Fase 4](docs/superpowers/plans/2026-11-28-fase-4.md)
- [Plan de la Fase 2](docs/superpowers/plans/2026-11-28-fase-2.md)
- [Plan de la Fase 3](docs/superpowers/plans/2026-11-28-fase-3.md)
- [Plan de la Fase 1](docs/superpowers/plans/2026-11-28-fase-1.md)
- [Plan de la Fase 0](docs/superpowers/plans/2026-11-28-fase-0.md)
- [Dibujos de referencia](design-source/)

## Créditos

Letras del CV (en public/fonts, con sus licencias): Latin Modern (licencia GUST), [Carlito](https://github.com/googlefonts/carlito), [Atkinson Hyperlegible Next](https://github.com/googlefonts/atkinson-hyperlegible-next), [Caveat](https://github.com/googlefonts/caveat) y [Courier Prime](https://github.com/quoteunquoteapps/CourierPrime) (SIL Open Font License). La web usa Caveat y Atkinson Hyperlegible Next.
