import puppeteer from "puppeteer";
const b = await puppeteer.launch({ headless:"new", args:["--no-sandbox"] });
for (const scheme of ["light","dark"]) {
  const p = await b.newPage();
  await p.emulateMediaFeatures([{ name:"prefers-color-scheme", value: scheme }]);
  await p.setViewport({ width:430, height:1080, deviceScaleFactor:2 });
  await p.goto("http://localhost:3009/",{waitUntil:"networkidle2",timeout:60000});
  await new Promise(r=>setTimeout(r,1600));
  await p.screenshot({ path:`scripts/_theme_${scheme}_menu.png` });
  await p.evaluate(()=>document.querySelector("main .grid button")?.click());
  await new Promise(r=>setTimeout(r,1200));
  await p.screenshot({ path:`scripts/_theme_${scheme}_sheet.png` });
  await p.close();
}
await b.close();
console.log("ok");
