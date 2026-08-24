// ============================================================================
//  CARTA AR — lógica de la aplicación
// ============================================================================

// --- ?reset : limpia edición local guardada y recarga limpio ----------------
if (location.search.includes("reset")) {
  try { localStorage.removeItem("carta_data"); } catch (e) {}
}

// --- Cambios hechos desde admin.html (guardados en este dispositivo) ---------
(function cargarCambiosLocales() {
  try {
    if (location.search.includes("reset")) return; // ignorar tras un reset
    const raw = localStorage.getItem("carta_data");
    if (!raw) return;
    const d = JSON.parse(raw);
    if (d.restaurante) Object.assign(RESTAURANTE, d.restaurante);
    if (Array.isArray(d.dishes)) {
      DISHES.length = 0;
      d.dishes.forEach((x) => DISHES.push(x));
    }
  } catch (e) {
    console.warn("No se pudieron cargar los cambios locales:", e);
  }
})();

// --- Cabecera ---------------------------------------------------------------
document.getElementById("rest-nombre").textContent = RESTAURANTE.nombre;
document.getElementById("rest-claim").textContent = RESTAURANTE.claim;

const menuEl = document.getElementById("menu");
const filtersEl = document.getElementById("filters");

// --- Filtros por categoría --------------------------------------------------
// Platos visibles en la carta (se ocultan los marcados con oculto: true)
const VISIBLES = DISHES.filter((d) => !d.oculto);
const categorias = ["Todo", ...new Set(VISIBLES.map((d) => d.categoria))];
let categoriaActiva = "Todo";

function renderFiltros() {
  filtersEl.innerHTML = "";
  categorias.forEach((cat) => {
    const b = document.createElement("button");
    b.className = "filter-chip" + (cat === categoriaActiva ? " active" : "");
    b.textContent = cat;
    b.onclick = () => {
      categoriaActiva = cat;
      renderFiltros();
      renderMenu();
    };
    filtersEl.appendChild(b);
  });
}

// --- Grid de platos ---------------------------------------------------------
function renderMenu() {
  const lista =
    categoriaActiva === "Todo"
      ? VISIBLES
      : VISIBLES.filter((d) => d.categoria === categoriaActiva);

  menuEl.innerHTML = "";
  lista.forEach((d) => {
    const card = document.createElement("article");
    card.className = "card";
    card.innerHTML = `
      <img class="card-img" src="${d.foto}" alt="${d.nombre}" loading="lazy" />
      <div class="card-body">
        <div class="card-top">
          <h3>${d.nombre}</h3>
          <span class="price">${d.precio.toFixed(2)} €</span>
        </div>
        <p>${d.descripcion}</p>
        <span class="card-cta">Ver en 3D / AR →</span>
      </div>`;
    card.onclick = () => abrirPlato(d);
    menuEl.appendChild(card);
  });
}

// ============================================================================
//  MODAL / VISOR 3D + AR
// ============================================================================
const backdrop = document.getElementById("backdrop");
const sheet = document.getElementById("sheet");
const viewer = document.getElementById("viewer");
const dimsToggle = document.getElementById("dims-toggle");
const viewerWrap = document.querySelector(".viewer-wrap");
const hero = document.getElementById("hero");
const tabFoto = document.getElementById("tab-foto");
const tab3d = document.getElementById("tab-3d");

let mostrarDims = true;

// Alterna entre la FOTO real (por defecto) y el visor 3D
function setMode(mode) {
  const is3d = mode === "3d";
  viewerWrap.classList.toggle("mode-3d", is3d);
  tab3d.classList.toggle("active", is3d);
  tabFoto.classList.toggle("active", !is3d);
}
let platoActual = null;

// Carga DIFERIDA del modelo 3D: solo cuando se necesita (Ver en 3D o AR).
// Así al abrir un plato se ve solo la foto, sin ningún círculo de carga.
function cargarModelo() {
  if (!platoActual) return;
  if (viewer.getAttribute("src") !== platoActual.model) {
    viewer.setAttribute("src", platoActual.model);
    if (platoActual.iosModel) viewer.setAttribute("ios-src", platoActual.iosModel);
    else viewer.removeAttribute("ios-src");
  }
}

tabFoto.onclick = () => setMode("foto");
tab3d.onclick = () => { setMode("3d"); cargarModelo(); };

function abrirPlato(d) {
  // Info textual
  document.getElementById("d-nombre").textContent = d.nombre;
  document.getElementById("d-precio").textContent = d.precio.toFixed(2) + " €";
  document.getElementById("d-desc").textContent = d.descripcion;
  document.getElementById("d-kcal").textContent = d.kcal ?? "–";
  document.getElementById("d-w").textContent = d.dims.ancho + " cm";
  document.getElementById("d-h").textContent = d.dims.alto + " cm";
  document.getElementById("d-d").textContent = d.dims.fondo + " cm";

  const tagsEl = document.getElementById("d-tags");
  tagsEl.innerHTML = (d.tags || [])
    .map((t) => `<span class="chip">${t}</span>`)
    .join("");

  // Foto real (capa por defecto)
  hero.src = d.foto || "";
  hero.alt = d.nombre;

  // Modelo 3D: CARGA DIFERIDA. Al abrir solo se ve la foto (sin círculo de carga).
  // El .glb se carga al pulsar "Ver en 3D" o "Ver en mi mesa".
  platoActual = d;
  viewer.removeAttribute("src");
  viewer.removeAttribute("ios-src");
  viewer.dataset.dims = JSON.stringify(d.dims);
  arNote.hidden = true;
  pendingAR = false;

  setMode("foto"); // siempre abrimos mostrando la FOTO
  backdrop.hidden = false;
  sheet.hidden = false;
  document.body.style.overflow = "hidden";
}

function cerrarPlato() {
  backdrop.hidden = true;
  sheet.hidden = true;
  document.body.style.overflow = "";
  viewer.removeAttribute("src");
}

document.getElementById("close").onclick = cerrarPlato;
backdrop.onclick = cerrarPlato;
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && !sheet.hidden) cerrarPlato();
});

// --- Toggle de dimensiones --------------------------------------------------
dimsToggle.onclick = () => {
  mostrarDims = !mostrarDims;
  dimsToggle.setAttribute("aria-pressed", String(mostrarDims));
  viewer.classList.toggle("hide-dims", !mostrarDims);
};

// ============================================================================
//  BOTÓN AR — siempre visible; si no funciona, explica el porqué
// ============================================================================
const arBtn = document.getElementById("ar-btn");
const arNote = document.getElementById("ar-note");

let pendingAR = false;

function mostrarAvisoAr(err) {
  arNote.hidden = false;
  arNote.innerHTML = err
    ? "No se pudo abrir la cámara AR: " + (err.message || err) +
      ". Ábrelo en <b>Chrome</b> y da permiso de cámara."
    : "📷 <b>La cámara AR no está disponible en este navegador.</b><br>" +
      "· Ábrelo en <b>Chrome</b> (no dentro de WhatsApp / Instagram / Facebook).<br>" +
      "· En Android necesitas <b>Google Play Services for AR</b> (ARCore) instalado.";
  arNote.scrollIntoView({ behavior: "smooth", block: "nearest" });
}

arBtn.addEventListener("click", async () => {
  cargarModelo(); // asegura que el modelo se cargue (carga diferida)
  if (viewer.canActivateAR) {
    try { await viewer.activateAR(); }
    catch (err) { mostrarAvisoAr(err); }
  } else if (!viewer.loaded) {
    // el modelo aún se está cargando: lanzaremos la AR en cuanto termine
    pendingAR = true;
    setMode("3d");
  } else {
    setMode("3d"); // que al menos vea y gire el modelo 3D
    mostrarAvisoAr();
  }
});

viewer.addEventListener("ar-status", (e) => {
  if (e.detail && e.detail.status === "failed") {
    arNote.hidden = false;
    arNote.textContent =
      "La sesión AR falló al iniciarse. Da permiso de cámara y ábrelo en Chrome.";
  }
});

// ============================================================================
//  COTAS DE DIMENSIÓN sobre el modelo
//  (técnica basada en la demo oficial de <model-viewer>)
// ============================================================================
const hsW = document.getElementById("hs-w");
const hsH = document.getElementById("hs-h");
const hsD = document.getElementById("hs-d");
const lineW = document.getElementById("line-w");
const lineH = document.getElementById("line-h");
const lineD = document.getElementById("line-d");

// Coloca los hotspots en los bordes del bounding box del modelo y
// les asigna la etiqueta con la medida REAL declarada (en cm).
viewer.addEventListener("load", () => {
  const center = viewer.getBoundingBoxCenter();
  const size = viewer.getDimensions(); // metros (tamaño del modelo)
  const x2 = size.x / 2;
  const y2 = size.y / 2;
  const z2 = size.z / 2;

  const dims = JSON.parse(viewer.dataset.dims || "{}");

  // Ancho -> borde inferior frontal
  hsW.dataset.position = `${center.x} ${center.y - y2} ${center.z + z2}`;
  hsW.dataset.normal = "0 1 0";
  hsW.textContent = (dims.ancho ?? "") + " cm";

  // Alto -> lateral derecho frontal
  hsH.dataset.position = `${center.x + x2} ${center.y} ${center.z + z2}`;
  hsH.dataset.normal = "1 0 0";
  hsH.textContent = (dims.alto ?? "") + " cm";

  // Fondo -> lateral inferior derecho
  hsD.dataset.position = `${center.x + x2} ${center.y - y2} ${center.z}`;
  hsD.dataset.normal = "1 0 0";
  hsD.textContent = (dims.fondo ?? "") + " cm";

  // Empujamos las posiciones al componente
  [hsW, hsH, hsD].forEach((h) => {
    viewer.updateHotspot({
      name: h.getAttribute("slot"),
      position: h.dataset.position,
      normal: h.dataset.normal,
    });
  });

  renderCotas();

  // Si el usuario pulsó "Ver en mi mesa" mientras cargaba, lanzamos AR ahora
  if (pendingAR) {
    pendingAR = false;
    viewer.activateAR().catch((e) => mostrarAvisoAr(e));
  }
});

// Dibuja las líneas SVG conectando las esquinas del bounding box
function renderCotas() {
  if (sheet.hidden) return;
  drawLine(lineW, hsW);
  drawLine(lineH, hsH);
  drawLine(lineD, hsD);
}

function drawLine(lineEl, hotspotEl) {
  const rect = viewer.getBoundingClientRect();
  // El hotspot ya está posicionado por model-viewer; leemos su centro.
  const hs = hotspotEl.getBoundingClientRect();
  if (hs.width === 0) return;
  const cx = hs.left - rect.left + hs.width / 2;
  const cy = hs.top - rect.top + hs.height / 2;
  // Pequeña marca de cota alrededor del hotspot
  lineEl.setAttribute("x1", cx - 22);
  lineEl.setAttribute("y1", cy);
  lineEl.setAttribute("x2", cx + 22);
  lineEl.setAttribute("y2", cy);
}

// Redibuja las cotas cuando el usuario gira / mueve la cámara
viewer.addEventListener("camera-change", renderCotas);
window.addEventListener("resize", renderCotas);

// --- Init -------------------------------------------------------------------
renderFiltros();
renderMenu();
