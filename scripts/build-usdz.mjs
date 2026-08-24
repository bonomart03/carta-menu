// Genera un .usdz por cada .glb, para que la cámara AR funcione en iPhone.
//
// Por qué hace falta: Safari no tiene WebXR, así que en iOS el único camino a la
// cámara es AR Quick Look, y Quick Look sólo abre .usdz. Sin este archivo el
// botón «Ver en mi mesa» no hace absolutamente nada en un iPhone.
//
// Por qué por navegador y no con una herramienta de línea de comandos: el
// conversor de Apple (usdzconvert) es sólo macOS, y acá estamos en Windows. Pero
// three.js trae USDZExporter, que corre en el navegador. Así que levantamos un
// servidor mínimo, abrimos una página con puppeteer, cargamos el .glb con el
// mismo GLTFLoader + Draco que usa la carta y exportamos el .usdz desde ahí.
//
//   node scripts/build-usdz.mjs [--solo pizza]
//
// Verificar después con: node scripts/check-usdz.mjs

import { createServer } from "node:http";
import { readFile, writeFile, readdir, mkdir } from "node:fs/promises";
import path from "node:path";
import puppeteer from "puppeteer";

const RAIZ = "C:/Users/USUARIO/Desktop/CARTA MENU/next-app";
const MODELOS = path.join(RAIZ, "public/modelos");
const SALIDA = path.join(RAIZ, "public/modelos-usdz");

const TEX = process.argv.includes("--tex")
  ? Number(process.argv[process.argv.indexOf("--tex") + 1])
  : 512;

const solo = process.argv.includes("--solo")
  ? process.argv[process.argv.indexOf("--solo") + 1]
  : null;

// --- Servidor: los .glb, el decodificador Draco y three desde node_modules ---
const TIPOS = {
  ".glb": "model/gltf-binary",
  ".js": "text/javascript",
  ".wasm": "application/wasm",
  ".json": "application/json",
  ".html": "text/html",
};

const rutas = {
  "/modelos/": MODELOS,
  "/draco/": path.join(RAIZ, "public/draco"),
  "/three/": path.join(RAIZ, "node_modules/three"),
};

let PAGINA = "";

const servidor = createServer(async (req, res) => {
  const url = decodeURIComponent(req.url.split("?")[0]);
  if (url === "/" || url === "/index.html") {
    res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
    res.end(PAGINA);
    return;
  }
  const prefijo = Object.keys(rutas).find((p) => url.startsWith(p));
  if (!prefijo) {
    res.writeHead(404).end();
    return;
  }
  const archivo = path.join(rutas[prefijo], url.slice(prefijo.length));
  try {
    const datos = await readFile(archivo);
    res.writeHead(200, {
      "content-type": TIPOS[path.extname(archivo)] || "application/octet-stream",
    });
    res.end(datos);
  } catch {
    res.writeHead(404).end();
  }
});

await new Promise((r) => servidor.listen(0, "127.0.0.1", r));
const puerto = servidor.address().port;
const base = `http://127.0.0.1:${puerto}`;

// --- La página que hace la conversión ---
PAGINA = `<!doctype html><meta charset="utf-8">
<script type="importmap">
{"imports":{
  "three":"${base}/three/build/three.module.js",
  "three/addons/":"${base}/three/examples/jsm/",
  "three/examples/jsm/":"${base}/three/examples/jsm/"
}}
</script>
<script type="module">
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { DRACOLoader } from "three/addons/loaders/DRACOLoader.js";
import { USDZExporter } from "three/addons/exporters/USDZExporter.js";

const draco = new DRACOLoader().setDecoderPath("${base}/draco/");
const cargador = new GLTFLoader().setDRACOLoader(draco);

window.convertir = async (nombre, TEX) => {
  const gltf = await cargador.loadAsync("${base}/modelos/" + nombre + ".glb");
  const escena = gltf.scene;

  // Quick Look da por hecho que el objeto está apoyado en el origen y centrado.
  // Los .glb ya vienen normalizados así por scripts/normalize.mjs, pero lo
  // reafirmamos: si el modelo llega desplazado, en el iPhone aparece flotando o
  // hundido en la mesa.
  const caja = new THREE.Box3().setFromObject(escena);
  const centro = caja.getCenter(new THREE.Vector3());
  escena.position.x -= centro.x;
  escena.position.z -= centro.z;
  escena.position.y -= caja.min.y;
  escena.updateMatrixWorld(true);

  const tam = caja.getSize(new THREE.Vector3());

  // El exportador escribe USD en TEXTO, no en el binario .usdc, y formatea cada
  // número con toPrecision(7). Eso son ~9 caracteres por coordenada y el 90% del
  // peso del .usdz. Se ataca por los dos lados: acá bajamos la precisión real
  // (4 decimales = 0,1 mm en posición; 3 en normal = mucho menos de un grado, y
  // a escala de mesa ninguna de las dos se ve), y más abajo se le quitan los
  // ceros de relleno que toPrecision añade igualmente.
  escena.traverse((n) => {
    const g = n.geometry;
    if (!g) return;
    for (const [nombre, dec] of [["position", 4], ["normal", 3], ["uv", 4], ["uv1", 4]]) {
      const at = g.attributes[nombre];
      if (!at || !(at.array instanceof Float32Array)) continue;
      const f = 10 ** dec;
      for (let i = 0; i < at.array.length; i++) {
        at.array[i] = Math.round(at.array[i] * f) / f;
      }
      at.needsUpdate = true;
    }
  });

  // toPrecision(7) RELLENA con ceros: escribe "1.000000" y "0.2868000" donde
  // bastaba "1" y "0.2868". En un modelo de 138k triángulos eso son megabytes de
  // ceros, y las normales son casi todas 0 y 1. USD lee las dos formas igual, así
  // que se los quitamos — sólo mientras dura la exportación.
  const precisionOriginal = Number.prototype.toPrecision;
  Number.prototype.toPrecision = function (d) {
    const t = precisionOriginal.call(this, d);
    return t.includes(".") && !t.includes("e") ? t.replace(/.?0+$/, "") : t;
  };

  let buffer;
  try {
    buffer = await new USDZExporter().parseAsync(escena, {
      // Anclaje horizontal = mesa/suelo. Es lo que hace Quick Look de todas
      // formas, pero declararlo evita que pruebe con paredes.
      ar: { anchoring: { type: "plane" }, planeAnchoring: { alignment: "horizontal" } },
      includeAnchoringProperties: true,
      // Mismo tope que scripts/shrink-textures.mjs: 2048 px reventaría la
      // memoria de un iPhone viejo igual que reventaba la del Android.
      maxTextureSize: TEX,
      quickLookCompatible: true,
    });
  } finally {
    Number.prototype.toPrecision = precisionOriginal;
  }

  const bytes = new Uint8Array(buffer);
  let bin = "";
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return { b64: btoa(bin), cm: [tam.x, tam.y, tam.z].map((v) => Math.round(v * 100)) };
};
window.listo = true;
</script>`;

const navegador = await puppeteer.launch({
  headless: "new",
  args: [
    "--use-gl=swiftshader",
    "--enable-unsafe-swiftshader",
    "--no-sandbox",
    // Los .usdz con texturas grandes pasan de los límites por defecto.
    "--js-flags=--max-old-space-size=4096",
  ],
});
const pagina = await navegador.newPage();
pagina.on("pageerror", (e) => console.error("  [página]", e.message));
await pagina.goto(base + "/", { waitUntil: "domcontentloaded" });
await pagina.waitForFunction("window.listo === true", { timeout: 60000 });

await mkdir(SALIDA, { recursive: true });

const nombres = (await readdir(MODELOS))
  .filter((f) => f.endsWith(".glb"))
  .map((f) => f.replace(/\.glb$/, ""))
  .filter((n) => !solo || n === solo);

let fallos = 0;
for (const nombre of nombres) {
  process.stdout.write(`${nombre.padEnd(12)} `);
  try {
    const { b64, cm } = await pagina.evaluate((n, t) => window.convertir(n, t), nombre, TEX);
    const datos = Buffer.from(b64, "base64");
    await writeFile(path.join(SALIDA, `${nombre}.usdz`), datos);
    const glb = (await readFile(path.join(MODELOS, `${nombre}.glb`))).length;
    console.log(
      `${(datos.length / 1024).toFixed(0).padStart(5)} KB` +
        `  (glb ${(glb / 1024).toFixed(0)} KB)  ${cm[0]}×${cm[1]}×${cm[2]} cm`,
    );
  } catch (e) {
    fallos++;
    console.log(`FALLÓ — ${e.message.split("\n")[0]}`);
  }
}

await navegador.close();
servidor.close();
console.log(`\n${nombres.length - fallos}/${nombres.length} convertidos → ${SALIDA}`);
process.exit(fallos ? 1 : 0);
