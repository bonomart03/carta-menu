// Genera el prospecto comercial (2 páginas A4) en HTML autocontenido y en PDF.
//
//   node scripts/build-prospecto.mjs
//
// Toma prospecto/prospecto.src.html, incrusta las imágenes como data: URI
// (para que el HTML y el PDF viajen solos, sin carpeta de assets al lado)
// y renderiza el PDF con puppeteer.

import { readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";
import sharp from "sharp";
import puppeteer from "puppeteer";

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const p = (...t) => path.join(raiz, ...t);

// token → [archivo, ancho máximo en px]
const IMAGENES = {
  IMG_HERO: ["next-app/public/og.jpg", 1100],
  IMG_MENU: ["scripts/_pros_menu.png", 620],
  IMG_SHEET: ["scripts/_pros_sheet.png", 620],
  IMG_QR: ["qr-live.png", 420],
};

async function dataUri(archivo, ancho) {
  const origen = p(archivo);
  // El QR tiene que seguir siendo PNG nítido; las fotos pesan menos en JPEG.
  const esQR = archivo.includes("qr-");
  const img = sharp(origen).resize({ width: ancho, withoutEnlargement: true });
  const buf = esQR
    ? await img.png({ compressionLevel: 9 }).toBuffer()
    : await img.jpeg({ quality: 82, mozjpeg: true }).toBuffer();
  const tipo = esQR ? "image/png" : "image/jpeg";
  console.log(
    `  ${archivo.padEnd(34)} → ${(buf.length / 1024).toFixed(0).padStart(5)} KB`,
  );
  return `data:${tipo};base64,${buf.toString("base64")}`;
}

console.log("Incrustando imágenes…");
let html = await readFile(p("prospecto/prospecto.src.html"), "utf8");
for (const [token, [archivo, ancho]] of Object.entries(IMAGENES)) {
  html = html.replaceAll(`{{${token}}}`, await dataUri(archivo, ancho));
}

const salidaHtml = p("prospecto/Carta-AR-prospecto.html");
await writeFile(salidaHtml, html, "utf8");
console.log(`\nHTML  → ${salidaHtml} (${(html.length / 1024).toFixed(0)} KB)`);

console.log("Renderizando PDF…");
const browser = await puppeteer.launch({
  headless: true,
  args: ["--no-sandbox", "--font-render-hinting=none"],
});
const page = await browser.newPage();
await page.setContent(html, { waitUntil: "networkidle0" });
// Las fuentes de Google tienen que estar listas antes de imprimir.
await page.evaluateHandle("document.fonts.ready");

const salidaPdf = p("Carta-AR-prospecto.pdf");
await page.pdf({
  path: salidaPdf,
  format: "A4",
  printBackground: true,
  preferCSSPageSize: true,
});
await browser.close();

const { size } = await import("node:fs").then((fs) =>
  fs.promises.stat(salidaPdf),
);
console.log(`PDF   → ${salidaPdf} (${(size / 1024).toFixed(0)} KB)`);
