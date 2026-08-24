import sharp from "sharp";
import fs from "node:fs";

// Estilo de marca uniforme para todas las fotos de platos:
//  - recorte cuadrado centrado en lo importante (saliency)
//  - grado de color consistente (cálido, algo más de saturación y contraste)
//  - viñeta idéntica en todas -> sensación de "set" coherente
const SIZE = 900;

const vignette = Buffer.from(
  `<svg width="${SIZE}" height="${SIZE}">
     <defs>
       <radialGradient id="g" cx="50%" cy="46%" r="75%">
         <stop offset="52%" stop-color="#1a0f06" stop-opacity="0"/>
         <stop offset="100%" stop-color="#1a0f06" stop-opacity="0.42"/>
       </radialGradient>
     </defs>
     <rect width="${SIZE}" height="${SIZE}" fill="url(#g)"/>
   </svg>`
);

const files = fs.readdirSync("fotos_raw").filter((f) => f.endsWith(".jpg"));

for (const f of files) {
  await sharp(`fotos_raw/${f}`)
    .resize(SIZE, SIZE, { fit: "cover", position: "attention" })
    .modulate({ saturation: 1.18, brightness: 1.04 }) // color vivo y apetitoso
    // pizca de contraste + calidez sutil por canal (rojo+, azul-), SIN desaturar
    .linear([1.06, 1.03, 0.99], [-8, -7, -5])
    .composite([{ input: vignette, blend: "over" }])
    .jpeg({ quality: 74, mozjpeg: true })
    .toFile(`fotos/${f}`);
  console.log("✓", f, Math.round(fs.statSync(`fotos/${f}`).size / 1024) + "KB");
}
console.log("Listas:", files.length, "fotos con estilo uniforme");
