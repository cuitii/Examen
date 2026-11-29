## Organización del equipo y aportes individuales

**Proyecto:** Dashboard de referencias visuales para ExploraTEC UDD  
**Asignatura:** Taller de Innovación y Tecnología  
**Integrantes:** Renata Cuitiño, Eduardo Miranda, Antonia Toloza y Macarena Bozt.

### Modalidad de trabajo

El proyecto se desarrolló utilizando un único computador, debido a que no todos los integrantes disponían de uno propio. Esta modalidad de trabajo fue previamente autorizada por el profesor.

Por esta razón, la integración de los archivos y su publicación en GitHub se realizaron principalmente desde la cuenta de Renata Cuitiño. El historial de commits no necesariamente refleja de manera individual todas las contribuciones realizadas durante el desarrollo.

Para transparentar la participación del equipo, detallamos a continuación las responsabilidades y decisiones de cada integrante.

### Renata Cuitiño — Desarrollo e integración general

Renata estuvo a cargo de la mayor parte del desarrollo e integración del dashboard, incluyendo la organización general del programa, la conexión entre sus componentes, el funcionamiento del indicador cruzado y la gestión de los estados de las fuentes.

También se encargó de integrar las modificaciones, solucionar problemas de funcionamiento, probar las distintas versiones y preparar el proyecto para su entrega.

**Decisión principal:** utilizar un indicador que solo considere las imágenes que realmente cargaron y los colores válidos de Chicago, evitando presentar combinaciones basadas en referencias no disponibles.

**Funciones relacionadas:** `paresPosibles()`, `dibujarIndicador()`, `cerrarImagen()` y `revisarTiempo()`.

### Eduardo Miranda — Wikimedia Commons

Su aporte se centró en la integración y revisión de la fuente Wikimedia Commons, la búsqueda de imágenes relacionadas con los temas ingresados y el criterio para priorizar resultados según el formato gráfico.

**Decisión principal:** priorizar imágenes cuya proporción sea cercana al formato seleccionado, en lugar de utilizar únicamente el orden original de la búsqueda.

**Funciones relacionadas:** `pedirCommons()`, `leerCommons()` y `traducirTema()`.

### Antonia Toloza — Art Institute of Chicago y colores

Su aporte se centró en el trabajo con los datos del Art Institute of Chicago y la utilización de los colores predominantes de las obras para complementar la identidad visual de ExploraTEC.

**Decisión principal:** utilizar los valores HSL entregados por la API para construir una paleta, en lugar de depender de la lectura de píxeles de imágenes externas.

**Funciones relacionadas:** `pedirChicago()`, `leerChicago()` y `mostrarPaleta()`.

### Macarena Bozt — Diseño visual e interfaz

Su aporte se centró en el diseño visual de la interfaz, su adaptación a la identidad de ExploraTEC y la presentación de alternativas visuales cuando las imágenes externas no están disponibles.

**Decisión principal:** mantener visibles las referencias de color de Chicago cuando una fotografía no carga, indicando claramente que se trata de una muestra cromática y no de la imagen original.

**Archivos y funciones relacionados:** `index.html`, `style.css`, `crearTarjeta()` y `mostrarMuestra()`.

### Uso de inteligencia artificial

Durante el desarrollo utilizamos herramientas de inteligencia artificial generativa como apoyo para la programación, organización del código, resolución de errores y diseño de la interfaz.

Sus propuestas se revisaron y ajustaron según los requisitos del examen y las necesidades de nuestra usuaria, Isidora González.
