// Validación estructural de los .glb, sin navegador ni GPU (tarda segundos).
// Detecta exactamente el tipo de daño que puede causar shrink-textures.mjs:
// offsets fuera de rango, longitudes mal calculadas o imágenes ilegibles.
//
//   node scripts/check-glb-integridad.mjs [carpeta]

import { readFile, readdir } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

const DIR =
  process.argv[2] || "C:/Users/USUARIO/Desktop/CARTA MENU/next-app/public/modelos";
const alinear4 = (n) => (n + 3) & ~3;

let malos = 0;
for (const f of (await readdir(DIR)).filter((x) => x.endsWith(".glb"))) {
  const buf = await readFile(path.join(DIR, f));
  const problemas = [];

  try {
    if (buf.readUInt32LE(0) !== 0x46546c67) throw new Error("firma GLB inválida");
    if (buf.readUInt32LE(8) !== buf.length)
      problemas.push(`longitud declarada ${buf.readUInt32LE(8)} ≠ real ${buf.length}`);

    const trozos = [];
    let p = 12;
    while (p < buf.length) {
      const largo = buf.readUInt32LE(p);
      trozos.push({ tipo: buf.readUInt32LE(p + 4), datos: buf.subarray(p + 8, p + 8 + largo) });
      p += 8 + alinear4(largo);
    }
    const json = JSON.parse(trozos.find((t) => t.tipo === 0x4e4f534a).datos.toString("utf8"));
    const bin = trozos.find((t) => t.tipo === 0x004e4942)?.datos;
    if (!bin) throw new Error("sin chunk BIN");

    if (json.buffers[0].byteLength > bin.length)
      problemas.push(`buffer declara ${json.buffers[0].byteLength} > BIN ${bin.length}`);

    // Todos los bufferViews deben caber dentro del BIN
    json.bufferViews.forEach((bv, i) => {
      const fin = (bv.byteOffset ?? 0) + bv.byteLength;
      if (fin > bin.length) problemas.push(`bufferView ${i} se sale (${fin} > ${bin.length})`);
      if ((bv.byteOffset ?? 0) % 4 !== 0) problemas.push(`bufferView ${i} desalineado`);
    });

    // Los accessors deben apuntar a bufferViews existentes
    (json.accessors ?? []).forEach((a, i) => {
      if (a.bufferView != null && !json.bufferViews[a.bufferView])
        problemas.push(`accessor ${i} apunta a bufferView inexistente`);
    });

    // Y las imágenes tienen que seguir siendo imágenes legibles
    for (const [i, im] of (json.images ?? []).entries()) {
      if (im.bufferView == null) continue;
      const bv = json.bufferViews[im.bufferView];
      const datos = bin.subarray(bv.byteOffset ?? 0, (bv.byteOffset ?? 0) + bv.byteLength);
      try {
        const m = await sharp(datos).metadata();
        if (!m.width) throw new Error("sin dimensiones");
      } catch (e) {
        problemas.push(`imagen ${i} ilegible: ${e.message}`);
      }
    }
  } catch (e) {
    problemas.push(`FATAL: ${e.message}`);
  }

  if (problemas.length) malos++;
  console.log(
    `${problemas.length ? "MAL" : "OK "} ${f.padEnd(15)}${problemas.join("; ")}`,
  );
}

console.log(`\n${malos === 0 ? "Todos íntegros." : `${malos} archivo(s) con problemas.`}`);
process.exit(malos ? 1 : 0);
