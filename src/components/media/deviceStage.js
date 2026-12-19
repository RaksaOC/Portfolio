// A MacBook and an iPhone, modelled in three.js, for the project viewer (ImageLightbox.vue).
// The shot goes on the screen: on the laptop as a window on a desktop (menu bar, dock), on the phone full screen.
// Videos are drawn onto the screen every frame. Both devices float, turned a little, and lean towards the pointer.
//
// Sizes are in cm, close to a 14" MacBook Pro and a 6.1" iPhone.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

const MAC = { W: 31.3, D: 22.1, T: 1.15, LH: 20.9, SW: 29.6, SH: 19.25, CHIN: 1.2 };
const PHONE = { w: 7.1, h: 14.7, d: 0.82, r: 1.15, inset: 0.25 };
const PH_SW = PHONE.w - PHONE.inset * 2;
const PH_SH = PHONE.h - PHONE.inset * 2;
/** width / height of the frame each device is drawn in (the canvas) */
export const FRAME_ASPECT = { mac: 1.45, phone: 0.6 };

function roundRect(w, h, r, cx = 0, cy = 0) {
  const s = new THREE.Shape();
  const x = cx - w / 2, y = cy - h / 2;
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y);
  s.absarc(x + w - r, y + r, r, -Math.PI / 2, 0);
  s.lineTo(x + w, y + h - r);
  s.absarc(x + w - r, y + h - r, r, 0, Math.PI / 2);
  s.lineTo(x + r, y + h);
  s.absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI);
  s.lineTo(x, y + r);
  s.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5);
  return s;
}

// a flat rounded rectangle whose UVs run 0..1 across it (for the screens)
function panel(w, h, r) {
  const g = new THREE.ShapeGeometry(roundRect(w, h, r), 12);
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
    well: new THREE.MeshStandardMaterial({ color: 0x83878e, metalness: 1, roughness: 0.45 }),
    pad: new THREE.MeshPhysicalMaterial({ color: 0xc2c5cb, metalness: 1, roughness: 0.2, clearcoat: 0.6, clearcoatRoughness: 0.2 }),
    key: new THREE.MeshStandardMaterial({ color: 0x141518, metalness: 0.15, roughness: 0.6 }),
    hinge: new THREE.MeshStandardMaterial({ color: 0x2a2b2f, metalness: 0.8, roughness: 0.45 }),
    glass: new THREE.MeshPhysicalMaterial({ color: 0x040405, metalness: 0, roughness: 0.1, clearcoat: 1, clearcoatRoughness: 0.04 }),
    titanium: new THREE.MeshPhysicalMaterial({ color: 0x6d6e73, metalness: 1, roughness: 0.3, clearcoat: 0.4, clearcoatRoughness: 0.3 }),
    lens: new THREE.MeshStandardMaterial({ color: 0x1b2230, metalness: 0.5, roughness: 0.2 }),
  };
}

// the keyboard: rows of key widths (in key units), a short function row first
const ROWS = [
  [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1.4],
  [1.4, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
  [1.75, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1.65],
  [2.2, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 2.2],
  [1, 1, 1, 1.25, 4.9, 1.25, 1, 1, 1, 1],
];

function laptop(m, screenMat, shadowTex) {
  const { W, D, T, LH, SW, SH, CHIN } = MAC;
  const g = new THREE.Group();

  const base = new THREE.Mesh(new RoundedBoxGeometry(W, T, D, 5, 0.55), m.alu);
  base.position.y = T / 2;
  g.add(base);

  const top = T + 0.004;
  const well = new THREE.Mesh(new THREE.ShapeGeometry(roundRect(27.9, 12.2, 0.6), 8), m.well);
  well.rotation.x = -Math.PI / 2;
  well.position.set(0, top, -4.25);
  g.add(well);

  // keys
  const unit = 27 / 14.4, gap = 0.2;
  const fnDepth = 0.85, depth = 1.62;
  const count = ROWS.reduce((n, r) => n + r.length, 0) + 14;
  const keys = new THREE.InstancedMesh(new RoundedBoxGeometry(1, 0.14, 1, 2, 0.06), m.key, count);
  const o = new THREE.Object3D();
  let k = 0;
  const put = (x, z, w, d) => {
    o.position.set(x, top + 0.07, z);
    o.scale.set(w, 1, d);
    o.updateMatrix();
    keys.setMatrixAt(k++, o.matrix);
  };
  const x0 = -13.5;
  for (let i = 0; i < 14; i++) put(x0 + (i + 0.5) * (27 / 14), -9.55, 27 / 14 - gap, fnDepth);
  ROWS.forEach((row, r) => {
    let x = x0;
    const z = -8.05 + r * (depth + gap) + depth / 2;
    for (const w of row) {
      put(x + (w * unit) / 2, z, w * unit - gap, depth);
      x += w * unit;
    }
  });
  keys.count = k;
  g.add(keys);

  const pad = new THREE.Mesh(new THREE.ShapeGeometry(roundRect(13.6, 8.4, 0.55), 8), m.pad);
  pad.rotation.x = -Math.PI / 2;
  pad.position.set(0, top + 0.002, 6.35);
  g.add(pad);

  const hinge = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, W - 5, 24), m.hinge);
  hinge.rotation.z = Math.PI / 2;
  hinge.position.set(0, T + 0.05, -D / 2 + 0.45);
  g.add(hinge);

  // the lid, hinged at the back, turned just past upright
  const lid = new THREE.Group();
  lid.position.set(0, T + 0.05, -D / 2 + 0.45);
  lid.rotation.x = -0.2;
  const shell = new THREE.Mesh(new RoundedBoxGeometry(W, LH, 0.5, 4, 0.22), m.alu);
  shell.position.set(0, LH / 2, -0.25);
  lid.add(shell);
  const bezel = new THREE.Mesh(new THREE.ShapeGeometry(roundRect(W - 0.24, LH - 0.24, 0.7), 10), m.glass);
  bezel.position.set(0, LH / 2, 0.004);
  lid.add(bezel);
  const screen = new THREE.Mesh(panel(SW, SH, 0.45), screenMat);
  screen.position.set(0, CHIN + SH / 2, 0.008);
  lid.add(screen);
  // a video plays on its own small texture, laid over the window (cheaper than redrawing the whole desktop)
  const vid = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ toneMapped: false }));
  vid.position.z = 0.002;
  vid.visible = false;
  screen.add(vid);
  g.userData.vid = vid;
  // the notch and its camera
  const notch = new THREE.Mesh(new THREE.ShapeGeometry(roundRect(2.4, 0.9, 0.22), 6), m.glass);
  notch.position.set(0, CHIN + SH + 0.05, 0.012);
  lid.add(notch);
  const cam = new THREE.Mesh(new THREE.CircleGeometry(0.11, 20), m.lens);
  cam.position.set(0, CHIN + SH + 0.15, 0.016);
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

function phone(m, screenMat) {
  const { w, h, d, r } = PHONE;
  const g = new THREE.Group();
  const b = 0.16;
  const bodyGeo = new THREE.ExtrudeGeometry(roundRect(w - b * 2, h - b * 2, r - b), {
    depth: d - b * 2, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelSegments: 6, curveSegments: 24,
  });
  bodyGeo.translate(0, 0, -(d - b * 2) / 2);
  g.add(new THREE.Mesh(bodyGeo, m.titanium));
  const front = new THREE.Mesh(new THREE.ShapeGeometry(roundRect(w - 0.14, h - 0.14, r - 0.07), 16), m.glass);
  front.position.z = d / 2 + 0.002;
  g.add(front);
  const screen = new THREE.Mesh(panel(PH_SW, PH_SH, r - 0.27), screenMat);
  screen.position.z = d / 2 + 0.004;
  g.add(screen);
  g.userData.screen = screen;
  const island = new THREE.Mesh(new THREE.ShapeGeometry(roundRect(2.05, 0.62, 0.31), 10), m.glass);
  island.position.set(0, PH_SH / 2 - 0.62, d / 2 + 0.006);
  g.add(island);
  // buttons: action and volume on the left, power on the right
  const btn = (x, y, len) => {
    const s = new THREE.Mesh(new RoundedBoxGeometry(0.16, len, 0.34, 2, 0.06), m.titanium);
    s.position.set(x, y, 0);
    g.add(s);
  };
  btn(-w / 2 - 0.03, 3.4, 0.7);
  btn(-w / 2 - 0.03, 2.2, 1.2);
  btn(-w / 2 - 0.03, 0.8, 1.2);
  btn(w / 2 + 0.03, 2.5, 1.8);
  return g;
}

/* ---------- the screen ---------- */
const lightUI = () => document.documentElement.dataset.theme === 'light';
const accent = () => getComputedStyle(document.documentElement).getPropertyValue('--accent').trim() || '#7c8cff';

function rr(x, X, Y, W, H, R) {
  x.beginPath();
  x.roundRect(X, Y, W, H, R);
}

// the desktop: wallpaper, menu bar, dock and an empty window sized for a shot of aspect `a`; returns where the shot goes
function desktop(x, W, H, a, title) {
  const S = W / 1512; // one macOS point
  const light = lightUI();
  const ac = accent();
  // wallpaper: soft colour fields
  x.fillStyle = light ? '#dfe4ee' : '#0b0d16';
  x.fillRect(0, 0, W, H);
  const blob = (cx, cy, rad, col) => {
    const g = x.createRadialGradient(cx, cy, 0, cx, cy, rad);
    g.addColorStop(0, col);
    g.addColorStop(1, 'transparent');
    x.fillStyle = g;
    x.fillRect(0, 0, W, H);
  };
  x.globalAlpha = light ? 0.55 : 0.75;
  blob(W * 0.2, H * 0.85, W * 0.6, ac);
  blob(W * 0.85, H * 0.15, W * 0.55, light ? '#a6b8ff' : '#3a1f6b');
  blob(W * 0.65, H * 0.95, W * 0.45, light ? '#ffc6a8' : '#0f4c5c');
  x.globalAlpha = 1;

  // menu bar
  const mb = 34 * S;
  x.fillStyle = light ? 'rgba(255,255,255,0.55)' : 'rgba(10,10,14,0.45)';
  x.fillRect(0, 0, W, mb);
  x.fillStyle = light ? '#1d1d22' : 'rgba(255,255,255,0.92)';
  x.textBaseline = 'middle';
  x.font = `600 ${13.5 * S}px -apple-system, "SF Pro Text", "Helvetica Neue", Arial, sans-serif`;
  let tx = 20 * S;
  x.fillText(title || 'Safari', tx, mb / 2);
  tx += x.measureText(title || 'Safari').width + 20 * S;
  x.font = `400 ${13.5 * S}px -apple-system, "SF Pro Text", "Helvetica Neue", Arial, sans-serif`;
  for (const t of ['File', 'Edit', 'View', 'Window', 'Help']) {
    x.fillText(t, tx, mb / 2);
    tx += x.measureText(t).width + 20 * S;
  }
  x.textAlign = 'right';
  x.fillText('9:41', W - 18 * S, mb / 2);
  x.textAlign = 'left';
  // battery
  const bx = W - 80 * S, by = mb / 2 - 5.5 * S;
  x.strokeStyle = x.fillStyle;
  x.lineWidth = 1.2 * S;
  rr(x, bx, by, 24 * S, 11 * S, 3 * S);
  x.stroke();
  rr(x, bx + 2 * S, by + 2 * S, 16 * S, 7 * S, 1.5 * S);
  x.fill();

  // dock
  const icons = ['#2f80ff', '#34c759', '#ff9f0a', '#ff375f', '#5e5ce6', '#64d2ff', '#ffd60a', '#8e8e93'];
  const is = 46 * S, ig = 8 * S, dh = is + 14 * S, dw = icons.length * (is + ig) + ig + 6 * S;
  const dx = (W - dw) / 2, dy = H - dh - 8 * S;
  rr(x, dx, dy, dw, dh, 18 * S);
  x.fillStyle = light ? 'rgba(255,255,255,0.45)' : 'rgba(255,255,255,0.16)';
  x.fill();
  x.strokeStyle = 'rgba(255,255,255,0.28)';
  x.lineWidth = 1 * S;
  x.stroke();
  icons.forEach((c, i) => {
    const ix = dx + ig + 3 * S + i * (is + ig), iy = dy + 7 * S;
    rr(x, ix, iy, is, is, 11 * S);
    x.fillStyle = c;
    x.fill();
    const g = x.createLinearGradient(0, iy, 0, iy + is);
    g.addColorStop(0, 'rgba(255,255,255,0.18)');
    g.addColorStop(1, 'rgba(0,0,0,0.3)');
    x.fillStyle = g;
    x.fill();
    x.fillStyle = 'rgba(255,255,255,0.85)';
    rr(x, ix + is * 0.3, iy + is * 0.3, is * 0.4, is * 0.4, 4 * S);
    x.fill();
  });

  // the window, as big as fits between the menu bar and the dock
  const bar = 30 * S;
  const top = mb + 16 * S, bottom = dy - 14 * S, side = 28 * S;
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

  const devices = {
    mac: { pose: new THREE.Group(), float: new THREE.Group(), turn: -0.3, tilt: 0, dir: new THREE.Vector3(0, 0.27, 1).normalize() },
    phone: { pose: new THREE.Group(), float: new THREE.Group(), turn: -0.32, tilt: -0.06, dir: new THREE.Vector3(0, 0.08, 1).normalize() },
  };
  devices.mac.model = laptop(m, macMat, shadowTex);
  devices.phone.model = phone(m, phMat);
  for (const d of Object.values(devices)) {
    d.pose.add(d.model);
    d.pose.rotation.set(d.tilt, d.turn, 0);
    d.float.add(d.pose);
    d.float.visible = false;
    scene.add(d.float);
    // the float turns about the model's middle
    const c = new THREE.Box3().setFromObject(d.model).getCenter(new THREE.Vector3());
    d.model.position.sub(c);
  }

  let vidTex = null;
  let kind = null, src = null, title = '', w = 1, h = 1, raf = 0, t0 = performance.now();
  const ptr = { x: 0, y: 0, tx: 0, ty: 0 };
  const still = (() => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch { return false; } })();

  // distance at which the device just fits the frame (8 corners of its box, binary search)
  function frameIt() {
    const d = devices[kind];
    if (!d) return;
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
      return pts.every((p) => { v.copy(p).project(camera); return Math.abs(v.x) < 0.95 && Math.abs(v.y) < 0.93; });
    };
    let lo = 5, hi = 400;
    for (let i = 0; i < 24; i++) { const mid = (lo + hi) / 2; if (fits(mid)) hi = mid; else lo = mid; }
    fits(hi);
  }

  // draw the shot (or the video's current frame) onto the screen
  function paint() {
    const s = surf[kind];
    if (!s || !src) return;
    const iw = src.videoWidth || src.naturalWidth, ih = src.videoHeight || src.naturalHeight;
    const video = src instanceof HTMLVideoElement;
    const ready = !video && src.complete && iw;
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
    s.tex.needsUpdate = true;
    placeVideo(iw, ih);
  }

  // the video's own texture: over the Mac's window, or as the phone's screen (cropped to fill it, top kept)
  function placeVideo(iw, ih) {
    const video = src instanceof HTMLVideoElement;
    if (vidTex && vidTex.image !== src) { vidTex.dispose(); vidTex = null; }
    if (video && !vidTex) { vidTex = new THREE.VideoTexture(src); vidTex.colorSpace = THREE.SRGBColorSpace; }
    const ov = devices.mac.model.userData.vid;
    ov.visible = video && kind === 'mac';
    if (ov.visible && surf.mac.rect) {
      const { c, rect: r } = surf.mac;
      ov.material.map = vidTex;
      ov.material.needsUpdate = true;
      ov.position.x = ((r.x + r.w / 2) / c.width - 0.5) * MAC.SW;
      ov.position.y = (0.5 - (r.y + r.h / 2) / c.height) * MAC.SH;
      ov.scale.set((r.w / c.width) * MAC.SW, (r.h / c.height) * MAC.SH, 1);
    }
    const scr = devices.phone.model.userData.screen;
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

  function loop(now) {
    raf = requestAnimationFrame(loop);
    const d = devices[kind];
    if (!d) return;
    const t = (now - t0) / 1000;
    ptr.x += (ptr.tx - ptr.x) * 0.06;
    ptr.y += (ptr.ty - ptr.y) * 0.06;
    if (!still) {
      d.float.rotation.set(Math.sin(t * 0.55) * 0.025 + ptr.y * 0.08, Math.sin(t * 0.4) * 0.06 + ptr.x * 0.14, Math.sin(t * 0.5) * 0.008);
      d.float.position.y = Math.sin(t * 0.8) * (kind === 'mac' ? 0.35 : 0.18);
    }
    renderer.render(scene, camera);
  }

  return {
    /** show `el` (a loaded img or a video) on `which` device ('mac' | 'phone') */
    show(which, el, name = '') {
      kind = which;
      src = el;
      title = name;
      for (const [k, d] of Object.entries(devices)) d.float.visible = k === which;
      frameIt();
      paint();
      if (!raf) { t0 = performance.now(); raf = requestAnimationFrame(loop); }
    },
    repaint: paint,
    resize(cw, ch) {
      w = Math.max(1, cw);
      h = Math.max(1, ch);
      renderer.setSize(w, h, false);
      frameIt();
    },
    pointer(nx, ny) { ptr.tx = nx; ptr.ty = ny; },
    stop() { cancelAnimationFrame(raf); raf = 0; },
    dispose() {
      cancelAnimationFrame(raf);
      raf = 0;
      scene.traverse((o) => { o.geometry?.dispose(); });
      Object.values(m).forEach((x) => x.dispose());
      Object.values(surf).forEach((s) => s.tex.dispose());
      vidTex?.dispose();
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
