// A MacBook and an iPhone, modelled in three.js, for the project viewer (ImageLightbox.vue).
// The shot goes on the screen: on the laptop as a window on a desktop (menu bar), on the phone full screen.
// Videos are drawn onto the screen every frame. Both devices float, turned a little, and lean towards the pointer.
//
// Sizes are in cm, close to a 14" MacBook Pro and a 6.1" iPhone.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { stickerSheet, themeColors, CR } from './deviceStickers';
import { swapEffect, SWAP_MS } from './screenSwap';
import { artFrame, artAspect } from './artFrames';

const MAC = { W: 31.26, D: 22.12, T: 1.02, LH: 20.9, SW: 30.52, SH: 19.82, CHIN: 0.66 }; // thin bezels: 0.37 at the sides and top
const PHONE = { w: 7.19, h: 15.0, d: 0.875, r: 1.2, inset: 0.24 }; // iPhone 18 Pro: 150.0 x 71.9 x 8.75 mm
const PH_SW = PHONE.w - PHONE.inset * 2;
const PH_SH = PHONE.h - PHONE.inset * 2;
/** width / height of the frame each device is drawn in (the canvas) */
export const FRAME_ASPECT = { mac: 1.45, phone: 0.6 };
/** the canvas is this much bigger than the frame (and overflows it), so a device turned round is never cut off */
export const OVERDRAW = 1.6;
/** width / height of the frame for a device; designed art gets a frame shaped to it (`a`: its width / height) */
export const frameAspect = (kind, a = 1) => (kind === 'art' ? artAspect(a) * 1.06 + 0.2 : FRAME_ASPECT[kind]); // art: room for its ornaments

// rounded rectangle; `rb` rounds the bottom corners differently (0.001 for nearly square)
function roundRect(w, h, r, cx = 0, cy = 0, rb = r) {
  const s = new THREE.Shape();
  const x = cx - w / 2, y = cy - h / 2;
  r = Math.max(r, 0.001);
  rb = Math.max(rb, 0.001);
  s.moveTo(x + rb, y);
  s.lineTo(x + w - rb, y);
  s.absarc(x + w - rb, y + rb, rb, -Math.PI / 2, 0);
  s.lineTo(x + w, y + h - r);
  s.absarc(x + w - r, y + h - r, r, 0, Math.PI / 2);
  s.lineTo(x + r, y + h);
  s.absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI);
  s.lineTo(x, y + rb);
  s.absarc(x + rb, y + rb, rb, Math.PI, Math.PI * 1.5);
  return s;
}

// a flat rounded rectangle whose UVs run 0..1 across it (for the screens)
function panel(w, h, r, rb = r) {
  const g = new THREE.ShapeGeometry(roundRect(w, h, r, 0, 0, rb), 12);
  const p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / w + 0.5, p.getY(i) / h + 0.5);
  uv.needsUpdate = true;
  return g;
}

function blobTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const x = c.getContext('2d');
  const g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(0,0,0,0.55)');
  g.addColorStop(0.55, 'rgba(0,0,0,0.25)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  x.fillStyle = g;
  x.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

function materials() {
  return {
    alu: new THREE.MeshPhysicalMaterial({ color: 0xb3b7bd, metalness: 1, roughness: 0.26, clearcoat: 0.35, clearcoatRoughness: 0.35 }),
    well: new THREE.MeshStandardMaterial({ color: 0x050506, metalness: 0, roughness: 0.85, envMapIntensity: 0.1 }),
    pad: new THREE.MeshPhysicalMaterial({ color: 0xc2c5cb, metalness: 1, roughness: 0.2, clearcoat: 0.6, clearcoatRoughness: 0.2 }),
    key: new THREE.MeshStandardMaterial({ color: 0x0a0a0c, metalness: 0, roughness: 0.7, envMapIntensity: 0.1 }),
    hinge: new THREE.MeshStandardMaterial({ color: 0x55585e, metalness: 0.9, roughness: 0.4 }),
    glass: new THREE.MeshPhysicalMaterial({ color: 0x040405, metalness: 0, roughness: 0.1, clearcoat: 1, clearcoatRoughness: 0.04 }),
    // the phone in Glacier: pale blue-grey aluminium, a frosted glass panel on the back
    phone: new THREE.MeshPhysicalMaterial({ color: 0xc3ccd6, metalness: 1, roughness: 0.32, clearcoat: 0.3, clearcoatRoughness: 0.35 }),
    backGlass: new THREE.MeshPhysicalMaterial({ color: 0xd3dbe3, metalness: 0.2, roughness: 0.5, clearcoat: 0.6, clearcoatRoughness: 0.25 }),
    lens: new THREE.MeshStandardMaterial({ color: 0x14203a, metalness: 0.6, roughness: 0.15 }),
    glint: new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.55 }),
    flash: new THREE.MeshStandardMaterial({ color: 0xf3ead2, emissive: 0x6b6250, roughness: 0.4 }),
    port: new THREE.MeshStandardMaterial({ color: 0x0c0c0e, roughness: 0.6 }),
    feet: new THREE.MeshStandardMaterial({ color: 0x1a1a1c, roughness: 0.9 }),
  };
}

// the keyboard of a 14" MacBook Pro: rows of [width in key units, legend]. Every row is 14.5 units.
// legend: c = one centred letter, t/b = shifted symbol over the key's own, bl/br = word in a bottom corner,
// tl/tr = modifier symbol in a top corner (with b, its name), fn = function key icon + name
const FN_ICONS = ['☼', '☀', '▤', '⌕', '◉', '☾', '◀◀', '▶‖', '▶▶', '◁', '◁)', '◁))'];
const KEYS = [
  [[1.5, { bl: 'esc' }], ...FN_ICONS.map((ic, i) => [1, { ic, fn: `F${i + 1}` }]), [1, { touch: true }]],
  [[1, { t: '~', b: '`' }], ...'1!2@3#4$5%6^7&8*9(0)'.match(/../g).map((p) => [1, { t: p[1], b: p[0] }]),
    [1, { t: '_', b: '-' }], [1, { t: '+', b: '=' }], [1.5, { br: 'delete' }]],
  [[1.5, { bl: 'tab' }], ...'QWERTYUIOP'.split('').map((c) => [1, { c }]), [1, { t: '{', b: '[' }], [1, { t: '}', b: ']' }], [1, { t: '|', b: '\\' }]],
  [[1.8, { bl: 'caps lock' }], ...'ASDFGHJKL'.split('').map((c) => [1, { c }]), [1, { t: ':', b: ';' }], [1, { t: '"', b: "'" }], [1.7, { br: 'return' }]],
  [[2.3, { bl: 'shift' }], ...'ZXCVBNM'.split('').map((c) => [1, { c }]), [1, { t: '<', b: ',' }], [1, { t: '>', b: '.' }], [1, { t: '?', b: '/' }], [2.2, { br: 'shift' }]],
  [[1, { tr: 'fn', globe: true }], [1, { tr: '⌃', b: 'control' }], [1, { tr: '⌥', b: 'option' }], [1.25, { tr: '⌘', b: 'command' }],
    [5, {}], [1.25, { tl: '⌘', b: 'command' }], [1, { tl: '⌥', b: 'option' }], [3, { arrows: true }]],
];
const U = 1.88, GAP = 0.2, FN_PITCH = U, PAD = 0.2; // the function row is full height, as on every MacBook Pro since 2021
const KB_W = 14.5 * U + PAD * 2 - GAP, KB_D = FN_PITCH + 5 * U + PAD * 2 - GAP;

// every key cap: centre (x, z from the top-left of the keyboard well), size and legend
function keyCaps() {
  const caps = [];
  let z = PAD;
  KEYS.forEach((row, r) => {
    const pitch = r === 0 ? FN_PITCH : U, d = pitch - GAP;
    let x = PAD;
    for (const [w, lg] of row) {
      if (lg.arrows) {
        const hd = (d - 0.08) / 2;
        caps.push({ x: x + U / 2 - GAP / 2, z: z + d - hd / 2, w: U - GAP, d: hd, lg: { c: '◀', small: true } });
        caps.push({ x: x + U * 1.5 - GAP / 2, z: z + hd / 2, w: U - GAP, d: hd, lg: { c: '▲', small: true } });
        caps.push({ x: x + U * 1.5 - GAP / 2, z: z + d - hd / 2, w: U - GAP, d: hd, lg: { c: '▼', small: true } });
        caps.push({ x: x + U * 2.5 - GAP / 2, z: z + d - hd / 2, w: U - GAP, d: hd, lg: { c: '▶', small: true } });
      } else {
        caps.push({ x: x + (w * U - GAP) / 2, z: z + d / 2, w: w * U - GAP, d, lg });
      }
      x += w * U;
    }
    z += pitch;
  });
  return caps;
}

// the legends, white on transparent, drawn to lie on the key tops
function legendTexture(caps) {
  const k = 80; // px per cm
  const c = document.createElement('canvas');
  c.width = Math.round(KB_W * k);
  c.height = Math.round(KB_D * k);
  const x = c.getContext('2d');
  x.fillStyle = '#fff';
  x.strokeStyle = '#fff';
  const font = (px, wt = 500) => `${wt} ${px}px -apple-system, "SF Pro Text", "Helvetica Neue", Arial, sans-serif`;
  for (const { x: cx0, z: cz0, w, d, lg } of caps) {
    const cx = cx0 * k, cy = cz0 * k, hw = (w * k) / 2, hd = (d * k) / 2, m = 0.17 * k;
    x.textBaseline = 'middle';
    if (lg.c) {
      x.textAlign = 'center';
      x.font = font(lg.small ? 17 : 30);
      x.fillText(lg.c, cx, cy + 1);
    }
    if (lg.t) {
      x.textAlign = 'center';
      x.font = font(22);
      x.fillText(lg.t, cx, cy - hd * 0.38);
      x.fillText(lg.b, cx, cy + hd * 0.38);
    } else if (lg.b) {
      x.textAlign = 'center';
      x.font = font(15);
      x.fillText(lg.b, cx, cy + hd - m);
    }
    x.font = font(16);
    if (lg.bl) { x.textAlign = 'left'; x.fillText(lg.bl, cx - hw + m, cy + hd - m); }
    if (lg.br) { x.textAlign = 'right'; x.fillText(lg.br, cx + hw - m, cy + hd - m); }
    x.font = font(19);
    if (lg.tr) { x.textAlign = 'right'; x.fillText(lg.tr, cx + hw - m, cy - hd + m + 2); }
    if (lg.tl) { x.textAlign = 'left'; x.fillText(lg.tl, cx - hw + m, cy - hd + m + 2); }
    if (lg.fn) {
      x.textAlign = 'center';
      x.font = font(15);
      x.fillText(lg.ic, cx, cy - hd * 0.35);
      x.font = font(11);
      x.fillText(lg.fn, cx, cy + hd * 0.45);
    }
    if (lg.globe) {
      const gx = cx - hw + m + 9, gy = cy + hd - m - 7, r = 8;
      x.lineWidth = 1.4;
      x.beginPath(); x.arc(gx, gy, r, 0, Math.PI * 2); x.stroke();
      x.beginPath(); x.ellipse(gx, gy, r * 0.45, r, 0, 0, Math.PI * 2); x.stroke();
      x.beginPath(); x.moveTo(gx - r, gy); x.lineTo(gx + r, gy); x.stroke();
    }
    if (lg.touch) {
      x.lineWidth = 2;
      x.globalAlpha = 0.35;
      x.beginPath(); x.arc(cx, cy, Math.min(hw, hd) - 0.12 * k, 0, Math.PI * 2); x.stroke();
      x.globalAlpha = 1;
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

// speaker grille: rows of tiny holes
function grilleTexture() {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 512;
  const x = c.getContext('2d');
  x.fillStyle = '#000';
  for (let j = 4; j < 512; j += 8) for (let i = 4 + ((j / 8) % 2) * 4; i < 64; i += 8) { x.beginPath(); x.arc(i, j, 1.9, 0, Math.PI * 2); x.fill(); }
  return new THREE.CanvasTexture(c);
}

// a flat-sided slab with crisp edges: a rounded outline (corners rTop / rBot) pushed out by `depth`
function slab(w, h, rTop, rBot, depth, bevel = 0.045) {
  const g = new THREE.ExtrudeGeometry(roundRect(w - bevel * 2, h - bevel * 2, rTop - bevel, 0, 0, rBot - bevel), {
    depth: depth - bevel * 2, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 3, curveSegments: 20,
  });
  g.translate(0, 0, bevel);
  return g;
}

function laptop(m, screenMat, shadowTex, stickerMat) {
  const { W, D, T, LH, SW, SH, CHIN } = MAC;
  const g = new THREE.Group();

  // the base: flat sides, crisp top edge, round corners seen from above
  const baseGeo = slab(W, D, 1.0, 1.0, T);
  baseGeo.rotateX(-Math.PI / 2); // outline in x/z, thickness up
  const base = new THREE.Mesh(baseGeo, m.alu);
  g.add(base);
  // ports: MagSafe, two Thunderbolt and the headphone jack on the left; HDMI, Thunderbolt and SD on the right
  const port = (side, z, len, hgt, y = T * 0.5) => {
    const p = new THREE.Mesh(new RoundedBoxGeometry(0.04, hgt, len, 2, Math.min(hgt, len) * 0.45), m.port);
    p.position.set(side * (W / 2 + 0.003), y, z);
    g.add(p);
  };
  // all in the back half, as in Apple's side views: left MagSafe, Thunderbolt x2, audio; right HDMI, Thunderbolt, SD
  port(-1, -8.4, 1.6, 0.3);
  port(-1, -6.4, 0.86, 0.28);
  port(-1, -5.1, 0.86, 0.28);
  port(-1, -3.7, 0.36, 0.36);
  port(1, -8.4, 1.45, 0.36);
  port(1, -6.4, 0.86, 0.28);
  port(1, -4.0, 2.3, 0.12);
  // the scoop at the front edge, to open the lid
  const scoop = new THREE.Mesh(new THREE.ShapeGeometry(roundRect(6.2, 0.34, 0.17), 8), m.well);
  scoop.position.set(0, T - 0.2, D / 2 + 0.003);
  scoop.material = m.hinge;
  g.add(scoop);
  // feet
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const f = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 0.1, 28), m.feet);
    f.position.set(sx * (W / 2 - 2.0), -0.05, sz * (D / 2 - 2.0));
    g.add(f);
  }

  const top = T + 0.003;
  const wellZ = -D / 2 + 1.0 + KB_D / 2;
  const well = new THREE.Mesh(new THREE.ShapeGeometry(roundRect(KB_W, KB_D, 0.35), 8), m.well);
  well.rotation.x = -Math.PI / 2;
  well.position.set(0, top, wellZ);
  g.add(well);

  const caps = keyCaps();
  const keys = new THREE.InstancedMesh(new RoundedBoxGeometry(1, 0.12, 1, 2, 0.05), m.key, caps.length);
  const o = new THREE.Object3D();
  caps.forEach((cp, i) => {
    o.position.set(cp.x - KB_W / 2, top + 0.06, wellZ - KB_D / 2 + cp.z);
    o.scale.set(cp.w, 1, cp.d);
    o.updateMatrix();
    keys.setMatrixAt(i, o.matrix);
  });
  g.add(keys);
  const legends = new THREE.Mesh(new THREE.PlaneGeometry(KB_W, KB_D),
    new THREE.MeshBasicMaterial({ map: legendTexture(caps), color: 0xf2f2f4, transparent: true, depthWrite: false, toneMapped: false }));
  legends.rotation.x = -Math.PI / 2;
  legends.position.set(0, top + 0.135, wellZ);
  g.add(legends);

  // speaker grilles either side of the keyboard
  const gt = grilleTexture();
  for (const s of [-1, 1]) {
    const gr = new THREE.Mesh(new THREE.PlaneGeometry(0.95, KB_D - 0.2),
      new THREE.MeshBasicMaterial({ map: gt, transparent: true, opacity: 0.55, depthWrite: false }));
    gr.rotation.x = -Math.PI / 2;
    gr.position.set(s * (KB_W / 2 + 0.72), top + 0.012, wellZ);
    g.add(gr);
  }

  // trackpad, with the fine gap around it
  const padZ = wellZ + KB_D / 2 + 0.5 + 4.25;
  const rim = new THREE.Mesh(new THREE.ShapeGeometry(roundRect(15.06, 8.56, 0.58), 8), m.hinge);
  rim.rotation.x = -Math.PI / 2;
  rim.position.set(0, top, padZ);
  g.add(rim);
  const pad = new THREE.Mesh(new THREE.ShapeGeometry(roundRect(15, 8.5, 0.55), 8), m.pad);
  pad.rotation.x = -Math.PI / 2;
  pad.position.set(0, top + 0.015, padZ);
  g.add(pad);

  const hinge = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, W - 6, 24), m.hinge);
  hinge.rotation.z = Math.PI / 2;
  hinge.position.set(0, T - 0.3, -D / 2 + 0.12); // tucked in at the back, behind the lid
  g.add(hinge);

  // the lid, hinged at the back, turned just past upright: a thin slab, the screen almost to its edges
  const lid = new THREE.Group();
  lid.position.set(0, T + 0.02, -D / 2 + 0.45);
  lid.rotation.x = -0.2;
  const shellGeo = slab(W, LH, 0.95, 0.3, 0.48, 0.035);
  shellGeo.translate(0, LH / 2, -0.48);
  lid.add(new THREE.Mesh(shellGeo, m.alu));
  // stickers on the back of the lid
  const stk = new THREE.Mesh(new THREE.PlaneGeometry(W - 1.4, LH - 1.4), stickerMat);
  stk.rotation.y = Math.PI;
  stk.position.set(0, LH / 2, -0.485);
  lid.add(stk);
  const bezel = new THREE.Mesh(new THREE.ShapeGeometry(roundRect(W - 0.12, LH - 0.12, 0.9, 0, 0, 0.26), 12), m.glass);
  bezel.position.set(0, LH / 2, 0.01);
  lid.add(bezel);
  const screen = new THREE.Mesh(panel(SW, SH, 0.55, 0.08), screenMat);
  screen.position.set(0, CHIN + SH / 2, 0.03);
  lid.add(screen);
  // a video plays on its own small texture, laid over the window (cheaper than redrawing the whole desktop)
  const vid = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ toneMapped: false }));
  vid.position.z = 0.012;
  vid.visible = false;
  screen.add(vid);
  g.userData.vid = vid;
  // the notch, cut into the top of the screen, and its camera
  const notch = new THREE.Mesh(new THREE.ShapeGeometry(roundRect(2.6, 0.62, 0.0, 0, 0, 0.16), 6), m.glass);
  notch.position.set(0, CHIN + SH - 0.18, 0.05);
  lid.add(notch);
  const cam = new THREE.Mesh(new THREE.CircleGeometry(0.075, 20), m.lens);
  cam.position.set(0, CHIN + SH - 0.1, 0.06);
  lid.add(cam);
  g.add(lid);

  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(W * 1.55, D * 1.7),
    new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.set(0, -0.6, 0.5);
  shadow.userData.noFit = true;
  g.add(shadow);
  return g;
}

// iPhone 18 Pro (150.0 x 71.9 x 8.75 mm), modelled on Apple's own views: aluminium unibody with rounded sides; across
// the top of the back the camera plateau (two lenses stacked on the left, one between them to the right, flash and
// LiDAR at the far side), below it the Ceramic Shield panel with the mark (and the stickers); Action button and
// volume on the left, side button and Camera Control on the right, USB-C and speakers at the bottom
const PB = { plateau: 0.29, panelTop: 0.305 }; // fractions of the height, from the top
function phone(m, screenMat, stickerMat) {
  const { w, h, d, r, inset } = PHONE;
  const g = new THREE.Group();
  const b = 0.17;
  const bodyGeo = new THREE.ExtrudeGeometry(roundRect(w - b * 2, h - b * 2, r - b), {
    depth: d - b * 2, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelSegments: 6, curveSegments: 28,
  });
  bodyGeo.translate(0, 0, -(d - b * 2) / 2);
  g.add(new THREE.Mesh(bodyGeo, m.phone));

  // front: black glass, the screen inset by the bezel, the Dynamic Island
  const front = new THREE.Mesh(new THREE.ShapeGeometry(roundRect(w - 0.12, h - 0.12, r - 0.06), 20), m.glass);
  front.position.z = d / 2 + 0.01;
  g.add(front);
  const screen = new THREE.Mesh(panel(PH_SW, PH_SH, r - inset), screenMat);
  screen.position.z = d / 2 + 0.025;
  g.add(screen);
  g.userData.screen = screen;
  const island = new THREE.Mesh(new THREE.ShapeGeometry(roundRect(1.72, 0.54, 0.27), 12), m.glass);
  island.position.set(0, PH_SH / 2 - 0.58, d / 2 + 0.04);
  g.add(island);

  // back, in a group facing out of it (x as seen from behind; fractions measured off Apple's pictures)
  const back = new THREE.Group();
  back.rotation.y = Math.PI;
  back.position.z = -d / 2;
  g.add(back);
  const X = (f) => -w / 2 + f * w, Y = (f) => h / 2 - f * h;
  const pH = PB.plateau * h - 0.08;
  const plateau = new THREE.Mesh(slab(w - 0.16, pH, r - 0.08, 0.95, 0.1, 0.05), m.phone);
  plateau.position.y = h / 2 - 0.08 - pH / 2;
  back.add(plateau);
  const lensGeo = {
    ring: new THREE.CylinderGeometry(0.8, 0.83, 0.2, 48), glass: new THREE.CircleGeometry(0.62, 48),
    iris: new THREE.CircleGeometry(0.34, 40), pupil: new THREE.CircleGeometry(0.16, 32), glint: new THREE.CircleGeometry(0.1, 16),
  };
  // the three cameras in an even triangle on the plateau: two stacked on the outer side, the third between them further
  // in, every pair the same distance apart (S, centre to centre), the triangle centred on the plateau's height
  // the same margin above, below and beside the cluster as between the plateau's top and the body's
  const RING = 0.83, S = 1.92, cy = h / 2 - 0.08 - pH / 2, margin = (pH - S - RING * 2) / 2, x0 = -w / 2 + 0.08 + margin + RING;
  const LENSES = [[x0, cy + S / 2], [x0, cy - S / 2], [x0 + S * Math.sqrt(3) / 2, cy]];
  for (const [lx, ly] of LENSES) {
    const z = 0.1 + 0.2;
    const ring = new THREE.Mesh(lensGeo.ring, m.phone);
    ring.rotation.x = Math.PI / 2;
    ring.position.set(lx, ly, 0.1 + 0.1);
    back.add(ring);
    const parts = [[lensGeo.glass, m.glass, 0.002], [lensGeo.iris, m.lens, 0.004], [lensGeo.pupil, m.glass, 0.006]];
    for (const [geo, mat, dz] of parts) { const p = new THREE.Mesh(geo, mat); p.position.set(lx, ly, z + dz); back.add(p); }
    const glint = new THREE.Mesh(lensGeo.glint, m.glint);
    glint.position.set(lx - 0.2, ly + 0.2, z + 0.008);
    back.add(glint);
  }
  const flash = new THREE.Mesh(new THREE.CircleGeometry(0.29, 32), m.flash);
  // flash, mic and LiDAR in a column on the far side, level with the top camera, the middle and the bottom one
  flash.position.set(X(0.8), cy + S / 2, 0.102);
  const lidar = new THREE.Mesh(new THREE.CircleGeometry(0.27, 32), m.glass);
  lidar.position.set(X(0.8), cy - S / 2, 0.102);
  const mic = new THREE.Mesh(new THREE.CircleGeometry(0.05, 12), m.glass);
  mic.position.set(X(0.8), cy, 0.102);
  back.add(flash, lidar, mic);
  // Ceramic Shield panel, the mark and the stickers on it
  const gTop = Y(PB.panelTop), gBot = -h / 2 + 0.3, gH = gTop - gBot, gW = w * 0.9;
  const panelGlass = new THREE.Mesh(new THREE.ShapeGeometry(roundRect(gW, gH, 0.5, 0, 0, r - 0.35), 12), m.backGlass);
  panelGlass.position.set(0, (gTop + gBot) / 2, 0.003);
  back.add(panelGlass);
  const stickers = new THREE.Mesh(new THREE.PlaneGeometry(gW, gH), stickerMat);
  stickers.position.set(0, (gTop + gBot) / 2, 0.008);
  back.add(stickers);

  // buttons: Action and volume on the left, side button and Camera Control on the right (seen from the front)
  const btn = (x, y, len, mat = m.phone) => {
    const s = new THREE.Mesh(new RoundedBoxGeometry(0.14, len, 0.32, 2, 0.06), mat);
    s.position.set(x, y, 0);
    g.add(s);
  };
  btn(-w / 2 - 0.02, 4.25, 0.68);
  btn(-w / 2 - 0.02, 2.95, 1.2);
  btn(-w / 2 - 0.02, 1.5, 1.2);
  btn(w / 2 + 0.02, 3.1, 1.85);
  btn(w / 2 - 0.01, -2.3, 1.45, m.glass);
  // USB-C, speaker and mic holes along the bottom
  const port = new THREE.Mesh(new RoundedBoxGeometry(0.9, 0.04, 0.3, 2, 0.12), m.glass);
  port.position.set(0, -h / 2 - 0.001, 0);
  g.add(port);
  const hole = new THREE.CylinderGeometry(0.05, 0.05, 0.04, 10);
  for (const s of [-1, 1]) for (let i = 0; i < 6; i++) {
    const hm = new THREE.Mesh(hole, m.glass);
    hm.position.set(s * (0.9 + i * 0.21), -h / 2 - 0.001, 0);
    g.add(hm);
  }
  g.userData.panel = { w: gW, h: gH, logoY: (0.62 - PB.panelTop) * h / gH };
  return g;
}

/* ---------- the screen ---------- */
const lightUI = () => document.documentElement.dataset.theme === 'light';

function rr(x, X, Y, W, H, R) {
  x.beginPath();
  x.roundRect(X, Y, W, H, R);
}

// the desktop: wallpaper, menu bar and an empty window sized for a shot of aspect `a`; returns where the shot goes
function desktop(x, W, H, a, title) {
  const S = W / 1512; // one macOS point
  const light = lightUI();
  // wallpaper: the theme's own colours, in soft folds, blurred (drawn small, then scaled up)
  const th = themeColors();
  const sw = document.createElement('canvas');
  sw.width = 192;
  sw.height = Math.round(192 * (H / W));
  const q = sw.getContext('2d'), qw = sw.width, qh = sw.height;
  q.fillStyle = th.bg;
  q.fillRect(0, 0, qw, qh);
  const fold = (cx, cy, rx, ry, rot, col, a) => {
    q.save();
    q.globalAlpha = a;
    q.translate(cx * qw, cy * qh);
    q.rotate(rot);
    const g = q.createRadialGradient(0, 0, 0, 0, 0, rx * qw);
    g.addColorStop(0, col);
    g.addColorStop(1, 'transparent');
    q.scale(1, ry / rx);
    q.fillStyle = g;
    q.beginPath();
    q.arc(0, 0, rx * qw, 0, Math.PI * 2);
    q.fill();
    q.restore();
  };
  fold(0.15, 0.95, 0.75, 0.3, -0.35, th.accent, light ? 0.55 : 0.8);
  fold(0.85, 0.2, 0.55, 0.22, 0.5, th.accent2, light ? 0.45 : 0.6);
  fold(0.6, 0.7, 0.6, 0.16, -0.2, th.text, light ? 0.18 : 0.12);
  fold(0.35, 0.3, 0.45, 0.2, 0.3, th.accent3, light ? 0.35 : 0.45);
  x.imageSmoothingEnabled = true;
  x.imageSmoothingQuality = 'high';
  x.filter = 'blur(18px)';
  x.drawImage(sw, -40, -40, W + 80, H + 80);
  x.filter = 'none';

  // menu bar
  const mb = 34 * S;
  x.fillStyle = light ? 'rgba(255,255,255,0.55)' : 'rgba(10,10,14,0.45)';
  x.fillRect(0, 0, W, mb);
  x.fillStyle = light ? '#1d1d22' : 'rgba(255,255,255,0.92)';
  x.textBaseline = 'middle';
  x.font = `600 ${13.5 * S}px -apple-system, "SF Pro Text", "Helvetica Neue", Arial, sans-serif`;
  let tx = 20 * S;
  x.save();
  const ms = (15 * S) / 30; // the mark is 30 units tall in its 64 box
  x.translate(tx - 9 * ms, mb / 2 - 32 * ms);
  x.scale(ms, ms);
  x.strokeStyle = x.fillStyle;
  x.lineWidth = 7;
  x.lineCap = x.lineJoin = 'round';
  for (const p of CR) x.stroke(p);
  x.restore();
  tx += 44 * ms + 18 * S;
  x.fillText(title || 'Safari', tx, mb / 2);
  tx += x.measureText(title || 'Safari').width + 20 * S;
  x.font = `400 ${13.5 * S}px -apple-system, "SF Pro Text", "Helvetica Neue", Arial, sans-serif`;
  for (const t of ['File', 'Edit', 'View', 'Window', 'Help']) {
    x.fillText(t, tx, mb / 2);
    tx += x.measureText(t).width + 20 * S;
  }
  // right side, as on a real Mac: input source, Wi-Fi, battery, Control Centre, date and time (now)
  const fg = x.fillStyle, bgc = light ? '#e9ebf0' : '#1b1c22', cy = mb / 2;
  const now = new Date();
  const day = now.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' }).replace(',', '');
  const time = now.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }).replace(/\s/, '\u2009');
  x.textAlign = 'right';
  x.font = `500 ${13.5 * S}px -apple-system, "SF Pro Text", "Helvetica Neue", Arial, sans-serif`;
  let rx = W - 16 * S;
  x.fillText(time, rx, cy);
  rx -= x.measureText(time).width + 12 * S;
  x.fillText(day, rx, cy);
  rx -= x.measureText(day).width + 22 * S;
  x.textAlign = 'left';
  // Control Centre: two toggles
  x.lineWidth = 1.3 * S;
  x.strokeStyle = fg;
  const cc = rx - 15 * S;
  rr(x, cc, cy - 7 * S, 15 * S, 6 * S, 3 * S); x.fill();
  rr(x, cc + 0.65 * S, cy + 1.4 * S, 13.7 * S, 5 * S, 2.5 * S); x.stroke();
  x.fillStyle = bgc;
  x.beginPath(); x.arc(cc + 11.5 * S, cy - 4 * S, 1.9 * S, 0, Math.PI * 2); x.fill();
  x.fillStyle = fg;
  x.beginPath(); x.arc(cc + 3.6 * S, cy + 3.9 * S, 1.9 * S, 0, Math.PI * 2); x.fill();
  rx = cc - 24 * S;
  // battery with its charge written on it
  const bw = 26 * S, bh = 12.5 * S, bx = rx - bw, by = cy - bh / 2;
  rr(x, bx, by, bw, bh, 3.6 * S); x.fill();
  rr(x, bx + bw + 1.2 * S, cy - 2.4 * S, 1.8 * S, 4.8 * S, 1 * S);
  x.globalAlpha = 0.45; x.fill(); x.globalAlpha = 1;
  x.fillStyle = bgc;
  x.textAlign = 'center';
  x.font = `700 ${9.5 * S}px -apple-system, "SF Pro Text", "Helvetica Neue", Arial, sans-serif`;
  x.fillText('87', bx + bw / 2, cy + 0.5 * S);
  x.fillStyle = fg;
  rx = bx - 22 * S;
  // Wi-Fi: three arcs and a dot
  const fx = rx - 9 * S, fy = cy + 5.5 * S;
  x.lineCap = 'round';
  x.lineWidth = 2 * S;
  for (const r of [4.6, 8.6, 12.6]) {
    x.beginPath(); x.arc(fx, fy, r * S, -Math.PI * 0.76, -Math.PI * 0.24); x.stroke();
  }
  x.beginPath(); x.arc(fx, fy, 1.6 * S, 0, Math.PI * 2); x.fill();
  x.lineCap = 'butt';
  rx = fx - 9 * S - 22 * S;
  // input source: a letter on a light square
  const ix = rx - 17 * S;
  rr(x, ix, cy - 8 * S, 17 * S, 16 * S, 4 * S); x.fill();
  x.fillStyle = bgc;
  x.font = `700 ${11 * S}px -apple-system, "SF Pro Text", "Helvetica Neue", Arial, sans-serif`;
  x.fillText('A', ix + 8.5 * S, cy + 0.5 * S);
  x.textAlign = 'left';

  // the window, as big as fits under the menu bar
  const bar = 30 * S;
  const top = mb + 16 * S, bottom = H - 22 * S, side = 28 * S;
  const aw = W - side * 2, ah = bottom - top - bar;
  let cw = aw, ch = cw / a;
  if (ch > ah) { ch = ah; cw = ch * a; }
  const wx = (W - cw) / 2, wy = top + (ah - ch) / 2;
  const R = 11 * S;
  x.save();
  x.shadowColor = 'rgba(0,0,0,0.5)';
  x.shadowBlur = 45 * S;
  x.shadowOffsetY = 16 * S;
  rr(x, wx, wy, cw, ch + bar, R);
  x.fillStyle = light ? '#ececef' : '#1d1d21';
  x.fill();
  x.restore();
  const tb = x.createLinearGradient(0, wy, 0, wy + bar);
  tb.addColorStop(0, light ? '#f4f4f6' : '#38383e');
  tb.addColorStop(1, light ? '#e4e4e8' : '#2c2c31');
  x.save();
  rr(x, wx, wy, cw, ch + bar, R);
  x.clip();
  x.fillStyle = tb;
  x.fillRect(wx, wy, cw, bar);
  x.fillStyle = light ? 'rgba(0,0,0,0.12)' : 'rgba(0,0,0,0.6)';
  x.fillRect(wx, wy + bar - 1 * S, cw, 1 * S);
  x.restore();
  ['#ff5f57', '#febc2e', '#28c840'].forEach((c, i) => {
    x.beginPath();
    x.arc(wx + 18 * S + i * 20 * S, wy + bar / 2, 6 * S, 0, Math.PI * 2);
    x.fillStyle = c;
    x.fill();
  });
  x.fillStyle = light ? '#55555d' : '#b4b4bc';
  x.font = `600 ${12.5 * S}px -apple-system, "SF Pro Text", "Helvetica Neue", Arial, sans-serif`;
  x.textAlign = 'center';
  x.fillText(title || '', wx + cw / 2, wy + bar / 2);
  x.textAlign = 'left';
  // window outline
  rr(x, wx + 0.5, wy + 0.5, cw - 1, ch + bar - 1, R);
  x.strokeStyle = light ? 'rgba(0,0,0,0.15)' : 'rgba(255,255,255,0.14)';
  x.lineWidth = 1 * S;
  x.stroke();
  return { x: wx, y: wy + bar, w: cw, h: ch, r: R };
}

const WARM_MS = 800;

export function createDeviceStage(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.95;
  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const env = pmrem.fromScene(new RoomEnvironment(), 0.04);
  scene.environment = env.texture;
  const key = new THREE.DirectionalLight(0xffffff, 1.6);
  key.position.set(-30, 45, 25);
  scene.add(key);
  const rim = new THREE.DirectionalLight(0xbfd0ff, 1.1);
  rim.position.set(35, 10, -30);
  scene.add(rim);

  const camera = new THREE.PerspectiveCamera(24, 1, 0.5, 600);
  const m = materials();
  const shadowTex = blobTexture();

  // a screen texture per device, drawn from a 2D canvas
  const surf = {};
  const makeSurf = (kind, w, h) => {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
    surf[kind] = { c, x: c.getContext('2d'), tex, bg: document.createElement('canvas'), rect: null };
    return new THREE.MeshBasicMaterial({ map: tex, toneMapped: false });
  };
  const macMat = makeSurf('mac', 2048, Math.round(2048 / (MAC.SW / MAC.SH)));
  const phMat = makeSurf('phone', 1080, Math.round(1080 * (PH_SH / PH_SW)));
  if (import.meta.env.DEV) window.__deviceSurf = surf; // the screen canvases, for checking them

  const devices = {
    mac: { pose: new THREE.Group(), float: new THREE.Group(), turn: -0.3, tilt: 0, dir: new THREE.Vector3(0, 0.27, 1).normalize() },
    phone: { pose: new THREE.Group(), float: new THREE.Group(), turn: -0.32, tilt: -0.06, dir: new THREE.Vector3(0, 0.08, 1).normalize() },
    art: { pose: new THREE.Group(), float: new THREE.Group(), turn: -0.3, tilt: 0, dir: new THREE.Vector3(0, 0.1, 1).normalize() },
  };
  // the stickers, in the theme's colours
  // the phone's finish takes the theme's hue, muted like Apple's colours (dark mode a deep tone, light mode a pale one)
  const th = themeColors(), dim = document.documentElement.dataset.theme !== 'light';
  const hsl = new THREE.Color(th.accent).getHSL({});
  m.phone.color.setHSL(hsl.h, Math.min(hsl.s, 0.34), dim ? 0.24 : 0.66);
  m.backGlass.color.setHSL(hsl.h, Math.min(hsl.s, 0.3), dim ? 0.2 : 0.62);
  m.backGlass.roughness = 0.6;
  const { w: pw, h: ph } = PHONE, gH = ph * (1 - PB.panelTop) - 0.3;
  const OPTS = {
    mac: { aspect: (MAC.W - 1.4) / (MAC.LH - 1.4), logoY: 0.5, logoH: 2.6 / (MAC.LH - 1.4), logo: ['rgba(246,247,250,0.95)', 'rgba(140,145,152,0.9)'] },
    phone: { aspect: (pw * 0.9) / gH, logoY: ((0.62 - PB.panelTop) * ph) / gH, logoH: 1.3 / gH, logo: dim ? ['rgba(255,255,255,0.3)', 'rgba(255,255,255,0.12)'] : ['rgba(255,255,255,0.7)', 'rgba(0,0,0,0.1)'] },
  };
  const stickerMat = (kind) => {
    const t = new THREE.CanvasTexture(stickerSheet(kind, OPTS[kind]));
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = renderer.capabilities.getMaxAnisotropy();
    return new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: 0.38, metalness: 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
  };
  // each device is built the first time it is needed (a shot needs one, not all three)
  const stickers = {};
  const build = {
    mac: () => laptop(m, macMat, shadowTex, (stickers.mac = stickerMat('mac'))),
    phone: () => phone(m, phMat, (stickers.phone = stickerMat('phone'))),
    art: () => new THREE.Group(), // built for each piece of art (its shape and the theme's frame)
  };
  function ensure(k) {
    const d = devices[k];
    if (d.model) return d;
    d.model = build[k]();
    d.pose.add(d.model);
    d.pose.rotation.set(d.tilt, d.turn, 0);
    d.float.add(d.pose);
    d.float.visible = false;
    scene.add(d.float);
    // the float turns about the model's middle
    const c = new THREE.Box3().setFromObject(d.model).getCenter(new THREE.Vector3());
    d.model.position.sub(c);
    return d;
  }

  let vidTex = null, disposed = false;
  let kind = null, src = null, title = '', w = 1, h = 1, raf = 0, t0 = performance.now();
  const ptr = { x: 0, y: 0, tx: 0, ty: 0 };
  // drag to turn it round (and look at its back); it keeps spinning a little when let go; double-click: front again
  const spin = { yaw: 0, pitch: 0, v: 0, drag: null, movedAt: 0, home: false };
  if (import.meta.env.DEV) window.__deviceSpin = spin;
  const pad = canvas.parentElement; // the frame box takes the pointer; the canvas spills past it and ignores it
  pad.style.touchAction = 'none';
  pad.style.cursor = 'var(--cursor-grab, grab)';
  const onDown = (e) => {
    spin.drag = { x: e.clientX, y: e.clientY, moved: 0 };
    spin.home = false;
    spin.v = 0;
    pad.setPointerCapture?.(e.pointerId);
    pad.style.cursor = 'var(--cursor-grabbing, grabbing)';
  };
  const onMove = (e) => {
    const r = pad.getBoundingClientRect();
    if (!spin.drag) { ptr.tx = ((e.clientX - r.left) / r.width - 0.5) * 2; ptr.ty = ((e.clientY - r.top) / r.height - 0.5) * 2; return; }
    const dx = e.clientX - spin.drag.x, dy = e.clientY - spin.drag.y;
    spin.drag.x = e.clientX;
    spin.drag.y = e.clientY;
    spin.drag.moved += Math.abs(dx) + Math.abs(dy);
    const k = 5.5 / Math.max(300, r.width);
    spin.yaw += dx * k;
    spin.v = dx * k;
    spin.pitch = Math.max(-0.55, Math.min(0.8, spin.pitch + dy * k * 0.7));
  };
  const onUp = () => {
    if (spin.drag?.moved > 5) spin.movedAt = performance.now();
    spin.drag = null;
    pad.style.cursor = 'var(--cursor-grab, grab)';
  };
  const onLeave = () => { if (!spin.drag) { ptr.tx = 0; ptr.ty = 0; } };
  const onDbl = () => { spin.home = true; spin.v = 0; };
  pad.addEventListener('pointerdown', onDown);
  pad.addEventListener('pointermove', onMove);
  pad.addEventListener('pointerup', onUp);
  pad.addEventListener('pointercancel', onUp);
  pad.addEventListener('pointerleave', onLeave);
  pad.addEventListener('dblclick', onDbl);
  const still = (() => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch { return false; } })();

  // distance at which the device just fits the frame (8 corners of its box, binary search)
  function frameIt() {
    const d = devices[kind];
    if (!d?.model) return;
    camera.aspect = w / h;
    d.float.rotation.set(0, 0, 0);
    d.float.position.set(0, 0, 0);
    d.float.updateMatrixWorld(true);
    // points on the model itself (not its box, which is far bigger once it is turned)
    if (!d.pts) {
      d.pts = [];
      d.model.traverse((o) => {
        if (!o.isMesh || o.isInstancedMesh || o.userData.noFit) return;
        const p = o.geometry.attributes.position, step = Math.max(1, Math.floor(p.count / 400));
        for (let i = 0; i < p.count; i += step) d.pts.push(new THREE.Vector3().fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld));
      });
    }
    const pts = d.pts;
    const box = new THREE.Box3().setFromPoints(pts);
    const centre = box.getCenter(new THREE.Vector3());
    const v = new THREE.Vector3();
    const fits = (dist) => {
      camera.position.copy(centre).addScaledVector(d.dir, dist);
      camera.lookAt(centre);
      camera.updateMatrixWorld(true);
      camera.updateProjectionMatrix();
      return pts.every((p) => { v.copy(p).project(camera); return Math.abs(v.x) < 0.95 / OVERDRAW && Math.abs(v.y) < 0.93 / OVERDRAW; });
    };
    let lo = 5, hi = 400;
    for (let i = 0; i < 24; i++) { const mid = (lo + hi) / 2; if (fits(mid)) hi = mid; else lo = mid; }
    const reach = box.getSize(v).length() * 0.75 + 4; // turned any way, swaying, plus any orbiting bits
    camera.near = Math.max(0.5, hi - reach);
    camera.far = hi + reach;
    fits(hi);
  }

  // draw the shot (or the video's current frame) onto the screen
  function paint() {
    const s = surf[kind];
    if (!s || !src) return;
    const iw = src.videoWidth || src.naturalWidth, ih = src.videoHeight || src.naturalHeight;
    const video = src instanceof HTMLVideoElement;
    // a video is its own texture, except while a swap plays: then its frame is drawn here like a picture
    const ready = video ? !!swap && src.readyState >= 2 && iw : src.complete && iw;
    const { c, x } = s;
    if (kind === 'mac') {
      if (!s.rect || s.key !== `${iw}x${ih}|${title}|${lightUI()}`) {
        s.bg.width = c.width;
        s.bg.height = c.height;
        s.rect = desktop(s.bg.getContext('2d'), c.width, c.height, iw && ih ? iw / ih : 16 / 9, title);
        s.key = `${iw}x${ih}|${title}|${lightUI()}`;
      }
      x.drawImage(s.bg, 0, 0);
      if (ready) {
        const r = s.rect;
        x.save();
        x.beginPath();
        x.roundRect(r.x, r.y, r.w, r.h, [0, 0, r.r, r.r]);
        x.clip();
        x.imageSmoothingQuality = 'high';
        x.drawImage(src, r.x, r.y, r.w, r.h);
        x.restore();
      }
    } else {
      x.fillStyle = '#000';
      x.fillRect(0, 0, c.width, c.height);
      if (ready) {
        // cover the screen, keeping the top of the shot
        const sc = Math.max(c.width / iw, c.height / ih);
        x.imageSmoothingQuality = 'high';
        x.drawImage(src, (c.width - iw * sc) / 2, 0, iw * sc, ih * sc);
      }
    }
    if (swap) blend(s);
    s.tex.needsUpdate = true;
    placeVideo(iw, ih);
  }

  // ---- from one shot to the next on the same device: only the screen changes (screenSwap.js)
  let swap = null; // { t0, fx, accent, from: canvas of the old screen }
  const reduceMotion = (() => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch { return false; } })();
  const scratch = (s, k) => { const c = (s[k] ??= document.createElement('canvas')); if (c.width !== s.c.width || c.height !== s.c.height) { c.width = s.c.width; c.height = s.c.height; } return c; };
  // what the screen shows right now, the video frame included (it is drawn by its own texture, not on the canvas)
  function grab(s) {
    const from = scratch(s, 'from'), fx = from.getContext('2d');
    fx.drawImage(s.c, 0, 0);
    if (src instanceof HTMLVideoElement && src.readyState >= 2 && src.videoWidth) {
      const iw = src.videoWidth, ih = src.videoHeight;
      if (kind === 'mac' && s.rect) {
        const r = s.rect;
        fx.save(); fx.beginPath(); fx.roundRect(r.x, r.y, r.w, r.h, [0, 0, r.r, r.r]); fx.clip(); fx.drawImage(src, r.x, r.y, r.w, r.h); fx.restore();
      } else {
        const sc = Math.max(from.width / iw, from.height / ih);
        fx.drawImage(src, (from.width - iw * sc) / 2, 0, iw * sc, ih * sc);
      }
    }
    return from;
  }
  // the new screen has just been painted on s.c: mix the old one in
  function blend(s) {
    const p = Math.min(1, (performance.now() - swap.t0) / swap.ms);
    const to = scratch(s, 'to');
    to.getContext('2d').drawImage(s.c, 0, 0);
    const { x, c } = s;
    x.save();
    swap.fx(x, swap.from, to, c.width, c.height, p, swap.accent);
    x.restore();
    if (p >= 1) swap = null;
  }

  // the video's own texture: over the Mac's window, or as the phone's screen (cropped to fill it, top kept)
  function placeVideo(iw, ih) {
    const video = src instanceof HTMLVideoElement && !swap; // during a swap the canvas shows it (see paint)
    if (vidTex && vidTex.image !== src) { vidTex.dispose(); vidTex = null; }
    if (video && !vidTex) { vidTex = new THREE.VideoTexture(src); vidTex.colorSpace = THREE.SRGBColorSpace; }
    const ov = devices.mac.model?.userData.vid;
    if (ov) ov.visible = video && kind === 'mac';
    if (ov?.visible && surf.mac.rect) {
      const { c, rect: r } = surf.mac;
      ov.material.map = vidTex;
      ov.material.needsUpdate = true;
      ov.position.x = ((r.x + r.w / 2) / c.width - 0.5) * MAC.SW;
      ov.position.y = (0.5 - (r.y + r.h / 2) / c.height) * MAC.SH;
      ov.scale.set((r.w / c.width) * MAC.SW, (r.h / c.height) * MAC.SH, 1);
    }
    const scr = devices.phone.model?.userData.screen;
    if (!scr) return;
    if (video && kind === 'phone' && iw && ih) {
      const sa = PH_SW / PH_SH, va = iw / ih;
      vidTex.repeat.set(va > sa ? sa / va : 1, va > sa ? 1 : va / sa);
      vidTex.offset.set((1 - vidTex.repeat.x) / 2, 1 - vidTex.repeat.y);
      scr.material.map = vidTex;
    } else {
      scr.material.map = surf.phone.tex;
    }
    scr.material.needsUpdate = true;
  }

  // designed art: in a frame made of the theme's stuff, shaped to the picture
  function buildArt(img) {
    const d = devices.art, key = `${img.currentSrc || img.src}|${document.documentElement.dataset.look}`;
    if (d.key === key) return;
    d.key = key;
    d.model.userData.dispose?.();
    d.model.traverse((o) => {
      if (o.userData.shared) return; // the weather's sprites are shared with the section icons
      o.geometry?.dispose();
      for (const mt of [].concat(o.material || [])) { mt.map?.dispose(); mt.dispose(); }
    });
    d.pose.remove(d.model);
    const tex = new THREE.Texture(img);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
    tex.needsUpdate = true;
    d.model = artFrame(tex, (img.naturalWidth || 1) / (img.naturalHeight || 1), document.documentElement.dataset.look, themeColors(), title);
    d.pose.add(d.model);
    d.pose.updateMatrixWorld(true);
    const c = new THREE.Box3().setFromObject(d.model).getCenter(new THREE.Vector3());
    d.pose.worldToLocal(c);
    d.model.position.sub(c);
    d.pts = null;
    d.ran = false;
  }

  // compile the shaders off the main thread where the browser can, waiting at most WARM_MS: Chrome sometimes never
  // reports them done (compileAsync then hangs forever and the loader stays up), so past that the first render
  // finishes compiling them itself
  async function warm() {
    let mats;
    try { mats = renderer.compile(scene, camera); } catch { return; }
    const end = performance.now() + WARM_MS;
    while (mats.size && !disposed && performance.now() < end) {
      for (const mat of mats) if (renderer.properties.get(mat).currentProgram?.isReady?.() !== false) mats.delete(mat);
      if (mats.size) await new Promise((r) => setTimeout(r, 16));
    }
  }

  function loop(now) {
    raf = requestAnimationFrame(loop);
    const d = devices[kind];
    if (!d?.model) return;
    const t = (now - t0) / 1000;
    ptr.x += (ptr.tx - ptr.x) * 0.06;
    ptr.y += (ptr.ty - ptr.y) * 0.06;
    if (!spin.drag) {
      spin.yaw += spin.v;
      spin.v *= 0.95;
      if (spin.home) {
        // back to the front by the shorter way round
        const target = Math.round(spin.yaw / (Math.PI * 2)) * Math.PI * 2;
        spin.yaw += (target - spin.yaw) * 0.1;
        spin.pitch += (0 - spin.pitch) * 0.1;
        if (Math.abs(target - spin.yaw) < 0.001 && Math.abs(spin.pitch) < 0.001) { spin.home = false; spin.yaw = 0; }
      }
    }
    const lean = spin.drag ? 0 : 1, sway = still ? 0 : 1;
    d.float.rotation.set(
      spin.pitch + sway * Math.sin(t * 0.55) * 0.025 + lean * ptr.y * 0.08,
      spin.yaw + sway * Math.sin(t * 0.4) * 0.06 + lean * ptr.x * 0.14,
      sway * Math.sin(t * 0.5) * 0.008,
    );
    d.float.position.y = sway * Math.sin(t * 0.8) * (kind === 'mac' ? 0.35 : 0.18);
    if (kind === 'art' && (sway || !d.ran)) { d.model.userData.update?.(t); d.ran = true; } // its ornaments and orbiters
    if (swap) { paint(); if (!swap) paint(); } // the last step hands a video back to its own texture
    renderer.render(scene, camera);
  }

  return {
    /** show `el` (a loaded img or a video) on `which` device ('mac' | 'phone') */
    /** resolves once its first frame is drawn (shaders compiled off the main thread where the browser can) */
    async show(which, el, name = '', style = 'glass') {
      // the same Mac or iPhone, another shot: it stays where it is, turns back to the front, and its screen changes
      if (which === kind && which !== 'art' && devices[which].model && src && el !== src && surf[which]) {
        const s = surf[which];
        swap = { t0: performance.now(), ms: reduceMotion ? 220 : SWAP_MS, fx: swapEffect(reduceMotion ? 'glass' : style), accent: themeColors().accent, from: grab(s) };
        src = el;
        title = name;
        spin.home = true;
        spin.v = 0;
        paint();
        if (!raf) { t0 = performance.now(); raf = requestAnimationFrame(loop); }
        return;
      }
      if (el !== src) { spin.yaw = 0; spin.pitch = 0; spin.v = 0; spin.home = false; } // a new shot: from the front
      swap = null;
      kind = which;
      src = el;
      title = name;
      ensure(which);
      if (which === 'art') buildArt(el);
      for (const [k, d] of Object.entries(devices)) d.float.visible = k === which;
      frameIt();
      paint();
      await warm();
      if (disposed) return;
      renderer.render(scene, camera);
      if (!raf) { t0 = performance.now(); raf = requestAnimationFrame(loop); }
    },
    repaint: paint,
    resize(cw, ch) {
      w = Math.max(1, cw * OVERDRAW);
      h = Math.max(1, ch * OVERDRAW);
      // keep it under ~4 million pixels
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(4e6 / (w * h))));
      renderer.setSize(w, h, false);
      frameIt();
    },
    /** true just after a drag (so the click that ends it does not count as a click) */
    get dragged() { return performance.now() - spin.movedAt < 300; },
    stop() { cancelAnimationFrame(raf); raf = 0; },
    dispose() {
      disposed = true;
      cancelAnimationFrame(raf);
      raf = 0;
      devices.art.model?.userData.dispose?.();
      scene.traverse((o) => { o.geometry?.dispose(); });
      Object.values(m).forEach((x) => x.dispose());
      Object.values(surf).forEach((s) => s.tex.dispose());
      vidTex?.dispose();
      Object.values(stickers).forEach((s) => { s.map.dispose(); s.dispose(); });
      pad.removeEventListener('pointerdown', onDown);
      pad.removeEventListener('pointermove', onMove);
      pad.removeEventListener('pointerup', onUp);
      pad.removeEventListener('pointercancel', onUp);
      pad.removeEventListener('pointerleave', onLeave);
      pad.removeEventListener('dblclick', onDbl);
      macMat.dispose();
      phMat.dispose();
      shadowTex.dispose();
      env.dispose();
      pmrem.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}
