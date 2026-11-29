// fuentes.js — lee las dos fuentes y entrega valores calibrados.
// Fuente 1: Wikimedia Commons (búsqueda de imágenes). Fuente 2: The Met (obras de arte).
// Ninguna pide clave ni registro.
//   pedirCommons() / pedirMet()   piden los datos por internet (o los simulan)
//   leerCommons(d) / leerMet(o)   leen la respuesta y devuelven valores limpios
//                                 (leerMet devuelve null si la obra no trae imagen)

// ===== UNA VARIABLE POR FUENTE: "real" | "simulado" | "caido" =====
let MODO_COMMONS = "real";
let MODO_MET = "real";

let CADA_MIN = 10;      // cada cuántos minutos se vuelve a pedir lo mismo (para detectar fallas)
let POR_FUENTE = 8;     // imágenes que se muestran por fuente
let ESPERA_MS = 15000;  // si no responde en 15 s, cuenta como falla
let BASE_MET = "https://collectionapi.metmuseum.org/public/collection/v1/";

// Cada fuente guarda su estado y sus datos.
function crearFuente(nombre, tipo) {
  return {
    nombre: nombre, tipo: tipo,
    items: [],       // imágenes que se muestran
    cubos: null,     // colores de la fuente (ver calcularCubos)
    colores: [],     // paleta chica de la fuente
    nota: "",
    ultimaOk: null,  // cuándo llegó el último dato bueno (null = nunca)
    error: "",       // "" si la última consulta salió bien
    vacio: false,    // la fuente respondió, pero sin resultados
    cargando: false,
    desde: 0,        // cuándo empezó la consulta
    pedido: 0,       // número de consulta (sirve para ignorar respuestas viejas)
    lista: [],       // imágenes pedidas, antes de cargarlas
    pendientes: 0,   // cuántas faltan por llegar
  };
}
let commons = crearFuente("Wikimedia Commons", "Fotografías, ilustraciones y diseños");
let met = crearFuente("The Met Collection", "Obras de arte · composición y color");

function reiniciar(f) {
  f.items = [];
  f.cubos = null;
  f.colores = [];
  f.nota = "";
  f.ultimaOk = null;
  f.error = "";
  f.vacio = false;
  f.pedido++;
}

function empezar(f) {
  f.cargando = true;
  f.desde = millis();
  f.pedido++;
}

// Si falla, NO se borran los datos anteriores: se siguen mostrando como "dato viejo".
function fallar(f, motivo) {
  f.error = motivo;
  f.cargando = false;
  f.pedido++; // así se ignoran las respuestas que lleguen tarde
}

// ---------- Fuente 1: Wikimedia Commons ----------
function pedirCommons() {
  let f = commons;
  empezar(f);
  if (MODO_COMMONS == "caido") return fallar(f, "falla provocada (MODO_COMMONS = caido)");
  if (MODO_COMMONS == "simulado") return simular(f, "Commons simulado", 215);

  let numero = f.pedido;
  let busqueda = traducir(tema);
  f.nota = "búsqueda: " + busqueda;
  let url = "https://commons.wikimedia.org/w/api.php?action=query&format=json&origin=*" +
    "&generator=search&gsrnamespace=6&gsrlimit=12&gsroffset=" + (lote * 12) +
    "&gsrsearch=" + encodeURIComponent(busqueda + " filetype:bitmap") +
    "&prop=imageinfo&iiprop=url%7Cextmetadata&iiurlwidth=500";
  loadJSON(url, function (d) {
    if (numero != f.pedido) return;
    if (d.error) fallar(f, "la API respondió con error");
    else pedirImagenes(f, leerCommons(d));
  }, function () {
    if (numero == f.pedido) fallar(f, "no respondió");
  });
}

// Convierte la respuesta de Commons en una lista de imágenes con datos limpios.
function leerCommons(d) {
  let lista = [];
  if (d.query == undefined) return lista; // 0 resultados: es un dato, no una falla
  for (let id in d.query.pages) {
    let p = d.query.pages[id];
    if (p.imageinfo != undefined && p.imageinfo[0].thumburl != undefined) {
      let info = p.imageinfo[0];
      let meta = info.extmetadata || {};
      let titulo = p.title.replace("File:", "");
      let autor = "autor sin informar";
      let licencia = "revisar licencia";
      if (meta.Artist) autor = sinEtiquetas(meta.Artist.value);
      if (meta.LicenseShortName) licencia = meta.LicenseShortName.value;
      lista.push({ titulo: titulo.slice(0, titulo.lastIndexOf(".")), autor: autor, licencia: licencia,
        enlace: info.descriptionurl, url: info.thumburl, orden: p.index });
    }
  }
  lista.sort(function (a, b) { return a.orden - b.orden; }); // más relevantes primero
  return lista;
}

// ---------- Fuente 2: The Met ----------
// El Met responde en dos pasos: una búsqueda entrega números de obra y luego se pide cada obra.
function pedirMet() {
  let f = met;
  empezar(f);
  if (MODO_MET == "caido") return fallar(f, "falla provocada (MODO_MET = caido)");
  if (MODO_MET == "simulado") return simular(f, "The Met simulado", 25);

  let numero = f.pedido;
  let busqueda = traducir(tema);
  buscarEnMet(numero, busqueda);
}

function buscarEnMet(numero, busqueda) {
  loadJSON(BASE_MET + "search?hasImages=true&q=" + encodeURIComponent(busqueda), function (d) {
    if (numero != met.pedido) return;
    let ids = d.objectIDs || [];
    let palabras = busqueda.split(" ");
    if (ids.length == 0 && palabras.length > 1) {
      // el Met es arte histórico: si la frase no da obras, se prueba con la última palabra
      return buscarEnMet(numero, palabras[palabras.length - 1]);
    }
    met.nota = "búsqueda: " + busqueda;
    pedirObras(numero, ids.slice(lote * 12, lote * 12 + 12));
  }, function () {
    if (numero == met.pedido) fallar(met, "no respondió");
  });
}

function pedirObras(numero, ids) {
  let obras = [];
  let fallos = 0;
  met.pendientes = ids.length;
  if (ids.length == 0) pedirImagenes(met, []);
  for (let id of ids) {
    loadJSON(BASE_MET + "objects/" + id, function (o) {
      obras.push(leerMet(o));
      obraLista();
    }, function () {
      fallos++;
      obraLista();
    });
  }
  function obraLista() {
    if (numero != met.pedido) return;
    met.pendientes--;
    if (met.pendientes > 0) return;
    if (fallos == ids.length) return fallar(met, "no se pudieron leer las obras");
    pedirImagenes(met, obras.filter(function (o) { return o != null; }));
  }
}

// Una obra del Met -> una imagen con datos limpios. Si no trae imagen libre, devuelve null.
function leerMet(o) {
  if (!o.primaryImageSmall) return null;
  let autor = o.artistDisplayName || o.culture || "autor sin informar";
  let licencia = "revisar derechos";
  if (o.isPublicDomain) licencia = "dominio público";
  return { titulo: o.title, autor: autor, licencia: licencia, enlace: o.objectURL, url: o.primaryImageSmall };
}

// ---------- Cargar imágenes y cerrar la consulta ----------
function pedirImagenes(f, lista) {
  let numero = f.pedido;
  f.lista = lista;
  f.pendientes = lista.length;
  if (lista.length == 0) terminar(f);
  for (let it of lista) {
    loadImage(it.url, function (img) {
      it.img = img;
      imagenLista(f, numero);
    }, function () {
      imagenLista(f, numero);
    });
  }
}

function imagenLista(f, numero) {
  if (numero != f.pedido) return;
  f.pendientes--;
  if (f.pendientes == 0) terminar(f);
}

function terminar(f) {
  let ok = [];
  for (let it of f.lista) {
    if (it.img != undefined && ok.length < POR_FUENTE) ok.push(it);
  }
  if (f.lista.length > 0 && ok.length == 0) return fallar(f, "las imágenes no cargaron");
  f.items = ok;
  f.cubos = calcularCubos(ok);
  f.colores = elegirDistintos(listarColores(f.cubos), 6, 45);
  f.vacio = (f.lista.length == 0);
  f.ultimaOk = millis();
  f.error = "";
  f.cargando = false;
}

// ---------- Texto ----------
// Pasa el tema del español al inglés con un diccionario corto (las colecciones son en inglés).
let DICCIONARIO = {
  interdisciplina: "interdisciplinary", datos: "data", tecnologia: "technology", naturaleza: "nature",
  ciudad: "city", ciencia: "science", ingenieria: "engineering", diseno: "design", innovacion: "innovation",
  futuro: "future", agua: "water", lluvia: "rain", mapa: "map", personas: "people", educacion: "education",
  energia: "energy", arquitectura: "architecture", afiche: "poster", cartel: "poster", montana: "mountain",
  mar: "sea", sol: "sun", flores: "flowers", animales: "animals", comunidad: "community", paisaje: "landscape",
  retrato: "portrait", musica: "music", viaje: "travel", grafico: "chart", presentacion: "presentation",
  inteligencia: "intelligence", cerebro: "brain", experiencias: "experiences", proyectos: "projects",
  estudiantiles: "student", estudiantes: "students", universidad: "university",
};
let SOBRAN = ["de", "la", "el", "los", "las", "del", "y", "en", "para", "con", "un", "una", "sobre"];

function traducir(tema) {
  let resultado = [];
  for (let p of tema.toLowerCase().split(" ")) {
    let sin = p.replaceAll("á", "a").replaceAll("é", "e").replaceAll("í", "i").replaceAll("ó", "o").replaceAll("ú", "u").replaceAll("ñ", "n");
    if (p != "" && !SOBRAN.includes(sin)) resultado.push(DICCIONARIO[sin] || p);
  }
  return resultado.join(" ") || tema;
}

// Commons entrega el autor con etiquetas HTML (<a href=...>); esto deja solo el texto.
function sinEtiquetas(t) {
  return new DOMParser().parseFromString(t, "text/html").body.textContent;
}

// ---------- Colores ----------
// Se mira una grilla de 10 x 10 puntos de cada imagen y cada punto cae en uno de 64 "cubos"
// de color (4 niveles de rojo x 4 de verde x 4 de azul). Los grises pesan menos que los colores vivos.
function calcularCubos(items) {
  let cubos = [];
  for (let k = 0; k < 64; k++) cubos.push({ r: 0, g: 0, b: 0, n: 0, peso: 0 });
  let total = 0;
  for (let it of items) {
    it.img.loadPixels();
    for (let i = 0; i < 10; i++) {
      for (let j = 0; j < 10; j++) {
        let x = floor((i + 0.5) * it.img.width / 10);
        let y = floor((j + 0.5) * it.img.height / 10);
        let p = 4 * (y * it.img.width + x); // posición del punto dentro de pixels[]
        let r = it.img.pixels[p];
        let g = it.img.pixels[p + 1];
        let b = it.img.pixels[p + 2];
        let c = cubos[floor(r / 64) * 16 + floor(g / 64) * 4 + floor(b / 64)];
        let peso = 0.3 + (max(r, g, b) - min(r, g, b)) / 255;
        c.r += r;
        c.g += g;
        c.b += b;
        c.n++;
        c.peso += peso;
        total += peso;
      }
    }
  }
  for (let c of cubos) c.peso = c.peso / total; // los pesos de una fuente suman 1
  return cubos;
}

// Cubos con color -> lista [{rgb, peso, k}] ordenada de mayor a menor peso.
function listarColores(cubos) {
  let lista = [];
  for (let k = 0; k < 64; k++) {
    let c = cubos[k];
    if (c.n > 0) lista.push({ rgb: [round(c.r / c.n), round(c.g / c.n), round(c.b / c.n)], peso: c.peso, k: k });
  }
  lista.sort(function (a, b) { return b.peso - a.peso; });
  return lista;
}

// Se queda con hasta "cuantos" colores que no se parezcan entre sí.
function elegirDistintos(lista, cuantos, minimo) {
  let elegidos = [];
  for (let c of lista) {
    let lejos = true;
    for (let e of elegidos) {
      if (dist(c.rgb[0], c.rgb[1], c.rgb[2], e.rgb[0], e.rgb[1], e.rgb[2]) < minimo) lejos = false;
    }
    if (lejos && elegidos.length < cuantos) elegidos.push(c);
  }
  return elegidos;
}

function aHex(rgb) {
  return "#" + hex(rgb[0], 2) + hex(rgb[1], 2) + hex(rgb[2], 2);
}

// Contraste entre dos colores (de 1 a 21). Para que un texto se lea bien se pide 4,5 o más.
function luminancia(c) {
  return 0.2126 * pow(c[0] / 255, 2.2) + 0.7152 * pow(c[1] / 255, 2.2) + 0.0722 * pow(c[2] / 255, 2.2);
}

function contraste(a, b) {
  return (max(luminancia(a), luminancia(b)) + 0.05) / (min(luminancia(a), luminancia(b)) + 0.05);
}

// ---------- Fuente simulada (MODO_... = "simulado") ----------
// Dibuja 12 imágenes inventadas. Una de cada tres usa el mismo azul (tono 215) en las dos fuentes,
// así el indicador cruzado encuentra coincidencias.
function simular(f, prefijo, tono) {
  f.nota = "datos de prueba";
  f.lista = [];
  for (let i = 0; i < 12; i++) {
    randomSeed(tono + lote * 12 + i);
    let g = createGraphics(240, 240);
    g.pixelDensity(1);
    g.colorMode(HSB, 360, 100, 100);
    g.background((tono + random(30)) % 360, 45, random(30, 90));
    g.noStroke();
    for (let k = 0; k < 3; k++) {
      let h = (tono + random(-40, 40) + 360) % 360;
      if (i % 3 == 0 && k == 0) h = 215;
      g.fill(h, 70, random(55, 95));
      g.circle(random(40, 200), random(40, 200), random(60, 140));
    }
    f.lista.push({ titulo: prefijo + " " + (i + 1), autor: "datos de prueba", licencia: "simulado", enlace: "", img: g });
  }
  terminar(f);
}
