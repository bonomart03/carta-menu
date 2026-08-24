// Reduce las texturas de los .glb para que quepan en la GPU de un móvil.
//
//   node scripts/shrink-textures.mjs [maxPx]     (por defecto 1024)
//
// EL PROBLEMA: varios modelos traían texturas de 2048×2048. En disco pesan poco
// (WebP comprime muy bien) pero en memoria de vídeo ocupan ancho×alto×4 bytes
// más mipmaps ≈ 21 MB POR TEXTURA. Con tres texturas eran ~64 MB por plato, en
// plena sesión de AR, donde la GPU ya está ocupada con la imagen de la cámara.
// Resultado: tirones y esperas. A 45 cm en un móvil, 1024 px sobra.
//
// POR QUÉ NO USAMOS @gltf-transform/functions: arrastra `ndarray-pixels`, que
// instala un sharp anidado; dos sharp nativos en el mismo proceso se pisan y
// falla la carga del binario. Como sólo hay que sustituir imágenes y no tocar
// la geometría (comprimida con Draco), operamos sobre el GLB directamente.

import { readFile, writeFile, readdir } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

const MAX = Number(process.argv[2] ?? 1024);
const DIR = "C:/Users/USUARIO/Desktop/CARTA MENU/next-app/public/modelos";

const alinear4 = (n) => (n + 3) & ~3;
const mib = (b) => (b / 1048576).toFixed(1);

function leerGlb(buf) {
  if (buf.readUInt32LE(0) !== 0x46546c67) throw new Error("No es un GLB");
  const trozos = [];
  let p = 12;
  while (p < buf.length) {
    const largo = buf.readUInt32LE(p);
    const tipo = buf.readUInt32LE(p + 4);
    trozos.push({ tipo, datos: buf.subarray(p + 8, p + 8 + largo) });
    p += 8 + alinear4(largo);
  }
  const json = trozos.find((t) => t.tipo === 0x4e4f534a);
  const bin = trozos.find((t) => t.tipo === 0x004e4942);
  return { json: JSON.parse(json.datos.toString("utf8")), bin: bin?.datos };
}

function escribirGlb(json, bin) {
  let txt = Buffer.from(JSON.stringify(json), "utf8");
  txt = Buffer.concat([txt, Buffer.alloc(alinear4(txt.length) - txt.length, 0x20)]);
  const relleno = Buffer.alloc(alinear4(bin.length) - bin.length, 0);
  const cuerpo = Buffer.concat([bin, relleno]);

  const cab = Buffer.alloc(12);
  cab.writeUInt32LE(0x46546c67, 0);
  cab.writeUInt32LE(2, 4);
  cab.writeUInt32LE(12 + 8 + txt.length + 8 + cuerpo.length, 8);

  const cJson = Buffer.alloc(8);
  cJson.writeUInt32LE(txt.length, 0);
  cJson.writeUInt32LE(0x4e4f534a, 4);

  const cBin = Buffer.alloc(8);
  cBin.writeUInt32LE(cuerpo.length, 0);
  cBin.writeUInt32LE(0x004e4942, 4);

  return Buffer.concat([cab, cJson, txt, cBin, cuerpo]);
}

let antesGpu = 0;
let despuesGpu = 0;
let antesDisco = 0;
let despuesDisco = 0;

for (const f of (await readdir(DIR)).filter((x) => x.endsWith(".glb"))) {
  const ruta = path.join(DIR, f);
  const original = await readFile(ruta);
  const { json, bin } = leerGlb(original);
  antesDisco += original.length;

  if (!json.images?.length || !bin) {
    despuesDisco += original.length;
    continue;
  }

  // 1. Contenido actual de cada bufferView
  const contenidos = json.bufferViews.map((bv) =>
    Buffer.from(bin.subarray(bv.byteOffset ?? 0, (bv.byteOffset ?? 0) + bv.byteLength)),
  );

  // 2. Sustituir las imágenes grandes
  const antes = [];
  const despues = [];
  for (const im of json.images) {
    if (im.bufferView == null) continue;
    const datos = contenidos[im.bufferView];
    const meta = await sharp(datos).metadata();
    antes.push(`${meta.width}×${meta.height}`);
    antesGpu += meta.width * meta.height * 4 * 1.33;

    if (Math.max(meta.width, meta.height) > MAX) {
      contenidos[im.bufferView] = await sharp(datos)
        .resize({ width: MAX, height: MAX, fit: "inside", withoutEnlargement: true })
        .webp({ quality: 85 })
        .toBuffer();
      im.mimeType = "image/webp";
    }
    const m2 = await sharp(contenidos[im.bufferView]).metadata();
    despues.push(`${m2.width}×${m2.height}`);
    despuesGpu += m2.width * m2.height * 4 * 1.33;
  }

  // 3. Reconstruir el binario recolocando todos los bufferViews
  const trozos = [];
  let desplazamiento = 0;
  json.bufferViews.forEach((bv, i) => {
    const datos = contenidos[i];
    bv.byteOffset = desplazamiento;
    bv.byteLength = datos.length;
    trozos.push(datos);
    const conRelleno = alinear4(datos.length);
    if (conRelleno > datos.length)
      trozos.push(Buffer.alloc(conRelleno - datos.length, 0));
    desplazamiento += conRelleno;
  });

  const binNuevo = Buffer.concat(trozos);
  json.buffers[0].byteLength = binNuevo.length;

  const salida = escribirGlb(json, binNuevo);
  await writeFile(ruta, salida);
  despuesDisco += salida.length;

  console.log(
    `${f.padEnd(14)} ${antes.join(" ")} → ${despues.join(" ")}   ` +
      `${(original.length / 1024).toFixed(0)} KB → ${(salida.length / 1024).toFixed(0)} KB`,
  );
}

console.log(`\nGPU (texturas de toda la carta): ${mib(antesGpu)} MB → ${mib(despuesGpu)} MB`);
console.log(`Disco: ${mib(antesDisco)} MB → ${mib(despuesDisco)} MB`);
