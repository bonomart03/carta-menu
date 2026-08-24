import puppeteer from "puppeteer";

const URL = process.argv[2] || "https://carta-ar-demo.vercel.app";
const browser = await puppeteer.launch({
  headless: "new",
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
await page.setViewport({ width: 420, height: 900, deviceScaleFactor: 2 });

const net = [];
page.on("response", (r) => {
  const u = r.url();
  if (/draco|meshopt|\.wasm|decoder|gltf/i.test(u)) net.push(r.status() + "  " + u);
});
const errs = [];
page.on("console", (m) => { if (m.type() === "error") errs.push(m.text()); });
page.on("pageerror", (e) => errs.push("PAGEERROR " + e.message));

await page.goto(URL, { waitUntil: "networkidle2", timeout: 60000 });
await new Promise((r) => setTimeout(r, 1500));

// Abrir el plato N (arg 3, por defecto 0) y pasar a 3D
const idx = parseInt(process.argv[3] || "0", 10);
await page.evaluate((i) => document.querySelectorAll(".card")[i].click(), idx);
await new Promise((r) => setTimeout(r, 800));
await page.click("#tab-3d");

// Esperar hasta 15s a que model-viewer diga que cargó
const loaded = await page
  .waitForFunction(() => {
    const v = document.getElementById("viewer");
    return v && v.loaded === true;
  }, { timeout: 15000 })
  .then(() => true)
  .catch(() => false);

await new Promise((r) => setTimeout(r, 2000));
const state = await page.evaluate(() => {
  const v = document.getElementById("viewer");
  return {
    loaded: v?.loaded,
    modelIsVisible: v?.modelIsVisible,
    currentSrc: v?.currentSrc || v?.src,
  };
});

await page.screenshot({ path: "scripts/_3d.png" });

console.log("¿model-viewer.loaded?:", loaded, JSON.stringify(state));
console.log("\nPETICIONES DRACO/DECODER:");
console.log(net.length ? net.join("\n") : "  (ninguna petición de decoder detectada)");
console.log("\nERRORES:");
console.log(errs.length ? [...new Set(errs)].slice(0, 12).join("\n") : "  (ninguno)");
await browser.close();
