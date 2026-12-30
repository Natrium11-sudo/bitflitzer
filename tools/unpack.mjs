// Entpackt die gepackten Quelldateien aus _pack/*.b64 (gzip + Base64).
// Jede Datei hat einen festen SHA-256-Hash, damit nichts falsch ankommt.
// Wird lokal zum Prüfen und im GitHub-Workflow vor den Tests aufgerufen.
import { readFile, writeFile, readdir, rm, mkdir } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { gunzipSync } from 'node:zlib';
import { dirname } from 'node:path';

export const GEPACKT = {
  'src/ui.js': { datei: 'src_ui.js.b64', sha256: 'e5af54e703e9c2331f5de31295659bd41c3fae18726037e25121e10e4bf08667' },
  'src/game.js': { datei: 'src_game.js.b64', sha256: 'fabca7158ac9dc3579f7396df3ac39d107885a66feba4f4b441cf2da06cf1df7' },
  'src/three/world.js': { datei: 'src_three_world.js.b64', sha256: '13b64a2c0f2400905d453daed53883600aea371111ddb9e1652beafb8bd10ffa' },
  'css/style.css': { datei: 'css_style.css.b64', sha256: '5a6fa445870684dbdd0a13ca8c7411096dba86f80ce38bf8fe406db29a8b45fb' },
};

export async function entpackeAlle(packDir = '_pack', zielBasis = '.') {
  for (const [ziel, info] of Object.entries(GEPACKT)) {
    const b64 = (await readFile(`${packDir}/${info.datei}`, "utf8")).replace(/\s+/g, "");
    const roh = gunzipSync(Buffer.from(b64, 'base64'));
    const sha = createHash('sha256').update(roh).digest('hex');
    if (sha !== info.sha256) throw new Error(`Prüfsumme falsch für ${ziel}: ${sha}`);
    await mkdir(dirname(`${zielBasis}/${ziel}`), { recursive: true });
    await writeFile(`${zielBasis}/${ziel}`, roh);
    console.log(`entpackt: ${ziel} (${roh.length} Bytes)`);
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const packDir = process.argv[2] || '_pack';
  const zielBasis = process.argv[3] || '.';
  await entpackeAlle(packDir, zielBasis);
  // Die Packdateien werden nach dem Entpacken nicht mehr gebraucht.
  const uebrig = (await readdir(packDir)).filter((n) => !n.startsWith('.'));
  if (uebrig.length) await rm(packDir, { recursive: true, force: true });
  console.log('Fertig.');
}
