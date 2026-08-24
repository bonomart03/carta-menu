import puppeteer from "puppeteer";

const URL = process.argv[2] || "http://localhost:3005";
const browser = await puppeteer.launch({
  headless: "new",
  args: ["--no-sandbox","--enable-unsafe-swiftshader","--use-gl=angle","--use-angle=swiftshader","--ignore-gpu-blocklist","--enable-webgl"],
});
const page = await browser.newPage();
await page.setViewport({ width: 430, height: 920, deviceScaleFactor: 2 });
const errs = [];
page.on("pageerror", (e) => errs.push("PAGEERROR " + e.message.slice(0, 160)));
page.on("console", (m) => { if (m.type() === "error") errs.push("CONSOLE " + m.text().slice(0, 160)); });

await page.goto(URL, { waitUntil: "networkidle2", timeout: 60000 });
await new Promise((r) => setTimeout(r, 1500));
await page.screenshot({ path: "scripts/_next_menu.png" });

// Abrir el primer plato
await page.evaluate(() => document.querySelector("main .grid button")?.click());
await new Promise((r) => setTimeout(r, 1200));
await page.screenshot({ path: "scripts/_next_foto.png" });

// Pasar a 3D
await page.evaluate(() => {
  const b = [...document.querySelectorAll("button")].find((x) => x.textContent?.includes("Ver en 3D"));
  b?.click();
});
await new Promise((r) => setTimeout(r, 6000));
await page.screenshot({ path: "scripts/_next_3d.png" });

console.log("ERRORES:", errs.length ? "\n" + [...new Set(errs)].slice(0, 12).join("\n") : "(ninguno)");
await browser.close();
