import { NodeIO, getBounds } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';

// Uso: node scripts/normalize-one.mjs <nombre> <targetMetros>
const [name, targetStr] = process.argv.slice(2);
const target = parseFloat(targetStr);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const round = (n) => Math.round(n * 1000) / 1000;

const path = `modelos/${name}.glb`;
const doc = await io.read(path);
const root = doc.getRoot();
const scene = root.getDefaultScene() || root.listScenes()[0];
const b = getBounds(scene);
const size = [b.max[0] - b.min[0], b.max[1] - b.min[1], b.max[2] - b.min[2]];
const f = target / Math.max(...size);
const cx = (b.min[0] + b.max[0]) / 2;
const cz = (b.min[2] + b.max[2]) / 2;

const wrapper = doc.createNode(`${name}_AR`);
wrapper.setScale([f, f, f]);
wrapper.setTranslation([-f * cx, -f * b.min[1], -f * cz]);
for (const child of scene.listChildren()) wrapper.addChild(child);
scene.addChild(wrapper);
await io.write(path, doc);

const b2 = getBounds((await io.read(path)).getRoot().getDefaultScene());
const s2 = [b2.max[0] - b2.min[0], b2.max[1] - b2.min[1], b2.max[2] - b2.min[2]];
console.log(name, 'final cm:', s2.map((v) => round(v * 100)).join(' x '), '| base_y:', round(b2.min[1]));
