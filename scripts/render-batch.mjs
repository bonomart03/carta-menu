import puppeteer from "puppeteer";

// uso: node render-batch.mjs <baseURL> <nombre1> <nombre2> ...
// carga scripts/render.html?src=/_cand3/<nombre>.glb (mismo origen => sin CORS)
const base = process.argv[2];
const names = process.argv.slice(3);

const browser = await puppeteer.launch({
  headless: "new",
  args: ["--no-sandbox","--enable-unsafe-swiftshader","--use-gl=angle","--use-angle=swiftshader","--ignore-gpu-blocklist","--enable-webgl"],
});

for (const name of names) {
  const page = await browser.newPage();
  await page.setViewport({ width: 600, height: 600, deviceScaleFactor: 2 });
  page.on("console", (m) => { if (m.type() === "error") console.log("   [c]", m.text().slice(0, 140)); });
  page.on("pageerror", (e) => console.log("   [pe]", e.message.slice(0, 140)));
  const url = `${base}/scripts/render#src=/_cand3/${name}.glb`;
  await page.goto(url, { waitUntil: "networkidle2", timeout: 40000 });
  const ok = await page
    .waitForFunction(() => document.getElementById("v")?.loaded === true, { timeout: 25000 })
    .then(() => true).catch(() => false);
  if (!ok) {
    const diag = await page.evaluate(() => {
      const v = document.getElementById("v");
      return { defined: !!customElements.get("model-viewer"), hasV: !!v, src: v?.getAttribute("src"), loaded: v?.loaded };
    });
    console.log("   diag:", JSON.stringify(diag));
  }
  await new Promise((r) => setTimeout(r, 1500));
  await page.screenshot({ path: `_cand3/${name}.png` });
  console.log((ok ? "OK  " : "XX  ") + name);
  await page.close();
}
await browser.close();
