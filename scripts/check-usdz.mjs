// Validación estructural de los .usdz, sin un Mac a mano.
//
// Un .usdz es un ZIP con dos reglas que Apple SÍ hace cumplir y que, si se
// incumplen, hacen que Quick Look abra en blanco sin decir por qué:
//   1. Nada puede ir comprimido (método 0, «stored»).
//   2. El contenido de cada archivo tiene que empezar en un múltiplo de 64.
// Además el primer archivo del zip debe ser el modelo (.usda/.usdc).
//
//   node scripts/check-usdz.mjs [carpeta]

import { readFile, readdir } from "node:fs/promises";
import path from "node:path";

const DIR =
  process.argv[2] ||
  "C:/Users/USUARIO/Desktop/CARTA MENU/next-app/public/modelos-usdz";

/** Recorre las cabeceras locales del zip en orden físico. */
function leerEntradas(buf) {
  const entradas = [];
  let p = 0;
  while (p + 30 <= buf.length && buf.readUInt32LE(p) === 0x04034b50) {
    const metodo = buf.readUInt16LE(p + 8);
    const comprimido = buf.readUInt32LE(p + 18);
    const largoNombre = buf.readUInt16LE(p + 26);
    const largoExtra = buf.readUInt16LE(p + 28);
    const nombre = buf.subarray(p + 30, p + 30 + largoNombre).toString("utf8");
    const inicioDatos = p + 30 + largoNombre + largoExtra;
    entradas.push({ nombre, metodo, tam: comprimido, inicioDatos });
    p = inicioDatos + comprimido;
  }
  return entradas;
}

let malos = 0;
const archivos = (await readdir(DIR)).filter((f) => f.endsWith(".usdz")).sort();

for (const f of archivos) {
  const buf = await readFile(path.join(DIR, f));
  const problemas = [];
  const entradas = leerEntradas(buf);

  if (!entradas.length) problemas.push("no parece un ZIP");
  if (entradas[0] && !/\.usd[ac]?$/.test(entradas[0].nombre))
    problemas.push(`el primer archivo es ${entradas[0].nombre}, no el modelo`);

  for (const e of entradas) {
    if (e.metodo !== 0) problemas.push(`${e.nombre} va comprimido (método ${e.metodo})`);
    if (e.inicioDatos % 64 !== 0)
      problemas.push(`${e.nombre} empieza en ${e.inicioDatos}, no alineado a 64`);
  }

  const modelo = entradas.filter((e) => /\.usd[ac]?$/.test(e.nombre));
  const texturas = entradas.filter((e) => !/\.usd[ac]?$/.test(e.nombre));
  const kb = (n) => (n / 1024).toFixed(0);
  const suma = (l) => l.reduce((a, e) => a + e.tam, 0);

  const estado = problemas.length ? "MAL " : "ok  ";
  console.log(
    `${estado}${f.replace(".usdz", "").padEnd(12)} ${kb(buf.length).padStart(6)} KB` +
      ` = geometría ${kb(suma(modelo)).padStart(6)} KB` +
      ` + ${texturas.length} texturas ${kb(suma(texturas)).padStart(6)} KB`,
  );
  for (const pr of problemas) console.log(`      · ${pr}`);
  if (problemas.length) malos++;
}

console.log(`\n${archivos.length - malos}/${archivos.length} válidos`);
process.exit(malos ? 1 : 0);
