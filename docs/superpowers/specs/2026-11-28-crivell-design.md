# CriVell: diseño

La especificación completa es `docs/especificacion.md`. Este documento recoge lo que se ha decidido encima de ella. Si chocan, manda este.

## Intención

Una web abierta para crear un CV de forma exageradamente fácil, nacida en la ETSETB y útil para cualquiera. Tres pasos (hoja, rellenar, descargar), sin cuentas, sin servidor y sin recoger datos.

**Éxito:** un usuario nuevo descarga su CV en menos de 5 minutos sin ayuda, y puede volver a abrirlo arrastrando el PDF.

**No objetivos:** cuentas, servidor, compartir plantillas, traducción automática.

**Sería un fracaso:** que filtre datos ocultos al enviar a una empresa, que se pierda lo escrito, o que use jerga ("módulos", "JSON") de cara al usuario.

## Enfoques considerados

**Estructura del repo**
- Una sola aplicación (elegida): menos configuración, y los límites se marcan con carpetas.
- Monorepo con paquetes para modelo y renderizadores: aísla mejor, pero hoy no hay un segundo consumidor.

**PDF de la plantilla ATS-LaTeX**
- pdf-lib con fuente Latin Modern (elegida): rápido, privado, admite adjunto. No es idéntico al de Overleaf.
- Motor LaTeX en el navegador: más fiel, pero pesado, frágil y malo para móvil.

**Lienzo libre**
- Konva con `react-konva` (elegida): el modelo propio es la única fuente de verdad. Editar texto y usar el teclado necesitan una capa HTML nuestra.
- Fabric.js: edita texto en el propio lienzo, pero guarda su propio estado, que habría que sincronizar.

## Decisiones aceptadas

| Tema | Decisión |
|---|---|
| CV en otro idioma | Cambian títulos y fechas; el contenido sale como se escribió |
| "Tipo de CV" | Es el perfil: decide qué apartados salen activados y en qué orden |
| Foto | Opcional y desactivada por defecto en las cuatro plantillas; se coloca donde se quiera (ver "Foto") |
| Repo y despliegue | `dasuarezang/crivell`, privado al principio; Vercel |
| Privacidad en `.tex`, `.docx` y JSON | El mismo interruptor que en PDF |
| "Enviar a empresa" | Sin datos adjuntos por defecto; si se activan, solo lo visible |
| Test de ida y vuelta idéntico | Se aplica a "Guardar para mí" |
| "Abrir en Overleaf" | Aviso previo de que el CV se envía a Overleaf |
| PDF de Compacta y Artística | Las dos lo tienen; el de Compacta no es idéntico al Word |
| Word con más de una página | Avisar; no recortar ni encoger hasta ser ilegible |
| Estilo Cuaderno | Letra manuscrita solo en títulos |
| Pregunta inicial | Botones grandes y "otra cosa" con texto libre |
| Compilación del `.tex` | Se comprueba en CI |

## Decisiones técnicas

- npm, React 19, TypeScript 6 estricto (typescript-eslint aún no admite la 7), Vite 8, Tailwind 4.
- ESLint 9 (jsx-a11y aún no admite la 10), `any` prohibido, Prettier, GitHub Actions.
- `react-i18next`; un test falla si a un idioma le falta una clave.
- Fuentes servidas desde la propia web: Caveat (títulos) y Atkinson Hyperlegible Next (todo lo demás). Ninguna petición a terceros.
- Commits pequeños, autor `dasuarezang` con correo noreply, sin atribución a Claude.

## Identidad visual (SVG aportados)

Los cuatro SVG están sin tocar en `design-source/`. Vienen de fuera de este repo y son la referencia visual.

- **Paleta:** tinta `#2B4C9B`, azul noche `#1F2A44`, crema `#FBF7EC`, resaltador `#FFE45C`, grafito `#2B2B2B`, gris `#6B6B6B`, cuadrícula `#D9E4F2`, renglón `#BCD0EA`, ocre `#E0A800`, rojo `#C0392B`, rosa `#F4A6B8`, kraft `#C9A877`.
- **Son láminas de muestra**, con varias piezas y rótulos en castellano. Se usan separadas, pieza a pieza, sin los rótulos.
- **Google Fonts:** `logo.svg` y `pegatinas.svg` lo importan. Se quita; el logo usa la Caveat local.
- **Sin lemas ni titulares publicitarios:** el lema de `logo.svg` no se usa y la web no lleva eslóganes. Suenan a IA.
- **Cuándo entra cada uno:** logo e icono de app en la Fase 0; iconos del editor, pegatinas y fondos en la Fase 5.
- **Textos de las pegatinas** ("Skills", "LISTO"...): en la Fase 5 serán texto real y editable, no parte del dibujo.
- **Mascotas:** no vienen en estos archivos; siguen pendientes para la Fase 6.

## Dirección visual de la web

Elegida: **la hoja en el centro**. Barra superior crema, mesa lisa sin veta, folio casi blanco en el centro y controles estrechos a un lado. Limpio y moderno.

Post-it, cinta washi y resaltador no son decoración fija: se reservan para cuando sirvan de algo (un consejo puntual, pegatinas del lienzo). La letra manuscrita se usa poco: marca y preguntas.

## Dirección de los CV

Aprobados los tres bocetos: sobria (ATS-LaTeX), con color (Word) y artística.

La artística da **mucha libertad** y no tiene por qué parecer un cuaderno. El cuaderno es solo una de las hojas de partida. Se afinará con ejemplos que aporte el usuario antes de la Fase 5.

## Cuarta plantilla: Moderna

Barra lateral (contacto, habilidades, idiomas) y columna ancha (perfil, educación, proyectos, experiencia), un color de acento y foto. Se rellena con el asistente, sin montarla en el lienzo. Exporta PDF. Se construye en la Fase 4, junto a la de Word.

## Foto

- Las cuatro plantillas la admiten, incluida ATS-LaTeX. Esto cambia la regla "sin imágenes" de la sección 5.1.
- Desactivada por defecto.
- En todas se arrastra sobre la hoja hasta donde se quiera, como en el lienzo, con cuadrícula magnética. Cada plantilla propone un sitio de partida.
- Si tapa texto, se avisa sin bloquear.
- En ATS-LaTeX, al activarla se avisa de que algunos filtros de empresa leen peor un CV con foto.
- La posición forma parte del modelo (Fase 1) y debe respetarse en PDF, `.tex` y `.docx`.
- Al subirla se comprime y pierde sus metadatos.

## A criterio de quien construya

Medidas, espaciados, sombras y textura del papel, nombres internos de componentes y detalles de las animaciones, siempre dentro de la sección 2 de la especificación.
