// Capturas encuadradas para el prospecto comercial (formato casi cuadrado,
// para que entren dos en una fila de la página A4 sin desbordar).
//
//   node scripts/shoot-prospecto.mjs [url]
//
// Salidas: scripts/_pros_menu.png  ·  scripts/_pros_sheet.png

import puppeteer from "puppeteer";

const URL = process.argv[2] || "https://carta-ar-next.vercel.app";
const ANCHO = 430;
const ALTO = 470; // recorte casi cuadrado

const espera = (ms) => new Promise((r) => setTimeout(r, ms));

const browser = await puppeteer.launch({
  headless: true,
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
// Alto grande para que la ficha se monte entera; luego recortamos con clip.
await page.setViewport({ width: ANCHO, height: 940, deviceScaleFactor: 2 });

await page.goto(URL, { waitUntil: "networkidle2", timeout: 60000 });
await espera(1800);

// ---- 1) La carta: saltamos la cabecera para que manden las tarjetas ----
// Ojo: el `clip` de puppeteer va en coordenadas del DOCUMENTO, no del viewport.
// Scrollear no sirve de nada aquí; hay que recortar por coordenada directamente.
await page.screenshot({
  path: "scripts/_pros_menu.png",
  clip: { x: 0, y: 440, width: ANCHO, height: ALTO },
});
console.log("_pros_menu.png");

// ---- 2) La ficha del plato: título, precio, medidas y el botón de AR ----
await page.evaluate(() => {
  const btn = document.querySelector("main .grid button");
  btn?.click();
});
await espera(1600);

const caja = await page.evaluate(() => {
  const el = document.querySelector('[data-slot="sheet-content"], [role="dialog"]');
  if (!el) return null;
  const r = el.getBoundingClientRect();
  return { x: r.x, y: r.y, width: r.width, height: r.height };
});
if (!caja) throw new Error("No encontré la ficha abierta.");

// Arrancamos 300px dentro de la foto: así se ve el final del plato,
// el botón «Ver en mi mesa», el nombre, el precio y la fila de medidas.
const y = Math.max(0, Math.min(caja.y + 300, 940 - ALTO));
await page.screenshot({
  path: "scripts/_pros_sheet.png",
  clip: { x: caja.x, y, width: caja.width, height: ALTO },
});
console.log("_pros_sheet.png");

await browser.close();
