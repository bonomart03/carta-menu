import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { getBounds } from '@gltf-transform/core';
import fs from 'node:fs';

const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const files = fs.readdirSync('modelos').filter((f) => f.endsWith('.glb'));

for (const f of files) {
  const doc = await io.read(`modelos/${f}`);
  const scene = doc.getRoot().getDefaultScene() || doc.getRoot().listScenes()[0];
  const b = getBounds(scene);
  const size = [b.max[0] - b.min[0], b.max[1] - b.min[1], b.max[2] - b.min[2]];
  const round = (n) => Math.round(n * 1000) / 1000;
  console.log(
    f.padEnd(12),
    'size(units):',
    size.map(round).join(' x '),
    '| max:',
    round(Math.max(...size))
  );
}
