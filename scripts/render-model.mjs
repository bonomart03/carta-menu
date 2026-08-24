import puppeteer from "puppeteer";

const SRC = process.argv[2];
const OUT = process.argv[3] || "scripts/_model.png";
if (!SRC) { console.error("uso: node render-model.mjs <url-o-ruta.glb> <salida.png>"); process.exit(1); }

const browser = await puppeteer.launch({
  headless: "new",
  args: ["--no-sandbox","--enable-unsafe-swiftshader","--use-gl=angle","--use-angle=swiftshader","--ignore-gpu-blocklist","--enable-webgl"],
});
const page = await browser.newPage();
await page.setViewport({ width: 600, height: 600, deviceScaleFactor: 2 });
page.on("console", (m) => { if (m.type() === "error") console.log("  [console]", m.text().slice(0, 160)); });
page.on("requestfailed", (r) => console.log("  [reqfail]", r.url().slice(0, 120), r.failure()?.errorText));

const html = `<!doctype html><html><head><meta charset="utf-8">
<script type="module" src="https://ajax.googleapis.com/ajax/libs/model-viewer/3.5.0/model-viewer.min.js"></script>
<style>html,body{margin:0;height:100%;background:#15110d}model-viewer{width:600px;height:600px}</style>
</head><body>
<model-viewer id="v" src="${SRC}" camera-controls auto-rotate
  environment-image="https://modelviewer.dev/shared-assets/environments/lightroom_14b.hdr"
  tone-mapping="aces" exposure="1.0" shadow-intensity="1.2" shadow-softness="0.9"
  camera-orbit="35deg 75deg auto"></model-viewer>
</body></html>`;

await page.setContent(html, { waitUntil: "networkidle2", timeout: 60000 });
const ok = await page.waitForFunction(() => document.getElementById("v")?.loaded === true, { timeout: 30000 })
  .then(() => true).catch(() => false);
await new Promise((r) => setTimeout(r, 2500));
await page.screenshot({ path: OUT });
console.log("loaded:", ok, "->", OUT);
await browser.close();
