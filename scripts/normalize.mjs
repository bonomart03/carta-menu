import { NodeIO, getBounds } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';

// Tamaño real objetivo (dimensión mayor) en METROS para cada plato
const TARGET = {
  burger: 0.14, // 14 cm de ancho
  pizza: 0.30,  // 30 cm de diámetro
  hotdog: 0.18, // 18 cm de largo
  fries: 0.12,  // 12 cm de alto
  donut: 0.10,  // 10 cm
  soda: 0.15,   // 15 cm de alto
};

const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const round = (n) => Math.round(n * 1000) / 1000;

for (const [name, target] of Object.entries(TARGET)) {
  const path = `modelos/${name}.glb`;
  const doc = await io.read(path);
  const root = doc.getRoot();
  const scene = root.getDefaultScene() || root.listScenes()[0];

  const b = getBounds(scene);
  const size = [b.max[0] - b.min[0], b.max[1] - b.min[1], b.max[2] - b.min[2]];
  const maxDim = Math.max(...size);
  const f = target / maxDim;

  const cx = (b.min[0] + b.max[0]) / 2;
  const cz = (b.min[2] + b.max[2]) / 2;

  // Nodo contenedor que escala y reubica todo el modelo:
  //  - escala uniforme f  -> tamaño real
  //  - base sobre el suelo (min y = 0) y centrado en x/z
  const wrapper = doc.createNode(`${name}_AR`);
  wrapper.setScale([f, f, f]);
  wrapper.setTranslation([-f * cx, -f * b.min[1], -f * cz]);

  for (const child of scene.listChildren()) {
    wrapper.addChild(child); // lo saca de la escena y lo mete en el wrapper
  }
  scene.addChild(wrapper);

  await io.write(path, doc);

  // Verificación de tamaño final
  const doc2 = await io.read(path);
  const b2 = getBounds(doc2.getRoot().getDefaultScene());
  const s2 = [b2.max[0] - b2.min[0], b2.max[1] - b2.min[1], b2.max[2] - b2.min[2]];
  console.log(
    name.padEnd(8),
    'final cm:',
    s2.map((v) => round(v * 100)).join(' x '),
    '| base_y:',
    round(b2.min[1])
  );
}
