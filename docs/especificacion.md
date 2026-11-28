# PROYECTO: CriVell

Eres mi ingeniero/a principal. Vamos a construir CriVell, una web para crear CVs de forma modular. Lee TODO este documento antes de escribir código. Trabaja por fases, y al final de cada una para, resume lo hecho y espera mi confirmación.

## 1. Visión
CriVell es una web abierta a todo el mundo para crear CVs de forma extremadamente fácil. Nació en la ETSETB (telecomunicaciones, UPC), y ese sector es su punto fuerte, pero NO es una herramienta limitada a estudiantes ni a telecos.

Principio rector: "exageradamente fácil de usar" (estilo Apple en simplicidad, NO en estética). Pocas reglas, pocos botones grandes, cero jerga (nada de "módulos" ni "JSON" de cara al usuario; son "apartados").

## 2. Estética (solo web y menús)
- Estilo papel y manualidad: folio A4 real sobre mesa crema/madera clara, sombra suave, textura de papel sutil.
- Tipografías manuscritas (Caveat, Reenie Beanie o similares con licencia libre) SOLO en interfaz y títulos decorativos.
- Detalles: subrayados de lápiz, resaltador amarillo, post-its para consejos, washi tape, garabatos.
- Animaciones sutiles (trazo de boli al marcar un check, pasada de página al cambiar de plantilla). Respetar prefers-reduced-motion.
- Mascotas: SOLO personajes originales creados por nosotros (por ejemplo un lápiz o un osito marinero en estilo vintage). PROHIBIDO usar o imitar Mickey Mouse, Popeye, Winnie the Pooh o cualquier personaje con marca o copyright.
- Mobile-first y accesible (contraste AA, navegación por teclado, etiquetas ARIA).

## 3. Flujo de usuario (3 pasos)
1. Elegir hoja (plantilla).
2. Rellenar: asistente de una pregunta por pantalla, con el folio escribiéndose solo a la derecha (pestañas en móvil).
3. Descargar.
Pregunta inicial única: "¿A qué te dedicas o qué buscas?". Según la respuesta se activa un pack sectorial o el genérico.
Autoguardado siempre, deshacer/rehacer siempre visible, cambio de plantilla sin perder datos.

## 4. Arquitectura de datos
- UN único modelo de datos tipado (TypeScript + esquema Zod) con campo `schemaVersion` y sistema de migraciones entre versiones.
- Ese modelo alimenta todos los renderizadores. El contenido es independiente de la plantilla.
- Apartados: cabecera, resumen, experiencia, educación, habilidades, proyectos, idiomas, certificaciones, publicaciones, voluntariado/asociaciones, apartado libre. Cada uno se activa, oculta, reordena y edita por separado.
- Tres ejes independientes: tipo de CV, plantilla, pack sectorial.
- Persistencia: localStorage/IndexedDB. Sin cuentas ni servidor al inicio. No recoger datos personales.

## 5. Plantillas (mínimo 3)
### 5.1 ATS-LaTeX (una sola plantilla que une ATS y LaTeX)
- Genera un `.tex` desde el modelo (escapando caracteres especiales de LaTeX) y botón "Abrir en Overleaf".
- Una columna, sin tablas, iconos ni imágenes, fuente estándar, títulos estándar (Experience, Education, Skills...).
- El PDF debe tener texto real y orden lógico al copiar y pegar.
- Exporta `.tex` y PDF.

### 5.2 Compacta Word (.docx)
- Una página, editable, pensada para portales que piden Word y para gente que no usa LaTeX.
- Estructura limpia compatible con ATS.

### 5.3 Artística: lienzo libre estilo Mario Maker
Objetivo: que la gente pueda hacer prácticamente lo que quiera, pero de forma fácil, ordenada y simple.
- Una sola pantalla: folio arriba y paleta abajo con 5 categorías grandes (Texto, Apartados, Dibujo, Pegatinas, Fondo). Tocas una pieza y la pegas.
- Cuadrícula magnética activada por defecto (se puede apagar).
- Sellos (estampar la misma pieza varias veces) y borrador.
- Piezas que se enganchan: una pegatina soltada sobre un apartado se mueve con él.
- Los apartados del CV son bloques especiales con contenido propio: se mueven y redimensionan, pero no se pueden perder.
- Pegatinas y dibujos van en una capa aparte; nunca rompen el texto.
- Dibujo a mano alzada (lápiz, boli, resaltador, grosores, colores).
- Fondos: liso, cuadriculado, pautado, kraft, o imagen subida por el usuario.
- Subida de imágenes (con límite de tamaño y compresión).
- Varias hojas.
- Se empieza desde una "hoja ya montada" que el usuario puede desmontar, nunca desde un lienzo vacío. Botón "volver a la hoja original".
- Modo "Probar": muestra el CV limpio como lo vería un reclutador y avisa (sin bloquear) de textos tapados o con bajo contraste.
- El texto siempre se exporta como texto real en el PDF (aunque esté girado o superpuesto).
- Estilos iniciales: Cuaderno (primero), Máquina de escribir, Collage. Cambiar de estilo = cambiar variables CSS.
- Idea futura (NO implementar ahora): compartir plantillas entre usuarios.

## 6. Exportación y PDF editable (requisito clave)
- Todo CV se exporta como PDF que lleva incrustado un adjunto con el JSON completo del proyecto (comprimido, con schemaVersion). Usar pdf-lib en el navegador.
- Metadatos del PDF: Creator = "CriVell vX.Y" para reconocerlo al arrastrarlo a la web.
- Importar: arrastrar el PDF a la web, leer el adjunto, validar y migrar versión, y reconstruir el editor tal cual.
- Aviso: "Imprimir como PDF" del navegador no permite adjuntos, así que el PDF se genera con librería, no con window.print().
- LaTeX: el `.tex` incluye el JSON (paquete embedfile y, además, como comentario al final) para poder reimportar también desde el `.tex`.
- Word: guardar el JSON en propiedades personalizadas o parte XML propia.
- Exportar e importar también el JSON suelto como respaldo.
- PRIVACIDAD (obligatorio): interruptor claro al exportar, "Incluir datos para editar". Por defecto ACTIVADO en "Guardar para mí" y DESACTIVADO en "Enviar a empresa" (sin adjunto, o solo con lo visible). El adjunto nunca debe incluir apartados ocultos en la versión "Enviar a empresa".

## 7. Packs sectoriales
- Núcleo universal + packs que añaden apartados, frases de ejemplo y consejos.
- Pack 1 (el mejor trabajado): Telecomunicaciones/Electrónica (ETSETB). Apartados: asignaturas destacadas, TFG/TFM, proyectos de señal/RF/redes/electrónica/software, hackatones, asociaciones estudiantiles, Erasmus, patentes, publicaciones, stack técnico. Perfiles: estudiante, doctorando, egresado/industria, profesorado.
- Frases ejemplo realistas, por ejemplo "Implementé un filtro FIR en MATLAB para el proyecto de Señales".
- Pack genérico como base. Los packs son datos (JSON), no código, para añadir más fácilmente.
- NO usar logos ni marcas oficiales de la ETSETB/UPC.

## 8. Idiomas
Interfaz y contenido en castellano, catalán e inglés (i18n desde el día uno). El CV puede exportarse en un idioma distinto al de la interfaz.

## 9. Stack
Vite + React + TypeScript + Tailwind, Zustand (estado), Zod (validación), dnd-kit (reordenar apartados), Konva o Fabric.js para el lienzo (justifica tu elección), pdf-lib (PDF y adjuntos), docx (Word), Vitest + Playwright (tests). Despliegue estático (Vercel/Netlify). Si propones cambiar algo, justifícalo antes.

## 10. Fases (para al final de cada una)
- Fase 0: estructura del repo, tooling, i18n, sistema de diseño papel/lápiz (tokens CSS, componentes base).
- Fase 1: modelo de datos + migraciones + persistencia + tests.
- Fase 2: asistente de 3 pasos con vista previa en vivo y plantilla ATS-LaTeX (.tex y PDF).
- Fase 3: exportar/importar PDF con adjunto + interruptor de privacidad + tests de ida y vuelta.
- Fase 4: plantilla Word compacta.
- Fase 5: lienzo libre (primero estilo Cuaderno), luego los otros dos estilos.
- Fase 6: pack ETSETB completo, mascotas originales, pulido, accesibilidad, rendimiento.

## 11. Criterios de calidad
- Un usuario nuevo crea y descarga un CV en menos de 5 minutos sin ayuda.
- Test automático: exportar PDF -> importar -> el modelo resultante es idéntico al original.
- Test: el PDF ATS-LaTeX tiene texto extraíble en orden correcto.
- Sin fugas de datos en la exportación "Enviar a empresa".
- Lighthouse > 90 en rendimiento y accesibilidad.
- Código tipado, sin `any`, con comentarios solo donde aporten.

## 12. Cómo quiero que trabajes
- Empieza ahora por la Fase 0: antes de escribir código, devuélveme el plan de carpetas, las decisiones técnicas que quieras confirmar (máximo 5 preguntas) y las dudas de este documento.
- Cuando algo sea ambiguo, elige la opción más simple para el usuario y dímelo.
- No añadas funciones que no estén aquí sin preguntarme.
- Commits pequeños y descriptivos.
