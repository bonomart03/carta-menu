import puppeteer from "puppeteer";

const URL = process.argv[2] || "https://carta-ar-demo.vercel.app";
const browser = await puppeteer.launch({
  headless: "new",
  args: ["--no-sandbox", "--use-gl=swiftshader", "--ignore-gpu-blocklist"],
});
const page = await browser.newPage();
await page.setViewport({ width: 420, height: 900, deviceScaleFactor: 2, isMobile: true });
const errors = [];
page.on("requestfailed", (r) => errors.push("FAIL " + r.url() + " :: " + (r.failure()?.errorText)));
page.on("console", (m) => { if (m.type() === "error") errors.push("CONSOLE " + m.text()); });

await page.goto(URL, { waitUntil: "networkidle2", timeout: 60000 });
await new Promise((r) => setTimeout(r, 2500));
await page.screenshot({ path: "scripts/_menu.png" });

// ¿Se cargaron las <img> de las tarjetas?
const imgReport = await page.evaluate(() =>
  [...document.querySelectorAll(".card-img")].map((i) => ({
    src: i.getAttribute("src"),
    w: i.naturalWidth,
    h: i.naturalHeight,
    ok: i.complete && i.naturalWidth > 0,
  }))
);
console.log("IMÁGENES DE TARJETAS:");
imgReport.forEach((r) => console.log(`  ${r.ok ? "OK " : "XX "} ${r.w}x${r.h}  ${r.src}`));

// Abrir la ficha del primer plato
await page.click(".card");
await new Promise((r) => setTimeout(r, 3500));
await page.screenshot({ path: "scripts/_detail.png" });

console.log("\nERRORES / FALLOS DE RED:");
console.log(errors.length ? errors.slice(0, 15).join("\n") : "  (ninguno)");
await browser.close();
