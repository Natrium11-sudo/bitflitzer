// Klötzchen-Bausteine: abgerundete Kunststoffsteine, Noppen und kleine Helfer.
// Materialien und Geometrien werden geteilt, damit viele Klötzchen günstig bleiben.
import * as THREE from 'three';
import { RoundedBoxGeometry } from '../../vendor/RoundedBoxGeometry.js';

const materialCache = new Map();
const geometryCache = new Map();

function materialKey(color, opts) {
  return [
    color,
    opts.roughness ?? 0.38,
    opts.metalness ?? 0.03,
    opts.emissive ?? '',
    opts.emissiveIntensity ?? 1,
    opts.opacity ?? 1,
    opts.transparent ? 't' : 'o',
    opts.depthWrite === false ? 'nw' : 'w',
    opts.flat ? 'f' : 's',
    opts.side ?? 'front',
  ].join('|');
}

// Gemeinsames Kunststoffmaterial (cached).
export function material(color, opts = {}) {
  const key = materialKey(color, opts);
  if (materialCache.has(key)) return materialCache.get(key);
  const params = {
    color,
    roughness: opts.roughness ?? 0.38,
    metalness: opts.metalness ?? 0.03,
  };
  if (opts.emissive) {
    params.emissive = opts.emissive;
    params.emissiveIntensity = opts.emissiveIntensity ?? 1;
  }
  if (opts.transparent || (opts.opacity !== undefined && opts.opacity < 1)) {
    params.transparent = true;
    params.opacity = opts.opacity ?? 1;
    params.depthWrite = opts.depthWrite !== false;
  }
  if (opts.flat) params.flatShading = true;
  if (opts.side !== undefined) params.side = opts.side;
  const m = new THREE.MeshStandardMaterial(params);
  m.envMapIntensity = opts.env ?? 0.9;
  materialCache.set(key, m);
  return m;
}

// Einzigartiges Material, wenn Werte zur Laufzeit geändert werden (z. B. Fan-Farbe).
export function eigenesMaterial(color, opts = {}) {
  const m = new THREE.MeshStandardMaterial({
    color,
    roughness: opts.roughness ?? 0.4,
    metalness: opts.metalness ?? 0.05,
    emissive: opts.emissive ?? '#000000',
    emissiveIntensity: opts.emissiveIntensity ?? 1,
    transparent: opts.transparent ?? false,
    opacity: opts.opacity ?? 1,
    depthWrite: opts.depthWrite ?? true,
    side: opts.side ?? THREE.FrontSide,
    flatShading: opts.flat ?? false,
  });
  m.envMapIntensity = opts.env ?? 0.9;
  return m;
}

// Leuchtendes, additiv gemischtes Material für Schleifen, Funken, Schilde.
export function leuchtMaterial(color, opacity = 0.8) {
  const m = new THREE.MeshBasicMaterial({
    color,
    transparent: true,
    opacity,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    fog: false,
    side: THREE.DoubleSide,
  });
  return m;
}

export function basicMaterial(color, opts = {}) {
  return new THREE.MeshBasicMaterial({
    color,
    transparent: opts.transparent ?? false,
    opacity: opts.opacity ?? 1,
    depthWrite: opts.depthWrite ?? !(opts.transparent ?? false),
    fog: opts.fog ?? true,
    blending: opts.additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    side: opts.side ?? THREE.FrontSide,
  });
}

function boxGeometry(w, h, d, radius, seg) {
  const r = Math.max(0, Math.min(radius, Math.min(w, h, d) * 0.48));
  const key = `${w.toFixed(3)}|${h.toFixed(3)}|${d.toFixed(3)}|${r.toFixed(3)}|${seg}`;
  if (geometryCache.has(key)) return geometryCache.get(key);
  let geo;
  if (r <= 0.001) geo = new THREE.BoxGeometry(w, h, d);
  else geo = new RoundedBoxGeometry(w, h, d, seg, r);
  geometryCache.set(key, geo);
  return geo;
}

// Abgerundeter Klotz. Position ist der Mittelpunkt.
export function brick(parent, w, h, d, x, y, z, colorOrMat, opts = {}) {
  const mat = typeof colorOrMat === 'string' ? material(colorOrMat, opts.materialOpts || {}) : colorOrMat;
  const radius = opts.radius ?? Math.min(0.075, Math.min(w, h, d) * 0.22);
  const seg = opts.seg ?? 2;
  const mesh = new THREE.Mesh(boxGeometry(w, h, d, radius, seg), mat);
  mesh.position.set(x, y, z);
  if (opts.rx) mesh.rotation.x = opts.rx;
  if (opts.ry) mesh.rotation.y = opts.ry;
  if (opts.rz) mesh.rotation.z = opts.rz;
  mesh.castShadow = opts.cast !== false;
  mesh.receiveShadow = opts.receive === true;
  if (opts.name) mesh.name = opts.name;
  parent.add(mesh);
  return mesh;
}

// Flacher Quader ohne Rundung (für sehr große Platten, spart Geometrie).
export function platte(parent, w, h, d, x, y, z, colorOrMat, opts = {}) {
  return brick(parent, w, h, d, x, y, z, colorOrMat, { ...opts, radius: opts.radius ?? 0 });
}

const studGeo = new THREE.CylinderGeometry(0.5, 0.5, 1, 14, 1, false);
studGeo.userData.shared = true;

// Runde Noppe. y ist die Mitte der Noppe.
export function noppe(parent, x, y, z, colorOrMat, r = 0.16, h = 0.07, opts = {}) {
  const mat = typeof colorOrMat === 'string' ? material(colorOrMat, opts.materialOpts || {}) : colorOrMat;
  const mesh = new THREE.Mesh(studGeo, mat);
  mesh.scale.set(r * 2, h, r * 2);
  mesh.position.set(x, y, z);
  if (opts.rx) mesh.rotation.x = opts.rx;
  if (opts.ry) mesh.rotation.y = opts.ry;
  if (opts.rz) mesh.rotation.z = opts.rz;
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  parent.add(mesh);
  return mesh;
}

// Noppenraster auf der Oberseite eines Klotzes.
export function noppenOben(parent, { w, d, x = 0, yTop, z = 0, color, r = 0.15, h = 0.07, spalte = 2, reihen = 2, rand = 0.16 }) {
  if (spalte <= 0 || reihen <= 0) return [];
  const list = [];
  for (let i = 0; i < spalte; i++) {
    for (let j = 0; j < reihen; j++) {
      const px = spalte === 1 ? x : x - w / 2 + rand + (i * (w - 2 * rand)) / (spalte - 1);
      const pz = reihen === 1 ? z : z - d / 2 + rand + (j * (d - 2 * rand)) / (reihen - 1);
      list.push(noppe(parent, px, yTop + h / 2 - 0.005, pz, color, r, h));
    }
  }
  return list;
}

// Fertiger Klotz mit Noppen obendrauf. y ist die UNTERKANTE.
export function klotzMitNoppen(parent, { w, h, d, x = 0, y = 0, z = 0, color, noppenFarbe, r = 0.15, hNoppe = 0.07, spalte = 2, reihen = 2, rand = 0.16, radius, cast = true, receive = false }) {
  const mesh = brick(parent, w, h, d, x, y + h / 2, z, color, { radius, cast, receive });
  const noppenListe = noppenOben(parent, {
    w,
    d,
    x,
    yTop: y + h,
    z,
    color: noppenFarbe || color,
    r,
    h: hNoppe,
    spalte,
    reihen,
    rand,
  });
  return { mesh, noppen: noppenListe };
}

export function kugel(parent, x, y, z, radius, colorOrMat, opts = {}) {
  const key = `sph|${radius.toFixed(3)}|${opts.seg ?? 16}`;
  let geo = geometryCache.get(key);
  if (!geo) {
    geo = new THREE.SphereGeometry(radius, opts.seg ?? 16, opts.seg ? Math.max(6, Math.floor(opts.seg * 0.7)) : 12);
    geometryCache.set(key, geo);
  }
  const mat = typeof colorOrMat === 'string' ? material(colorOrMat, opts.materialOpts || {}) : colorOrMat;
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(x, y, z);
  mesh.castShadow = opts.cast !== false;
  parent.add(mesh);
  return mesh;
}

// Zylinder (Achse standardmäßig Y, mit rz/rx drehbar).
export function zylinder(parent, x, y, z, radius, hoehe, colorOrMat, opts = {}) {
  const key = `zyl|${radius.toFixed(3)}|${hoehe.toFixed(3)}|${opts.seg ?? 16}|${opts.offen ? 1 : 0}`;
  let geo = geometryCache.get(key);
  if (!geo) {
    geo = new THREE.CylinderGeometry(radius, radius, hoehe, opts.seg ?? 16, 1, !!opts.offen);
    geometryCache.set(key, geo);
  }
  const mat = typeof colorOrMat === 'string' ? material(colorOrMat, opts.materialOpts || {}) : colorOrMat;
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(x, y, z);
  if (opts.rx) mesh.rotation.x = opts.rx;
  if (opts.ry) mesh.rotation.y = opts.ry;
  if (opts.rz) mesh.rotation.z = opts.rz;
  mesh.castShadow = opts.cast !== false;
  mesh.receiveShadow = opts.receive === true;
  parent.add(mesh);
  return mesh;
}

// Torus (Standard in der XY-Ebene).
export function ring(parent, x, y, z, radius, roehre, colorOrMat, opts = {}) {
  const key = `tor|${radius.toFixed(3)}|${roehre.toFixed(3)}|${opts.seg ?? 28}|${opts.bogen ?? Math.PI * 2}|${opts.rseg ?? 8}`;
  let geo = geometryCache.get(key);
  if (!geo) {
    geo = new THREE.TorusGeometry(radius, roehre, opts.rseg ?? 8, opts.seg ?? 28, opts.bogen ?? Math.PI * 2);
    geometryCache.set(key, geo);
  }
  const mat = typeof colorOrMat === 'string' ? material(colorOrMat, opts.materialOpts || {}) : colorOrMat;
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(x, y, z);
  if (opts.rx) mesh.rotation.x = opts.rx;
  if (opts.ry) mesh.rotation.y = opts.ry;
  if (opts.rz) mesh.rotation.z = opts.rz;
  mesh.castShadow = opts.cast !== false;
  parent.add(mesh);
  return mesh;
}

// ---------- Texturen (Canvas, keine externen Dateien) ----------
export function verlaufsTextur(stops, breite = 96, hoehe = 512) {
  const c = document.createElement('canvas');
  c.width = breite;
  c.height = hoehe;
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, hoehe);
  for (const [pos, farbe] of stops) g.addColorStop(pos, farbe);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, breite, hoehe);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function radialTextur(innen = 'rgba(255,220,150,0.95)', aussen = 'rgba(255,150,60,0)', groesse = 256) {
  const c = document.createElement('canvas');
  c.width = groesse;
  c.height = groesse;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(groesse / 2, groesse / 2, 0, groesse / 2, groesse / 2, groesse / 2);
  g.addColorStop(0, innen);
  g.addColorStop(0.45, innen.replace(/[\d.]+\)$/, '0.35)'));
  g.addColorStop(1, aussen);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, groesse, groesse);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function punkteTextur(groesse = 64) {
  const c = document.createElement('canvas');
  c.width = groesse;
  c.height = groesse;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(groesse / 2, groesse / 2, 0, groesse / 2, groesse / 2, groesse / 2);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.35, 'rgba(255,255,255,0.75)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, groesse, groesse);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// Gruppe einfach verschieben/drehen und zurückgeben.
export function gruppe(parent, x = 0, y = 0, z = 0) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  if (parent) parent.add(g);
  return g;
}

// Aufräumen dynamischer Gruppen: Geometrien/Materialien sind geteilt und bleiben.
export function gruppeEntsorgen(group) {
  if (!group) return;
  group.traverse((o) => {
    if (o.isInstancedMesh) o.dispose();
  });
  group.parent?.remove(group);
}
