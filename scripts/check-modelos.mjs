// Comprueba que TODOS los .glb publicados cargan de verdad en un navegador.
//
//   node scripts/check-modelos.mjs [url]
//
// Imprescindible después de tocar los binarios (ver shrink-textures.mjs):
// un offset mal calculado no da error al escribir, sólo al renderizar.

import puppeteer from "puppeteer";
import { readdir } from "node:fs/promises";

const BASE = process.argv[2] || "https://carta-ar-next.vercel.app";
const DIR = "C:/Users/USUARIO/Desktop/CARTA MENU/next-app/public/modelos";
const modelos = (await readdir(DIR)).filter((f) => f.endsWith(".glb"));

const browser = await puppeteer.launch({
  headless: true,
  protocolTimeout: 600000,
  args: [
    "--no-sandbox",
    "--enable-unsafe-swiftshader",
    "--use-gl=angle",
    "--use-angle=swiftshader",
    "--ignore-gpu-blocklist",
    "--enable-webgl",
  ],
});
const page = await browser.newPage();
await page.setViewport({ width: 430, height: 900, deviceScaleFactor: 1 });
await page.goto(BASE, { waitUntil: "networkidle2", timeout: 60000 });

// Abrimos un plato y pasamos a 3D para que se registre <model-viewer>
await page.evaluate(() => document.querySelector("main .grid button")?.click());
await new Promise((r) => setTimeout(r, 1200));
// Ojo: las tarjetas del menú también dicen «VER EN 3D». Hay que buscar el
// botón DENTRO de la ficha abierta, o se acaba clicando otra tarjeta.
await page.evaluate(() => {
  const ficha =
    document.querySelector('[data-slot="sheet-content"]') ??
    document.querySelector('[role="dialog"]');
  const b = [...(ficha?.querySelectorAll("button") ?? [])].find((x) =>
    x.textContent?.includes("Ver en 3D"),
  );
  if (!b) throw new Error("No encontré la pestaña 3D dentro de la ficha");
  b.click();
});
await page.waitForFunction(() => !!customElements.get("model-viewer"), {
  timeout: 60000,
});
console.log("model-viewer registrado ✓\n");

// Uno por uno: renderizar por software es lento y una sola llamada larga
// agota el protocolTimeout de puppeteer.
const resultados = [];
for (const nombre of modelos) {
  const r = await page.evaluate(async (archivo) => {
    const mv = document.createElement("model-viewer");
    mv.setAttribute("src", `/modelos/${archivo}`);
    // OJO: model-viewer no carga nada si el elemento nunca entra en el
    // viewport. Colocarlo fuera de pantalla hace que TODOS los modelos den
    // «tiempo agotado» aunque estén perfectos. Va visible y con carga forzada.
    mv.setAttribute("loading", "eager");
    mv.setAttribute("reveal", "eager");
    mv.style.cssText =
      "width:180px;height:180px;position:fixed;top:0;left:0;z-index:99999";
    document.body.appendChild(mv);
    const resultado = await new Promise((resolver) => {
      const temporizador = setTimeout(() => resolver("TIEMPO AGOTADO"), 45000);
      mv.addEventListener("load", () => {
        clearTimeout(temporizador);
        resolver("ok");
      });
      mv.addEventListener("error", (e) => {
        clearTimeout(temporizador);
        resolver("ERROR: " + (e.detail?.sourceError?.message ?? "desconocido"));
      });
    });
    mv.remove();
    return resultado;
  }, nombre);
  resultados.push([nombre, r]);
  console.log(`${r === "ok" ? "OK " : "MAL"} ${nombre.padEnd(15)} ${r === "ok" ? "" : r}`);
}

const fallos = resultados.filter(([, r]) => r !== "ok").length;
console.log(`\n${resultados.length - fallos}/${resultados.length} modelos cargan correctamente.`);
await browser.close();
process.exit(fallos ? 1 : 0);
