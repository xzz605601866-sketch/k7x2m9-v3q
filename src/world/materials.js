import * as THREE from 'three';
import { mulberry32 } from '../core/utils.js';

/* ------------------------------------------------------------------ *
 *  程序化纹理：砖墙 / 石材 / 灰塑 / 瓦面 / 铺地 / 木作 / 窗与店招
 *  所有贴图都在运行时用 Canvas 绘制，保证无外部资源依赖。
 * ------------------------------------------------------------------ */

const TEX = {};
let ready = false;

function makeCanvas(w, h, draw, rngSeed = 1) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  draw(ctx, w, h, mulberry32(rngSeed));
  return canvas;
}

function toTexture(canvas, { srgb = true, repeat = true } = {}) {
  const t = new THREE.CanvasTexture(canvas);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) {
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
  } else {
    t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  }
  t.anisotropy = 8;
  t.needsUpdate = true;
  return t;
}

function noise(ctx, w, h, alpha, count, rng, size = 1) {
  for (let i = 0; i < count; i++) {
    const x = rng() * w;
    const y = rng() * h;
    const s = size * (0.4 + rng() * 1.3);
    const a = alpha * (0.25 + rng() * 0.75);
    ctx.fillStyle = rng() > 0.5 ? `rgba(255,240,220,${a})` : `rgba(0,0,0,${a * 1.2})`;
    ctx.fillRect(x, y, s, s);
  }
}

function blotches(ctx, w, h, rng, color, count, rMin, rMax, alpha) {
  for (let i = 0; i < count; i++) {
    const x = rng() * w;
    const y = rng() * h;
    const r = rMin + rng() * (rMax - rMin);
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, color.replace('ALPHA', alpha * (0.4 + rng() * 0.6)));
    g.addColorStop(1, color.replace('ALPHA', 0));
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
}

// —— 砖墙 ——
function drawBrick(hue, sat, light, mortar, seed) {
  return (ctx, w, h, rng) => {
    ctx.fillStyle = mortar;
    ctx.fillRect(0, 0, w, h);
    const rows = 18;
    const bh = h / rows;
    const bw = 104;
    for (let r = 0; r < rows; r++) {
      const off = (r % 2) * bw * 0.5;
      for (let x = -bw; x < w + bw; x += bw) {
        const l = light + (rng() - 0.5) * 9;
        const s = sat + (rng() - 0.5) * 9;
        const hh = hue + (rng() - 0.5) * 7;
        ctx.fillStyle = `hsl(${hh} ${s}% ${l}%)`;
        ctx.fillRect(x + off + 2, r * bh + 2, bw - 4, bh - 4);
        ctx.fillStyle = 'rgba(255,226,196,0.075)';
        ctx.fillRect(x + off + 2, r * bh + 2, bw - 4, 2);
        ctx.fillStyle = 'rgba(30,10,5,0.16)';
        ctx.fillRect(x + off + 2, r * bh + bh - 4, bw - 4, 2);
        if (rng() > 0.72) {
          ctx.fillStyle = `rgba(30,12,8,${0.05 + rng() * 0.1})`;
          ctx.fillRect(x + off + 6, r * bh + 5, bw * 0.4, bh * 0.5);
        }
      }
    }
    noise(ctx, w, h, 0.09, 14000, rng, 1.2);
    blotches(ctx, w, h, rng, 'rgba(20,8,4,ALPHA)', 26, 30, 120, 0.12);
  };
}

// —— 石材砌块 ——
function drawStone(base, joint, seed, irregular = 0.5) {
  return (ctx, w, h, rng) => {
    ctx.fillStyle = joint;
    ctx.fillRect(0, 0, w, h);
    const rows = 6;
    const bh = h / rows;
    for (let r = 0; r < rows; r++) {
      let x = -40 + (r % 2) * 54;
      while (x < w) {
        const bw = 92 + rng() * 78;
        const l = base.l + (rng() - 0.5) * 11;
        ctx.fillStyle = `hsl(${base.h + (rng() - 0.5) * 6} ${base.s}% ${l}%)`;
        ctx.fillRect(x + 3, r * bh + 3, bw - 6, bh - 6);
        // 倒角高光
        ctx.fillStyle = 'rgba(255,245,228,0.14)';
        ctx.fillRect(x + 3, r * bh + 3, bw - 6, 3);
        ctx.fillStyle = 'rgba(20,14,8,0.16)';
        ctx.fillRect(x + 3, r * bh + bh - 6, bw - 6, 3);
        // 石面颗粒
        for (let k = 0; k < 26; k++) {
          ctx.fillStyle = rng() > 0.5 ? 'rgba(255,245,225,0.06)' : 'rgba(25,18,10,0.07)';
          ctx.fillRect(x + 5 + rng() * (bw - 12), r * bh + 5 + rng() * (bh - 12), 1 + rng() * 2, 1 + rng() * 2);
        }
        x += bw;
      }
    }
    noise(ctx, w, h, 0.08, 11000, rng, 1.4);
  };
}

// —— 灰塑 / 抹灰 ——
function drawPlaster(hue, sat, light, seed, stains = true) {
  return (ctx, w, h, rng) => {
    ctx.fillStyle = `hsl(${hue} ${sat}% ${light}%)`;
    ctx.fillRect(0, 0, w, h);
    // 大块色差
    blotches(ctx, w, h, rng, `hsla(${hue + 6},${sat}%,${light + 7}%,ALPHA)`, 20, 60, 220, 0.5);
    blotches(ctx, w, h, rng, `hsla(${hue - 8},${sat + 4}%,${light - 12}%,ALPHA)`, 16, 50, 180, 0.35);
    if (stains) {
      // 雨水垂痕
      for (let i = 0; i < 18; i++) {
        const x = rng() * w;
        const y = rng() * h * 0.5;
        const len = 40 + rng() * 150;
        const g = ctx.createLinearGradient(x, y, x, y + len);
        g.addColorStop(0, 'rgba(40,28,18,0.09)');
        g.addColorStop(1, 'rgba(40,28,18,0)');
        ctx.fillStyle = g;
        ctx.fillRect(x, y, 2 + rng() * 5, len);
      }
    }
    // 细微裂纹
    for (let i = 0; i < 5; i++) {
      ctx.strokeStyle = 'rgba(45,32,20,0.12)';
      ctx.lineWidth = 0.7;
      ctx.beginPath();
      let x = rng() * w;
      let y = rng() * h;
      ctx.moveTo(x, y);
      for (let k = 0; k < 5; k++) {
        x += (rng() - 0.5) * 24;
        y += rng() * 16;
        ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    noise(ctx, w, h, 0.07, 16000, rng, 1.1);
  };
}

// —— 瓦面 ——
function drawRoof(base, seed, grey = false) {
  return (ctx, w, h, rng) => {
    ctx.fillStyle = grey ? '#14181d' : '#24100b';
    ctx.fillRect(0, 0, w, h);
    const colW = 22;
    const rowH = 40;
    for (let x = 0; x < w + colW; x += colW) {
      // 筒瓦
      const g = ctx.createLinearGradient(x, 0, x + colW, 0);
      const l = base.l + (rng() - 0.5) * 8;
      g.addColorStop(0, `hsl(${base.h} ${base.s}% ${l - 13}%)`);
      g.addColorStop(0.3, `hsl(${base.h} ${base.s}% ${l + 9}%)`);
      g.addColorStop(0.62, `hsl(${base.h} ${base.s}% ${l + 3}%)`);
      g.addColorStop(1, `hsl(${base.h} ${base.s}% ${l - 15}%)`);
      ctx.fillStyle = g;
      ctx.fillRect(x, 0, colW, h);
      ctx.fillStyle = 'rgba(0,0,0,0.38)';
      ctx.fillRect(x, 0, 3, h);
      ctx.fillStyle = 'rgba(255,224,190,0.09)';
      ctx.fillRect(x + 6, 0, 2, h);
    }
    for (let y = 0; y < h + rowH; y += rowH) {
      ctx.fillStyle = 'rgba(0,0,0,0.4)';
      ctx.fillRect(0, y, w, 7);
      ctx.fillStyle = 'rgba(255,214,170,0.11)';
      ctx.fillRect(0, y + 7, w, 2);
      // 瓦当
      for (let x = 8; x < w; x += colW) {
        ctx.fillStyle = `hsla(${base.h},${base.s}%,${base.l + 16}%,0.5)`;
        ctx.beginPath();
        ctx.arc(x + colW * 0.4, y + 9, 4.5, 0, Math.PI);
        ctx.fill();
        ctx.fillStyle = 'rgba(0,0,0,0.25)';
        ctx.beginPath();
        ctx.arc(x + colW * 0.4, y + 9, 2.2, 0, Math.PI);
        ctx.fill();
      }
    }
    noise(ctx, w, h, 0.12, 14000, rng, 1.2);
    blotches(ctx, w, h, rng, 'rgba(15,10,8,ALPHA)', 24, 40, 150, 0.24);
  };
}

// —— 广场铺地（同心扇形石） ——
function drawPlaza(seed) {
  return (ctx, w, h, rng) => {
    const cx = w / 2;
    const cy = h / 2;
    ctx.fillStyle = '#4c4a45';
    ctx.fillRect(0, 0, w, h);
    const rings = 7;
    const maxR = w * 0.5;
    for (let ring = rings; ring >= 0; ring--) {
      const r0 = (ring / rings) * maxR;
      const r1 = ((ring + 1) / rings) * maxR;
      const segments = 18 + ring * 6;
      for (let s = 0; s < segments; s++) {
        const a0 = (s / segments) * Math.PI * 2 + ring * 0.12;
        const a1 = ((s + 1) / segments) * Math.PI * 2 + ring * 0.12;
        const l = 40 + rng() * 9;
        const hue = 34 + rng() * 8;
        ctx.fillStyle = `hsl(${hue} ${6 + rng() * 5}% ${l}%)`;
        ctx.beginPath();
        ctx.arc(cx, cy, r1 - 2.5, a0 + 0.004, a1 - 0.004);
        ctx.arc(cx, cy, r0 + 2.5, a1 - 0.004, a0 + 0.004, true);
        ctx.closePath();
        ctx.fill();
      }
    }
    // 圆环压边
    for (let ring = 1; ring <= rings; ring++) {
      ctx.strokeStyle = 'rgba(28,26,22,0.55)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(cx, cy, (ring / rings) * maxR, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255,236,206,0.07)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(cx, cy, (ring / rings) * maxR + 2, 0, Math.PI * 2);
      ctx.stroke();
    }
    // 中心纹样
    ctx.strokeStyle = 'rgba(201,166,106,0.4)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * 18, cy + Math.sin(a) * 18);
      ctx.lineTo(cx + Math.cos(a) * 52, cy + Math.sin(a) * 52);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(cx, cy, 14, 0, Math.PI * 2);
    ctx.stroke();
    noise(ctx, w, h, 0.09, 30000, rng, 1.3);
    blotches(ctx, w, h, rng, 'rgba(20,16,12,ALPHA)', 40, 20, 90, 0.16);
  };
}

// —— 石板路面 ——
function drawPaving(seed) {
  return (ctx, w, h, rng) => {
    ctx.fillStyle = '#33322e';
    ctx.fillRect(0, 0, w, h);
    const rows = 5;
    const bh = h / rows;
    for (let r = 0; r < rows; r++) {
      let x = -(r % 2) * 50;
      while (x < w) {
        const bw = 70 + rng() * 55;
        const l = 30 + rng() * 8;
        ctx.fillStyle = `hsl(${36 + rng() * 9} ${4 + rng() * 4}% ${l}%)`;
        ctx.fillRect(x + 3, r * bh + 3, bw - 6, bh - 6);
        ctx.fillStyle = 'rgba(255,240,214,0.06)';
        ctx.fillRect(x + 3, r * bh + 3, bw - 6, 2);
        ctx.fillStyle = 'rgba(0,0,0,0.15)';
        ctx.fillRect(x + 3, r * bh + bh - 5, bw - 6, 2);
        x += bw;
      }
    }
    noise(ctx, w, h, 0.1, 9000, rng, 1.2);
    blotches(ctx, w, h, rng, 'rgba(10,10,10,ALPHA)', 24, 24, 100, 0.22);
  };
}

// —— 木作 ——
function drawWood(seed) {
  return (ctx, w, h, rng) => {
    ctx.fillStyle = '#3a2417';
    ctx.fillRect(0, 0, w, h);
    const planks = 7;
    const pw = w / planks;
    for (let p = 0; p < planks; p++) {
      const l = 18 + rng() * 8;
      ctx.fillStyle = `hsl(${22 + rng() * 8} ${32 + rng() * 12}% ${l}%)`;
      ctx.fillRect(p * pw + 1.5, 0, pw - 3, h);
      ctx.fillStyle = 'rgba(0,0,0,0.3)';
      ctx.fillRect(p * pw, 0, 2, h);
      // 木纹
      for (let i = 0; i < 10; i++) {
        ctx.strokeStyle = `rgba(20,10,5,${0.06 + rng() * 0.1})`;
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        const y = rng() * h;
        ctx.moveTo(p * pw + 3, y);
        ctx.bezierCurveTo(p * pw + pw * 0.3, y + 10, p * pw + pw * 0.6, y - 8, p * pw + pw - 3, y + 4);
        ctx.stroke();
      }
    }
    noise(ctx, w, h, 0.06, 6000, rng, 1);
  };
}

// —— 窗（发光内景） ——
function drawWindow(warmth = 1, dim = false, cool = false) {
  return (ctx, w, h, rng) => {
    ctx.fillStyle = '#1a130d';
    ctx.fillRect(0, 0, w, h);
    const pad = 14;
    const iw = w - pad * 2;
    const ih = h - pad * 2;
    let top, bottom;
    if (cool) {
      top = 'rgba(168,196,214,0.85)';
      bottom = 'rgba(80,110,140,0.75)';
    } else if (dim) {
      top = 'rgba(255,201,132,0.42)';
      bottom = 'rgba(150,92,42,0.4)';
    } else {
      const wdt = warmth;
      top = `rgba(255,${Math.round(218 * wdt)},${Math.round(150 * wdt)},0.97)`;
      bottom = `rgba(255,${Math.round(142 * wdt)},${Math.round(52 * wdt)},0.95)`;
    }
    const g = ctx.createLinearGradient(0, pad, 0, h - pad);
    g.addColorStop(0, top);
    g.addColorStop(0.62, bottom);
    g.addColorStop(1, dim ? 'rgba(70,40,18,0.35)' : 'rgba(255,150,70,0.8)');
    ctx.fillStyle = g;
    ctx.fillRect(pad, pad, iw, ih);

    // 窗帘 / 室内剪影
    ctx.fillStyle = 'rgba(60,26,10,0.35)';
    ctx.fillRect(pad, pad, iw * 0.16, ih);
    ctx.fillRect(pad + iw * 0.84, pad, iw * 0.16, ih);
    // 窗内暖光变化
    const glow = ctx.createRadialGradient(w * 0.4, h * 0.68, 4, w * 0.4, h * 0.68, iw * 0.7);
    glow.addColorStop(0, 'rgba(255,205,130,0.30)');
    glow.addColorStop(1, 'rgba(255,150,70,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(pad, pad, iw, ih);
    // 窗棂
    ctx.fillStyle = '#241a12';
    ctx.fillRect(w * 0.5 - 4, pad, 8, ih);
    ctx.fillRect(pad, h * 0.42, iw, 7);
    ctx.fillStyle = 'rgba(255,230,190,0.18)';
    ctx.fillRect(pad, h * 0.42 + 7, iw, 2);
    // 玻璃反光
    const gg = ctx.createLinearGradient(pad, pad, w - pad, h - pad);
    gg.addColorStop(0, 'rgba(255,255,255,0.18)');
    gg.addColorStop(0.35, 'rgba(255,255,255,0.02)');
    gg.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = gg;
    ctx.fillRect(pad, pad, iw, ih);
    // 外框
    ctx.strokeStyle = '#0f0b08';
    ctx.lineWidth = 10;
    ctx.strokeRect(pad - 3, pad - 3, iw + 6, ih + 6);
  };
}

// —— 钟盘 ——
function drawClock() {
  return (ctx, w, h, rng) => {
    const cx = w / 2;
    const cy = h / 2;
    const R = w * 0.47;
    ctx.fillStyle = '#d9c39a';
    ctx.fillRect(0, 0, w, h);
    const g = ctx.createRadialGradient(cx, cy - R * 0.3, R * 0.1, cx, cy, R);
    g.addColorStop(0, '#f8ecd0');
    g.addColorStop(0.75, '#e8d3a8');
    g.addColorStop(1, '#c9ad7e');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, R, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#3a2a18';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.arc(cx, cy, R - 5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(120,90,50,0.7)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy, R * 0.84, 0, Math.PI * 2);
    ctx.stroke();
    // 刻度
    for (let i = 0; i < 60; i++) {
      const a = (i / 60) * Math.PI * 2 - Math.PI / 2;
      const major = i % 5 === 0;
      const r1 = R * (major ? 0.8 : 0.86);
      const r2 = R * 0.93;
      ctx.strokeStyle = major ? '#3a2a18' : 'rgba(65,45,25,0.65)';
      ctx.lineWidth = major ? 5 : 2;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
      ctx.lineTo(cx + Math.cos(a) * r2, cy + Math.sin(a) * r2);
      ctx.stroke();
    }
    // 罗马数字
    const nums = ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];
    ctx.fillStyle = '#3a2a18';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '600 34px "Times New Roman", serif';
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 - Math.PI / 2;
      ctx.fillText(nums[i], cx + Math.cos(a) * R * 0.64, cy + Math.sin(a) * R * 0.64);
    }
    // 轴心
    ctx.fillStyle = '#c9a25a';
    ctx.beginPath();
    ctx.arc(cx, cy, 7, 0, Math.PI * 2);
    ctx.fill();
    // 铜绿做旧
    blotches(ctx, w, h, rng, 'rgba(88,60,30,ALPHA)', 8, 20, 70, 0.08);
  };
}

// —— 店招 ——
function drawSign(text, sub) {
  return (ctx, w, h, rng) => {
    ctx.fillStyle = '#3a1712';
    ctx.fillRect(0, 0, w, h);
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, 'rgba(120,58,32,0.55)');
    g.addColorStop(1, 'rgba(35,12,8,0.9)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#c9a25a';
    ctx.lineWidth = 5;
    ctx.strokeRect(7, 7, w - 14, h - 14);
    ctx.strokeStyle = 'rgba(232,200,138,0.45)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(15, 15, w - 30, h - 30);
    ctx.fillStyle = '#f0d49a';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '600 76px "STKaiti","KaiTi","Microsoft YaHei",serif';
    ctx.shadowColor = 'rgba(255,190,100,0.6)';
    ctx.shadowBlur = 16;
    ctx.fillText(text, w / 2, h / 2 + 2);
    ctx.shadowBlur = 0;
    if (sub) {
      ctx.fillStyle = 'rgba(232,200,138,0.55)';
      ctx.font = '20px "Helvetica Neue",Arial,sans-serif';
      ctx.letterSpacing = '6px';
      ctx.fillText(sub, w / 2, h - 24);
    }
    noise(ctx, w, h, 0.05, 2000, rng, 1);
  };
}

// —— 条纹雨棚 ——
function drawAwning() {
  return (ctx, w, h, rng) => {
    const stripes = 8;
    const sw = w / stripes;
    for (let i = 0; i < stripes; i++) {
      ctx.fillStyle = i % 2 ? '#d8c9ae' : '#8e2f28';
      ctx.fillRect(i * sw, 0, sw, h);
      const g = ctx.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, 'rgba(255,240,210,0.16)');
      g.addColorStop(1, 'rgba(0,0,0,0.32)');
      ctx.fillStyle = g;
      ctx.fillRect(i * sw, 0, sw, h);
    }
    noise(ctx, w, h, 0.05, 1200, rng, 1);
  };
}

// —— 光斑 / 粒子贴图 ——
function drawGlow(inner = 'rgba(255,244,220,1)', mid = 'rgba(255,196,110,0.55)') {
  return (ctx, w, h) => {
    const g = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    g.addColorStop(0, inner);
    g.addColorStop(0.22, mid);
    g.addColorStop(0.6, 'rgba(255,150,60,0.12)');
    g.addColorStop(1, 'rgba(255,120,30,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  };
}

function drawSoftDot() {
  return (ctx, w, h) => {
    const g = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.4, 'rgba(255,255,255,0.65)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  };
}

export const glowTexture = () => TEX.glow;
export const softDotTexture = () => TEX.softDot;

/* ------------------------------------------------------------------ */

export const Materials = {};
export const TextureUnits = {
  brick: 2.4,
  stone: 2.0,
  plaster: 2.8,
  roof: 1.8,
  paving: 2.6,
  wood: 1.5,
  concrete: 2.6,
};

export function initMaterials() {
  if (ready) return Materials;
  ready = true;

  TEX.brickRed = toTexture(makeCanvas(512, 512, drawBrick(12, 44, 33, '#998872', 11), 11));
  TEX.brickRedDark = toTexture(makeCanvas(512, 512, drawBrick(8, 40, 25, '#7a6a59', 12), 12));
  TEX.brickOchre = toTexture(makeCanvas(512, 512, drawBrick(24, 30, 39, '#a49580', 13), 13));
  TEX.brickGrey = toTexture(makeCanvas(512, 512, drawBrick(210, 6, 29, '#847e74', 14), 14));
  TEX.brickCharcoal = toTexture(makeCanvas(512, 512, drawBrick(214, 8, 20, '#65625c', 15), 15));

  TEX.stoneLight = toTexture(makeCanvas(512, 512, drawStone({ h: 38, s: 13, l: 61 }, '#877b69', 21), 21));
  TEX.stoneWarm = toTexture(makeCanvas(512, 512, drawStone({ h: 34, s: 15, l: 48 }, '#6a5f51', 22), 22));
  TEX.stoneDark = toTexture(makeCanvas(512, 512, drawStone({ h: 40, s: 6, l: 32 }, '#3d3a35', 23), 23));
  TEX.stoneQuay = toTexture(makeCanvas(512, 512, drawStone({ h: 38, s: 6, l: 37 }, '#32312d', 24), 24));

  TEX.plasterCream = toTexture(makeCanvas(512, 512, drawPlaster(38, 18, 70, 31), 31));
  TEX.plasterWarm = toTexture(makeCanvas(512, 512, drawPlaster(32, 18, 58, 32), 32));
  TEX.plasterWhite = toTexture(makeCanvas(512, 512, drawPlaster(42, 10, 81, 33, false), 33));
  TEX.plasterGrey = toTexture(makeCanvas(512, 512, drawPlaster(210, 6, 38, 34), 34));

  TEX.roofRed = toTexture(makeCanvas(512, 512, drawRoof({ h: 11, s: 42, l: 30 }, 41), 41));
  TEX.roofGrey = toTexture(makeCanvas(512, 512, drawRoof({ h: 212, s: 5, l: 19 }, 42, true), 42));

  TEX.plaza = toTexture(makeCanvas(1024, 1024, drawPlaza(51), 51), { repeat: false });
  TEX.paving = toTexture(makeCanvas(512, 512, drawPaving(52), 52));
  TEX.wood = toTexture(makeCanvas(512, 512, drawWood(61), 61));
  TEX.awning = toTexture(makeCanvas(256, 128, drawAwning(), 62));

  TEX.windowWarm = toTexture(makeCanvas(256, 352, drawWindow(1.0, false, false)), { repeat: false });
  TEX.windowAmber = toTexture(makeCanvas(256, 352, drawWindow(0.82, false, false)), { repeat: false });
  TEX.windowDim = toTexture(makeCanvas(256, 352, drawWindow(0.5, true, false)), { repeat: false });
  TEX.windowCool = toTexture(makeCanvas(256, 352, drawWindow(0.6, false, true)), { repeat: false });

  TEX.sign1 = toTexture(makeCanvas(512, 144, drawSign('赤坎酒家', 'CHIKAN RESTAURANT')), { repeat: false });
  TEX.sign2 = toTexture(makeCanvas(512, 144, drawSign('僑鄉茶樓', 'TEA HOUSE')), { repeat: false });
  TEX.sign3 = toTexture(makeCanvas(512, 144, drawSign('華興照相', 'PHOTO STUDIO')), { repeat: false });
  TEX.sign4 = toTexture(makeCanvas(512, 144, drawSign('金舖', 'GOLD SMITH')), { repeat: false });
  TEX.clock = toTexture(makeCanvas(512, 512, drawClock()), { repeat: false });

  TEX.glow = toTexture(makeCanvas(128, 128, drawGlow()), { repeat: false });
  TEX.softDot = toTexture(makeCanvas(64, 64, drawSoftDot()), { repeat: false });
  TEX.starGlow = toTexture(makeCanvas(256, 256, drawGlow('rgba(255,255,245,1)', 'rgba(255,222,150,0.6)')), { repeat: false });

  const std = (opts) => new THREE.MeshStandardMaterial({ roughness: 0.92, metalness: 0.02, ...opts });

  Materials.brickRed = std({ map: TEX.brickRed, bumpMap: TEX.brickRed, bumpScale: 0.028, color: 0xffffff });
  Materials.brickRedDeep = std({ map: TEX.brickRedDark, bumpMap: TEX.brickRedDark, bumpScale: 0.028 });
  Materials.brickOchre = std({ map: TEX.brickOchre, bumpMap: TEX.brickOchre, bumpScale: 0.028 });
  Materials.brickGrey = std({ map: TEX.brickGrey, bumpMap: TEX.brickGrey, bumpScale: 0.025 });
  Materials.brickCharcoal = std({ map: TEX.brickCharcoal, bumpMap: TEX.brickCharcoal, bumpScale: 0.025 });

  Materials.stoneLight = std({ map: TEX.stoneLight, bumpMap: TEX.stoneLight, bumpScale: 0.02, roughness: 0.88 });
  Materials.stoneWarm = std({ map: TEX.stoneWarm, bumpMap: TEX.stoneWarm, bumpScale: 0.02, roughness: 0.9 });
  Materials.stoneDark = std({ map: TEX.stoneDark, bumpMap: TEX.stoneDark, bumpScale: 0.02 });
  Materials.stoneQuay = std({ map: TEX.stoneQuay, bumpMap: TEX.stoneQuay, bumpScale: 0.03 });

  Materials.plasterCream = std({ map: TEX.plasterCream, bumpMap: TEX.plasterCream, bumpScale: 0.012, roughness: 0.95 });
  Materials.plasterWarm = std({ map: TEX.plasterWarm, bumpMap: TEX.plasterWarm, bumpScale: 0.012, roughness: 0.95 });
  Materials.plasterWhite = std({ map: TEX.plasterWhite, bumpMap: TEX.plasterWhite, bumpScale: 0.01, roughness: 0.95 });
  Materials.plasterGrey = std({ map: TEX.plasterGrey, bumpMap: TEX.plasterGrey, bumpScale: 0.012, roughness: 0.95 });

  Materials.roofRed = std({ map: TEX.roofRed, bumpMap: TEX.roofRed, bumpScale: 0.045, roughness: 0.9 });
  Materials.roofGrey = std({ map: TEX.roofGrey, bumpMap: TEX.roofGrey, bumpScale: 0.045, roughness: 0.88 });

  Materials.paving = std({ map: TEX.paving, bumpMap: TEX.paving, bumpScale: 0.03, roughness: 0.86 });
  Materials.plaza = std({ map: TEX.plaza, roughness: 0.84, metalness: 0.02 });
  Materials.wood = std({ map: TEX.wood, bumpMap: TEX.wood, bumpScale: 0.014, roughness: 0.78 });
  Materials.woodDark = std({ map: TEX.wood, color: 0x5a4030, roughness: 0.8 });
  Materials.awning = std({ map: TEX.awning, roughness: 0.9, side: THREE.DoubleSide });

  Materials.windowWarm = new THREE.MeshStandardMaterial({
    map: TEX.windowWarm, emissiveMap: TEX.windowWarm, emissive: 0xffb264,
    emissiveIntensity: 1.0, roughness: 0.4, metalness: 0.0, color: 0xffffff,
  });
  Materials.windowAmber = new THREE.MeshStandardMaterial({
    map: TEX.windowAmber, emissiveMap: TEX.windowAmber, emissive: 0xff9d4d,
    emissiveIntensity: 0.85, roughness: 0.4, color: 0xffffff,
  });
  Materials.windowDim = new THREE.MeshStandardMaterial({
    map: TEX.windowDim, emissiveMap: TEX.windowDim, emissive: 0xffb06a,
    emissiveIntensity: 0.45, roughness: 0.45, color: 0xffffff,
  });
  Materials.windowCool = new THREE.MeshStandardMaterial({
    map: TEX.windowCool, emissiveMap: TEX.windowCool, emissive: 0x9fc3e0,
    emissiveIntensity: 0.5, roughness: 0.35, color: 0xffffff,
  });

  Materials.sign1 = std({ map: TEX.sign1, emissiveMap: TEX.sign1, emissive: 0xffb066, emissiveIntensity: 0.55, roughness: 0.7 });
  Materials.sign2 = std({ map: TEX.sign2, emissiveMap: TEX.sign2, emissive: 0xffb066, emissiveIntensity: 0.55, roughness: 0.7 });
  Materials.sign3 = std({ map: TEX.sign3, emissiveMap: TEX.sign3, emissive: 0xffb066, emissiveIntensity: 0.55, roughness: 0.7 });
  Materials.sign4 = std({ map: TEX.sign4, emissiveMap: TEX.sign4, emissive: 0xffb066, emissiveIntensity: 0.55, roughness: 0.7 });
  Materials.clockFace = new THREE.MeshStandardMaterial({
    map: TEX.clock, emissiveMap: TEX.clock, emissive: 0xffc27a, emissiveIntensity: 0.35,
    roughness: 0.62, metalness: 0.05,
  });

  Materials.iron = new THREE.MeshStandardMaterial({ color: 0x1c1c1e, roughness: 0.52, metalness: 0.65 });
  Materials.ironWarm = new THREE.MeshStandardMaterial({ color: 0x30271f, roughness: 0.55, metalness: 0.55 });
  Materials.gold = new THREE.MeshStandardMaterial({ color: 0xc9a25a, roughness: 0.32, metalness: 0.85 });
  Materials.goldBright = new THREE.MeshStandardMaterial({
    color: 0xffdda0, emissive: 0xffb35e, emissiveIntensity: 0.6, roughness: 0.28, metalness: 0.7,
  });
  Materials.copper = new THREE.MeshStandardMaterial({ color: 0x8a5f3c, roughness: 0.38, metalness: 0.75 });
  Materials.white = new THREE.MeshStandardMaterial({ color: 0xe8dfcc, roughness: 0.85 });
  Materials.redPaint = new THREE.MeshStandardMaterial({ color: 0x8f2f28, roughness: 0.6 });
  Materials.creamPaint = new THREE.MeshStandardMaterial({ color: 0xd9c8a9, roughness: 0.7 });
  Materials.lampGlass = new THREE.MeshStandardMaterial({
    color: 0xffd9a0, emissive: 0xffb257, emissiveIntensity: 2.0, roughness: 0.3, metalness: 0.1,
  });
  Materials.lampGlassCool = new THREE.MeshStandardMaterial({
    color: 0xcfe8ff, emissive: 0x8fc6ff, emissiveIntensity: 1.3, roughness: 0.3,
  });
  Materials.star = new THREE.MeshStandardMaterial({
    color: 0xffe9b8, emissive: 0xffc463, emissiveIntensity: 2.0, metalness: 0.45, roughness: 0.24,
  });
  Materials.treeGreen = new THREE.MeshStandardMaterial({ color: 0x22452a, roughness: 0.92, metalness: 0.0 });
  Materials.treeGreenLight = new THREE.MeshStandardMaterial({ color: 0x315933, roughness: 0.92 });
  Materials.giftRed = new THREE.MeshStandardMaterial({ color: 0x9b2c26, roughness: 0.55 });
  Materials.giftGreen = new THREE.MeshStandardMaterial({ color: 0x264a34, roughness: 0.55 });
  Materials.giftCream = new THREE.MeshStandardMaterial({ color: 0xc9b898, roughness: 0.6 });
  Materials.giftGold = new THREE.MeshStandardMaterial({ color: 0xb08a4a, roughness: 0.4, metalness: 0.5 });
  Materials.ribbon = new THREE.MeshStandardMaterial({ color: 0xd8b36f, roughness: 0.35, metalness: 0.5 });

  Materials.glowPool = new THREE.MeshBasicMaterial({
    map: TEX.glow, color: 0xffa858, transparent: true, opacity: 0.32,
    blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
  });
  Materials.glowSprite = new THREE.SpriteMaterial({
    map: TEX.glow, color: 0xffc178, transparent: true, opacity: 0.62,
    blending: THREE.AdditiveBlending, depthWrite: false,
  });
  Materials.glowSpriteCool = new THREE.SpriteMaterial({
    map: TEX.glow, color: 0x9cc8ff, transparent: true, opacity: 0.5,
    blending: THREE.AdditiveBlending, depthWrite: false,
  });

  return Materials;
}
