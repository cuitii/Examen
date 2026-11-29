
/*
  fuentes.js: consultar las dos fuentes y preparar los resultados.
  Commons aporta imágenes del tema.
  Chicago aporta obras y colores predominantes.
  Cambia UNA variable por fuente para usar datos reales,
  simulados o provocar una falla.
*/

let MODO_COMMONS = "real";   // "real", "simulado" o "caido"
let MODO_CHICAGO = "real";   // "real", "simulado" o "caido"

const CADA_MIN = 30;
const ESPERA_MS = 15000;
const POR_FUENTE = 8;

function crearFuente(nombre, id) {
  return {
    nombre: nombre,
    id: id,
    items: [],
    estado: "sin datos",
    error: "",
    ultima: 0,
    inicio: 0,
    pedido: 0,
    pendientes: 0
  };
}

let commons = crearFuente("Wikimedia Commons", "commons");
let chicago = crearFuente("Art Institute of Chicago", "chicago");

function empezar(f) {
  f.pedido++;
  f.inicio = millis();
  f.estado = "cargando";
  f.error = "";
  actualizarFuente(f);
  return f.pedido;
}

function fallar(f, motivo) {
  f.pedido++;
  f.error = motivo;
  f.pendientes = 0;
  f.estado = f.ultima > 0 ? "dato viejo" : "sin datos";
  actualizarFuente(f);
}

function terminar(f, lista) {
  f.items = lista.slice(0, POR_FUENTE);
  f.ultima = millis();
  f.error = "";
  f.estado = f.items.length > 0 ? "al día" : "sin resultados";
  f.pendientes = 0;

  for (let item of f.items) {
    if (item.imagen) f.pendientes++;
  }

  actualizarFuente(f);
}

// ------------ FUENTE 1: WIKIMEDIA COMMONS ------------

function pedirCommons() {
  let f = commons;
  let numero = empezar(f);

  if (MODO_COMMONS == "caido") {
    return fallar(f, "falla provocada");
  }

  if (MODO_COMMONS == "simulado") {
    return terminar(f, simularCommons());
  }

  let palabra = traducirTema(tema);

  let url = "https://commons.wikimedia.org/w/api.php?action=query&format=json&origin=*" +
    "&generator=search&gsrnamespace=6&gsrlimit=24&gsroffset=" + (pagina * 24) +
    "&gsrsearch=" + encodeURIComponent(palabra + " filetype:bitmap") +
    "&prop=imageinfo&iiprop=url%7Csize%7Cextmetadata&iiurlwidth=400";

  loadJSON(url, function (datos) {
    if (numero != f.pedido) return;

    if (datos.error) {
      return fallar(f, "error de la API");
    }

    terminar(f, leerCommons(datos));
  }, function () {
    if (numero == f.pedido) {
      fallar(f, "la API no respondió");
    }
  });
}

function leerCommons(datos) {
  let lista = [];

  if (!datos.query || !datos.query.pages) {
    return lista;
  }

  for (let clave in datos.query.pages) {
    let p = datos.query.pages[clave];

    if (!p.imageinfo || !p.imageinfo[0].thumburl) {
      continue;
    }

    let info = p.imageinfo[0];
    let meta = info.extmetadata || {};

    let autor = meta.Artist
      ? limpiarTexto(meta.Artist.value)
      : "Autor no informado";

    let licencia = meta.LicenseShortName
      ? meta.LicenseShortName.value
      : "Revisar licencia";

    lista.push({
      titulo: p.title.replace("File:", ""),
      autor: autor,
      licencia: licencia,
      imagen: info.thumburl,
      enlace: info.descriptionurl || info.url,
      proporcion: (info.width || 1) / (info.height || 1),
      imagenOK: false
    });
  }

  let ideal = formatos[
    document.getElementById("formato").value
  ].proporcion;

  lista.sort(function (a, b) {
    return Math.abs(a.proporcion - ideal) -
           Math.abs(b.proporcion - ideal);
  });

  return lista;
}

// ------------ FUENTE 2: ART INSTITUTE OF CHICAGO ------------

function pedirChicago() {
  let f = chicago;
  let numero = empezar(f);

  if (MODO_CHICAGO == "caido") {
    return fallar(f, "falla provocada");
  }

  if (MODO_CHICAGO == "simulado") {
    return terminar(f, simularChicago());
  }

  let estilo = formatos[
    document.getElementById("formato").value
  ].arte;

  let url = "https://api.artic.edu/api/v1/artworks/search?q=" +
    encodeURIComponent(estilo) +
    "&fields=id,title,image_id,artist_title,color,is_public_domain" +
    "&page=" + (pagina + 1) + "&limit=30";

  loadJSON(url, function (datos) {
    if (numero != f.pedido) return;

    if (datos.error) {
      return fallar(f, "error de la API");
    }

    terminar(f, leerChicago(datos));
  }, function () {
    if (numero == f.pedido) {
      fallar(f, "la API no respondió");
    }
  });
}

function leerChicago(datos) {
  let lista = [];

  if (!datos.data) {
    return lista;
  }

  let servidor = "https://www.artic.edu/iiif/2";

  if (datos.config && datos.config.iiif_url) {
    servidor = datos.config.iiif_url;
  }

  for (let obra of datos.data) {
    if (!obra.image_id || obra.is_public_domain !== true) {
      continue;
    }

    let tono = null;

    if (
      obra.color &&
      typeof obra.color.h == "number" &&
      typeof obra.color.s == "number" &&
      typeof obra.color.l == "number"
    ) {
      tono = {
        h: constrain(obra.color.h, 0, 360),
        s: constrain(obra.color.s, 0, 100),
        l: constrain(obra.color.l, 0, 100)
      };
    }

    lista.push({
      titulo: obra.title || "Obra sin título",
      autor: obra.artist_title || "Autor no informado",
      licencia: "Dominio público",

      // Primera dirección para cargar la imagen.
      imagen: servidor + "/" + obra.image_id +
        "/full/400,/0/default.jpg",

      // Segunda dirección si la primera no funciona.
      alternativa: "https://lakeimagesweb.artic.edu/iiif/2/" +
        obra.image_id + "/full/400,/0/default.jpg",

      enlace: "https://www.artic.edu/artworks/" + obra.id,
      color: tono,
      imagenOK: false
    });
  }

  // Priorizar obras con color disponible.
  lista.sort(function (a, b) {
    return Number(!!b.color) - Number(!!a.color);
  });

  return lista;
}

// ------------ DATOS SIMULADOS ------------

function simularCommons() {
  let lista = [];

  for (let i = 0; i < 6; i++) {
    lista.push({
      titulo: "Imagen simulada " + (i + 1),
      autor: "Datos de prueba",
      licencia: "Simulado",
      imagen: "",
      enlace: "",
      imagenOK: true,
      fondo: "linear-gradient(135deg,#193cdd,#20a4c3)"
    });
  }

  return lista;
}

function simularChicago() {
  let lista = [];
  let tonos = [225, 185, 335, 55, 95];

  for (let i = 0; i < tonos.length; i++) {
    lista.push({
      titulo: "Obra simulada " + (i + 1),
      autor: "Datos de prueba",
      licencia: "Simulado",
      imagen: "",
      enlace: "",
      imagenOK: false,
      color: {
        h: tonos[i],
        s: 65,
        l: 45
      }
    });
  }

  return lista;
}

// ------------ FUNCIONES DE APOYO ------------

function limpiarTexto(t) {
  return String(t)
    .replace(/<[^>]*>/g, "")
    .replace(/&amp;/g, "&")
    .slice(0, 90);
}

function traducirTema(t) {
  let diccionario = {
    "inteligencia artificial": "artificial intelligence",
    "diseno de experiencias": "experience design",
    "proyectos estudiantiles": "university students",
    "innovacion": "innovation",
    "ingenieria": "engineering",
    "tecnologia": "technology",
    "visualizacion de datos": "data visualization"
  };

  let simple = t.toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");

  return diccionario[simple] || t;
}
