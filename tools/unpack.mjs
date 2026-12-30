// Entpackt die gepackten Quelldateien aus _pack/ (gzip + Base64, in Teilen).
// Jede Datei hat einen festen SHA-256-Hash, damit nichts falsch ankommt.
// Wird lokal zum Prüfen und im GitHub-Workflow vor den Tests aufgerufen.
import { readFile, writeFile, readdir, rm, mkdir, access } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { gunzipSync } from 'node:zlib';
import { dirname } from 'node:path';

export const GEPACKT = {
  'src/ui.js': { praefix: 'src_ui.js.b64', sha256: 'e5af54e703e9c2331f5de31295659bd41c3fae18726037e25121e10e4bf08667' },
  'src/game.js': { praefix: 'src_game.js.b64', sha256: '2d1d1edec4fcf485c8185b26a5ee37866fe4f830bdc9f0d61173e6ae7d6d8574' },
  'src/three/world.js': { praefix: 'src_three_world.js.b64', sha256: '13b64a2c0f2400905d453daed53883600aea371111ddb9e1652beafb8bd10ffa' },
  'src/three/pc.js': { praefix: 'src_three_pc.js.b64', sha256: '3c7ff632ea912a6f37d6684a5d65a7d137c44fadf511a7426ee29e8a13a1e545' },
  'css/style.css': { praefix: 'css_style.css.b64', sha256: '5a6fa445870684dbdd0a13ca8c7411096dba86f80ce38bf8fe406db29a8b45fb' },
};

async function gibtEs(pfad) {
  try {
    await access(pfad);
    return true;
  } catch {
    return false;
  }
}

export async function entpackeAlle(packDir = '_pack', zielBasis = '.') {
  const dateien = await readdir(packDir).catch(() => []);
  for (const [ziel, info] of Object.entries(GEPACKT)) {
    const teile = dateien
      .filter((n) => n === info.praefix || n.startsWith(info.praefix + '.'))
      .sort((a, b) => Number(a.split('.').pop() || 0) - Number(b.split('.').pop() || 0));
    if (!teile.length) {
      // Schon entpackt und im Repo vorhanden: dann ist alles gut.
      if (await gibtEs(`${zielBasis}/${ziel}`)) {
        console.log(`vorhanden, kein Packteil nötig: ${ziel}`);
        continue;
      }
      throw new Error(`Kein Packteil für ${ziel} gefunden`);
    }
    let b64 = '';
    for (const t of teile) b64 += (await readFile(`${packDir}/${t}`, 'utf8')).replace(/\s+/g, '');
    const roh = gunzipSync(Buffer.from(b64, 'base64'));
    const sha = createHash('sha256').update(roh).digest('hex');
    if (sha !== info.sha256) throw new Error(`Prüfsumme falsch für ${ziel}: ${sha}`);
    await mkdir(dirname(`${zielBasis}/${ziel}`), { recursive: true });
    await writeFile(`${zielBasis}/${ziel}`, roh);
    console.log(`entpackt: ${ziel} (${roh.length} Bytes aus ${teile.length} Teilen)`);
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const packDir = process.argv[2] || '_pack';
  const zielBasis = process.argv[3] || '.';
  await entpackeAlle(packDir, zielBasis);
  // Die Packdateien werden nach dem Entpacken nicht mehr gebraucht.
  const uebrig = (await readdir(packDir).catch(() => [])).filter((n) => !n.startsWith('.'));
  if (uebrig.length) await rm(packDir, { recursive: true, force: true });
  console.log('Fertig.');
}
