
/*
  REFERENCIAS VISUALES — ExploraTEC UDD

  Para: Isidora González, diseñadora y coordinadora
  de interdisciplina de ExploraTEC.

  Decisión: elegir imágenes y colores para comenzar
  una publicación.

  Fuentes:
  1. Wikimedia Commons: imágenes del tema.
  2. Art Institute of Chicago: colores de obras de arte.

  Indicador cruzado:
  Pares posibles = menor cantidad entre imágenes visibles
  de Commons y obras de Chicago con un color válido.

  No usa cámara ni recopila datos personales.
*/

let tema = "Inteligencia artificial";
let pagina = 0;
let proximaRevision = 0;

// Cada formato tiene una proporción y una búsqueda de arte.
const formatos = {
  post: {
    proporcion: 0.8,
    arte: "poster"
  },
  carrusel: {
    proporcion: 1,
    arte: "graphic design"
  },
  reel: {
    proporcion: 0.5625,
    arte: "poster"
  },
  afiche: {
    proporcion: 0.707,
    arte: "print"
  },
  presentacion: {
    proporcion: 1.778,
    arte: "abstract"
  }
};

// ------------ SETUP Y DRAW ------------

function setup() {
  let lienzo = createCanvas(340, 130);
  lienzo.parent("grafico");

  textFont("Arial");

  document.getElementById("buscar").onclick = buscar;
  document.getElementById("mas").onclick = masIdeas;
  document.getElementById("formato").onchange = buscar;

  document.getElementById("tema").onkeydown = function (e) {
    if (e.key === "Enter") {
      buscar();
    }
  };

  for (let b of document.querySelectorAll(".tema-rapido")) {
    b.onclick = function () {
      document.getElementById("tema").value =
        b.getAttribute("data-tema");
      buscar();
    };
  }

  // Botón para simular las dos fuentes.
  document.getElementById("simular").onclick = function () {
    MODO_COMMONS = "simulado";
    MODO_CHICAGO = "simulado";
    cargarTodo();
  };

  // Botón para provocar falla de Commons.
  document.getElementById("fallar-commons").onclick = function () {
    MODO_COMMONS = "caido";
    pedirCommons();
  };

  // Botón para provocar falla de Chicago.
  document.getElementById("fallar-chicago").onclick = function () {
    MODO_CHICAGO = "caido";
    pedirChicago();
  };

  // Volver a las fuentes reales.
  document.getElementById("restaurar").onclick = function () {
    MODO_COMMONS = "real";
    MODO_CHICAGO = "real";
    cargarTodo();
  };

  buscar();
}

function draw() {
  dibujarIndicador();
  revisarTiempo();
}

// ------------ BÚSQUEDAS ------------

function buscar() {
  let escrito = document.getElementById("tema").value.trim();

  if (escrito == "") {
    document.getElementById("mensaje").textContent =
      "Escribe un tema para buscar.";
    return;
  }

  tema = escrito;
  pagina = 0;

  reiniciarFuentes();
  cargarTodo();

  let formato = document.getElementById("formato")
    .selectedOptions[0].text;

  document.getElementById("pinterest").href =
    "https://www.pinterest.com/search/pins/?q=" +
    encodeURIComponent(tema + " " + formato + " diseño gráfico");
}

function masIdeas() {
  pagina++;
  reiniciarFuentes();
  cargarTodo();
}

function reiniciarFuentes() {
  for (let f of [commons, chicago]) {
    f.pedido++;
    f.items = [];
    f.estado = "sin datos";
    f.ultima = 0;
    f.error = "";
    f.pendientes = 0;
  }
}

function cargarTodo() {
  proximaRevision = millis() + CADA_MIN * 60000;

  pedirCommons();
  pedirChicago();
}

// ------------ TIEMPOS Y FALLAS ------------

function revisarTiempo() {
  for (let f of [commons, chicago]) {

    if (
      f.estado == "cargando" &&
      millis() - f.inicio > ESPERA_MS
    ) {
      fallar(f, "sin respuesta luego de 15 segundos");
    }

    if (
      f.estado == "al día" &&
      millis() - f.ultima > CADA_MIN * 2 * 60000
    ) {
      f.estado = "dato viejo";
      f.error = "la lectura es antigua";
      actualizarFuente(f);
    }
  }

  if (
    millis() > proximaRevision &&
    commons.estado != "cargando" &&
    chicago.estado != "cargando"
  ) {
    cargarTodo();
  }
}

// ------------ INDICADOR CRUZADO ------------

function paresPosibles() {
  // Si una fuente no está al día, no se calcula.
  if (
    commons.estado != "al día" ||
    chicago.estado != "al día"
  ) {
    return null;
  }

  // Esperamos a saber si las imágenes cargaron.
  if (commons.pendientes > 0) {
    return null;
  }

  let fotos = 0;
  let tonos = 0;

  // Contamos imágenes visibles de Commons.
  for (let item of commons.items) {
    if (item.imagenOK) {
      fotos++;
    }
  }

  // Contamos colores válidos de Chicago.
  for (let item of chicago.items) {
    if (item.color) {
      tonos++;
    }
  }

  // Si faltan imágenes o colores, no mostramos cero.
  if (commons.items.length > 0 && fotos == 0) {
    return null;
  }

  if (chicago.items.length > 0 && tonos == 0) {
    return null;
  }

  // Este es el valor que cruza ambas fuentes.
  return min(fotos, tonos);
}

function dibujarIndicador() {
  background(232, 237, 255);
  noStroke();

  let pares = paresPosibles();

  fill(24, 60, 221);
  textStyle(BOLD);
  textSize(44);

  text(pares === null ? "—" : pares, 15, 52);

  fill(49, 56, 77);
  textStyle(NORMAL);
  textSize(12);

  text(
    pares === null
      ? "Cruce no disponible"
      : "pares imagen + color",
    83, 38
  );

  let fotos = 0;
  let tonos = 0;

  for (let i of commons.items) {
    if (i.imagenOK) fotos++;
  }

  for (let i of chicago.items) {
    if (i.color) tonos++;
  }

  // Barra azul: imágenes.
  fill(24, 60, 221);
  rect(15, 76, min(155, fotos * 24), 12, 3);

  // Barra calipso: colores.
  fill(33, 162, 181);
  rect(15, 101, min(155, tonos * 24), 12, 3);

  fill(70, 80, 105);
  textSize(11);

  text(
    "Fotos: " +
    (commons.estado == "al día" && commons.pendientes == 0
      ? fotos
      : "s/d"),
    190, 86
  );

  text(
    "Colores: " +
    (chicago.estado == "al día" ? tonos : "s/d"),
    190, 111
  );
}

// ------------ ACTUALIZAR PANTALLA ------------

function actualizarFuente(f) {
  mostrarFuente(f);
  mostrarPaleta();
  actualizarCruce();
}

function actualizarCruce() {
  let pares = paresPosibles();
  let texto = "";

  if (pares !== null) {
    texto = "Se pueden formar " + pares +
      " pares (imagen temática + color de una obra). " +
      "No mide calidad de diseño.";

  } else if (
    commons.pendientes > 0 &&
    commons.estado == "al día"
  ) {
    texto = "Comprobando si se ven las imágenes de Commons…";

  } else if (
    commons.estado == "al día" &&
    commons.items.length > 0 &&
    commons.items.every(function (i) {
      return !i.imagenOK;
    })
  ) {
    texto = "Cruce no disponible: las vistas previas " +
      "de Commons no cargaron.";

  } else {
    texto = "Cruce no disponible: falta una lectura " +
      "válida de ambas fuentes.";
  }

  document.getElementById("detalle-cruce").textContent = texto;
}

// ------------ MOSTRAR FUENTES ------------

function mostrarFuente(f) {
  let contenedor =
    document.getElementById("lista-" + f.id);

  contenedor.innerHTML = "";

  mostrarEstado(f);

  if (f.items.length == 0) {
    let caja = document.createElement("div");
    caja.className = "sin-resultados";

    if (f.estado == "cargando") {
      caja.textContent = "Consultando…";

    } else if (f.estado == "sin resultados") {
      caja.textContent =
        "La API respondió, pero no encontró resultados.";

    } else {
      caja.textContent =
        "No hay referencias disponibles. No se inventan imágenes.";
    }

    contenedor.appendChild(caja);
    return;
  }

  for (let item of f.items) {
    crearTarjeta(item, f, contenedor);
  }
}

function mostrarEstado(f) {
  let etiqueta =
    document.getElementById("estado-" + f.id);

  let modo = f.id == "commons"
    ? MODO_COMMONS
    : MODO_CHICAGO;

  etiqueta.textContent = f.estado == "al día"
    ? "al día (datos)"
    : f.estado;

  etiqueta.className = "estado";

  if (f.estado == "al día") {
    etiqueta.classList.add("ok");
  }

  if (f.estado == "dato viejo") {
    etiqueta.classList.add("viejo");
  }

  if (f.estado == "sin datos") {
    etiqueta.classList.add("falla");
  }

  let descripcion = f.error ||
    (f.items.length + " referencias recibidas.");

  if (f.estado == "cargando") {
    descripcion = "Consultando la API…";
  }

  if (f.estado == "sin resultados") {
    descripcion =
      "La API respondió, pero no encontró resultados.";
  }

  if (f.estado == "dato viejo") {
    descripcion +=
      " Se muestran datos anteriores, no actuales.";
  }

  if (modo == "simulado" && f.estado == "al día") {
    descripcion = "SIMULACIÓN: " + descripcion;
  }

  // Avisamos si las miniaturas no cargaron.
  if (
    f.estado == "al día" &&
    f.pendientes == 0 &&
    modo != "simulado" &&
    f.items.length
  ) {
    let noCargaron = 0;

    for (let item of f.items) {
      if (item.imagen && !item.imagenOK) {
        noCargaron++;
      }
    }

    if (noCargaron > 0) {
      descripcion += " " + noCargaron +
        " miniaturas no cargaron.";

      if (f.id == "chicago") {
        descripcion +=
          " Sus colores sí son datos reales; " +
          "las tarjetas muestran una muestra de color, no una foto.";
      }
    }
  }

  document.getElementById("detalle-" + f.id)
    .textContent = descripcion;
}

// ------------ CREAR TARJETAS ------------

function crearTarjeta(item, f, contenedor) {
  let tarjeta = document.createElement("a");

  tarjeta.className = "tarjeta" +
    (f.estado == "dato viejo" ? " vieja" : "");

  if (item.enlace) {
    tarjeta.href = item.enlace;
    tarjeta.target = "_blank";
    tarjeta.rel = "noopener noreferrer";
  }

  let miniatura = document.createElement("div");
  miniatura.className = "miniatura";

  if (!item.imagen) {
    mostrarMuestra(
      miniatura,
      item,
      f.id == "commons"
    );

  } else {
    let img = document.createElement("img");

    img.alt = item.titulo;
    img.loading = "eager";

    miniatura.appendChild(img);

    let numero = f.pedido;
    item.proboAlternativa = false;

    img.onload = function () {
      if (numero != f.pedido) return;
      cerrarImagen(f, item, true);
    };

    img.onerror = function () {
      if (numero != f.pedido) return;

      // Si falla Chicago, prueba otra dirección.
      if (
        f.id == "chicago" &&
        item.alternativa &&
        !item.proboAlternativa
      ) {
        item.proboAlternativa = true;
        img.src = item.alternativa;

      } else {
        // Si ninguna funciona, muestra un color.
        img.remove();

        mostrarMuestra(
          miniatura,
          item,
          false
        );

        cerrarImagen(f, item, false);
      }
    };

    img.src = item.imagen;
  }

  // Información de cada referencia.
  let info = document.createElement("div");
  info.className = "info-tarjeta";

  let titulo = document.createElement("strong");
  titulo.textContent = item.titulo;

  let pie = document.createElement("small");
  pie.textContent = item.autor + " · " + item.licencia;

  info.appendChild(titulo);
  info.appendChild(pie);

  tarjeta.appendChild(miniatura);
  tarjeta.appendChild(info);

  contenedor.appendChild(tarjeta);
}

// ------------ ALTERNATIVAS SI FALLA UNA IMAGEN ------------

function mostrarMuestra(div, item, simuladoCommons) {
  div.classList.add("alternativa");

  if (simuladoCommons) {
    div.style.background = item.fondo;
    div.textContent = "IMAGEN SIMULADA";

  } else if (item.color) {
    let c = item.color;

    div.style.background =
      "linear-gradient(135deg, hsl(" +
      c.h + "," + c.s + "%," + c.l +
      "%), #151823)";

    div.textContent =
      "MUESTRA DE COLOR\nNo es la foto de la obra";

  } else {
    div.style.background =
      "linear-gradient(135deg, #183cdd, #151823)";

    div.textContent =
      "VISTA PREVIA NO DISPONIBLE\nAbre la obra original";
  }
}

function cerrarImagen(f, item, cargo) {
  if (f.estado != "al día") {
    return;
  }

  item.imagenOK = cargo;
  f.pendientes = max(0, f.pendientes - 1);

  mostrarEstado(f);
  actualizarCruce();
}

// ------------ PALETA DE COLORES ------------

function mostrarPaleta() {
  // Colores institucionales de ExploraTEC.
  let colores = [
    "#183CDD",
    "#151823",
    "#F5F5F2"
  ];

  // Agregar hasta tres colores de Chicago.
  if (chicago.estado == "al día") {
    for (let obra of chicago.items) {
      if (obra.color && colores.length < 6) {
        let c = obra.color;

        let css = "hsl(" +
          round(c.h) + "," +
          round(c.s) + "%," +
          round(c.l) + "%)";

        if (!colores.includes(css)) {
          colores.push(css);
        }
      }
    }
  }

  let contenedor =
    document.getElementById("paleta");

  contenedor.innerHTML = "";

  for (let codigo of colores) {
    let boton = document.createElement("button");

    boton.className = "color";
    boton.style.background = codigo;

    boton.style.color = codigo == "#F5F5F2"
      ? "#151823"
      : "white";

    boton.style.textShadow = codigo == "#F5F5F2"
      ? "none"
      : "0 1px 2px #222";

    boton.textContent = codigo.startsWith("hsl")
      ? "Color obra"
      : codigo;

    boton.title = "Copiar " + codigo;

    boton.onclick = function () {
      copiarColor(codigo);
    };

    contenedor.appendChild(boton);
  }

  document.getElementById("nota-paleta").textContent =
    colores.length > 3
      ? "3 colores de ExploraTEC + tonos reales informados por Chicago. Toca para copiar."
      : "Solo colores institucionales: Chicago aún no entregó tonos válidos.";
}

// ------------ COPIAR COLORES ------------

function copiarColor(codigo) {
  if (navigator.clipboard) {
    navigator.clipboard.writeText(codigo).then(function () {
      document.getElementById("mensaje").textContent =
        "Color copiado: " + codigo;

    }).catch(function () {
      prompt("Copia este color:", codigo);
    });

  } else {
    prompt("Copia este color:", codigo);
  }
}
