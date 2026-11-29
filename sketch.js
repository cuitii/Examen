/*
  REFERENCIAS VISUALES — dashboard en p5.js

  Para quién: Isidora González, diseñadora y coordinadora de interdisciplina en
  ExploraTec UDD. Apoya a estudiantes con presentaciones, gráficas y videos.

  Qué decisión apoya: qué referencias visuales y qué paleta de color usar para
  empezar a diseñar un post, un afiche, un reel o una presentación sobre un tema.

  De dónde vienen los datos (ambas son APIs públicas, sin clave):
    1. Wikimedia Commons: búsqueda de imágenes.
    2. The Metropolitan Museum of Art: colección de obras de dominio público.
  Las lecturas están en fuentes.js. Cada fuente tiene una variable de modo
  (MODO_COMMONS, MODO_MET): "real", "simulado" o "caido".
  En la pantalla de resultados: tecla C cambia el modo de Commons y M el del Met.

  Indicador cruzado: la paleta sugerida se calcula con los colores de las imágenes
  de las DOS colecciones y cuenta cuántos colores aparecen en ambas ("afinidad").
  Ninguna fuente entrega eso sola. Es un punto de partida, no un diseño.

  Privacidad: no usa cámara ni guarda nada; solo muestra imágenes públicas.
*/

let W = 1280, H = 800, M = 32; // el dibujo se hace en un lienzo de 1280 x 800 ...
let esc = 1;                    // ... que se agranda o achica para caber en la ventana

let COL = {
  fondo: [244, 244, 240], blanco: [255, 255, 255], tinta: [11, 13, 20], suave: [102, 112, 133],
  borde: [216, 219, 228], azul: [21, 48, 230], azulClaro: [232, 236, 255],
};
let ESTADOS = {
  "al día": { col: [14, 159, 110], texto: "● Al día" },
  "dato viejo": { col: [183, 121, 31], texto: "▲ Dato viejo" },
  "sin datos": { col: [217, 45, 32], texto: "✕ Sin datos" },
  "sin resultados": { col: [102, 112, 133], texto: "○ Sin resultados" },
  "cargando": { col: [21, 48, 230], texto: "… Cargando" },
};
// r = ancho / alto del formato. "busca" es lo que se agrega al buscar en Pinterest o Google.
let FORMATOS = [
  { nombre: "Post de Instagram · 4:5", r: 4 / 5, busca: "diseño post instagram" },
  { nombre: "Post cuadrado · 1:1", r: 1, busca: "diseño post" },
  { nombre: "Reel o video · 9:16", r: 9 / 16, busca: "diseño reel portada" },
  { nombre: "Afiche · proporción A4", r: 1 / 1.414, busca: "diseño afiche" },
  { nombre: "Presentación · 16:9", r: 16 / 9, busca: "diseño presentación slides" },
];
let TEMAS = ["Inteligencia artificial", "Diseño de experiencias", "Proyectos estudiantiles"];

let pantalla = "inicio";  // "inicio" o "resultados"
let tema = "";
let lote = 0;             // qué tanda de resultados se muestra; sube con "Más ideas"
let proximo = 0;          // cuándo (en millis) toca la próxima revisión
let paleta = { colores: [], afinidad: null, usadas: [] };
let aviso = "", avisoHasta = 0;
let mx = 0, my = 0;
let clic = null;          // qué hay bajo el mouse: { tipo, valor }
let entrada, formato, botonBuscar, portapapeles, chips = [];

// -----------------------------------------
// P5
// -----------------------------------------

function setup() {
  calcularEscala();
  createCanvas(W * esc, H * esc);
  document.body.style.background = "#F4F4F0";
  frameRate(30);
  textFont("Arial");
  crearInterfaz();
  ubicarInterfaz();
}

function draw() {
  background(COL.fondo);
  mx = mouseX / esc;
  my = mouseY / esc;
  clic = null;
  push();
  scale(esc);
  if (pantalla == "inicio") {
    dibujarInicio();
  } else {
    revisarFuentes();
    paleta = cruzar();
    dibujarEncabezado();
    dibujarBarra();
    dibujarPaleta();
    dibujarFila(commons, MODO_COMMONS, 308);
    dibujarFila(met, MODO_MET, 524);
    dibujarPie();
  }
  pop();
  cursor(clic != null ? HAND : ARROW);
}

function calcularEscala() { esc = min(windowWidth / W, windowHeight / H); }

function windowResized() {
  calcularEscala();
  resizeCanvas(W * esc, H * esc);
  ubicarInterfaz();
}

function mouseClicked() {
  if (clic == null) return;
  if (clic.tipo == "enlace") window.open(clic.valor, "_blank");
  if (clic.tipo == "color") copiar(clic.valor, "Copiado " + clic.valor);
  if (clic.tipo == "todos") copiar(clic.valor, "Copiados todos los códigos");
  if (clic.tipo == "mas" && !hayCarga()) pedirTodo(true);
}

function keyPressed() {
  if (keyCode === ENTER && document.activeElement === entrada.elt) return buscar();
  let activo = document.activeElement.tagName;
  if (pantalla != "resultados" || activo == "INPUT" || activo == "SELECT") return;
  if (key == "c" || key == "C") {
    MODO_COMMONS = siguienteModo(MODO_COMMONS);
    pedirCommons();
  }
  if (key == "m" || key == "M") {
    MODO_MET = siguienteModo(MODO_MET);
    pedirMet();
  }
}

// -----------------------------------------
// DATOS: buscar, revisar, estado y cruce
// -----------------------------------------

function buscar() {
  let t = entrada.value().trim();
  if (t == "") return;
  tema = t;
  lote = 0;
  pantalla = "resultados";
  reiniciar(commons);
  reiniciar(met);
  ubicarInterfaz();
  pedirTodo(false);
}

function pedirTodo(avanzar) {
  if (avanzar) lote++;
  proximo = millis() + CADA_MIN * 60000;
  pedirCommons();
  pedirMet();
}

function hayCarga() {
  return commons.cargando || met.cargando;
}

// Cada CADA_MIN minutos se vuelve a pedir lo mismo, para detectar fallas y cambios.
// Las imágenes NO cambian solas delante de Isidora: para ver otras, ella pulsa "Más ideas".
function revisarFuentes() {
  for (let f of [commons, met]) {
    if (f.cargando && millis() - f.desde > ESPERA_MS) fallar(f, "no respondió en " + ESPERA_MS / 1000 + " s");
  }
  if (!hayCarga() && millis() > proximo) pedirTodo(false);
}

// al día / dato viejo / sin datos / sin resultados / cargando. Un dato que falta nunca es cero.
function estadoDe(f) {
  if (f.ultimaOk === null) return f.cargando ? "cargando" : "sin datos";
  if (f.error != "") return "dato viejo";
  if (millis() - f.ultimaOk > 2 * CADA_MIN * 60000) return "dato viejo";
  if (f.vacio) return "sin resultados";
  return "al día";
}

// Indicador cruzado: junta los colores de las dos fuentes (cada una pesa lo mismo)
// y cuenta cuántos colores de la paleta aparecen en AMBAS. Si falta una fuente, usa la otra y lo dice.
function cruzar() {
  let conDatos = [];
  for (let f of [commons, met]) {
    if (f.items.length > 0) conDatos.push(f);
  }
  let resultado = { colores: [], afinidad: null, usadas: [] };
  if (conDatos.length == 0) return resultado;

  let mezcla = []; // suma de los 64 cubos de color de las fuentes que tienen datos
  for (let k = 0; k < 64; k++) {
    let m = { r: 0, g: 0, b: 0, n: 0, peso: 0 };
    for (let f of conDatos) {
      m.r += f.cubos[k].r;
      m.g += f.cubos[k].g;
      m.b += f.cubos[k].b;
      m.n += f.cubos[k].n;
      m.peso += f.cubos[k].peso;
    }
    mezcla.push(m);
  }
  resultado.colores = elegirDistintos(listarColores(mezcla), 5, 70);
  for (let f of conDatos) resultado.usadas.push(f.nombre);

  if (conDatos.length == 2) {
    resultado.afinidad = 0;
    for (let c of resultado.colores) {
      // aparece en ambas si pesa al menos 3 % en cada fuente
      if (commons.cubos[c.k].peso > 0.03 && met.cubos[c.k].peso > 0.03) {
        c.enAmbas = true;
        resultado.afinidad++;
      }
    }
  }
  return resultado;
}

function siguienteModo(m) {
  if (m == "real") return "simulado";
  return m == "simulado" ? "caido" : "real";
}

function formatoActual() {
  for (let f of FORMATOS) if (f.nombre == formato.value()) return f;
  return FORMATOS[0];
}

// -----------------------------------------
// INTERFAZ: campo de texto, selector y botones (elementos HTML)
// -----------------------------------------

function crearInterfaz() {
  entrada = createInput("");
  entrada.attribute("placeholder", "ej. inteligencia artificial");
  estilo(entrada, "background:#fff;color:#0B0D14;border:1.5px solid #C8CBD6;border-radius:10px;padding:0 14px;outline:none;");

  formato = createSelect();
  for (let f of FORMATOS) formato.option(f.nombre);
  estilo(formato, "background:#fff;color:#0B0D14;border:1.5px solid #C8CBD6;border-radius:10px;padding:0 10px;outline:none;");
  formato.changed(function () { formato.elt.blur(); });

  botonBuscar = createButton("");
  estilo(botonBuscar, "background:#1530E6;color:#fff;border:0;border-radius:10px;font-weight:bold;cursor:pointer;");
  botonBuscar.mousePressed(buscar);

  for (let t of TEMAS) {
    let b = createButton(t);
    estilo(b, "background:#fff;color:#1530E6;border:1.5px solid #C8CBD6;border-radius:20px;cursor:pointer;");
    b.mousePressed(function () {
      entrada.value(t);
      buscar();
    });
    chips.push(b);
  }

  portapapeles = createInput(""); // caja escondida, solo sirve para copiar texto
  portapapeles.position(-3000, 0);
}

function estilo(el, css) {
  el.elt.style.cssText += css + "box-sizing:border-box;";
}

function ubicarInterfaz() {
  if (pantalla == "inicio") {
    poner(entrada, 64, 452, 640, 52, 17);
    poner(formato, 64, 516, 300, 48, 15);
    poner(botonBuscar, 376, 516, 328, 48, 14);
    botonBuscar.html("BUSCAR INSPIRACIÓN ↗");
    for (let i = 0; i < chips.length; i++) {
      poner(chips[i], 64 + i * 198, 614, 190, 34, 13);
      chips[i].show();
    }
  } else {
    poner(entrada, M, 88, 420, 42, 16);
    poner(formato, M + 432, 88, 250, 42, 14);
    poner(botonBuscar, M + 694, 88, 140, 42, 14);
    botonBuscar.html("BUSCAR ↗");
    for (let b of chips) b.hide();
  }
}

function poner(el, x, y, w, h, tam) {
  el.position(x * esc, y * esc);
  el.size(w * esc, h * esc);
  el.style("font-size", tam * esc + "px");
}

// Copia un texto al portapapeles; si el navegador no deja, muestra el texto para anotarlo.
function copiar(texto, mensaje) {
  portapapeles.value(texto);
  portapapeles.elt.select();
  if (document.execCommand("copy")) aviso = mensaje;
  else aviso = "No se pudo copiar. Anota: " + texto;
  portapapeles.elt.blur();
  avisoHasta = millis() + 2500;
}

// -----------------------------------------
// DIBUJO: una función por zona de la pantalla
// -----------------------------------------

function dibujarInicio() {
  escribir("INSPIRACIÓN PARA POSTS, AFICHES, REELS Y PRESENTACIONES", 64, 100, 11, COL.azul, true);
  escribir("Encuentra el punto", 64, 132, 76, COL.tinta, true);
  escribir("de partida.", 64, 212, 76, COL.azul, true);
  estiloTexto(18, COL.suave, false);
  text("Escribe un tema, compara imágenes de dos colecciones abiertas y mira una paleta construida con ambas. " +
    "Son referencias para explorar, no piezas listas para copiar.", 64, 318, 640, 100);
  escribir("¿QUÉ TEMA ESTÁS TRABAJANDO?", 64, 424, 11, COL.tinta, true);
  escribir("Temas frecuentes", 64, 592, 13, COL.suave, true);

  // panel azul: cómo funciona
  caja(820, 100, 428, 600, 24, COL.azul);
  escribir("CÓMO FUNCIONA", 852, 132, 11, [200, 210, 255], true);
  let pasos = [
    ["1", "Elige el tema y el formato", "Post, reel, afiche o presentación: las imágenes se muestran con esa proporción."],
    ["2", "Compara dos colecciones", "Wikimedia Commons (fotos y diseños) y The Met (arte). Cada una muestra si está al día."],
    ["3", "Toma la paleta como pista", "Sale de los colores de ambas colecciones. Cada color se copia con un clic."],
  ];
  for (let i = 0; i < pasos.length; i++) {
    let y = 176 + i * 150;
    escribir(pasos[i][0], 852, y, 46, COL.blanco, true);
    estiloTexto(20, COL.blanco, true);
    text(pasos[i][1], 906, y + 6, 310, 60);
    estiloTexto(14, [215, 222, 255], false);
    text(pasos[i][2], 906, y + 60, 310, 70);
  }
  estiloTexto(12, [200, 210, 255], false);
  text("APIs públicas, sin registro · cada " + CADA_MIN + " min se revisa si siguen respondiendo", 852, 652, 370, 40);
  estiloTexto(11, COL.suave, false);
  text("Las referencias son un punto de partida. Revisa la licencia y da el crédito antes de reutilizar una imagen.", 64, 740, 700, 30);
}

function dibujarEncabezado() {
  escribir("EXPLORATEC UDD · CUADERNO DE REFERENCIAS", M, 22, 11, COL.azul, true);
  escribir("Referencias para «" + tema + "»", M, 40, 28, COL.tinta, true, 700);
  let seg = ceil(max(0, proximo - millis()) / 1000);
  escribirDer("Se revisa cada " + CADA_MIN + " min · próxima en " + floor(seg / 60) + ":" + nf(seg % 60, 2), W - M, 26, 12, COL.suave);
  escribirDer("Modo Commons: " + MODO_COMMONS + " · Modo Met: " + MODO_MET + "  (teclas C y M)", W - M, 46, 12, COL.suave);
}

// El botón "Más ideas" (el campo, el selector y el botón Buscar son elementos HTML).
function dibujarBarra() {
  let x = M + 846;
  let y = 88;
  let encima = zona(x, y, 150, 42, "mas", "");
  stroke(COL.azul);
  strokeWeight(1.5);
  if (encima) fill(COL.azulClaro);
  else fill(COL.blanco);
  rect(x, y, 150, 42, 10);
  estiloTexto(14, COL.azul, true);
  textAlign(CENTER, CENTER);
  if (hayCarga()) text("CARGANDO…", x + 75, y + 22);
  else text("MÁS IDEAS ↻", x + 75, y + 22);
}

function dibujarPaleta() {
  let x = M;
  let y = 146;
  let w = W - 2 * M;
  let h = 152;
  caja(x, y, w, h, 16, COL.blanco, COL.borde);
  let xi = x + 18;
  let ancho = w - 36 - 300 - 16;
  escribir("PALETA SUGERIDA", xi, y + 16, 11, COL.azul, true);
  if (millis() < avisoHasta) escribir(aviso, xi + 130, y + 15, 12, COL.azul, true);

  let n = paleta.colores.length;
  if (n == 0) {
    caja(xi, y + 40, ancho, 74, 10, null, COL.borde);
    escribir("Sin datos de color: ninguna fuente entregó imágenes todavía.", xi + 16, y + 68, 14, COL.suave);
  } else {
    let codigos = [];
    for (let c of paleta.colores) codigos.push(aHex(c.rgb));
    let rotulo = "Copiar los " + n + " códigos ↗";
    estiloTexto(12, COL.azul, true);
    enlaceTexto(rotulo, xi + ancho - textWidth(rotulo), y + 14, "todos", codigos.join(", "));
    let sep = 10;
    let sw = (ancho - sep * (n - 1)) / n;
    for (let i = 0; i < n; i++) dibujarColor(paleta.colores[i], xi + i * (sw + sep), y + 40, sw, 74);
  }

  let nota = "Esperando datos.";
  if (paleta.usadas.length == 2) {
    nota = "Calculada con las dos colecciones.";
    if (estadoDe(commons) == "dato viejo" || estadoDe(met) == "dato viejo") nota = "Calculada con las dos colecciones (incluye datos viejos).";
  }
  if (paleta.usadas.length == 1) nota = "PARCIAL: solo " + paleta.usadas[0] + " (la otra fuente no tiene datos).";
  escribir(nota + " Clic en un color para copiar su código. Es una pista, no una recomendación de diseño.", xi, y + 124, 12, COL.suave);

  // indicador cruzado
  let bx = x + w - 18 - 300;
  let by = y + 14;
  let bh = h - 28;
  caja(bx, by, 300, bh, 12, COL.azulClaro);
  caja(bx, by + 10, 4, bh - 20, 2, COL.azul);
  escribir("INDICADOR CRUZADO · AFINIDAD", bx + 20, by + 14, 11, COL.azul, true);
  if (paleta.afinidad === null) {
    escribir("sin dato", bx + 20, by + 36, 26, COL.suave, true);
    estiloTexto(12, COL.suave, false);
    text("Hacen falta las dos colecciones: una sola no entrega este indicador.", bx + 20, by + 76, 262, 40);
  } else {
    escribir(paleta.afinidad + " de " + n, bx + 20, by + 32, 34, COL.tinta, true);
    estiloTexto(12, COL.suave, false);
    text("colores de la paleta aparecen en las dos colecciones (● ambas).", bx + 20, by + 78, 262, 40);
  }
}

function dibujarColor(c, x, y, w, h) {
  let codigo = aHex(c.rgb);
  let conBlanco = contraste(c.rgb, COL.blanco);
  let conTinta = contraste(c.rgb, COL.tinta);
  let colorTexto = COL.tinta;
  let ratio = conTinta;
  let quien = "texto negro ";
  if (conBlanco >= conTinta) {
    colorTexto = COL.blanco;
    ratio = conBlanco;
    quien = "texto blanco ";
  }
  caja(x, y, w, h, 10, c.rgb, COL.borde);
  zona(x, y, w, h, "color", codigo);
  escribir("Aa", x + 12, y + 8, 22, colorTexto, true);
  escribir(codigo, x + 12, y + 38, 13, colorTexto, true);
  let nota = quien + nf(ratio, 1, 1) + ":1";
  if (ratio < 4.5) nota += " ✕";
  escribir(nota, x + 12, y + 56, 10.5, colorTexto);
  if (c.enAmbas) escribirDer("● ambas", x + w - 10, y + 12, 10.5, colorTexto, true);
}

function dibujarFila(f, modo, y) {
  let est = estadoDe(f);
  let e = ESTADOS[est];
  escribir(f.tipo.toUpperCase(), M, y, 11, COL.azul, true);

  // nombre, modo y detalle
  let titulo = f.nombre;
  if (modo != "real") titulo += "  [" + modo.toUpperCase() + "]";
  escribir(titulo, M, y + 16, 18, COL.tinta, true);
  let wn = textWidth(titulo);
  escribir(detalleEstado(f, est), M + wn + 16, y + 21, 12, COL.suave, false, W - 2 * M - wn - 440);

  // etiqueta de estado y mini paleta de esta fuente
  let rotulo = e.texto;
  if (f.items.length > 0) rotulo += " · " + f.items.length;
  estiloTexto(12, e.col, true);
  let wp = textWidth(rotulo) + 26;
  let xp = W - M - wp;
  caja(xp, y + 12, wp, 26, 13, [e.col[0], e.col[1], e.col[2], 28], e.col);
  estiloTexto(12, e.col, true);
  textAlign(CENTER, CENTER);
  text(rotulo, xp + wp / 2, y + 26);
  for (let i = 0; i < f.colores.length; i++) {
    caja(xp - 12 - (6 - i) * 22, y + 15, 18, 20, 4, f.colores[i].rgb, COL.borde);
  }

  // tarjetas
  let sep = 10;
  let cw = (W - 2 * M - sep * (POR_FUENTE - 1)) / POR_FUENTE;
  if (f.items.length == 0) {
    dibujarHueco(f, est, y + 46);
    return;
  }
  for (let i = 0; i < f.items.length; i++) {
    dibujarTarjeta(f.items[i], M + i * (cw + sep), y + 46, cw, 124, est == "dato viejo");
  }
}

// La imagen se muestra recortada con la proporción del formato elegido (post, reel, afiche...).
function dibujarTarjeta(it, x, y, w, h, viejo) {
  let r = formatoActual().r;
  let encima = zona(x, y, w, h + 36, "enlace", it.enlace);
  let borde = COL.borde;
  if (encima) borde = COL.azul;
  caja(x, y, w, h, 10, COL.blanco, borde);

  let fw = w - 12;
  let fh = fw / r;
  if (fh > h - 12) {
    fh = h - 12;
    fw = fh * r;
  }
  let fx = x + (w - fw) / 2;
  let fy = y + (h - fh) / 2;
  mostrarImagen(it.img, fx, fy, fw, fh);
  if (viejo) caja(fx, fy, fw, fh, 0, [244, 244, 240, 150]); // dato viejo: se ve apagado
  if (encima) {
    caja(fx, fy + fh - 34, fw, 34, 0, [0, 0, 0, 170]);
    escribir(it.autor, fx + 5, fy + fh - 29, 10.5, COL.blanco, false, fw - 10);
    escribir("clic: ver original ↗", fx + 5, fy + fh - 16, 10.5, COL.blanco);
  }
  // pie de la tarjeta: título y licencia
  escribir(it.titulo, x + 2, y + h + 6, 11.5, COL.tinta, true, w - 4);
  escribir(it.licencia, x + 2, y + h + 21, 11, COL.suave, false, w - 4);
}

// Dibuja la imagen llenando el recuadro y recortando lo que sobra.
function mostrarImagen(im, x, y, w, h) {
  let s = max(w / im.width, h / im.height); // cuánto hay que agrandarla para llenar el recuadro
  let sw = w / s;
  let sh = h / s;
  image(im, x, y, w, h, (im.width - sw) / 2, (im.height - sh) / 2, sw, sh);
}

function dibujarHueco(f, est, y) {
  let w = W - 2 * M;
  caja(M, y, w, 160, 12, null, COL.borde);
  let mensaje = "";
  if (est == "cargando") mensaje = "Pidiendo imágenes…";
  if (est == "sin datos") mensaje = "Sin datos de " + f.nombre + ": no se muestra ninguna imagen";
  if (est == "sin resultados") mensaje = "Sin resultados para «" + tema + "» en esta colección. Prueba con otra palabra.";
  estiloTexto(16, ESTADOS[est].col, true);
  textAlign(CENTER, CENTER);
  text(mensaje, M + w / 2, y + 70);
  if (f.error != "") {
    estiloTexto(12, COL.suave, false);
    textAlign(CENTER, CENTER);
    text("Motivo: " + f.error, M + w / 2, y + 96);
  }
}

function dibujarPie() {
  let q = encodeURIComponent(tema + " " + formatoActual().busca);
  let frase = "Seguir explorando fuera del dashboard (no son fuentes de datos):";
  escribir(frase, M, 752, 12, COL.suave);
  let x0 = M + textWidth(frase) + 14;
  let w1 = enlaceTexto("Pinterest ↗", x0, 752, "enlace", "https://www.pinterest.com/search/pins/?q=" + q);
  enlaceTexto("Google Imágenes ↗", x0 + w1 + 18, 752, "enlace", "https://www.google.com/search?tbm=isch&q=" + q);
  escribir("Las referencias son un punto de partida, no un diseño listo para copiar. Revisa la licencia y da el crédito antes de reutilizar una imagen.", M, 774, 11, COL.suave);
}

function detalleEstado(f, est) {
  let nota = "";
  if (f.nota != "") nota = " · " + f.nota;
  if (est == "cargando") return "pidiendo datos…";
  if (est == "al día") return "actualizado " + hace(millis() - f.ultimaOk) + nota;
  if (est == "dato viejo") {
    let falla = "";
    if (f.error != "") falla = "la última consulta falló (" + f.error + "); ";
    return falla + "mostrando datos de " + hace(millis() - f.ultimaOk);
  }
  if (est == "sin resultados") return "la colección respondió, pero sin imágenes para este tema" + nota;
  if (f.error != "") return "error: " + f.error;
  return "sin respuesta";
}

function hace(ms) {
  let s = round(ms / 1000);
  if (s < 60) return "hace " + s + " s";
  return "hace " + round(s / 60) + " min";
}

// -----------------------------------------
// AYUDAS DE DIBUJO
// -----------------------------------------

// Rectángulo con relleno (o null = sin relleno) y borde opcional.
function caja(x, y, w, h, radio, relleno, borde) {
  if (borde) {
    stroke(borde);
    strokeWeight(1);
  } else {
    noStroke();
  }
  if (relleno) fill(relleno);
  else noFill();
  rect(x, y, w, h, radio);
}

function estiloTexto(tam, col, negrita) {
  noStroke();
  fill(col);
  textSize(tam);
  if (negrita) textStyle(BOLD);
  else textStyle(NORMAL);
  textAlign(LEFT, TOP);
}

// Escribe un texto. Si se da "maximo" (ancho en píxeles), lo acorta con "…" para que quepa.
function escribir(txt, x, y, tam, col, negrita, maximo) {
  estiloTexto(tam, col, negrita);
  if (maximo != undefined) txt = recortar(txt, maximo);
  text(txt, x, y);
}

function escribirDer(txt, x, y, tam, col) {
  estiloTexto(tam, col, false);
  textAlign(RIGHT, TOP);
  text(txt, x, y);
}

function recortar(txt, ancho) {
  if (ancho <= 0) return "";
  while (txt.length > 1 && textWidth(txt) > ancho) {
    txt = txt.slice(0, -2) + "…";
  }
  return txt;
}

// Marca una zona donde se puede hacer clic. Devuelve true si el mouse está encima.
function zona(x, y, w, h, tipo, valor) {
  if (tipo == "enlace" && valor == "") return false; // las imágenes simuladas no tienen enlace
  let encima = mx >= x && mx <= x + w && my >= y && my <= y + h;
  if (encima) clic = { tipo: tipo, valor: valor };
  return encima;
}

// Texto azul con clic. Devuelve su ancho.
function enlaceTexto(txt, x, y, tipo, valor) {
  estiloTexto(12, COL.azul, true);
  let w = textWidth(txt);
  if (zona(x, y - 2, w, 18, tipo, valor)) rect(x, y + 15, w, 1);
  text(txt, x, y);
  return w;
}
