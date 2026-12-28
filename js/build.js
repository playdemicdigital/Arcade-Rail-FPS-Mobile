// Geometry batching and painted textures.
// Scenery and stand-in models are made of simple shapes merged into a few vertex-coloured meshes,
// so a whole stage costs a handful of draw calls.
import * as THREE from '../vendor/three.module.min.js';

const _m = new THREE.Matrix4(), _f = new THREE.Matrix4(), _v = new THREE.Vector3(), _q = new THREE.Quaternion();
const _e = new THREE.Euler(), _s = new THREE.Vector3(), _c = new THREE.Color();
const UNIT = {};

function unit(kind, seg) {
  const key = kind + (seg || '');
  if (UNIT[key]) return UNIT[key];
  let g;
  switch (kind) {
    case 'box': g = new THREE.BoxGeometry(1, 1, 1); break;
    case 'cyl': g = new THREE.CylinderGeometry(0.5, 0.5, 1, seg || 8); break;
    case 'cone': g = new THREE.CylinderGeometry(0, 0.5, 1, seg || 8); break;
    case 'taper': g = new THREE.CylinderGeometry(0.34, 0.5, 1, seg || 8); break;
    case 'flare': g = new THREE.CylinderGeometry(0.5, 0.34, 1, seg || 8); break;
    case 'ico': g = new THREE.IcosahedronGeometry(0.5, 0); break;
    case 'dod': g = new THREE.DodecahedronGeometry(0.5, 0); break;
    case 'sph': g = new THREE.SphereGeometry(0.5, seg || 8, 5); break;
    case 'plane': g = new THREE.PlaneGeometry(1, 1); break;
    default: throw new Error('unknown shape ' + kind);
  }
  if (g.index) g = g.toNonIndexed();
  UNIT[key] = g;
  return g;
}

export class Batch {
  constructor() { this.p = []; this.c = []; this.u = []; this.hasFrame = false; }

  // Following shapes are placed relative to this point and heading.
  frame(x, y, z, ry) { _f.makeRotationY(ry || 0).setPosition(x, y, z); this.hasFrame = true; return this; }
  noFrame() { this.hasFrame = false; return this; }

  // add(kind, sizeX, sizeY, sizeZ, x, y, z, colour, {ry, rx, rz, seg, tex, shade})
  add(kind, sx, sy, sz, x, y, z, color, o) {
    const g = unit(kind, o && o.seg);
    _e.set((o && o.rx) || 0, (o && o.ry) || 0, (o && o.rz) || 0, 'YXZ');
    _q.setFromEuler(_e);
    _m.compose(_v.set(x, y, z), _q, _s.set(sx, sy, sz));
    if (this.hasFrame) _m.premultiply(_f);
    _c.set(color);
    if (o && o.shade != null) _c.multiplyScalar(o.shade);
    const pos = g.attributes.position, uv = g.attributes.uv;
    const T = (o && o.tex) || 2;
    const isBox = kind === 'box';
    const p = this.p, c = this.c, u = this.u;
    for (let i = 0; i < pos.count; i++) {
      _v.fromBufferAttribute(pos, i).applyMatrix4(_m);
      p.push(_v.x, _v.y, _v.z);
      c.push(_c.r, _c.g, _c.b);
      let uu = uv ? uv.getX(i) : 0, vv = uv ? uv.getY(i) : 0;
      if (isBox) {            // keep the plank texture the same size on every face
        const f = (i / 6) | 0;
        if (f < 2) { uu *= sz / T; vv *= sy / T; } else if (f < 4) { uu *= sx / T; vv *= sz / T; } else { uu *= sx / T; vv *= sy / T; }
      } else if (kind !== 'plane') { uu *= Math.max(sx, sz) * 1.5 / T; vv *= sy / T; }
      u.push(uu, vv);
    }
    return this;
  }

  // A flat panel showing one cell of a texture atlas (shop signs).
  quad(w, h, x, y, z, ry, rect) {
    const g = unit('plane');
    _q.setFromEuler(_e.set(0, ry || 0, 0, 'YXZ'));
    _m.compose(_v.set(x, y, z), _q, _s.set(w, h, 1));
    if (this.hasFrame) _m.premultiply(_f);
    const pos = g.attributes.position, uv = g.attributes.uv;
    for (let i = 0; i < pos.count; i++) {
      _v.fromBufferAttribute(pos, i).applyMatrix4(_m);
      this.p.push(_v.x, _v.y, _v.z);
      this.c.push(1, 1, 1);
      this.u.push(rect[0] + uv.getX(i) * rect[2], rect[1] + uv.getY(i) * rect[3]);
    }
    return this;
  }

  get empty() { return this.p.length === 0; }

  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2));
    g.computeVertexNormals();
    g.computeBoundingSphere();
    return g;
  }

  mesh(material) {
    const m = new THREE.Mesh(this.geometry(), material);
    m.matrixAutoUpdate = false;
    m.updateMatrix();
    return m;
  }
}

// ---------- painted textures ----------
function canvasTex(w, h, draw, repeat) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; }
  return t;
}

let seed = 7;
const r01 = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

export const TEX = {};
export function makeTextures() {
  // Light planks. Multiplied by the vertex colour, so one texture serves every paint job.
  TEX.planks = canvasTex(256, 256, (g, w, h) => {
    for (let y = 0; y < h; y += 32) {
      const v = 205 + ((r01() * 50) | 0);
      g.fillStyle = `rgb(${v},${v},${v})`;
      g.fillRect(0, y, w, 32);
      g.fillStyle = 'rgba(0,0,0,0.07)';
      for (let i = 0; i < 26; i++) g.fillRect(r01() * w, y + 3 + r01() * 26, 20 + r01() * 70, 1);
      g.fillStyle = 'rgba(0,0,0,0.5)';
      g.fillRect(0, y, w, 2);
      const seam = r01() * w;
      g.fillRect(seam, y, 2, 32);
      g.fillStyle = 'rgba(0,0,0,0.55)';
      g.fillRect(seam + 6, y + 8, 3, 3); g.fillRect(seam + 6, y + 22, 3, 3);
    }
  }, true);

  // Dusty ground, tinted per stage.
  TEX.dirt = canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = '#d9d9d9'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 2600; i++) {
      const v = 150 + ((r01() * 105) | 0), s = 1 + r01() * 3;
      g.fillStyle = `rgba(${v},${v},${v},${0.25 + r01() * 0.4})`;
      g.fillRect(r01() * w, r01() * h, s * (1 + r01() * 3), s);
    }
    for (let i = 0; i < 70; i++) {
      const x = r01() * w, y = r01() * h, s = 2 + r01() * 5;
      g.fillStyle = 'rgba(70,70,70,0.5)'; g.beginPath(); g.ellipse(x, y + 1, s, s * 0.7, 0, 0, 7); g.fill();
      g.fillStyle = 'rgba(245,245,245,0.8)'; g.beginPath(); g.ellipse(x, y, s * 0.8, s * 0.5, 0, 0, 7); g.fill();
    }
    g.strokeStyle = 'rgba(90,90,90,0.35)'; g.lineWidth = 1.5;
    for (let i = 0; i < 16; i++) {
      let x = r01() * w, y = r01() * h;
      g.beginPath(); g.moveTo(x, y);
      for (let k = 0; k < 5; k++) { x += (r01() - 0.5) * 60; y += (r01() - 0.5) * 60; g.lineTo(x, y); }
      g.stroke();
    }
  }, true);

  const radial = (stops) => (g, w) => {
    const gr = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
    stops.forEach((s, i) => gr.addColorStop(s[0], s[1]));
    g.fillStyle = gr; g.fillRect(0, 0, w, w);
  };
  TEX.glow = canvasTex(64, 64, radial([[0, 'rgba(255,255,255,1)'], [0.25, 'rgba(255,255,255,0.75)'], [1, 'rgba(255,255,255,0)']]));
  TEX.shadow = canvasTex(64, 64, radial([[0, 'rgba(0,0,0,0.75)'], [0.6, 'rgba(0,0,0,0.45)'], [1, 'rgba(0,0,0,0)']]));
  TEX.puff = canvasTex(64, 64, (g, w) => {
    for (let i = 0; i < 9; i++) {
      const x = 32 + (r01() - 0.5) * 22, y = 32 + (r01() - 0.5) * 22, r = 12 + r01() * 9;
      const gr = g.createRadialGradient(x, y, 0, x, y, r);
      gr.addColorStop(0, 'rgba(255,255,255,0.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr; g.fillRect(0, 0, w, w);
    }
  });
  TEX.flash = canvasTex(64, 64, (g, w) => {
    g.translate(32, 32);
    for (let i = 0; i < 7; i++) {
      g.rotate((Math.PI * 2) / 7 + r01() * 0.3);
      const len = 16 + r01() * 15;
      const gr = g.createLinearGradient(0, 0, len, 0);
      gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr; g.beginPath(); g.moveTo(0, -5); g.lineTo(len, 0); g.lineTo(0, 5); g.fill();
    }
    const gr = g.createRadialGradient(0, 0, 0, 0, 0, 14);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(-32, -32, 64, 64);
  });

  // Office-block facade: 8 windows by 8 floors a tile, with a matching glow map for the windows that are lit.
  const lit = []; for (let i = 0; i < 64; i++) lit.push(r01() < 0.3 ? (r01() < 0.75 ? '#ffd9a0' : '#cfe6ff') : null);
  TEX.windows = canvasTex(256, 256, (g) => {
    g.fillStyle = '#c4c4c4'; g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 64; i++) {
      const x = (i % 8) * 32, y = ((i / 8) | 0) * 32;
      g.fillStyle = 'rgba(0,0,0,0.12)'; g.fillRect(x, y + 29, 32, 3);
      g.fillStyle = lit[i] ? '#6a6f78' : '#2c333d'; g.fillRect(x + 6, y + 6, 20, 19);
      g.fillStyle = 'rgba(255,255,255,0.12)'; g.fillRect(x + 6, y + 6, 20, 3);
    }
  }, true);
  TEX.windowsLit = canvasTex(256, 256, (g) => {
    g.fillStyle = '#000'; g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 64; i++) if (lit[i]) { g.fillStyle = lit[i]; g.fillRect((i % 8) * 32 + 6, ((i / 8) | 0) * 32 + 6, 20, 19); }
  }, true);

  // Shop signs: 2 columns by 4 rows.
  TEX.signNames = ['SALOON', 'BANK', 'OIL & PARTS', 'SHERIFF', 'GENERAL STORE', 'HOTEL', 'ASSAY OFFICE', 'BLACKSMITH'];
  TEX.signs = canvasTex(1024, 512, (g) => {
    TEX.signNames.forEach((name, i) => {
      const x = (i % 2) * 512, y = ((i / 2) | 0) * 128;
      g.fillStyle = ['#ead9b0', '#e3c98f', '#d9d2c0', '#efe2c4'][i % 4]; g.fillRect(x, y, 512, 128);
      g.strokeStyle = '#3a1d16'; g.lineWidth = 8; g.strokeRect(x + 8, y + 8, 496, 112);
      g.lineWidth = 2; g.strokeRect(x + 18, y + 18, 476, 92);
      g.fillStyle = i % 3 === 1 ? '#7a1f1a' : '#2a1512';
      let size = 70;
      g.font = `${size}px Rye, Georgia, serif`;
      while (g.measureText(name).width > 440 && size > 30) { size -= 4; g.font = `${size}px Rye, Georgia, serif`; }
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(name, x + 256, y + 68);
    });
  });
  TEX.signRect = (i) => [(i % 2) * 0.5, 1 - (((i / 2) | 0) + 1) * 0.25, 0.5, 0.25];
}
