import puppeteer from "puppeteer";
const b = await puppeteer.launch({ headless:"new", args:["--no-sandbox"] });
const p = await b.newPage();
await p.setViewport({ width:430, height:1180, deviceScaleFactor:2 });
await p.goto("http://localhost:3008/",{waitUntil:"networkidle2",timeout:60000});
await new Promise(r=>setTimeout(r,1500));
// scroll un poco para ver tarjetas completas
await p.evaluate(()=>window.scrollTo(0, 620));
await new Promise(r=>setTimeout(r,700));
await p.screenshot({ path:"scripts/_next_cards.png" });
await b.close();
console.log("ok");
