// Entpackt die gepackten Quelldateien aus _pack/ (gzip + Base64, in Teilen).
// Jede Datei hat einen festen SHA-256-Hash, damit nichts falsch ankommt.
// Wird lokal zum Prüfen und im GitHub-Workflow vor den Tests aufgerufen.
import { readFile, writeFile, readdir, rm, mkdir, access } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { gunzipSync } from 'node:zlib';
import { dirname } from 'node:path';

export const GEPACKT = {
  'src/ui.js': { praefix: 'src_ui.js.b64', sha256: '12bdd1ecb28057cd68b2afa3291441def44f04b79a5c36cb6f27f5cd7aaa502c' },
  'src/game.js': { praefix: 'src_game.js.b64', sha256: 'b003b10fef0d0afbd47d66dec60ec7f21e8f6bad7029b6677370cdd843e5490b' },
  'css/style.css': { praefix: 'css_style.css.b64', sha256: '79efb2edbfd2b95590b4c5a208dd775e2c21d087c7d1ad6e6cffa01326e5433f' },
  'src/three/pc.js': { praefix: 'src_three_pc.js.b64', sha256: 'a9c9a9923f2e1933d04353998a97290fd2c9a3619d573ac4547946cc9b30f843' },
  'src/showcase.js': { praefix: 'src_showcase.js.b64', sha256: '300c1405de8e982e90fe72e0959424aa8aecac2f1ee464731e5e6f606f558bf5' },
  'src/state.js': { praefix: 'src_state.js.b64', sha256: '30324cbd0c6f24e1a35e2ef17c51a563399e32d2197c7b6d4621826aed5827aa' },
  'src/texts.js': { praefix: 'src_texts.js.b64', sha256: 'b6f7dce3fd7aa88421a41e1c300aac0fb84a90ca57dd0f0a8c89645fcbde1ddd' },
  'src/chunks.js': { praefix: 'src_chunks.js.b64', sha256: '243fba6fc0c81400c7ddde977fa8c74c1f3e6675a759c623cf9786b65b3adbc7' },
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
