import * as THREE from 'three';

function canvas(w: number, h: number) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')!] as const;
}

function tex(c: HTMLCanvasElement, rx = 1, ry = 1) {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(rx, ry);
  t.anisotropy = 8;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Walnut plank floor with grain streaks and staggered joints. */
export function woodFloorTexture() {
  const [c, g] = canvas(1024, 1024);
  const rows = 8;
  const rh = 1024 / rows;
  for (let r = 0; r < rows; r++) {
    const base = 92 + ((r * 37) % 22);
    g.fillStyle = `rgb(${base + 26},${base - 8},${base - 42})`;
    g.fillRect(0, r * rh, 1024, rh);
    // grain
    for (let i = 0; i < 90; i++) {
      const y = r * rh + Math.random() * rh;
      g.strokeStyle = `rgba(${40 + Math.random() * 50},${24 + Math.random() * 30},12,${0.08 + Math.random() * 0.16})`;
      g.lineWidth = 0.6 + Math.random() * 1.8;
      g.beginPath();
      g.moveTo(0, y);
      for (let x = 0; x <= 1024; x += 128) g.lineTo(x, y + Math.sin(x * 0.01 + i) * 2.4);
      g.stroke();
    }
    // sheen bands
    const grad = g.createLinearGradient(0, r * rh, 0, (r + 1) * rh);
    grad.addColorStop(0, 'rgba(255,225,190,0.10)');
    grad.addColorStop(0.5, 'rgba(255,225,190,0)');
    grad.addColorStop(1, 'rgba(0,0,0,0.16)');
    g.fillStyle = grad;
    g.fillRect(0, r * rh, 1024, rh);
    // joints
    g.fillStyle = 'rgba(28,16,8,0.85)';
    g.fillRect(0, r * rh, 1024, 2);
    const joint = ((r * 397) % 1024);
    g.fillRect(joint, r * rh, 2, rh);
  }
  return tex(c, 2.2, 1.8);
}

/** Warm ivory wall with very subtle plaster noise. */
export function plasterTexture(tint = '#e9e1d3') {
  const [c, g] = canvas(512, 512);
  g.fillStyle = tint;
  g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 9000; i++) {
    g.fillStyle = `rgba(${120 + Math.random() * 80},${105 + Math.random() * 70},80,${Math.random() * 0.05})`;
    g.fillRect(Math.random() * 512, Math.random() * 512, 1.6, 1.6);
  }
  return tex(c, 3, 1.4);
}

/** Bouclé-ish fabric noise. */
export function fabricTexture(base = '#e6ddcb') {
  const [c, g] = canvas(256, 256);
  g.fillStyle = base;
  g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 5200; i++) {
    const v = Math.random();
    g.strokeStyle = v > 0.5 ? 'rgba(255,252,244,0.35)' : 'rgba(140,125,100,0.28)';
    g.lineWidth = 1.1;
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    g.beginPath();
    g.arc(x, y, 1 + Math.random() * 2.2, Math.random() * 3, Math.random() * 3 + 2);
    g.stroke();
  }
  return tex(c, 4, 4);
}

/** Persian-inspired rug: deep ink-teal field, ivory/brass border geometry. */
export function rugTexture() {
  const [c, g] = canvas(1024, 768);
  g.fillStyle = '#274b4a';
  g.fillRect(0, 0, 1024, 768);
  // mottling
  for (let i = 0; i < 14000; i++) {
    g.fillStyle = `rgba(${20 + Math.random() * 60},${70 + Math.random() * 60},${66 + Math.random() * 50},${Math.random() * 0.14})`;
    g.fillRect(Math.random() * 1024, Math.random() * 768, 2.4, 2.4);
  }
  const border = (inset: number, color: string, w: number) => {
    g.strokeStyle = color;
    g.lineWidth = w;
    g.strokeRect(inset, inset, 1024 - inset * 2, 768 - inset * 2);
  };
  border(26, '#d8c9a3', 5);
  border(52, '#b08d57', 2.5);
  border(86, '#d8c9a3', 3);
  // diamond chain in border band
  g.fillStyle = '#d8c9a3';
  const diamond = (x: number, y: number, s: number) => {
    g.beginPath();
    g.moveTo(x, y - s);
    g.lineTo(x + s, y);
    g.lineTo(x, y + s);
    g.lineTo(x - s, y);
    g.closePath();
    g.fill();
  };
  for (let x = 96; x < 1024 - 60; x += 64) {
    diamond(x, 69, 9);
    diamond(x, 768 - 69, 9);
  }
  for (let y = 96; y < 768 - 60; y += 64) {
    diamond(69, y, 9);
    diamond(1024 - 69, y, 9);
  }
  // centre medallion
  g.save();
  g.translate(512, 384);
  for (const [s, col, w] of [
    [210, 'rgba(216,201,163,0.5)', 3],
    [160, 'rgba(176,141,87,0.55)', 2],
    [104, 'rgba(216,201,163,0.4)', 2],
  ] as const) {
    g.strokeStyle = col;
    g.lineWidth = w;
    g.beginPath();
    g.moveTo(0, -s);
    g.lineTo(s * 1.35, 0);
    g.lineTo(0, s);
    g.lineTo(-s * 1.35, 0);
    g.closePath();
    g.stroke();
  }
  g.restore();
  return tex(c);
}

/** Carrara marble for the coffee table. */
export function marbleTexture() {
  const [c, g] = canvas(512, 512);
  g.fillStyle = '#f2efe9';
  g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 26; i++) {
    g.strokeStyle = `rgba(120,128,138,${0.1 + Math.random() * 0.3})`;
    g.lineWidth = 0.6 + Math.random() * 2;
    let x = Math.random() * 512;
    let y = -10;
    g.beginPath();
    g.moveTo(x, y);
    while (y < 522) {
      y += 26 + Math.random() * 40;
      x += (Math.random() - 0.5) * 90;
      g.lineTo(x, y);
    }
    g.stroke();
  }
  for (let i = 0; i < 8; i++) {
    g.strokeStyle = `rgba(176,141,87,${0.08 + Math.random() * 0.14})`;
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(Math.random() * 512, 0);
    g.bezierCurveTo(Math.random() * 512, 170, Math.random() * 512, 340, Math.random() * 512, 512);
    g.stroke();
  }
  return tex(c);
}

/** Abstract gallery art — arches and sun, gallery palette. */
export function artTexture(variant: number) {
  const [c, g] = canvas(512, 640);
  const palettes = [
    ['#ece3d2', '#b08d57', '#274b4a', '#c96f4a'],
    ['#e8dfd0', '#31435c', '#c9a96a', '#8a4b3a'],
    ['#efe7da', '#7d8471', '#b08d57', '#3c3a36'],
  ];
  const [bg, a, b, d] = palettes[variant % palettes.length];
  g.fillStyle = bg;
  g.fillRect(0, 0, 512, 640);
  // arch
  g.fillStyle = a;
  g.beginPath();
  g.moveTo(116, 640);
  g.lineTo(116, 300);
  g.arc(256, 300, 140, Math.PI, 0);
  g.lineTo(396, 640);
  g.closePath();
  g.fill();
  // inner arch
  g.fillStyle = b;
  g.beginPath();
  g.moveTo(176, 640);
  g.lineTo(176, 330);
  g.arc(256, 330, 80, Math.PI, 0);
  g.lineTo(336, 640);
  g.closePath();
  g.fill();
  // sun
  g.fillStyle = d;
  g.beginPath();
  g.arc(356, 168, 54, 0, Math.PI * 2);
  g.fill();
  // horizon lines
  g.strokeStyle = 'rgba(60,54,44,0.55)';
  g.lineWidth = 3;
  for (let i = 0; i < 4; i++) {
    g.beginPath();
    g.moveTo(60, 500 + i * 34);
    g.lineTo(452, 500 + i * 34);
    g.stroke();
  }
  return tex(c);
}

/** Night city view for the window. */
export function cityTexture() {
  const [c, g] = canvas(1024, 768);
  const sky = g.createLinearGradient(0, 0, 0, 768);
  sky.addColorStop(0, '#0a1626');
  sky.addColorStop(0.55, '#16324a');
  sky.addColorStop(1, '#2c4a5e');
  g.fillStyle = sky;
  g.fillRect(0, 0, 1024, 768);
  for (let i = 0; i < 260; i++) {
    g.fillStyle = `rgba(255,250,235,${0.25 + Math.random() * 0.75})`;
    const s = Math.random() < 0.08 ? 2.4 : 1.2;
    g.fillRect(Math.random() * 1024, Math.random() * 420, s, s);
  }
  // moon + halo
  const halo = g.createRadialGradient(790, 140, 10, 790, 140, 150);
  halo.addColorStop(0, 'rgba(240,238,220,0.5)');
  halo.addColorStop(1, 'rgba(240,238,220,0)');
  g.fillStyle = halo;
  g.fillRect(600, 0, 380, 340);
  g.fillStyle = '#f4f1e2';
  g.beginPath();
  g.arc(790, 140, 42, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = 'rgba(200,196,180,0.5)';
  g.beginPath();
  g.arc(772, 128, 8, 0, Math.PI * 2);
  g.arc(806, 156, 6, 0, Math.PI * 2);
  g.fill();
  // skyline layers
  const layer = (base: number, color: string, seed: number) => {
    g.fillStyle = color;
    let x = -20;
    let n = seed;
    while (x < 1044) {
      n = (n * 16807) % 2147483647;
      const w = 56 + (n % 90);
      const h = 130 + (n % 240);
      g.fillRect(x, base - h, w, h + 200);
      // lit windows
      for (let wy = base - h + 16; wy < base - 14; wy += 22) {
        for (let wx = x + 9; wx < x + w - 10; wx += 18) {
          if ((wx * 31 + wy * 17 + seed) % 5 < 2) {
            g.fillStyle = `rgba(255,${196 + ((wx + wy) % 40)},120,${0.55 + ((wx * wy) % 40) / 100})`;
            g.fillRect(wx, wy, 7, 10);
            g.fillStyle = color;
          }
        }
      }
      x += w + 6;
    }
  };
  layer(700, '#12283c', 12345);
  layer(768, '#0a1a29', 98765);
  return tex(c);
}

/** Code editor screen for laptop / second monitor. */
export function codeTexture() {
  const [c, g] = canvas(640, 420);
  g.fillStyle = '#10151d';
  g.fillRect(0, 0, 640, 420);
  g.fillStyle = '#171e29';
  g.fillRect(0, 0, 640, 34);
  ['#e0655a', '#e3b341', '#57ab5a'].forEach((col, i) => {
    g.fillStyle = col;
    g.beginPath();
    g.arc(20 + i * 22, 17, 6, 0, Math.PI * 2);
    g.fill();
  });
  g.fillStyle = '#8b98a9';
  g.font = '15px monospace';
  g.fillText('room.tsx — divyansh', 92, 22);
  const cols = ['#7ee0d2', '#c9a96a', '#e8e3d5', '#8fb8dd', '#d48bb0', '#9ece8a'];
  let seed = 42;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let line = 0; line < 17; line++) {
    const y = 62 + line * 21;
    g.fillStyle = 'rgba(139,152,169,0.55)';
    g.font = '12px monospace';
    g.fillText(String(line + 1).padStart(2, ' '), 14, y);
    let x = 52 + (line % 4) * 26 + rnd() * 20;
    const words = 2 + Math.floor(rnd() * 5);
    for (let w = 0; w < words; w++) {
      const len = 26 + rnd() * 86;
      g.fillStyle = cols[Math.floor(rnd() * cols.length)];
      g.globalAlpha = 0.75 + rnd() * 0.25;
      g.beginPath();
      g.roundRect(x, y - 9, len, 9, 4);
      g.fill();
      x += len + 14;
      if (x > 590) break;
    }
    g.globalAlpha = 1;
  }
  return tex(c);
}

/** Game-ish landscape for the main monitor / TV idle. */
export function screenTexture(label: string, sub: string) {
  const [c, g] = canvas(1024, 576);
  const sky = g.createLinearGradient(0, 0, 0, 576);
  sky.addColorStop(0, '#0d2136');
  sky.addColorStop(0.6, '#1d4a5e');
  sky.addColorStop(1, '#c97e4f');
  g.fillStyle = sky;
  g.fillRect(0, 0, 1024, 576);
  g.fillStyle = '#f6e7c8';
  g.beginPath();
  g.arc(720, 330, 58, 0, Math.PI * 2);
  g.fill();
  const ridge = (base: number, amp: number, color: string, seed: number) => {
    g.fillStyle = color;
    g.beginPath();
    g.moveTo(0, 576);
    let n = seed;
    for (let x = 0; x <= 1024; x += 64) {
      n = (n * 16807) % 2147483647;
      g.lineTo(x, base - (n % amp));
    }
    g.lineTo(1024, 576);
    g.closePath();
    g.fill();
  };
  ridge(430, 130, '#17384a', 777);
  ridge(500, 90, '#0e2735', 31337);
  g.fillStyle = 'rgba(246,240,228,0.96)';
  g.font = '600 54px Georgia, serif';
  g.fillText(label, 56, 492);
  g.font = '26px Georgia, serif';
  g.fillStyle = 'rgba(246,240,228,0.75)';
  g.fillText(sub, 58, 532);
  return tex(c);
}

/** Social medallion: brass plaque with a drawn glyph. */
export function medallionTexture(kind: string) {
  const [c, g] = canvas(256, 256);
  const grad = g.createRadialGradient(96, 84, 20, 128, 128, 150);
  grad.addColorStop(0, '#e6cf9e');
  grad.addColorStop(0.6, '#c9a96a');
  grad.addColorStop(1, '#96793f');
  g.fillStyle = grad;
  g.beginPath();
  g.arc(128, 128, 124, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = 'rgba(90,68,32,0.65)';
  g.lineWidth = 4;
  g.beginPath();
  g.arc(128, 128, 106, 0, Math.PI * 2);
  g.stroke();
  g.fillStyle = '#2e2413';
  g.strokeStyle = '#2e2413';
  g.lineWidth = 11;
  g.lineCap = 'round';
  g.lineJoin = 'round';
  if (kind === 'GitHub') {
    // stylised cat head with ears
    g.beginPath();
    g.moveTo(74, 66);
    g.lineTo(88, 104);
    g.quadraticCurveTo(128, 84, 168, 104);
    g.lineTo(182, 66);
    g.quadraticCurveTo(196, 118, 182, 156);
    g.quadraticCurveTo(164, 198, 128, 198);
    g.quadraticCurveTo(92, 198, 74, 156);
    g.quadraticCurveTo(60, 118, 74, 66);
    g.fill();
    g.fillStyle = '#e6cf9e';
    g.beginPath();
    g.arc(104, 140, 8, 0, Math.PI * 2);
    g.arc(152, 140, 8, 0, Math.PI * 2);
    g.fill();
  } else if (kind === 'LinkedIn') {
    g.font = '700 104px Georgia, serif';
    g.textAlign = 'center';
    g.fillText('in', 128, 166);
  } else if (kind === 'Instagram') {
    g.beginPath();
    g.roundRect(66, 66, 124, 124, 34);
    g.stroke();
    g.beginPath();
    g.arc(128, 128, 34, 0, Math.PI * 2);
    g.stroke();
    g.beginPath();
    g.arc(164, 92, 8, 0, Math.PI * 2);
    g.fill();
  } else if (kind === 'LeetCode') {
    g.font = '700 88px monospace';
    g.textAlign = 'center';
    g.fillText('</>', 128, 158);
  } else if (kind === 'Steam') {
    g.beginPath();
    g.arc(128, 128, 62, 0, Math.PI * 2);
    g.stroke();
    g.beginPath();
    g.arc(158, 100, 24, 0, Math.PI * 2);
    g.stroke();
    g.beginPath();
    g.moveTo(140, 118);
    g.lineTo(92, 166);
    g.stroke();
    g.beginPath();
    g.arc(84, 174, 17, 0, Math.PI * 2);
    g.stroke();
  }
  return tex(c);
}

/** Document page (resume on the desk). */
export function documentTexture() {
  const [c, g] = canvas(420, 594);
  g.fillStyle = '#fbf8f1';
  g.fillRect(0, 0, 420, 594);
  g.fillStyle = '#2c2c2c';
  g.font = '600 30px Georgia, serif';
  g.fillText('Divyansh Sood', 40, 64);
  g.fillStyle = '#b08d57';
  g.fillRect(40, 80, 340, 2.5);
  g.fillStyle = '#8a8378';
  g.font = '15px Georgia, serif';
  g.fillText('Developer · Community builder', 40, 108);
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let s = 0; s < 4; s++) {
    const y0 = 150 + s * 112;
    g.fillStyle = '#b08d57';
    g.font = '700 14px Georgia, serif';
    g.fillText(['EXPERIENCE', 'PROJECTS', 'SKILLS', 'EDUCATION'][s], 40, y0);
    for (let l = 0; l < 4; l++) {
      g.fillStyle = 'rgba(90,86,78,0.5)';
      g.beginPath();
      g.roundRect(40, y0 + 14 + l * 20, 200 + rnd() * 140, 7, 3);
      g.fill();
    }
  }
  return tex(c);
}
