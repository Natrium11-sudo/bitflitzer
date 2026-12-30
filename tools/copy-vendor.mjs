// Kopiert die benötigten three.js-Dateien aus node_modules nach vendor/.
// So bleibt das Spiel ohne CDN und ohne Netz lauffähig; die Version kommt aus package.json.
import { copyFile, mkdir, stat } from 'node:fs/promises';

const dateien = [
  ['node_modules/three/build/three.module.js', 'vendor/three.module.js'],
  ['node_modules/three/examples/jsm/geometries/RoundedBoxGeometry.js', 'vendor/RoundedBoxGeometry.js'],
  ['node_modules/three/examples/jsm/environments/RoomEnvironment.js', 'vendor/RoomEnvironment.js'],
];

await mkdir('vendor', { recursive: true });
for (const [von, nach] of dateien) {
  await copyFile(von, nach);
  const s = await stat(nach);
  console.log(`vendor: ${nach} (${s.size} Bytes)`);
}
