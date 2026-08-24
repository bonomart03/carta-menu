import puppeteer from "puppeteer";
const b = await puppeteer.launch({ headless:"new", args:["--no-sandbox"] });
const p = await b.newPage();
await p.setUserAgent("Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Mobile Safari/537.36");
await p.setViewport({ width:412, height:915, deviceScaleFactor:2, isMobile:true, hasTouch:true });
let navTarget = null;
p.on("request", r => { const u=r.url(); if(u.startsWith("intent://")||u.includes("scene-viewer")) navTarget=u; });
p.on("framenavigated", f => { const u=f.url(); if(u.startsWith("intent://")||u.includes("scene-viewer")) navTarget=u; });
// interceptar asignación a location.href
await p.evaluateOnNewDocument(() => {
  const orig = Object.getOwnPropertyDescriptor(window.location.__proto__, "href");
  try { Object.defineProperty(window.location, "href", { set(v){ window.__ar=v; }, get(){ return document.URL; } }); } catch(e){ window.__arerr = String(e); }
});
await p.goto("http://localhost:3012/",{waitUntil:"networkidle2",timeout:60000});
await new Promise(r=>setTimeout(r,1200));
await p.evaluate(()=>document.querySelector("main .grid button")?.click());
await new Promise(r=>setTimeout(r,900));
await p.evaluate(()=>{ const b=[...document.querySelectorAll("button")].find(x=>x.textContent?.includes("Ver en mi mesa")); b?.click(); });
await new Promise(r=>setTimeout(r,900));
const captured = await p.evaluate(()=>window.__ar || null);
console.log("navegación capturada:", captured ? captured.slice(0,110)+"..." : (navTarget||"NINGUNA"));
console.log("es scene-viewer:", !!(captured&&captured.includes("scene-viewer")));
console.log("tiene el modelo glb:", !!(captured&&captured.includes(".glb")));
await b.close();
