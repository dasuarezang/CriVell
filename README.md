# CriVell

Web para crear un CV: eliges una hoja, la rellenas y la descargas. Nació en la ETSETB y sirve para cualquiera. Sin cuentas, sin servidor y sin recoger datos.

Interfaz en castellano, catalán e inglés.

## Estado

Fases 0 y 1 hechas: idiomas, estilo, modelo de datos y guardado en el navegador con deshacer y rehacer. La portada es una hoja de prueba; todavía no se puede descargar nada.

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
- [Plan de la Fase 1](docs/superpowers/plans/2026-11-28-fase-1.md)
- [Plan de la Fase 0](docs/superpowers/plans/2026-11-28-fase-0.md)
- [Dibujos de referencia](design-source/)

## Créditos

Fuentes [Caveat](https://github.com/googlefonts/caveat) y [Atkinson Hyperlegible Next](https://github.com/googlefonts/atkinson-hyperlegible-next), con licencia SIL Open Font License.
