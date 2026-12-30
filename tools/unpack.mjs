// Entpackt die gepackten Quelldateien aus _pack/ (gzip + Base64, in Teilen).
// Jede Datei hat einen festen SHA-256-Hash, damit nichts falsch ankommt.
// Wird lokal zum Prüfen und im GitHub-Workflow vor den Tests aufgerufen.
import { readFile, writeFile, readdir, rm, mkdir, access } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { gunzipSync } from 'node:zlib';
import { dirname } from 'node:path';

export const GEPACKT = {
  'src/ui.js': { praefix: 'src_ui.js.b64', sha256: '6beb1296eda7b2a8cbc5c1c2f2c90e1fc0200c8185aafcd6c8e8bd2312eff7b9' },
  'src/three/world.js': { praefix: 'src_three_world.js.b64', sha256: 'd07b12bf235f6abdec775da20549f7c839bbbc5dd4dbbd19ff78c3cedd20e848' },
  'src/game.js': { praefix: 'src_game.js.b64', sha256: '00bd6615f4a7170409f31584dff34335124edc896e932f93a046a2adb39851c1' },
  'css/style.css': { praefix: 'css_style.css.b64', sha256: '26366e3a451376b671d0fe47f85d3df38e32f9567b4f322393043aa9cdc7b135' },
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
