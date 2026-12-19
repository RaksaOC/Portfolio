// Stickers for the backs of the MacBook lid and the iPhone (deviceStage.js): die-cut shapes with a white edge,
// drawn in the current theme's colours and font, each theme with its own motif.
import { findLook } from '../../themes';

const MOTIF = {
  monochrome: 'dot', nature: 'leaf', cyberpunk: 'bolt', futuristic: 'hex', retro: 'sun', 'reading-room': 'book',
  gallery: 'frame', 'open-house': 'house', machined: 'gear', 'deep-lab': 'flask', 'neon-poster': 'star',
  orbit: 'planet', 'night-session': 'moon', frosted: 'flake', clay: 'smile', 'pop-block': 'blocks',
  'neon-terminal': 'prompt', 'brass-works': 'gear', interstellar: 'rocket', angkor: 'temple', 'deep-ocean': 'wave',
  volcano: 'volcano', atomic: 'atom', japan: 'torii', desert: 'cactus',
};

function palette() {
  const root = document.documentElement;
  const look = findLook(root.dataset.look);
  const light = root.dataset.theme === 'light';
  const [bg, accent, text] = look.sw?.[light ? 'light' : 'dark'] || ['#111', '#7c8cff', '#eee'];
  const font = getComputedStyle(root).getPropertyValue('--look-display').trim() || 'system-ui, sans-serif';
  // the stickers keep the dark variant's contrast: a dark ink and a light paper, whatever the mode
  const dark = light ? text : bg, paper = light ? bg : text;
  return { id: look.id, name: look.name, dark, paper, accent, font };
}

// hue-shift a #rrggbb colour by `deg`, for the wallpaper's second and third colours
function shift(hex, deg, light = 0) {
  const n = parseInt(hex.slice(1), 16), r = (n >> 16) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn;
  let h = 0;
  if (d) h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  const s = d ? d / (1 - Math.abs(2 * l - 1)) : 0;
  return `hsl(${(h * 60 + deg + 360) % 360} ${Math.round(s * 100)}% ${Math.round(Math.min(90, Math.max(8, l * 100 + light)))}%)`;
}

/** the current theme's colours: page, accent (and two neighbours of it) and text */
export function themeColors() {
  const root = document.documentElement;
  const look = findLook(root.dataset.look);
  const [bg, accent, text] = look.sw?.[root.dataset.theme === 'light' ? 'light' : 'dark'] || ['#111111', '#7c8cff', '#eeeeee'];
  return { bg, accent, text, accent2: shift(accent, 40, -8), accent3: shift(accent, -35, 6) };
}

/* ---------- die-cut outlines (centred on 0, 0) ---------- */
function scallop(r, n = 18, depth = 0.06) {
  const p = new Path2D();
  for (let i = 0; i <= 360; i++) {
    const a = (i / 360) * Math.PI * 2, rr = r * (1 + depth * Math.cos(a * n));
    p[i ? 'lineTo' : 'moveTo'](Math.cos(a) * rr, Math.sin(a) * rr);
  }
  p.closePath();
  return p;
}
function blob(r, seed = 1) {
  const p = new Path2D(), N = 9, pts = [];
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2;
    const k = 1 + 0.16 * Math.sin(seed * 3.1 + i * 2.3) + 0.08 * Math.cos(seed * 1.7 + i * 4.1);
    pts.push([Math.cos(a) * r * k, Math.sin(a) * r * k]);
  }
  const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  let m = mid(pts[N - 1], pts[0]);
  p.moveTo(m[0], m[1]);
  for (let i = 0; i < N; i++) { const q = pts[i], n = mid(q, pts[(i + 1) % N]); p.quadraticCurveTo(q[0], q[1], n[0], n[1]); }
  p.closePath();
  return p;
}
function burst(r, n = 14) {
  const p = new Path2D();
  for (let i = 0; i < n * 2; i++) {
    const a = (i / (n * 2)) * Math.PI * 2 - Math.PI / 2, rr = i % 2 ? r * 0.8 : r;
    p[i ? 'lineTo' : 'moveTo'](Math.cos(a) * rr, Math.sin(a) * rr);
  }
  p.closePath();
  return p;
}
function pill(w, h, r = h / 2) {
  const p = new Path2D();
  p.roundRect(-w / 2, -h / 2, w, h, r);
  return p;
}
function ticket(w, h) {
  // rounded corners and a half-moon bite out of each end
  const p = new Path2D(), r = h * 0.14, b = h * 0.17, x = -w / 2, y = -h / 2;
  p.moveTo(x + r, y);
  p.lineTo(x + w - r, y);
  p.arcTo(x + w, y, x + w, y + r, r);
  p.lineTo(x + w, -b);
  p.arc(x + w, 0, b, -Math.PI / 2, Math.PI / 2, true);
  p.lineTo(x + w, y + h - r);
  p.arcTo(x + w, y + h, x + w - r, y + h, r);
  p.lineTo(x + r, y + h);
  p.arcTo(x, y + h, x, y + h - r, r);
  p.lineTo(x, b);
  p.arc(x, 0, b, Math.PI / 2, -Math.PI / 2, true);
  p.lineTo(x, y + r);
  p.arcTo(x, y, x + r, y, r);
  p.closePath();
  return p;
}
function bubble(w, h) {
  const p = new Path2D(), r = h * 0.32, x = -w / 2, y = -h / 2;
  p.moveTo(x + r, y);
  p.arcTo(x + w, y, x + w, y + h, r);
  p.arcTo(x + w, y + h, x, y + h, r);
  p.lineTo(x + w * 0.34, y + h);
  p.lineTo(x + w * 0.16, y + h + h * 0.34); // the tail
  p.lineTo(x + w * 0.2, y + h);
  p.arcTo(x, y + h, x, y, r);
  p.arcTo(x, y, x + w, y, r);
  p.closePath();
  return p;
}

// white die-cut edge with a soft shadow, the art clipped inside, then a little gloss
function sticker(x, cx, cy, rot, path, edge, art) {
  x.save();
  x.translate(cx, cy);
  x.rotate(rot);
  x.save();
  x.shadowColor = 'rgba(0,0,0,0.35)';
  x.shadowBlur = edge * 1.6;
  x.shadowOffsetY = edge * 0.5;
  x.lineJoin = 'round';
  x.lineWidth = edge * 2;
  x.strokeStyle = x.fillStyle = '#fbfbfb';
  x.stroke(path);
  x.fill(path);
  x.restore();
  x.save();
  x.clip(path);
  art();
  const g = x.createLinearGradient(-200, -200, 200, 200);
  g.addColorStop(0, 'rgba(255,255,255,0.22)');
  g.addColorStop(0.45, 'rgba(255,255,255,0)');
  x.fillStyle = g;
  x.fill(path);
  x.restore();
  x.restore();
}

/* ---------- motifs, drawn in one colour, about `s` wide ---------- */
function motif(x, id, s, col, bg) {
  x.save();
  x.fillStyle = col;
  x.strokeStyle = col;
  x.lineCap = 'round';
  x.lineJoin = 'round';
  const L = (w) => { x.lineWidth = s * w; };
  const P = (pts) => { x.beginPath(); pts.forEach(([a, b], i) => x[i ? 'lineTo' : 'moveTo'](a * s, b * s)); x.closePath(); x.fill(); };
  const C = (cx, cy, r, fill = true) => { x.beginPath(); x.arc(cx * s, cy * s, r * s, 0, Math.PI * 2); fill ? x.fill() : x.stroke(); };
  switch (MOTIF[id] || 'dot') {
    case 'dot': L(0.07); C(0, 0, 0.42, false); C(0, 0, 0.25, false); C(0, 0, 0.1); break;
    case 'leaf':
      x.beginPath(); x.ellipse(0, 0, s * 0.22, s * 0.45, 0.6, 0, Math.PI * 2); x.fill();
      x.strokeStyle = bg; L(0.04); x.beginPath(); x.moveTo(-s * 0.28, s * 0.34); x.lineTo(s * 0.24, -s * 0.3); x.stroke(); break;
    case 'bolt': P([[0.08, -0.5], [-0.3, 0.06], [-0.02, 0.06], [-0.12, 0.5], [0.3, -0.08], [0.02, -0.08]]); break;
    case 'hex': {
      L(0.08);
      for (const r of [0.44, 0.22]) { x.beginPath(); for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2 + Math.PI / 6; x[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r * s, Math.sin(a) * r * s); } x.closePath(); x.stroke(); }
      break;
    }
    case 'sun':
      x.beginPath(); x.arc(0, s * 0.1, s * 0.42, Math.PI, 0); x.fill();
      x.fillStyle = bg; [0.0, 0.1, 0.18, 0.25].forEach((y, i) => x.fillRect(-s * 0.5, s * (y - 0.06), s, s * (0.02 + i * 0.012))); break;
    case 'book': P([[-0.46, -0.3], [-0.03, -0.22], [-0.03, 0.36], [-0.46, 0.28]]); P([[0.46, -0.3], [0.03, -0.22], [0.03, 0.36], [0.46, 0.28]]); break;
    case 'frame':
      L(0.07); x.strokeRect(-s * 0.42, -s * 0.34, s * 0.84, s * 0.68);
      P([[-0.3, 0.24], [-0.08, -0.06], [0.06, 0.1], [0.16, 0.0], [0.3, 0.24]]); C(0.18, -0.16, 0.07); break;
    case 'house': P([[-0.4, 0.4], [-0.4, -0.05], [0, -0.42], [0.4, -0.05], [0.4, 0.4]]); x.fillStyle = bg; x.fillRect(-s * 0.09, s * 0.12, s * 0.18, s * 0.28); break;
    case 'gear': {
      x.beginPath();
      for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2, r = i % 2 ? 0.34 : 0.46; x[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r * s, Math.sin(a) * r * s); }
      x.closePath(); x.fill(); x.fillStyle = bg; C(0, 0, 0.15); break;
    }
    case 'flask': P([[-0.1, -0.45], [0.1, -0.45], [0.1, -0.12], [0.36, 0.4], [-0.36, 0.4], [-0.1, -0.12]]); x.fillStyle = bg; C(-0.08, 0.2, 0.06); C(0.1, 0.08, 0.045); break;
    case 'star': { const pts = []; for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2 - Math.PI / 2, r = i % 2 ? 0.2 : 0.48; pts.push([Math.cos(a) * r, Math.sin(a) * r]); } P(pts); break; }
    case 'planet':
      C(0, 0, 0.28); L(0.06); x.beginPath(); x.ellipse(0, 0, s * 0.5, s * 0.15, -0.35, 0, Math.PI * 2); x.stroke(); break;
    case 'moon': C(0, 0, 0.4); x.fillStyle = bg; C(0.18, -0.12, 0.33); break;
    case 'flake':
      L(0.06);
      for (let i = 0; i < 6; i++) {
        x.save(); x.rotate((i / 6) * Math.PI * 2); x.beginPath(); x.moveTo(0, 0); x.lineTo(0, -s * 0.46);
        x.moveTo(0, -s * 0.28); x.lineTo(-s * 0.1, -s * 0.38); x.moveTo(0, -s * 0.28); x.lineTo(s * 0.1, -s * 0.38); x.stroke(); x.restore();
      }
      break;
    case 'smile': C(0, 0, 0.44); x.fillStyle = bg; x.strokeStyle = bg; C(-0.15, -0.1, 0.06); C(0.15, -0.1, 0.06); L(0.06); x.beginPath(); x.arc(0, s * 0.02, s * 0.22, 0.3, Math.PI - 0.3); x.stroke(); break;
    case 'blocks': [[-0.22, 0.16], [0.22, 0.16], [0, -0.24]].forEach(([a, b]) => { x.beginPath(); x.roundRect((a - 0.19) * s, (b - 0.19) * s, s * 0.38, s * 0.38, s * 0.06); x.fill(); }); break;
    case 'prompt': x.font = `800 ${s * 0.62}px ui-monospace, Menlo, monospace`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('>_', 0, s * 0.03); break;
    case 'rocket':
      x.beginPath(); x.ellipse(0, -s * 0.04, s * 0.16, s * 0.4, 0, 0, Math.PI * 2); x.fill();
      P([[-0.16, 0.12], [-0.34, 0.38], [-0.1, 0.3]]); P([[0.16, 0.12], [0.34, 0.38], [0.1, 0.3]]);
      x.fillStyle = bg; C(0, -0.12, 0.08); break;
    case 'temple': // Angkor's five towers
      [[-0.36, 0.12], [-0.18, -0.06], [0, -0.42], [0.18, -0.06], [0.36, 0.12]].forEach(([cx, top]) => P([[cx - 0.1, 0.4], [cx - 0.08, top + 0.18], [cx, top], [cx + 0.08, top + 0.18], [cx + 0.1, 0.4]]));
      x.fillRect(-s * 0.46, s * 0.34, s * 0.92, s * 0.08); break;
    case 'wave':
      L(0.08);
      for (const y of [-0.2, 0.02, 0.24]) { x.beginPath(); for (let i = 0; i <= 24; i++) { const t = i / 24; x[i ? 'lineTo' : 'moveTo']((t - 0.5) * s * 0.9, (y + Math.sin(t * Math.PI * 3) * 0.07) * s); } x.stroke(); }
      break;
    case 'volcano': P([[-0.46, 0.38], [-0.12, -0.2], [0.12, -0.2], [0.46, 0.38]]); x.fillStyle = bg; P([[-0.12, -0.2], [-0.05, 0.0], [0.02, -0.12], [0.08, 0.04], [0.12, -0.2]]); break;
    case 'atom':
      L(0.05);
      for (const a of [0, Math.PI / 3, -Math.PI / 3]) { x.beginPath(); x.ellipse(0, 0, s * 0.46, s * 0.16, a, 0, Math.PI * 2); x.stroke(); }
      C(0, 0, 0.08); break;
    case 'torii':
      x.fillRect(-s * 0.3, -s * 0.22, s * 0.09, s * 0.62); x.fillRect(s * 0.21, -s * 0.22, s * 0.09, s * 0.62);
      x.fillRect(-s * 0.38, -s * 0.18, s * 0.76, s * 0.07);
      x.beginPath(); x.moveTo(-s * 0.5, -s * 0.4); x.quadraticCurveTo(0, -s * 0.28, s * 0.5, -s * 0.4); x.lineTo(s * 0.44, -s * 0.3); x.quadraticCurveTo(0, -s * 0.2, -s * 0.44, -s * 0.3); x.closePath(); x.fill(); break;
    case 'cactus':
      x.beginPath(); x.roundRect(-s * 0.09, -s * 0.42, s * 0.18, s * 0.82, s * 0.09); x.fill();
      x.beginPath(); x.roundRect(-s * 0.32, -s * 0.12, s * 0.14, s * 0.3, s * 0.07); x.fill(); x.fillRect(-s * 0.3, s * 0.08, s * 0.25, s * 0.1);
      x.beginPath(); x.roundRect(s * 0.18, -s * 0.26, s * 0.14, s * 0.3, s * 0.07); x.fill(); x.fillRect(s * 0.05, -s * 0.06, s * 0.25, s * 0.1); break;
    default: break;
  }
  x.restore();
}

// text around a circle, reading clockwise along the top
function ringText(x, text, r, size, font, col) {
  x.save();
  x.fillStyle = col;
  x.font = `700 ${size}px ${font}`;
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  const chars = [...text], step = (size * 0.78) / r;
  let a = -Math.PI / 2 - ((chars.length - 1) * step) / 2;
  for (const ch of chars) {
    x.save();
    x.rotate(a + Math.PI / 2);
    x.fillText(ch, 0, -r);
    x.restore();
    a += step;
  }
  x.restore();
}

const fit = (x, text, max, size, weight, font) => {
  x.font = `${weight} ${size}px ${font}`;
  const w = x.measureText(text).width;
  if (w > max) x.font = `${weight} ${size * (max / w)}px ${font}`;
};

/* ---------- the sheets ---------- */
// each sticker: badge (scalloped, the theme's name round it), blob (its motif), burst, ticket, bubble, dot
function badge(x, c, cx, cy, r, rot) {
  sticker(x, cx, cy, rot, scallop(r), r * 0.07, () => {
    x.fillStyle = c.accent;
    x.fillRect(-r * 1.2, -r * 1.2, r * 2.4, r * 2.4);
    x.strokeStyle = c.dark;
    x.lineWidth = r * 0.025;
    x.beginPath(); x.arc(0, 0, r * 0.82, 0, Math.PI * 2); x.stroke();
    ringText(x, c.name.toUpperCase(), r * 0.66, r * 0.17, c.font, c.dark);
    motif(x, c.id, r * 0.62, c.dark, c.accent);
  });
}
function motifBlob(x, c, cx, cy, r, rot, seed) {
  sticker(x, cx, cy, rot, blob(r, seed), r * 0.08, () => {
    x.fillStyle = c.dark;
    x.fillRect(-r * 1.4, -r * 1.4, r * 2.8, r * 2.8);
    motif(x, c.id, r * 1.05, c.accent, c.dark);
  });
}
function starBurst(x, c, cx, cy, r, rot, text) {
  sticker(x, cx, cy, rot, burst(r), r * 0.07, () => {
    x.fillStyle = c.paper;
    x.fillRect(-r * 1.2, -r * 1.2, r * 2.4, r * 2.4);
    x.fillStyle = c.dark;
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    fit(x, text, r * 1.2, r * 0.42, 800, c.font);
    x.fillText(text, 0, r * 0.03);
  });
}
function codeTicket(x, c, cx, cy, w, h, rot) {
  sticker(x, cx, cy, rot, ticket(w, h), h * 0.09, () => {
    x.fillStyle = c.paper;
    x.fillRect(-w, -h, w * 2, h * 2);
    x.fillStyle = c.accent;
    x.fillRect(-w / 2, -h / 2, w * 0.3, h);
    x.fillStyle = c.dark;
    x.textBaseline = 'middle';
    x.textAlign = 'center';
    x.font = `800 ${h * 0.42}px ui-monospace, Menlo, monospace`;
    x.fillText('</>', -w / 2 + w * 0.15, h * 0.02);
    x.font = `700 ${h * 0.3}px ui-monospace, Menlo, monospace`;
    fit(x, 'git push', w * 0.6, h * 0.3, 700, 'ui-monospace, Menlo, monospace');
    x.fillText('git push', w * 0.15, h * 0.02);
  });
}
function hello(x, c, cx, cy, w, h, rot) {
  sticker(x, cx, cy, rot, bubble(w, h), h * 0.1, () => {
    x.fillStyle = c.accent;
    x.fillRect(-w, -h, w * 2, h * 2.4);
    x.fillStyle = c.dark;
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    fit(x, 'សួស្តី!', w * 0.8, h * 0.5, 700, `"Kantumruy Pro", ${c.font}`);
    x.fillText('សួស្តី!', 0, h * 0.04);
  });
}

/** a transparent canvas of stickers for the MacBook lid ('mac') or the iPhone's back glass ('phone') */
export function stickerSheet(kind) {
  const c = palette();
  const cv = document.createElement('canvas');
  const x = cv.getContext('2d');
  if (kind === 'mac') {
    cv.width = 1536;
    cv.height = 1024;
    badge(x, c, 760, 470, 205, -0.12);
    motifBlob(x, c, 330, 300, 150, 0.25, 2);
    starBurst(x, c, 1220, 290, 135, 0.3, 'SHIP IT');
    codeTicket(x, c, 1140, 740, 420, 150, -0.09);
    hello(x, c, 330, 720, 300, 130, 0.12);
    motifBlob(x, c, 1330, 560, 72, -0.4, 5);
  } else {
    cv.width = 600;
    cv.height = 1000;
    badge(x, c, 300, 300, 175, -0.1);
    codeTicket(x, c, 290, 610, 400, 140, 0.08);
    starBurst(x, c, 170, 830, 105, -0.25, 'SHIP IT');
    motifBlob(x, c, 430, 840, 90, 0.3, 3);
  }
  return cv;
}
