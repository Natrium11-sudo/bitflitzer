// Syntaxprüfung aller JS-Module (Node --check) und Existenz der wichtigsten Dateien.
import { execFileSync } from 'node:child_process';
import { readdirSync, statSync, existsSync } from 'node:fs';
import { join } from 'node:path';

const dateien = [];
function sammle(dir) {
  for (const name of readdirSync(dir)) {
    const pfad = join(dir, name);
    if (statSync(pfad).isDirectory()) sammle(pfad);
    else if (name.endsWith('.js') || name.endsWith('.mjs')) dateien.push(pfad);
  }
}
for (const d of ['src', 'tests', 'tools']) if (existsSync(d)) sammle(d);
dateien.push('sw.js');

let fehler = 0;
for (const f of dateien) {
  if (!existsSync(f)) continue;
  try {
    execFileSync(process.execPath, ['--check', f], { stdio: 'pipe' });
  } catch (err) {
    fehler++;
    console.error(`Syntaxfehler in ${f}:\n${err.stderr?.toString() || err.message}`);
  }
}
const pflicht = [
  'index.html',
  'css/style.css',
  'manifest.json',
  'sw.js',
  'src/main.js',
  'vendor/three.module.js',
  'vendor/RoundedBoxGeometry.js',
  'vendor/RoomEnvironment.js',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/icon-maskable-512.png',
];
for (const f of pflicht) {
  if (!existsSync(f)) {
    fehler++;
    console.error('Fehlt:', f);
  }
}
if (fehler) process.exit(1);
console.log(`OK: ${dateien.length} JS-Dateien syntaktisch gültig, ${pflicht.length} Pflichtdateien vorhanden.`);
