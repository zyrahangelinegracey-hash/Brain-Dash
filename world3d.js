// 3D renderer for Brain Dash. Draws the world only; all game rules stay in game.js.
// Needs three.min.js to be loaded first.
const W3D = (() => {
'use strict';
const T = window.THREE;
const LX = 2.15;          // world distance between lanes
const ZS = 0.75;          // world units per game distance unit
const JY = 1 / 40;        // world units per jump unit
const CHUNK = 24, NCHUNK = 7;

let renderer, scene, camera, canvas, sun, hemi, W = 1, H = 1;
let ground, bed, sleepers, rails, sideGroup, chunks = [], runner, runnerId = '', mapNow = -1;
let magnetRing, shieldBall, blob, orbPainter = null;
const live = new Map(), pools = {}, particles = [];
const v3 = () => new T.Vector3();

// Bend the world down toward the horizon. Shadow cameras are orthographic and stay unbent.
if (T) T.ShaderChunk.project_vertex += '\nif (!isOrthographic) { mvPosition.y -= 0.0011 * mvPosition.z * mvPosition.z; gl_Position = projectionMatrix * mvPosition; }\n';

/* ---------- textures and materials ---------- */
let seed = 7;
const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const choose = a => a[Math.floor(rand() * a.length)];
function tex(w, h, paint, repX, repY) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  paint(c.getContext('2d'), w, h);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4;
  if (repX) { t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(repX, repY); }
  return t;
}
function speckle(g, w, h, base, tones, n, size) {
  g.fillStyle = base; g.fillRect(0, 0, w, h);
  for (let i = 0; i < n; i++) { g.fillStyle = choose(tones); const s = 1 + rand() * size; g.fillRect(rand() * w, rand() * h, s, s); }
}
const MATS = new Map();
function mat(color, opts) {
  const key = color + JSON.stringify(opts || {});
  if (!MATS.has(key)) MATS.set(key, new T.MeshStandardMaterial(Object.assign({ color, roughness: 0.72, metalness: 0.05 }, opts || {})));
  return MATS.get(key);
}
const glow = color => mat(color, { emissive: color, emissiveIntensity: 0.85 });
const TEXMATS = new Map();
function texMat(key, make, extra) {
  if (!TEXMATS.has(key)) TEXMATS.set(key, new T.MeshStandardMaterial(Object.assign({ map: make(), roughness: 0.8 }, extra || {})));
  return TEXMATS.get(key);
}
const facade = (wall, glass) => texMat('f' + wall + glass, () => tex(128, 256, g => {
  g.fillStyle = wall; g.fillRect(0, 0, 128, 256);
  g.fillStyle = 'rgba(255,255,255,.25)'; g.fillRect(0, 0, 128, 12);
  for (let r = 0; r < 6; r++) for (let c = 0; c < 3; c++) {
    const x = 12 + c * 38, y = 24 + r * 36;
    g.fillStyle = '#f7efe2'; g.fillRect(x - 3, y - 3, 32, 28);
    g.fillStyle = rand() < 0.16 ? '#ffd36b' : glass; g.fillRect(x, y, 26, 22);
    g.fillStyle = 'rgba(255,255,255,.35)'; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 14, y); g.lineTo(x, y + 16); g.fill();
  }
  g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(0, 238, 128, 18);
}));
// Painted retaining wall with abstract street-art shapes.
const mural = i => texMat('m' + i, () => tex(512, 128, g => {
  speckle(g, 512, 128, '#8d96a8', ['#838c9e', '#98a1b2'], 700, 3);
  const cols = ['#ff5d73', '#ffc83d', '#35d6c4', '#8d6bff', '#ff8a3d', '#4aa8ff'];
  for (let n = 0; n < 14; n++) {
    g.fillStyle = choose(cols); g.beginPath();
    const x = rand() * 512, y = 40 + rand() * 70;
    if (rand() < 0.5) g.arc(x, y, 12 + rand() * 26, 0, 7);
    else { g.moveTo(x, y); g.lineTo(x + 60, y - 30 - rand() * 20); g.lineTo(x + 40 + rand() * 50, y + 24); }
    g.fill(); g.lineWidth = 4; g.strokeStyle = '#1d2133'; g.stroke();
  }
  g.fillStyle = '#c3cad8'; g.fillRect(0, 0, 512, 10);
}));

/* ---------- geometry helpers ---------- */
// Collects parts and merges them into one mesh per material to keep draw calls low.
function builder() {
  const parts = new Map();
  const add = (geo, m, x, y, z, rx, ry, rz) => {
    if (rx) geo.rotateX(rx);
    if (ry) geo.rotateY(ry);
    if (rz) geo.rotateZ(rz);
    geo.translate(x, y, z);
    if (!parts.has(m)) parts.set(m, []);
    parts.get(m).push(geo);
  };
  return {
    add,
    box: (w, h, d, m, x, y, z, ry, rz, segZ) => add(new T.BoxGeometry(w, h, d, 1, 1, segZ || 1), m, x, y, z, 0, ry, rz),
    cyl: (rt, rb, h, m, x, y, z, rx, rz, seg) => add(new T.CylinderGeometry(rt, rb, h, seg || 12), m, x, y, z, rx, 0, rz),
    ball: (r, m, x, y, z, sy) => { const g = new T.IcosahedronGeometry(r, 1); if (sy) g.scale(1, sy, 1); g.computeVertexNormals(); const idx = [...Array(g.attributes.position.count).keys()]; g.setIndex(idx); add(g, m, x, y, z); },
    cone: (r, h, m, x, y, z, seg) => add(new T.ConeGeometry(r, h, seg || 9), m, x, y, z),
    build(shadow) {
      const group = new T.Group();
      for (const [m, geos] of parts) {
        const mesh = new T.Mesh(T.mergeGeometries(geos, false), m);
        mesh.castShadow = shadow !== false; mesh.receiveShadow = true; mesh.frustumCulled = false;
        group.add(mesh); geos.forEach(g => g.dispose());
      }
      return group;
    }
  };
}
function part(parent, geo, m, x, y, z) {
  const mesh = new T.Mesh(geo, m); mesh.position.set(x || 0, y || 0, z || 0); mesh.castShadow = true; mesh.frustumCulled = false;
  parent.add(mesh); return mesh;
}
const capsule = (r, len) => new T.CapsuleGeometry(r, len, 5, 12);
const sphere = (r, a, b, c, d) => new T.SphereGeometry(r, 20, 16, a, b, c, d);

/* ---------- the runner ---------- */
function makeRunner(ch) {
  const p = ch.pal, root = new T.Group(), body = new T.Group(); root.add(body);
  const skin = mat(p.skin, { roughness: 0.6 }), shirt = mat(p.shirt), shirt2 = mat(p.shirt2), vest = mat(p.vest), pants = mat(p.pants), hair = mat(p.hair), hat = mat(p.hat), hatD = mat(p.hatDark);
  const white = mat('#f6f7fb'), dark = mat('#1c1a2b'), sole = mat('#ff7a3d');
  const hips = new T.Group(); hips.position.y = 0.82; body.add(hips);
  part(hips, capsule(0.2, 0.12), pants, 0, 0.02, 0).rotation.z = Math.PI / 2;
  const torso = new T.Group(); torso.position.y = 0.06; hips.add(torso);
  part(torso, capsule(0.25, 0.28), shirt, 0, 0.32, 0).scale.set(1.08, 1, 0.82);
  part(torso, capsule(0.26, 0.1), vest, 0, 0.36, 0.015).scale.set(1.1, 1, 0.84);
  part(torso, new T.BoxGeometry(0.34, 0.36, 0.18), shirt2, 0, 0.34, 0.25);   // backpack
  part(torso, new T.BoxGeometry(0.24, 0.14, 0.05), hat, 0, 0.27, 0.36);
  part(torso, new T.TorusGeometry(0.13, 0.06, 8, 18), shirt2, 0, 0.6, 0.02).rotation.x = Math.PI / 2; // hood collar
  const head = new T.Group(); head.position.y = 0.86; torso.add(head);
  part(head, sphere(0.25), skin, 0, 0, 0);
  part(head, sphere(0.265, 0, Math.PI * 2, 0, Math.PI * 0.52), hair, 0, 0.015, 0.012).rotation.x = 0.35;
  for (const s of [-1, 1]) {
    part(head, sphere(0.05), skin, s * 0.245, -0.01, 0);
    part(head, sphere(0.045), white, s * 0.085, 0.02, -0.225);
    part(head, sphere(0.025), dark, s * 0.085, 0.02, -0.262);
    part(head, new T.BoxGeometry(0.09, 0.022, 0.02), hair, s * 0.09, 0.09, -0.24);
  }
  part(head, sphere(0.035), skin, 0, -0.035, -0.25);
  part(head, new T.TorusGeometry(0.06, 0.012, 6, 12, Math.PI), mat('#8c3f45'), 0, -0.085, -0.235).rotation.z = Math.PI;
  const dome = (r, m, y) => part(head, sphere(r, 0, Math.PI * 2, 0, Math.PI / 2), m, 0, y, 0);
  switch (p.style) {
    case 'cap': dome(0.28, hat, 0.05); part(head, new T.BoxGeometry(0.26, 0.04, 0.2), hatD, 0, 0.08, 0.3); break;
    case 'beanie': dome(0.285, hat, 0.04); part(head, new T.TorusGeometry(0.27, 0.04, 8, 24), hatD, 0, 0.06, 0).rotation.x = Math.PI / 2; part(head, sphere(0.09), hatD, 0, 0.35, 0); break;
    case 'glasses': part(head, sphere(0.13), hair, 0, 0.27, 0.06); for (const s of [-1, 1]) part(head, new T.TorusGeometry(0.062, 0.012, 6, 16), dark, s * 0.09, 0.02, -0.268); break;
    case 'helmet': dome(0.3, hat, 0.02); part(head, new T.TorusGeometry(0.295, 0.025, 8, 24, Math.PI), hatD, 0, 0.02, 0).rotation.y = Math.PI / 2; break;
    case 'crown': part(head, new T.CylinderGeometry(0.17, 0.15, 0.09, 16), hat, 0, 0.27, 0); for (let i = 0; i < 6; i++) part(head, new T.ConeGeometry(0.045, 0.12, 6), hat, Math.cos(i * 1.047) * 0.14, 0.36, Math.sin(i * 1.047) * 0.14); break;
    case 'headphones': part(head, new T.TorusGeometry(0.28, 0.035, 8, 24, Math.PI), hatD, 0, 0.02, 0); for (const s of [-1, 1]) part(head, new T.CylinderGeometry(0.11, 0.11, 0.09, 16), hat, s * 0.28, 0, 0).rotation.z = Math.PI / 2; break;
    case 'bandana': part(head, new T.TorusGeometry(0.255, 0.04, 8, 24), hat, 0, 0.1, 0).rotation.x = Math.PI / 2; part(head, new T.ConeGeometry(0.07, 0.22, 6), hatD, 0.06, 0.05, 0.32).rotation.x = 2; break;
    case 'antenna': dome(0.275, hat, 0.05); part(head, new T.CylinderGeometry(0.015, 0.015, 0.2, 8), hatD, 0, 0.4, 0); part(head, sphere(0.05), glow('#ffc83d'), 0, 0.52, 0); break;
    case 'visor': dome(0.28, hat, 0.05); part(head, new T.CylinderGeometry(0.27, 0.27, 0.07, 20, 1, true, Math.PI * 0.65, Math.PI * 0.7), glow('#bdf1ff'), 0, 0.03, 0); break;
  }
  const limb = (parent, x, y, r, upper, lower, m1, m2) => {
    const top = new T.Group(); top.position.set(x, y, 0); parent.add(top);
    part(top, capsule(r, upper), m1, 0, -upper / 2, 0);
    const mid = new T.Group(); mid.position.y = -upper - 0.02; top.add(mid);
    part(mid, capsule(r * 0.88, lower), m2, 0, -lower / 2, 0);
    return { top, mid };
  };
  const arms = [-1, 1].map(s => { const a = limb(torso, s * 0.34, 0.52, 0.085, 0.24, 0.22, shirt, skin); part(a.mid, sphere(0.085), skin, 0, -0.29, 0); return a; });
  const legs = [-1, 1].map(s => {
    const l = limb(hips, s * 0.14, -0.02, 0.115, 0.3, 0.3, pants, pants);
    part(l.mid, new T.BoxGeometry(0.2, 0.13, 0.34), white, 0, -0.35, -0.05);
    part(l.mid, new T.BoxGeometry(0.21, 0.05, 0.36), sole, 0, -0.425, -0.05);
    return l;
  });
  root.scale.setScalar(1.08);
  root.userData = { body, hips, torso, head, arms, legs };
  return root;
}
function pose(r, mode, t) {
  const u = r.userData, s = Math.sin(t * 13), c = Math.cos(t * 13);
  u.body.rotation.set(0, 0, 0); u.body.position.set(0, 0, 0); u.hips.position.y = 0.82; u.torso.rotation.set(0, 0, 0); u.head.rotation.set(0, 0, 0);
  u.arms.forEach((a, i) => { const d = i ? 1 : -1; a.top.rotation.set(0, 0, d * 0.12); a.mid.rotation.set(0, 0, 0); });
  u.legs.forEach(l => { l.top.rotation.set(0, 0, 0); l.mid.rotation.set(0, 0, 0); });
  if (mode === 'run') {
    u.hips.position.y = 0.82 + Math.abs(c) * 0.07; u.torso.rotation.x = -0.2; u.torso.rotation.y = s * 0.14; u.head.rotation.x = 0.14;
    u.arms.forEach((a, i) => { const d = i ? 1 : -1; a.top.rotation.x = d * s * 1.05; a.mid.rotation.x = 1.35; });
    u.legs.forEach((l, i) => { const d = i ? -1 : 1; l.top.rotation.x = d * s * 0.95; l.mid.rotation.x = -Math.max(0, -d * c) * 1.5 - 0.15; });
  } else if (mode === 'jump') {
    u.torso.rotation.x = -0.25;
    u.arms.forEach((a, i) => { const d = i ? 1 : -1; a.top.rotation.set(0.3, 0, d * 2.3); a.mid.rotation.x = 0.4; });
    u.legs[0].top.rotation.x = 1.25; u.legs[0].mid.rotation.x = -1.7; u.legs[1].top.rotation.x = 0.35; u.legs[1].mid.rotation.x = -1.4;
  } else if (mode === 'slide') {
    u.hips.position.y = 0.34; u.torso.rotation.x = 1.15; u.head.rotation.x = -0.9;
    u.arms.forEach((a, i) => { const d = i ? 1 : -1; a.top.rotation.set(-0.5, 0, d * 0.7); });
    u.legs[0].top.rotation.x = 1.5; u.legs[1].top.rotation.x = 1.25; u.legs[1].mid.rotation.x = -0.5;
  } else {
    const b = Math.sin(t * 2.4);
    u.hips.position.y = 0.82 + b * 0.012; u.torso.rotation.x = b * 0.02; u.head.rotation.y = Math.sin(t * 0.8) * 0.18;
    u.arms.forEach((a, i) => { const d = i ? 1 : -1; a.top.rotation.set(b * 0.05, 0, d * (0.2 + b * 0.03)); a.mid.rotation.x = 0.2; });
    u.legs.forEach((l, i) => { l.top.rotation.z = i ? 0.07 : -0.07; });
  }
}

/* ---------- maps ---------- */
const LOOKS = {
  city:   { sky: ['#2f8fe8', '#8fd0ff', '#ffe3b8'], fog: '#cfe6f7', ground: '#8f8478', bed: '#7a6f66', sun: '#fff1d6', hemi: ['#dcefff', '#8a7458'] },
  forest: { sky: ['#2b86b8', '#9ad9d0', '#e9f7c4'], fog: '#bfe0c4', ground: '#4f8f3d', bed: '#6f604c', sun: '#fff4cf', hemi: ['#e2ffe8', '#4c6b35'] },
  desert: { sky: ['#5a63c9', '#ff9e73', '#ffd99a'], fog: '#f6c490', ground: '#e0a258', bed: '#a8764a', sun: '#ffd9a0', hemi: ['#ffe4c4', '#a0663c'] },
  winter: { sky: ['#4f7fc4', '#a9cdee', '#eef8ff'], fog: '#dcecf8', ground: '#eef5fb', bed: '#8e9aab', sun: '#f4f9ff', hemi: ['#f0f8ff', '#8ba3bf'] }
};
function makeChunk(scene3, variant) {
  const b = builder();
  seed = 31 + variant * 977 + scene3.length * 13;
  for (const side of [-1, 1]) {
    if (scene3 === 'city') {
      const wallX = side * 5.3;
      b.box(0.5, 2.1, CHUNK, mural((variant + (side > 0 ? 2 : 0)) % 4), wallX, 1.05, 0, 0, 0, 16);
      b.box(0.65, 0.18, CHUNK, mat('#d7dce6'), wallX, 2.18, 0, 0, 0, 16);
      for (let z = -CHUNK / 2 + 3; z < CHUNK / 2; z += 6) {
        const h = 5 + rand() * 8, wall = choose(['#e8735a', '#f2b84b', '#52b6ac', '#7d8fe0', '#d98ab8', '#e9dfcd']);
        const x = side * (9 + rand() * 2.5);
        b.box(4.2, h, 5.2, facade(wall, '#4d7fae'), x, h / 2, z);
        b.box(4.5, 0.35, 5.5, mat('#f1ebe0'), x, h + 0.17, z);
        if (rand() < 0.5) b.box(1.4, 0.9, 1.4, mat('#8d94a6'), x, h + 0.8, z);
        else b.cyl(0.8, 0.8, 1.3, mat('#a8643f'), x, h + 1, z);
        if (rand() < 0.45) b.box(0.25, 1, 3.4, mat(choose(['#ff4f7a', '#ffc83d', '#2ee6c9'])), x - side * 2.2, 3.2 + rand() * 1.5, z);
        if (rand() < 0.6) { const h2 = 9 + rand() * 10; b.box(4, h2, 4.5, facade(choose(['#9fb4d4', '#c9b6d6', '#b6c9c4']), '#6f93bd'), side * (16 + rand() * 6), h2 / 2, z + 2); }
      }
      b.cyl(0.07, 0.1, 4.2, mat('#3d4560'), side * 4.7, 2.1, side * 5);
      b.box(0.9, 0.09, 0.09, mat('#3d4560'), side * 4.3, 4.18, side * 5);
      b.box(0.4, 0.14, 0.26, glow('#ffe9a8'), side * 3.9, 4.1, side * 5);
    } else if (scene3 === 'forest' || scene3 === 'winter') {
      const snowy = scene3 === 'winter';
      b.box(0.14, 0.14, CHUNK, mat(snowy ? '#7c8ba3' : '#8a6236'), side * 4.6, 0.75, 0, 0, 0, 16);
      for (let z = -CHUNK / 2; z < CHUNK / 2; z += 3) b.box(0.18, 0.9, 0.18, mat(snowy ? '#66758d' : '#6f4c28'), side * 4.6, 0.45, z);
      for (let i = 0; i < 11; i++) {
        const x = side * (6 + rand() * 13), z = -CHUNK / 2 + rand() * CHUNK, s = 0.8 + rand() * 0.9;
        b.cyl(0.18 * s, 0.28 * s, 1.5 * s, mat('#6b4528'), x, 0.75 * s, z);
        const leaf = choose(snowy ? ['#2f5f63', '#3a6d70'] : ['#2f8a45', '#3da04c', '#58b53f']);
        if (snowy || rand() < 0.55) {
          for (let k = 0; k < 3; k++) {
            b.cone((1.5 - k * 0.35) * s, 1.6 * s, mat(leaf), x, (1.9 + k * 0.85) * s, z);
            if (snowy) b.cone((0.85 - k * 0.18) * s, 0.7 * s, mat('#f7fbff'), x, (2.42 + k * 0.85) * s, z);
          }
        } else { b.ball(1.25 * s, mat(leaf, { flatShading: true }), x, 2.3 * s, z); b.ball(0.85 * s, mat(leaf, { flatShading: true }), x + 0.6 * s, 2.9 * s, z + 0.3); }
      }
      for (let i = 0; i < 7; i++) b.ball(0.2 + rand() * 0.5, mat(snowy ? '#ffffff' : '#5da844', { flatShading: true }), side * (5 + rand() * 4), 0.15, -CHUNK / 2 + rand() * CHUNK, 0.65);
      const mx = side * (24 + rand() * 5), mh = 8 + rand() * 6;
      b.cone(8, mh, mat(snowy ? '#9db6d3' : '#4d8a6a', { flatShading: true }), mx, mh / 2, 0, 7);
      if (snowy) b.cone(8 * 0.36, mh * 0.36, mat('#f4f9ff', { flatShading: true }), mx, mh * 0.825, 0, 7);
    } else {
      for (let i = 0; i < 3; i++) {
        const x = side * (5.4 + rand() * 6), z = -CHUNK / 2 + 4 + i * 8 + rand() * 3, h = 1.6 + rand() * 1.8, g = mat('#3f8f58');
        b.cyl(0.28, 0.3, h, g, x, h / 2, z); b.ball(0.28, g, x, h, z);
        for (const d of [-1, 1]) if (rand() < 0.8) { const ay = h * (0.4 + rand() * 0.25); b.box(0.55, 0.22, 0.22, g, x + d * 0.4, ay, z); b.cyl(0.14, 0.14, 0.8, g, x + d * 0.66, ay + 0.35, z); b.ball(0.14, g, x + d * 0.66, ay + 0.75, z); }
      }
      for (let i = 0; i < 6; i++) b.ball(0.25 + rand() * 0.7, mat('#b9743f', { flatShading: true }), side * (4.8 + rand() * 9), 0.15, -CHUNK / 2 + rand() * CHUNK, 0.6);
      const h = 4 + rand() * 6, x = side * (18 + rand() * 7);
      b.cyl(3.4, 4.6, h, mat('#c0603c', { flatShading: true }), x, h / 2, 0, 0, 0, 7);
      b.cyl(2.7, 3.2, 1.6, mat('#d9824c', { flatShading: true }), x, h + 0.8, 0, 0, 0, 7);
    }
  }
  if (scene3 === 'city' && variant === 1) {      // overhead footbridge
    for (const s of [-1, 1]) b.box(0.45, 7, 0.45, mat('#56627f'), s * 4.5, 3.5, 0);
    b.box(9.6, 0.5, 1.6, mat('#e4b04a'), 0, 7.1, 0);
    for (let x = -4.4; x <= 4.4; x += 0.8) b.box(0.12, 0.7, 0.12, mat('#56627f'), x, 7.7, 0.7);
    b.box(9.6, 0.12, 0.12, mat('#56627f'), 0, 8.1, 0.7);
  }
  return b.build(false);
}
function setMap(index, sceneName) {
  if (mapNow === index) return;
  mapNow = index;
  const L = LOOKS[sceneName] || LOOKS.city;
  scene.background = tex(8, 512, g => {
    const gr = g.createLinearGradient(0, 0, 0, 512); gr.addColorStop(0, L.sky[0]); gr.addColorStop(0.26, L.sky[1]); gr.addColorStop(0.44, L.sky[2]); gr.addColorStop(1, L.fog);
    g.fillStyle = gr; g.fillRect(0, 0, 8, 512);
  });
  scene.fog = new T.Fog(L.fog, 45, 108);
  sun.color.set(L.sun); hemi.color.set(L.hemi[0]); hemi.groundColor.set(L.hemi[1]);
  ground.material.color.set(L.ground); bed.material.color.set(L.bed);
  sideGroup.traverse(o => { if (o.isMesh) o.geometry.dispose(); });
  sideGroup.clear(); chunks = [];
  const variants = [0, 1, 2, 3].map(v => makeChunk(sceneName, v));
  for (let i = 0; i < NCHUNK; i++) { const c = variants[i % 4].clone(); chunks.push(c); sideGroup.add(c); }
}
function scrollWorld(dist) {
  const d = dist * ZS, span = CHUNK * NCHUNK;
  chunks.forEach((c, i) => { c.position.z = CHUNK - (((i * CHUNK - d) % span) + span) % span; });
  sleepers.position.z = d % 0.9;
  ground.material.map.offset.y = (d / 6) % 1;
  bed.material.map.offset.y = (d / 3) % 1;
}

/* ---------- obstacles, coins, pickups, gate ---------- */
const TRAIN_COLORS = ['#e8453c', '#2f7de0', '#f2a021', '#25a97a', '#8a56d6'];
const trainSide = color => texMat('t' + color, () => tex(512, 256, g => {
  g.fillStyle = color; g.fillRect(0, 0, 512, 256);
  g.fillStyle = 'rgba(255,255,255,.3)'; g.fillRect(0, 0, 512, 18);
  g.fillStyle = '#f7f3ea'; g.fillRect(0, 158, 512, 22);
  g.fillStyle = 'rgba(0,0,0,.28)'; g.fillRect(0, 222, 512, 34);
  for (const x of [20, 144, 268, 392]) {
    g.fillStyle = '#272d42'; g.fillRect(x, 46, 100, 90);
    g.fillStyle = '#79c4ee'; g.fillRect(x + 7, 53, 86, 76);
    g.fillStyle = 'rgba(255,255,255,.5)'; g.beginPath(); g.moveTo(x + 7, 53); g.lineTo(x + 52, 53); g.lineTo(x + 7, 112); g.fill();
  }
}), { roughness: 0.45, metalness: 0.15 });
const stripes = (a, c) => texMat('s' + a + c, () => tex(256, 64, g => {
  g.fillStyle = a; g.fillRect(0, 0, 256, 64); g.fillStyle = c;
  for (let x = -64; x < 256; x += 64) { g.beginPath(); g.moveTo(x, 64); g.lineTo(x + 32, 64); g.lineTo(x + 96, 0); g.lineTo(x + 64, 0); g.fill(); }
}), { roughness: 0.55 });

function makeTrain(color, len) {
  const b = builder(), L = len, mid = -L / 2, body = mat(color, { roughness: 0.4, metalness: 0.2 }), dark = mat('#2a2f42'), glass = mat('#1f3350', { roughness: 0.15, metalness: 0.6 });
  b.box(1.82, 2.2, L - 0.06, body, 0, 1.55, mid);
  for (const s of [-1, 1]) b.add(new T.PlaneGeometry(L - 0.2, 2.12), trainSide(color), s * 0.916, 1.55, mid, 0, s * Math.PI / 2);
  b.cyl(0.91, 0.91, L - 0.1, mat('#dfe4ee', { metalness: 0.3, roughness: 0.35 }), 0, 2.62, mid, Math.PI / 2, 0, 18);
  b.box(1.6, 0.35, L - 0.4, dark, 0, 0.42, mid);
  for (const z of [-0.8, -L + 0.8]) for (const s of [-1, 1]) for (const k of [-0.38, 0.38]) b.cyl(0.27, 0.27, 0.14, mat('#454b5e', { metalness: 0.7, roughness: 0.35 }), s * 0.74, 0.28, z + k, 0, Math.PI / 2);
  b.box(1.62, 0.98, 0.08, mat('#f7f3ea'), 0, 2.07, 0.0);
  for (const s of [-1, 1]) b.box(0.68, 0.76, 0.06, glass, s * 0.39, 2.09, 0.05);
  b.box(1.72, 0.46, 0.08, stripes('#ffd23f', '#262a3b'), 0, 0.84, 0.02);
  for (const s of [-1, 1]) { b.cyl(0.13, 0.13, 0.1, glow('#fff3bd'), s * 0.6, 1.33, 0.03, Math.PI / 2); b.cyl(0.17, 0.17, 0.06, dark, s * 0.6, 1.33, 0.01, Math.PI / 2); }
  b.box(0.8, 0.18, 0.06, glow('#ffb52e'), 0, 2.74, 0.02);
  b.box(0.3, 0.18, 0.3, dark, 0, 0.5, 0.12);
  const g = b.build();
  g.children.forEach(m => { m.scale.y = 0.94; });
  return g;
}
function makeBarrier() {
  const b = builder(), post = mat('#e8ecf4', { metalness: 0.3 });
  for (const s of [-1, 1]) { b.box(0.13, 0.82, 0.13, post, s * 0.82, 0.41, 0); b.box(0.2, 0.09, 0.62, mat('#39405a'), s * 0.82, 0.045, 0); b.ball(0.1, glow('#ff9d2e'), s * 0.82, 0.98, 0); }
  b.box(1.86, 0.34, 0.13, stripes('#f4f6fb', '#ee3b45'), 0, 0.68, 0.02);
  b.box(1.72, 0.14, 0.08, stripes('#f4f6fb', '#ee3b45'), 0, 0.31, 0.02);
  return b.build();
}
function makeOverhead() {
  const b = builder(), post = mat('#4b5575', { metalness: 0.5, roughness: 0.4 });
  for (const s of [-1, 1]) { b.box(0.14, 2.35, 0.14, post, s * 0.96, 1.17, 0); b.box(0.34, 0.1, 0.5, post, s * 0.96, 0.05, 0); b.ball(0.11, glow('#ff4757'), s * 0.96, 2.44, 0); }
  b.box(1.92, 0.78, 0.2, stripes('#ffd23f', '#262a3b'), 0, 1.7, 0);
  b.box(1.98, 0.1, 0.24, post, 0, 1.28, 0);
  b.box(1.98, 0.1, 0.24, post, 0, 2.12, 0);
  return b.build();
}
let coinGeo, coinMat, starGeo;
function makeCoin() {
  if (!coinGeo) {
    const b = builder(), gold = mat('#ffc21f', { metalness: 0.55, roughness: 0.25, emissive: '#7a4a00', emissiveIntensity: 0.6 });
    b.cyl(0.34, 0.34, 0.09, gold, 0, 0, 0, Math.PI / 2, 0, 24);
    coinGeo = b.build().children[0].geometry; coinMat = gold;
    starGeo = new T.CylinderGeometry(0.17, 0.17, 0.13, 5); starGeo.rotateX(Math.PI / 2);
  }
  const g = new T.Group();
  part(g, coinGeo, coinMat); part(g, starGeo, mat('#ffe680', { metalness: 0.4, roughness: 0.3, emissive: '#8a6400' }));
  return g;
}
function makePickup(type, color) {
  const g = new T.Group();
  const icon = tex(128, 128, c => orbPainter(c, 64, 64, 40, type));
  const sp = new T.Sprite(new T.SpriteMaterial({ map: icon, depthWrite: false })); sp.scale.set(1.35, 1.35, 1); sp.frustumCulled = false; g.add(sp);
  const ring = part(g, new T.TorusGeometry(0.66, 0.045, 8, 32), glow(color));
  g.userData = { ring, sp };
  return g;
}
const gateTex = new Map();
function gateFace(letter, color, crossed) {
  const key = letter + color + crossed;
  if (!gateTex.has(key)) gateTex.set(key, tex(256, 320, g => {
    const gr = g.createLinearGradient(0, 0, 0, 320); gr.addColorStop(0, color + 'ee'); gr.addColorStop(0.5, color + '66'); gr.addColorStop(1, color + 'bb');
    g.fillStyle = gr; g.fillRect(0, 0, 256, 320);
    g.strokeStyle = '#ffffff'; g.lineWidth = 12; g.strokeRect(8, 8, 240, 304);
    g.font = '400 170px "Lilita One", "Arial Black", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.lineJoin = 'round'; g.lineWidth = 22; g.strokeStyle = '#171a36'; g.strokeText(letter, 128, 170); g.fillStyle = '#ffffff'; g.fillText(letter, 128, 170);
    if (crossed) { g.strokeStyle = '#ff3d57'; g.lineWidth = 26; g.beginPath(); g.moveTo(40, 50); g.lineTo(216, 280); g.moveTo(216, 50); g.lineTo(40, 280); g.stroke(); }
  }));
  return gateTex.get(key);
}
const LCOL = ['#16cdb8', '#ffab1f', '#9166ff'], LET = ['A', 'B', 'C'];
function makeGate() {
  const g = new T.Group(), panels = [];
  for (let l = 0; l < 3; l++) {
    const m = new T.MeshBasicMaterial({ map: gateFace(LET[l], LCOL[l], false), transparent: true, depthWrite: false, side: T.DoubleSide, fog: false });
    const p = part(g, new T.PlaneGeometry(1.94, 2.5), m, (l - 1) * LX, 1.35, 0); p.castShadow = false; panels.push(p);
  }
  const b = builder();
  for (let i = 0; i < 4; i++) { b.cyl(0.1, 0.1, 3.3, mat('#f4f6ff', { metalness: 0.4 }), (i - 1.5) * LX, 1.65, 0); b.ball(0.16, glow('#ffd23f'), (i - 1.5) * LX, 3.38, 0); }
  const sign = texMat('gatesign', () => tex(1024, 96, c => {
    c.fillStyle = '#232a63'; c.fillRect(0, 0, 1024, 96); c.fillStyle = '#ffd23f'; c.font = '400 66px "Lilita One", "Arial Black", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('QUIZ  GATE', 512, 52);
  }), { emissive: '#222222' });
  b.box(LX * 3 + 0.3, 0.55, 0.2, sign, 0, 2.95, 0);
  g.add(b.build());
  g.userData = { panels };
  return g;
}

/* ---------- entity pooling ---------- */
function acquire(obj, key, make) {
  let e = live.get(obj);
  if (!e) {
    const pool = pools[key] || (pools[key] = []);
    const node = pool.pop() || make();
    node.visible = true; if (!node.parent) scene.add(node);
    e = { node, key, seen: true }; live.set(obj, e);
  }
  e.seen = true; return e.node;
}
function sweep() {
  for (const [obj, e] of live) {
    if (!e.seen) { e.node.visible = false; pools[e.key].push(e.node); live.delete(obj); } else e.seen = false;
  }
}
function clearEntities() { for (const e of live.values()) e.seen = false; sweep(); particles.forEach(p => { p.life = 0; p.mesh.visible = false; }); }

/* ---------- particles ---------- */
let sparkGeo;
function burst(lane, height, color, n) {
  if (!scene) return;
  if (!sparkGeo) sparkGeo = new T.BoxGeometry(0.1, 0.1, 0.1);
  for (let i = 0; i < n; i++) {
    let p = particles.find(q => q.life <= 0);
    if (!p) { if (particles.length >= 90) return; p = { mesh: new T.Mesh(sparkGeo), v: v3(), life: 0 }; p.mesh.frustumCulled = false; scene.add(p.mesh); particles.push(p); }
    p.mesh.material = glow(color); p.mesh.visible = true; p.life = 0.35 + Math.random() * 0.35;
    p.mesh.position.set((lane - 1) * LX, height, 0);
    p.v.set((Math.random() - 0.5) * 5, Math.random() * 4 - 0.5, (Math.random() - 0.5) * 4);
  }
}
function stepParticles(dt) {
  for (const p of particles) {
    if (p.life <= 0) continue;
    p.life -= dt; p.v.y -= 9 * dt; p.mesh.position.addScaledVector(p.v, dt); p.mesh.rotation.x += dt * 9; p.mesh.rotation.y += dt * 7;
    if (p.life <= 0) p.mesh.visible = false;
  }
}

/* ---------- setup ---------- */
function init(cv, painter) {
  if (!T) return false;
  canvas = cv; orbPainter = painter;
  try { renderer = new T.WebGLRenderer({ canvas: cv, antialias: true, powerPreference: 'high-performance' }); }
  catch (e) { return false; }
  renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.08;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFShadowMap;
  scene = new T.Scene();
  camera = new T.PerspectiveCamera(60, 1, 0.1, 260);
  hemi = new T.HemisphereLight('#ffffff', '#886644', 1.5); scene.add(hemi);
  sun = new T.DirectionalLight('#ffffff', 2.4); sun.position.set(-8, 16, 7); sun.target.position.set(0, 0, -10);
  sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); sun.shadow.bias = -0.0006;
  Object.assign(sun.shadow.camera, { left: -14, right: 14, top: 24, bottom: -20, near: 1, far: 60 });
  scene.add(sun, sun.target);

  seed = 99;
  const flat = (w, len, map, y) => {
    const m = new T.Mesh(new T.PlaneGeometry(w, len, 4, 160), new T.MeshStandardMaterial({ map, roughness: 0.95 }));
    m.rotation.x = -Math.PI / 2; m.position.set(0, y, -len / 2 + 30); m.receiveShadow = true; m.frustumCulled = false; scene.add(m); return m;
  };
  ground = flat(120, 180, tex(128, 128, (g, w, h) => speckle(g, w, h, '#e6e6e6', ['#d2d2d2', '#f6f6f6', '#c8c8c8'], 500, 4), 20, 30), -0.06);
  bed = flat(8.4, 180, tex(256, 256, (g, w, h) => speckle(g, w, h, '#cfcfcf', ['#8f8f8f', '#a9a9a9', '#f2f2f2', '#b9b9b9'], 2600, 5), 3, 60), 0);
  const count = 3 * 150;
  sleepers = new T.InstancedMesh(new T.BoxGeometry(1.85, 0.07, 0.34), mat('#6a4a33', { roughness: 0.9 }), count);
  const dummy = new T.Object3D(); let n = 0;
  for (let lane = -1; lane <= 1; lane++) for (let i = 0; i < 150; i++) { dummy.position.set(lane * LX, 0.035, 12 - i * 0.9); dummy.updateMatrix(); sleepers.setMatrixAt(n++, dummy.matrix); }
  sleepers.receiveShadow = true; sleepers.frustumCulled = false; scene.add(sleepers);
  const rb = builder(), steel = mat('#c9d1de', { metalness: 0.65, roughness: 0.28 });
  for (let lane = -1; lane <= 1; lane++) for (const s of [-0.6, 0.6]) rb.box(0.09, 0.12, 140, steel, lane * LX + s, 0.12, -55, 0, 0, 140);
  rails = rb.build(false); scene.add(rails);
  sideGroup = new T.Group(); scene.add(sideGroup);

  magnetRing = new T.Mesh(new T.TorusGeometry(1.05, 0.04, 8, 40), glow('#ff5d73')); magnetRing.rotation.x = Math.PI / 2;
  shieldBall = new T.Mesh(sphere(1.12), new T.MeshStandardMaterial({ color: '#49f0dc', emissive: '#1a8f86', transparent: true, opacity: 0.24, depthWrite: false, roughness: 0.15 }));
  shieldBall.scale.set(0.85, 1.1, 0.85);
  blob = new T.Mesh(new T.CircleGeometry(0.46, 24), new T.MeshBasicMaterial({ color: '#000000', transparent: true, opacity: 0.28, depthWrite: false }));
  blob.rotation.x = -Math.PI / 2;
  scene.add(magnetRing, shieldBall, blob);
  setMap(0, 'city');
  resize();
  return true;
}
function resize() {
  if (!renderer) return;
  W = canvas.clientWidth || window.innerWidth; H = canvas.clientHeight || window.innerHeight;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(W, H, false);
  camera.aspect = W / H;
}
function setRunner(ch) {
  if (runnerId === ch.id) return;
  if (runner) { scene.remove(runner); runner.traverse(o => { if (o.isMesh) o.geometry.dispose(); }); }
  runner = makeRunner(ch); runnerId = ch.id; scene.add(runner);
}
function startRun(ch, mapIndex, sceneName) { if (!renderer) return; clearEntities(); setRunner(ch); setMap(mapIndex, sceneName); }

/* ---------- frames ---------- */
function lobby(t, ch, dt, reduced) {
  if (!renderer) return;
  clearEntities(); setRunner(ch);
  scrollWorld(0);
  const time = reduced ? 0 : t;
  runner.position.set(0, 0.04, 0); runner.rotation.set(0, Math.PI + (reduced ? 0 : Math.sin(t * 0.5) * 0.28), 0); runner.visible = true;
  pose(runner, 'idle', time);
  blob.position.set(0, 0.2, 0); blob.scale.setScalar(1);
  magnetRing.visible = shieldBall.visible = false;
  // Keep the runner in the free space above the menu controls on any screen shape.
  const tall = H > 640;
  camera.fov = 44; camera.position.set(0, 2.3, tall ? 9.2 : 8.4); camera.lookAt(0, tall ? 0.05 : 0.35, 0); camera.updateProjectionMatrix();
  renderer.render(scene, camera);
}
function render(G, dt, opt) {
  if (!renderer) return;
  const p = G.p, t = G.t, x = (p.x - 1) * LX, playing = G.state === 'play', step = playing ? dt : 0;
  scrollWorld(G.dist);

  const y = p.jy * JY, mode = p.slide > 0 && p.jy < 1 ? 'slide' : p.jy > 6 ? 'jump' : 'run';
  runner.position.set(x, y + 0.04, 0);
  runner.rotation.set(0, (p.x - p.lane) * 0.45, (p.x - p.lane) * 0.16);
  pose(runner, mode, t);
  runner.visible = !(p.inv > 0 && Math.floor(t * 14) % 2 === 0);
  blob.position.set(x, 0.2, 0); blob.scale.setScalar(Math.max(0.45, 1 - y * 0.3));
  magnetRing.visible = G.pu.magnet > 0; magnetRing.position.set(x, y + 0.9 + Math.sin(t * 6) * 0.18, 0); magnetRing.scale.setScalar(1 + Math.sin(t * 8) * 0.06);
  shieldBall.visible = G.shield > 0; shieldBall.position.set(x, y + (mode === 'slide' ? 0.55 : 0.98), 0);

  for (const o of G.obs) {
    let node;
    if (o.t === 'block') { const color = TRAIN_COLORS[o.hue % TRAIN_COLORS.length]; node = acquire(o, 'train' + color, () => makeTrain(color, o.len * ZS)); }
    else if (o.t === 'barrier') node = acquire(o, 'barrier', makeBarrier);
    else node = acquire(o, 'overhead', makeOverhead);
    node.position.set((o.lane - 1) * LX, 0.06, -o.z * ZS);
  }
  for (const c of G.cn) {
    const node = acquire(c, 'coin', makeCoin);
    node.position.set((c.lane - 1) * LX, 0.85, -c.z * ZS); node.rotation.y = t * 4 + c.z * 0.25;
  }
  for (const k of G.pk) {
    const node = acquire(k, 'pu' + k.type, () => makePickup(k.type, opt.PU[k.type].color));
    node.position.set((k.lane - 1) * LX, 1.15 + Math.sin(t * 4 + k.z * 0.2) * 0.14, -k.z * ZS);
    node.userData.ring.rotation.set(t * 2, t * 1.4, 0);
  }
  if (G.gate) {
    const gt = G.gate, node = acquire(gt, 'gate', makeGate);
    node.position.set(0, 0.06, -gt.z * ZS);
    node.userData.panels.forEach((panel, l) => {
      const out = gt.out.includes(l), right = gt.done && l === gt.correct;
      panel.material.map = gateFace(LET[l], right ? '#2fd36b' : LCOL[l], out && !right);
      let a = out ? 0.45 : Math.round(p.x) === l ? 1 : 0.7;
      if (gt.done) a = right ? 1 : 0.25;
      panel.material.opacity = a * (gt.z < 0 ? 0.35 : 1);
    });
  }
  sweep();
  stepParticles(step);

  const motion = playing && !opt.reduced, shake = opt.reduced || !opt.shake ? 0 : G.shake;
  camera.fov = Math.max(58, Math.min(74, 2 * Math.atan(0.34 / camera.aspect) * 180 / Math.PI));
  camera.position.set(
    x * 0.62 + (Math.random() - 0.5) * shake * 0.03,
    4.5 + y * 0.35 + (motion ? Math.sin(t * 13) * 0.025 : 0) + (Math.random() - 0.5) * shake * 0.03,
    6.3);
  camera.lookAt(x * 0.45, 1.9 + y * 0.2, -6);
  camera.updateProjectionMatrix();
  renderer.render(scene, camera);
}
// Screen position (CSS pixels) of a point in a lane, for 2D text popups.
function project(lane, height) {
  if (!camera) return { x: 0, y: 0 };
  const v = new T.Vector3((lane - 1) * LX, height, 0).project(camera);
  return { x: (v.x + 1) / 2 * W, y: (1 - v.y) / 2 * H };
}

/* ---------- shop portraits ---------- */
const shots = {};
let shotKit = null;
function portrait(ch) {
  if (!renderer) return '';
  if (shots[ch.id]) return shots[ch.id];
  if (!shotKit) {
    const c = document.createElement('canvas'); c.width = 260; c.height = 300;
    const r = new T.WebGLRenderer({ canvas: c, antialias: true, alpha: true, preserveDrawingBuffer: true });
    r.toneMapping = T.ACESFilmicToneMapping;
    const s = new T.Scene(), cam = new T.PerspectiveCamera(32, 260 / 300, 0.1, 50), key = new T.DirectionalLight('#fff4e0', 2.4);
    key.position.set(-3, 5, 6); s.add(new T.HemisphereLight('#ffffff', '#665577', 1.8), key);
    cam.position.set(0, 1.35, 4.6); cam.lookAt(0, 1.08, 0);
    shotKit = { c, r, s, cam };
  }
  const model = makeRunner(ch); model.rotation.y = Math.PI - 0.35; pose(model, 'idle', 0.6);
  shotKit.s.add(model); shotKit.r.render(shotKit.s, shotKit.cam);
  shots[ch.id] = shotKit.c.toDataURL();
  shotKit.s.remove(model);
  return shots[ch.id];
}

return { init, resize, startRun, lobby, render, project, burst, portrait };
})();
