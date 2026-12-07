import * as THREE from 'three';
import { TAU, rand, clamp } from '../core/utils.js';
import { softDotTexture } from './materials.js';

/* ------------------------------------------------------------------ *
 *  夜空 / 星空 / 雪 / 烟花 / 驯鹿雪橇
 * ------------------------------------------------------------------ */

export function createSky(mats, rng) {
  const group = new THREE.Group();
  group.name = 'sky';

  const dome = buildDome();
  group.add(dome);

  const stars = buildStars(mats, rng);
  group.add(stars);

  const snow = buildSnow(mats, rng);
  group.add(snow.points);

  const fireworks = new Fireworks(mats, rng);
  group.add(fireworks.points);
  group.add(fireworks.trailPoints);

  const santa = createSanta(mats, rng);
  group.add(santa.group);
  group.add(santa.trail);

  return {
    group,
    fireworks,
    snow,
    setSnow(v) { snow.points.visible = v; },
    update(dt, time) {
      fireworks.update(dt, time);
      snow.update(dt, time);
      santa.update(dt, time);
    },
  };
}

/* ------------------------------- 天穹 ------------------------------- */
function buildDome() {
  const uniforms = {
    uZenith: { value: new THREE.Color(0x02050c) },
    uMid: { value: new THREE.Color(0x07152b) },
    uHorizon: { value: new THREE.Color(0x16294a) },
    uGlow: { value: new THREE.Color(0x7a4a30) },
  };
  const material = new THREE.ShaderMaterial({
    uniforms,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uZenith;
      uniform vec3 uMid;
      uniform vec3 uHorizon;
      uniform vec3 uGlow;
      varying vec3 vDir;

      float hash21(vec2 p) {
        p = fract(p * vec2(123.34, 345.45));
        p += dot(p, p + 34.345);
        return fract(p.x * p.y);
      }
      float noise21(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        float a = hash21(i);
        float b = hash21(i + vec2(1.0, 0.0));
        float c = hash21(i + vec2(0.0, 1.0));
        float d = hash21(i + vec2(1.0, 1.0));
        return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
      }
      float fbm(vec2 p) {
        float v = 0.0;
        float a = 0.5;
        for (int i = 0; i < 4; i++) {
          v += a * noise21(p);
          p *= 2.03;
          a *= 0.5;
        }
        return v;
      }

      void main() {
        float h = clamp(vDir.y, -0.25, 1.0);
        vec3 col = mix(uHorizon, uMid, smoothstep(-0.02, 0.34, h));
        col = mix(col, uZenith, smoothstep(0.22, 0.92, h));
        // 地平线处的古镇暖光
        float glow = pow(max(0.0, 1.0 - abs(h) * 5.5), 3.0);
        col += uGlow * glow * 0.14;
        // 高空薄云
        vec2 uv = vec2(atan(vDir.z, vDir.x) * 0.8, vDir.y * 2.6);
        float cloud = fbm(uv * 2.2 + vec2(3.1, 1.7));
        float bandMask = smoothstep(0.0, 0.1, h) * (1.0 - smoothstep(0.28, 0.52, h));
        float clouds = smoothstep(0.48, 0.8, cloud) * bandMask;
        col = mix(col, vec3(0.035, 0.045, 0.075), clouds * 0.5);
        col += uGlow * clouds * 0.035;
        // 抖动，消除色带
        float dither = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453);
        col += (dither - 0.5) * 0.004;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(300, 40, 24), material);
  mesh.renderOrder = -10;
  mesh.frustumCulled = false;
  return mesh;
}

/* ------------------------------- 星空 ------------------------------- */
function buildStars(mats, rng) {
  const count = 950;
  const pos = [];
  const colors = [];
  const sizes = [];
  const phases = [];
  for (let i = 0; i < count; i++) {
    const u = rng();
    const v = rng();
    const theta = u * TAU;
    const y = Math.pow(v, 0.65);
    const r = 260;
    const horiz = Math.sqrt(1 - y * y);
    pos.push(Math.cos(theta) * horiz * r, y * r * 0.97 + 4, Math.sin(theta) * horiz * r);
    const warm = rng() > 0.82;
    colors.push(warm ? 1.0 : 0.82, warm ? 0.86 : 0.89, warm ? 0.68 : 1.0);
    sizes.push(0.9 + Math.pow(rng(), 2) * 2.6);
    phases.push(rng() * TAU);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('aColor', new THREE.Float32BufferAttribute(colors, 3));
  geo.setAttribute('aSize', new THREE.Float32BufferAttribute(sizes, 1));
  geo.setAttribute('aPhase', new THREE.Float32BufferAttribute(phases, 1));
  const material = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uMap: { value: mats.glowSprite.map } },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      attribute vec3 aColor;
      attribute float aSize;
      attribute float aPhase;
      uniform float uTime;
      varying vec3 vColor;
      varying float vA;
      void main() {
        vColor = aColor;
        vA = 0.35 + 0.65 * (0.5 + 0.5 * sin(uTime * 1.1 + aPhase));
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = aSize * (180.0 / -mv.z);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap;
      varying vec3 vColor;
      varying float vA;
      void main() {
        vec4 t = texture2D(uMap, gl_PointCoord);
        gl_FragColor = vec4(vColor, t.a * vA * 0.9);
      }
    `,
  });
  const points = new THREE.Points(geo, material);
  points.frustumCulled = false;
  points.renderOrder = -9;
  points.userData.update = (time) => { material.uniforms.uTime.value = time; };
  // 交给外部每帧更新
  points.onBeforeRender = () => { material.uniforms.uTime.value = performance.now() * 0.001; };
  return points;
}

/* ------------------------------- 雪 ------------------------------- */
function buildSnow(mats, rng) {
  const count = 1500;
  const pos = new Float32Array(count * 3);
  const speed = new Float32Array(count);
  const drift = new Float32Array(count);
  const baseX = new Float32Array(count);
  const baseZ = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    const x = (rng() - 0.5) * 110;
    const y = rng() * 44 - 1;
    const z = (rng() - 0.5) * 110;
    pos[i * 3] = x;
    pos[i * 3 + 1] = y;
    pos[i * 3 + 2] = z;
    baseX[i] = x;
    baseZ[i] = z;
    speed[i] = 0.3 + rng() * 0.9;
    drift[i] = rng() * TAU;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const material = new THREE.PointsMaterial({
    map: softDotTexture(),
    color: 0xe8f0ff,
    size: 0.13,
    sizeAttenuation: true,
    transparent: true,
    opacity: 0.62,
    depthWrite: false,
    blending: THREE.NormalBlending,
  });
  const points = new THREE.Points(geo, material);
  points.frustumCulled = false;
  points.renderOrder = 4;
  return {
    points,
    material,
    update(dt, time) {
      if (!points.visible) return;
      const arr = geo.attributes.position.array;
      for (let i = 0; i < count; i++) {
        let y = arr[i * 3 + 1] - speed[i] * dt * 1.15;
        if (y < -1.5) {
          y = 43 + Math.random() * 2;
          arr[i * 3] = (Math.random() - 0.5) * 110;
          arr[i * 3 + 2] = (Math.random() - 0.5) * 110;
        }
        arr[i * 3 + 1] = y;
        arr[i * 3] += Math.sin(time * 0.5 + drift[i]) * dt * 0.22;
        arr[i * 3 + 2] += Math.cos(time * 0.42 + drift[i]) * dt * 0.16;
      }
      geo.attributes.position.needsUpdate = true;
    },
  };
}

/* ------------------------------- 烟花 ------------------------------- */
class Fireworks {
  constructor(mats, rng) {
    this.rng = rng;
    this.max = 5200;
    this.cursor = 0;
    this.pos = new Float32Array(this.max * 3);
    this.col = new Float32Array(this.max * 3);
    this.size = new Float32Array(this.max);
    this.alpha = new Float32Array(this.max);
    this.vel = new Float32Array(this.max * 3);
    this.life = new Float32Array(this.max);
    this.maxLife = new Float32Array(this.max);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    geo.setAttribute('aColor', new THREE.BufferAttribute(this.col, 3));
    geo.setAttribute('aSize', new THREE.BufferAttribute(this.size, 1));
    geo.setAttribute('aAlpha', new THREE.BufferAttribute(this.alpha, 1));
    geo.setAttribute('aVel', new THREE.BufferAttribute(this.vel, 3));
    geo.setDrawRange(0, this.max);
    this.geo = geo;
    this.material = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {},
      vertexShader: /* glsl */ `
        attribute vec3 aColor;
        attribute float aSize;
        attribute float aAlpha;
        varying vec3 vColor;
        varying float vAlpha;
        void main() {
          vColor = aColor;
          vAlpha = aAlpha;
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = aSize * (420.0 / -mv.z);
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: /* glsl */ `
        varying vec3 vColor;
        varying float vAlpha;
        void main() {
          vec2 d = gl_PointCoord - 0.5;
          float r = length(d);
          float a = smoothstep(0.5, 0.02, r);
          if (a < 0.01) discard;
          gl_FragColor = vec4(vColor * 1.02, vAlpha * a);
        }
      `,
    });
    this.points = new THREE.Points(geo, this.material);
    this.points.frustumCulled = false;
    this.points.renderOrder = 6;
    // 尾迹层：沿速度方向拖出细碎光点，形成烟花绽放的拖尾
    this.trailMaterial = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: /* glsl */ `
        attribute vec3 aColor;
        attribute float aSize;
        attribute float aAlpha;
        attribute vec3 aVel;
        varying vec3 vColor;
        varying float vAlpha;
        void main() {
          vColor = aColor;
          vAlpha = aAlpha * 0.42;
          vec3 p = position - aVel * 0.085;
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          gl_PointSize = aSize * 0.85 * (420.0 / -mv.z);
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: /* glsl */ `
        varying vec3 vColor;
        varying float vAlpha;
        void main() {
          float r = length(gl_PointCoord - 0.5);
          float a = smoothstep(0.5, 0.0, r);
          if (a < 0.01) discard;
          gl_FragColor = vec4(vColor * 0.9, vAlpha * a);
        }
      `,
    });
    this.trailPoints = new THREE.Points(geo, this.trailMaterial);
    this.trailPoints.frustumCulled = false;
    this.trailPoints.renderOrder = 5;
    this.next = 2.2;
    this.launchSpots = [
      [-46, 12, -46], [16, 20, -52], [-22, 21, -58], [6, 15, -44],
    ];
    this.initial = [
      { t: 0.8, i: 0, palette: 'gold' },
      { t: 1.7, i: 1, palette: 'rose' },
    ];
    this.elapsed = 0;
    this.cleared = false;
  }

  burst(center, paletteName = 'gold', count = 280, power = 1) {
    const palettes = {
      gold: [[1.0, 0.55, 0.08], [1.0, 0.72, 0.2], [1.0, 0.4, 0.03], [1.0, 0.85, 0.42]],
      rose: [[1.0, 0.18, 0.3], [1.0, 0.35, 0.42], [1.0, 0.55, 0.58], [0.85, 0.08, 0.18]],
      ice: [[0.25, 0.5, 1.0], [0.4, 0.7, 1.0], [0.7, 0.85, 1.0], [0.12, 0.35, 0.9]],
      emerald: [[0.2, 0.85, 0.45], [0.5, 1.0, 0.65], [0.95, 0.72, 0.25], [0.08, 0.6, 0.32]],
    };
    const pal = palettes[paletteName] || palettes.gold;
    for (let i = 0; i < count; i++) {
      const idx = this.cursor;
      this.cursor = (this.cursor + 1) % this.max;
      const theta = this.rng() * TAU;
      const phi = Math.acos(2 * this.rng() - 1);
      const speed = (6.0 + Math.pow(this.rng(), 0.55) * 10.0) * power;
      const sx = Math.sin(phi) * Math.cos(theta);
      const sy = Math.cos(phi);
      const sz = Math.sin(phi) * Math.sin(theta);
      this.pos[idx * 3] = center.x + sx * 0.4;
      this.pos[idx * 3 + 1] = center.y + sy * 0.4;
      this.pos[idx * 3 + 2] = center.z + sz * 0.4;
      this.vel[idx * 3] = sx * speed;
      this.vel[idx * 3 + 1] = sy * speed * 0.85 + 0.4;
      this.vel[idx * 3 + 2] = sz * speed;
      const c = pal[Math.floor(this.rng() * pal.length)];
      this.col[idx * 3] = c[0];
      this.col[idx * 3 + 1] = c[1];
      this.col[idx * 3 + 2] = c[2];
      this.size[idx] = (0.75 + this.rng() * 1.05) * power;
      this.life[idx] = 1.7 + this.rng() * 1.5;
      this.maxLife[idx] = this.life[idx];
      this.alpha[idx] = 1;
    }
    // 中心闪光
    const idx = this.cursor;
    this.cursor = (this.cursor + 1) % this.max;
    this.pos.set([center.x, center.y, center.z], idx * 3);
    this.vel.set([0, 0, 0], idx * 3);
    this.col.set([1.0, 0.9, 0.72], idx * 3);
    this.size[idx] = 2.2;
    this.life[idx] = 0.2;
    this.maxLife[idx] = 0.28;
    this.alpha[idx] = 1;
    this.geo.attributes.position.needsUpdate = true;
    this.geo.attributes.aColor.needsUpdate = true;
    this.geo.attributes.aSize.needsUpdate = true;
    this.geo.attributes.aAlpha.needsUpdate = true;
    this.geo.attributes.aVel.needsUpdate = true;
  }

  volley() {
    const spots = this.launchSpots;
    this.burst(new THREE.Vector3(...spots[0]), 'gold', 380, 1.15);
    setTimeout(() => this.burst(new THREE.Vector3(...spots[1]), 'rose', 340, 1.0), 550);
    setTimeout(() => this.burst(new THREE.Vector3(...spots[2]), 'ice', 320, 0.95), 1100);
  }

  update(dt, time) {
    this.elapsed += dt;
    // 开场两次
    for (const b of this.initial) {
      if (!b.done && this.elapsed > b.t) {
        b.done = true;
        this.burst(new THREE.Vector3(...this.launchSpots[b.i]), b.palette, 380, 1.05);
      }
    }
    if (this.elapsed > this.next) {
      this.next = this.elapsed + 4.0 + this.rng() * 4.5;
      const spot = this.launchSpots[Math.floor(this.rng() * this.launchSpots.length)];
      const pal = ['gold', 'rose', 'ice', 'gold', 'emerald'][Math.floor(this.rng() * 5)];
      this.burst(new THREE.Vector3(...spot), pal, 320 + Math.floor(this.rng() * 100), 0.9);
    }

    const { pos, vel, life, maxLife, alpha, size } = this;
    let any = false;
    for (let i = 0; i < this.max; i++) {
      if (life[i] <= 0) continue;
      any = true;
      life[i] -= dt;
      if (life[i] <= 0) {
        alpha[i] = 0;
        size[i] = 0;
        continue;
      }
      const drag = Math.exp(-dt * 0.75);
      vel[i * 3] *= drag;
      vel[i * 3 + 1] *= drag;
      vel[i * 3 + 2] *= drag;
      vel[i * 3 + 1] -= 1.55 * dt;
      pos[i * 3] += vel[i * 3] * dt;
      pos[i * 3 + 1] += vel[i * 3 + 1] * dt;
      pos[i * 3 + 2] += vel[i * 3 + 2] * dt;
      const lf = life[i] / maxLife[i];
      alpha[i] = Math.pow(lf, 0.7) * (0.65 + 0.35 * Math.sin(time * 22 + i));
    }
    if (any) {
      this.geo.attributes.position.needsUpdate = true;
      this.geo.attributes.aAlpha.needsUpdate = true;
      this.geo.attributes.aSize.needsUpdate = true;
      this.geo.attributes.aVel.needsUpdate = true;
    }
  }
}

/* ------------------------------- 驯鹿雪橇 ------------------------------- */
function createSanta(mats, rng) {
  const group = new THREE.Group();
  group.name = 'santa';
  const inner = new THREE.Group();
  inner.scale.setScalar(1.12);
  group.add(inner);

  const red = new THREE.MeshStandardMaterial({ color: 0x8f1c1c, roughness: 0.55, metalness: 0.08 });
  const deepRed = new THREE.MeshStandardMaterial({ color: 0x5c1010, roughness: 0.6 });
  const gold = mats.goldBright;
  const fur = new THREE.MeshStandardMaterial({ color: 0xe8ddc8, roughness: 0.9 });
  const skin = new THREE.MeshStandardMaterial({ color: 0xd9a27a, roughness: 0.85 });
  const deerMat = new THREE.MeshStandardMaterial({ color: 0x6b4326, roughness: 0.88 });
  const deerLight = new THREE.MeshStandardMaterial({ color: 0x8a5c38, roughness: 0.88 });
  const antlerMat = new THREE.MeshStandardMaterial({ color: 0xa9865a, roughness: 0.7 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x20140d, roughness: 0.8 });

  // — 雪橇 —
  const sleigh = new THREE.Group();
  inner.add(sleigh);
  const profile = new THREE.Shape();
  profile.moveTo(-1.55, 0.55);
  profile.quadraticCurveTo(-1.85, 1.05, -1.5, 1.45);
  profile.quadraticCurveTo(-1.2, 1.62, -0.85, 1.4);
  profile.lineTo(0.1, 1.08);
  profile.quadraticCurveTo(0.85, 0.86, 1.25, 1.02);
  profile.quadraticCurveTo(1.62, 1.15, 1.55, 0.78);
  profile.lineTo(1.2, 0.32);
  profile.quadraticCurveTo(0, 0.16, -1.1, 0.34);
  profile.closePath();
  const bodyGeo = new THREE.ExtrudeGeometry(profile, { depth: 1.15, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 2, curveSegments: 12 });
  bodyGeo.translate(0, 0, -0.575);
  const body = new THREE.Mesh(bodyGeo, red);
  body.castShadow = true;
  sleigh.add(body);
  // 金色镶边
  const trim = new THREE.Mesh(new THREE.TorusGeometry(1.35, 0.035, 5, 28, Math.PI * 0.8), gold);
  trim.rotation.set(0, Math.PI / 2, 0.2);
  trim.scale.set(1, 0.75, 1);
  trim.position.set(0, 1.1, 0.58);
  sleigh.add(trim);
  const trim2 = trim.clone();
  trim2.position.z = -0.58;
  sleigh.add(trim2);
  // 座椅与靠背
  const seat = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.18, 0.95), deepRed);
  seat.position.set(-0.55, 0.95, 0);
  sleigh.add(seat);
  const back = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.9, 1.0), deepRed);
  back.position.set(-1.18, 1.3, 0);
  back.rotation.z = 0.15;
  sleigh.add(back);
  // 滑橇
  for (const z of [-0.72, 0.72]) {
    const pts = [
      new THREE.Vector3(-1.9, 0.02, z),
      new THREE.Vector3(-0.5, 0.32, z),
      new THREE.Vector3(1.2, 0.26, z),
      new THREE.Vector3(1.75, 0.6, z),
      new THREE.Vector3(1.85, 1.0, z),
      new THREE.Vector3(1.7, 1.22, z),
    ];
    const curve = new THREE.CatmullRomCurve3(pts);
    const runner = new THREE.Mesh(new THREE.TubeGeometry(curve, 24, 0.045, 5, false), gold);
    sleigh.add(runner);
    // 支柱
    for (const x of [-1.2, 0.4]) {
      const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.62, 5), gold);
      strut.position.set(x, 0.5, z);
      sleigh.add(strut);
    }
  }
  // 礼物袋与礼物盒
  const sack = new THREE.Mesh(new THREE.SphereGeometry(0.5, 12, 10), new THREE.MeshStandardMaterial({ color: 0x6d4a2c, roughness: 0.9 }));
  sack.scale.set(1, 0.9, 0.9);
  sack.position.set(-1.15, 1.35, 0.1);
  sleigh.add(sack);
  const gift1 = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.4, 0.45), mats.giftGreen);
  gift1.position.set(-1.6, 1.75, 0.2);
  sleigh.add(gift1);
  const ribbon = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.42, 0.08), mats.ribbon);
  ribbon.position.copy(gift1.position);
  sleigh.add(ribbon);

  // — 圣诞老人 —
  const santa = new THREE.Group();
  santa.position.set(-0.55, 1.0, 0);
  sleigh.add(santa);
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.34, 0.55, 4, 10), red);
  torso.position.set(0, 0.45, 0);
  santa.add(torso);
  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.14, 12), dark);
  belt.position.set(0, 0.25, 0);
  santa.add(belt);
  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.1, 0.04), gold);
  buckle.position.set(0, 0.25, 0.36);
  santa.add(buckle);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.25, 14, 12), skin);
  head.position.set(0.05, 1.0, 0);
  santa.add(head);
  const beard = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 10), fur);
  beard.scale.set(0.9, 0.95, 0.8);
  beard.position.set(0.14, 0.82, 0);
  santa.add(beard);
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), new THREE.MeshStandardMaterial({ color: 0xd98a72, roughness: 0.8 }));
  nose.position.set(0.27, 1.0, 0);
  santa.add(nose);
  const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.27, 0.11, 14), fur);
  brim.position.set(0.03, 1.15, 0);
  santa.add(brim);
  const hat = new THREE.Mesh(new THREE.ConeGeometry(0.25, 0.55, 14), red);
  hat.position.set(0.02, 1.45, 0);
  hat.rotation.z = -0.25;
  santa.add(hat);
  const pompom = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6), fur);
  pompom.position.set(-0.13, 1.68, 0);
  santa.add(pompom);
  // 手臂（一只挥舞）
  const arm1 = new THREE.Mesh(new THREE.CapsuleGeometry(0.09, 0.42, 3, 6), red);
  arm1.position.set(0.1, 0.62, 0.33);
  arm1.rotation.set(0.3, 0, 1.9);
  santa.add(arm1);
  const arm2 = new THREE.Mesh(new THREE.CapsuleGeometry(0.09, 0.5, 3, 6), red);
  arm2.position.set(0.1, 0.9, -0.3);
  arm2.rotation.set(-0.4, 0, -1.0);
  santa.add(arm2);
  const mitten = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 6), fur);
  mitten.position.set(-0.3, 1.02, -0.52);
  santa.add(mitten);

  // — 驯鹿 —
  const deers = [];
  const deerPositions = [
    [3.4, -0.9], [3.4, 0.9], [5.4, -0.9], [5.4, 0.9],
  ];
  // 雪橇组的暖色补光，让红袍与金色饰件在夜空中可读
  const sleighLight = new THREE.PointLight(0xffc27a, 42, 16, 2);
  sleighLight.position.set(2.2, 2.4, 0);
  inner.add(sleighLight);
  for (let i = 0; i < 4; i++) {
    const deer = buildDeer(i, deerMat, deerLight, antlerMat, dark, gold);
    deer.group.position.set(deerPositions[i][0], 0.95, deerPositions[i][1]);
    inner.add(deer.group);
    deers.push(deer);
    // 缰绳
    const pts = [
      new THREE.Vector3(1.45, 1.0, deerPositions[i][1] * 0.45),
      new THREE.Vector3(2.5, 1.55 + i * 0.02, deerPositions[i][1] * 0.7),
      new THREE.Vector3(deerPositions[i][0] - 0.2, 1.6, deerPositions[i][1] * 0.9),
    ];
    const curve = new THREE.CatmullRomCurve3(pts);
    const rein = new THREE.Mesh(new THREE.TubeGeometry(curve, 12, 0.012, 4, false), dark);
    inner.add(rein);
  }
  // 雪橇前牵引杆
  for (const z of [-0.9, 0.9]) {
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 3.2, 5), gold);
    shaft.rotation.z = Math.PI / 2;
    shaft.position.set(2.8, 1.05, z);
    inner.add(shaft);
  }

  // 金色尾迹
  const trail = new Trail(mats, rng);

  // 航迹
  const points = [];
  const N = 12;
  for (let i = 0; i < N; i++) {
    const a = (i / N) * TAU;
    points.push(new THREE.Vector3(
      Math.sin(a) * 22,
      15.4 + Math.sin(a * 2.0) * 1.4,
      -5 + Math.cos(a) * 7.5
    ));
  }
  const curve = new THREE.CatmullRomCurve3(points, true);
  let t = 0.42;
  const tmpM = new THREE.Matrix4();
  const up = new THREE.Vector3(0, 1, 0);
  const rollQ = new THREE.Quaternion();
  const pos = new THREE.Vector3();

  return {
    group,
    trail: trail.points,
    update(dt, time) {
      t = (t + dt * 0.0125) % 1;
      const p = curve.getPointAt(t);
      const tan = curve.getTangentAt(t).normalize();
      group.position.copy(p);
      const zAxis = new THREE.Vector3().crossVectors(tan, up).normalize();
      tmpM.makeBasis(tan, up, zAxis);
      group.quaternion.setFromRotationMatrix(tmpM);
      rollQ.setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.sin(time * 0.8) * 0.06);
      group.quaternion.multiply(rollQ);

      // 雪橇轻微起伏
      inner.position.y = Math.sin(time * 1.6) * 0.06;
      // 驯鹿奔跑
      for (let i = 0; i < deers.length; i++) {
        const d = deers[i];
        const phase = time * (5.0 + i * 0.24) + i * 1.7;
        d.legs.forEach((leg, k) => {
          leg.rotation.x = Math.sin(phase + (k % 2 ? Math.PI : 0)) * 0.55;
        });
        d.head.rotation.x = Math.sin(phase * 0.5) * 0.06;
        d.group.position.y = 0.95 + Math.sin(phase * 0.5) * 0.05;
      }
      // 缰绳尾迹
      const back = new THREE.Vector3(-2.2, 0.9, 0).applyQuaternion(group.quaternion).add(group.position);
      back.y += Math.sin(time * 2.1) * 0.05;
      trail.spawn(back, dt, time);
      trail.update(dt);
    },
  };
}

function buildDeer(index, bodyMat, lightMat, antlerMat, dark, gold) {
  const group = new THREE.Group();
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.5, 12, 10), bodyMat);
  body.scale.set(1.5, 0.8, 0.72);
  body.position.y = 0.55;
  group.add(body);
  const chest = new THREE.Mesh(new THREE.SphereGeometry(0.34, 10, 8), lightMat);
  chest.scale.set(0.9, 0.95, 0.85);
  chest.position.set(0.5, 0.5, 0);
  group.add(chest);
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 0.75, 8), bodyMat);
  neck.position.set(0.72, 0.95, 0);
  neck.rotation.z = -0.5;
  group.add(neck);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.27, 10, 8), lightMat);
  head.scale.set(1.25, 1.0, 0.82);
  head.position.set(0.98, 1.28, 0);
  group.add(head);
  const muzzle = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), bodyMat);
  muzzle.scale.set(1.35, 0.8, 0.85);
  muzzle.position.set(1.18, 1.19, 0);
  group.add(muzzle);
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.06, 6, 5), dark);
  nose.position.set(1.35, 1.2, 0);
  group.add(nose);
  for (const s of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.25, 5), bodyMat);
    ear.position.set(0.94, 1.48, s * 0.17);
    ear.rotation.set(s * 0.5, 0, -0.3);
    group.add(ear);
    // 鹿角
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.035, 0.6, 5), antlerMat);
    beam.position.set(1.0, 1.63, s * 0.13);
    beam.rotation.set(s * 0.35, 0, 0.5);
    group.add(beam);
    for (let k = 0; k < 2; k++) {
      const tine = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.025, 0.32, 5), antlerMat);
      tine.position.set(1.05 - k * 0.1, 1.82 + k * 0.1, s * (0.16 + k * 0.04));
      tine.rotation.set(s * 0.2, 0, 0.9);
      group.add(tine);
    }
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.21, 0.025, 4, 10), gold);
    collar.rotation.y = Math.PI / 2;
    collar.position.set(0.62, 1.02, 0);
    group.add(collar);
  }
  const legs = [];
  for (const fx of [-0.32, 0.36]) {
    for (const fz of [-0.22, 0.22]) {
      const leg = new THREE.Group();
      leg.position.set(fx, 0.42, fz);
      const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.04, 0.5, 5), bodyMat);
      upper.position.y = -0.2;
      leg.add(upper);
      const lower = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.028, 0.38, 5), lightMat);
      lower.position.y = -0.6;
      leg.add(lower);
      group.add(leg);
      legs.push(leg);
    }
  }
  const tail = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.3, 5), lightMat);
  tail.position.set(-0.72, 0.7, 0);
  tail.rotation.z = 1.9;
  group.add(tail);
  group.scale.setScalar(1.05 + index * 0.015);
  return { group, legs, head };
}

/* 雪橇尾迹 */
class Trail {
  constructor(mats, rng) {
    this.rng = rng;
    this.max = 460;
    this.pos = new Float32Array(this.max * 3);
    this.col = new Float32Array(this.max * 3);
    this.size = new Float32Array(this.max);
    this.alpha = new Float32Array(this.max);
    this.vel = new Float32Array(this.max * 3);
    this.life = new Float32Array(this.max);
    this.maxLife = new Float32Array(this.max);
    this.cursor = 0;
    this.acc = 0;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    geo.setAttribute('aColor', new THREE.BufferAttribute(this.col, 3));
    geo.setAttribute('aSize', new THREE.BufferAttribute(this.size, 1));
    geo.setAttribute('aAlpha', new THREE.BufferAttribute(this.alpha, 1));
    const material = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: /* glsl */ `
        attribute vec3 aColor;
        attribute float aSize;
        attribute float aAlpha;
        varying vec3 vColor;
        varying float vAlpha;
        void main() {
          vColor = aColor;
          vAlpha = aAlpha;
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = aSize * (420.0 / -mv.z);
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: /* glsl */ `
        varying vec3 vColor;
        varying float vAlpha;
        void main() {
          float r = length(gl_PointCoord - 0.5);
          float a = smoothstep(0.5, 0.0, r);
          if (a < 0.01) discard;
          gl_FragColor = vec4(vColor, vAlpha * a);
        }
      `,
    });
    this.points = new THREE.Points(geo, material);
    this.points.frustumCulled = false;
    this.points.renderOrder = 7;
    this.geo = geo;
  }

  spawn(back, dt, time) {
    this.acc += dt;
    const emit = 0.032;
    while (this.acc > emit) {
      this.acc -= emit;
      const i = this.cursor;
      this.cursor = (this.cursor + 1) % this.max;
      this.pos[i * 3] = back.x + (this.rng() - 0.5) * 0.6;
      this.pos[i * 3 + 1] = back.y + (this.rng() - 0.5) * 0.4;
      this.pos[i * 3 + 2] = back.z + (this.rng() - 0.5) * 0.6;
      this.vel[i * 3] = (this.rng() - 0.5) * 0.35;
      this.vel[i * 3 + 1] = -0.3 - this.rng() * 0.35;
      this.vel[i * 3 + 2] = (this.rng() - 0.5) * 0.35;
      const warm = this.rng();
      this.col[i * 3] = 1.0;
      this.col[i * 3 + 1] = 0.58 + warm * 0.22;
      this.col[i * 3 + 2] = 0.18 + warm * 0.24;
      this.size[i] = 0.2 + this.rng() * 0.35;
      this.life[i] = 0.7 + this.rng() * 0.9;
      this.maxLife[i] = this.life[i];
      this.alpha[i] = 1;
    }
    this.geo.attributes.position.needsUpdate = true;
    this.geo.attributes.aColor.needsUpdate = true;
    this.geo.attributes.aSize.needsUpdate = true;
    this.geo.attributes.aAlpha.needsUpdate = true;
  }

  update(dt) {
    let any = false;
    for (let i = 0; i < this.max; i++) {
      if (this.life[i] <= 0) continue;
      any = true;
      this.life[i] -= dt;
      if (this.life[i] <= 0) { this.alpha[i] = 0; this.size[i] = 0; continue; }
      this.pos[i * 3] += this.vel[i * 3] * dt;
      this.pos[i * 3 + 1] += this.vel[i * 3 + 1] * dt;
      this.pos[i * 3 + 2] += this.vel[i * 3 + 2] * dt;
      this.alpha[i] = Math.pow(this.life[i] / this.maxLife[i], 0.8) * 0.55;
    }
    if (any) {
      this.geo.attributes.position.needsUpdate = true;
      this.geo.attributes.aAlpha.needsUpdate = true;
      this.geo.attributes.aSize.needsUpdate = true;
    }
  }
}
