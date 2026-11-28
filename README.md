# CriVell

Web para crear un CV: eliges una hoja, la rellenas y la descargas. Nació en la ETSETB y sirve para cualquiera. Sin cuentas, sin servidor y sin recoger datos.

Interfaz en castellano, catalán e inglés.

## Estado

Fases 0 a 3 hechas. Se rellena un CV pregunta a pregunta, se ve la hoja real mientras se escribe, se mueven y redimensionan los bloques, se pone foto y se descarga en PDF con texto seleccionable. Todo se guarda solo en el navegador, con deshacer y rehacer.

El PDF se puede volver a abrir en la web (botón en la primera pregunta o soltándolo en la página), y también hay copia de seguridad. Al descargar se elige para qué es: "Guardar para mí" lleva todos los datos (el archivo termina en "(editable)"); "Enviar a una empresa" no lleva ninguno y, si se piden, solo lo que se ve en la hoja.

Todavía no: otras plantillas, `.docx` y `.tex` (Fase 4), dibujos y pegatinas (Fase 5).

### Medidas de la Fase 2

- Lighthouse sobre la build: rendimiento, accesibilidad y buenas prácticas 100, en móvil y escritorio.
- Una pulsación con foto y 40 experiencias (6 hojas): mediana 7,5 ms; p90 20 ms. Con la CPU 4 veces más lenta, mediana 48 ms. Se nota solo en CV muy largos en equipos modestos; el arreglo propuesto es repintar solo los bloques que cambian.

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

La primera vez, `npm run e2e` necesita `npx playwright install chromium`.

## Documentos

- [Especificación](docs/especificacion.md)
- [Diseño](docs/superpowers/specs/2026-11-28-crivell-design.md)
- [Diseño del editor](docs/superpowers/specs/2026-11-28-editor-design.md)
- [Plan de la Fase 2](docs/superpowers/plans/2026-11-28-fase-2.md)
- [Plan de la Fase 3](docs/superpowers/plans/2026-11-28-fase-3.md)
- [Plan de la Fase 1](docs/superpowers/plans/2026-11-28-fase-1.md)
- [Plan de la Fase 0](docs/superpowers/plans/2026-11-28-fase-0.md)
- [Dibujos de referencia](design-source/)

## Créditos

La letra del CV es Latin Modern, con licencia GUST (en public/fonts). Fuentes de la web: [Caveat](https://github.com/googlefonts/caveat) y [Atkinson Hyperlegible Next](https://github.com/googlefonts/atkinson-hyperlegible-next), con licencia SIL Open Font License.
