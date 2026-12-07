import * as THREE from 'three';
import { starShape, boxGeo, mergeStatic, cylGeo } from './geometry.js';
import { rand, TAU } from '../core/utils.js';

/* ------------------------------------------------------------------ *
 *  广场中央巨型圣诞树：分层树冠 / 螺旋灯串 / 彩球 / 金星 / 礼物
 * ------------------------------------------------------------------ */

const TREE_H = 10.6;
const BOTTOM_Y = 1.35;
const BASE_R = 3.95;

export function createChristmasTree(mats, rng) {
  const group = new THREE.Group();
  group.name = 'christmas-tree';
  const staticRoot = new THREE.Group();
  const dynamic = new THREE.Group();

  const platform = buildPlatform(mats);
  staticRoot.add(platform);

  buildTrunkAndFoliage(staticRoot, mats, rng);
  buildGifts(staticRoot, mats, rng);

  const { lights, lightsMat } = buildLights(mats, rng);
  group.add(lights);

  const ornaments = buildOrnaments(mats, rng);
  group.add(ornaments);

  const ribbons = buildRibbons(mats);
  group.add(ribbons);

  const star = buildStar(mats);
  group.add(star.group);

  // 地面光晕
  const pool = new THREE.Mesh(new THREE.PlaneGeometry(24, 24), mats.glowPool);
  pool.material = mats.glowPool.clone();
  pool.material.opacity = 0.5;
  pool.rotation.x = -Math.PI / 2;
  pool.position.y = 0.065;
  pool.renderOrder = 2;
  group.add(pool);

  const merged = mergeStatic(staticRoot);
  group.add(merged);

  // 树的灯光（作为主光源之一）
  const treeLight = new THREE.PointLight(0xffb264, 260, 42, 2);
  treeLight.position.set(0, 5.6, 0);
  treeLight.castShadow = false;
  group.add(treeLight);

  const baseLight = new THREE.PointLight(0xff9a4e, 55, 20, 2);
  baseLight.position.set(0, 1.8, 0);
  group.add(baseLight);

  const state = { lit: 0, target: 0, twinkle: 0 };

  return {
    group,
    star,
    treeLight,
    baseLight,
    lightsMat,
    setLit(v) { state.target = v; },
    finishLit() { state.target = 1; state.lit = 1; },
    update(dt, time) {
      state.lit += (state.target - state.lit) * Math.min(1, dt * 2.2);
      const lit = state.lit;
      lightsMat.uniforms.uTime.value = time;
      lightsMat.uniforms.uOpacity.value = 0.05 + lit * 0.9;
      treeLight.intensity = 24 + lit * 225 + Math.sin(time * 2.3) * 7 * lit;
      baseLight.intensity = 10 + lit * 42;
      star.group.scale.setScalar(0.7 + lit * 0.3);
      star.material.emissiveIntensity = 0.3 + lit * 1.4 + Math.sin(time * 2.8) * 0.18 * lit;
      star.light.intensity = 4 + lit * 24;
      star.halo.material.opacity = 0.1 + lit * 0.28 + Math.sin(time * 3.1) * 0.035;
      // 彩球轻微摆动
      ornaments.rotation.y = Math.sin(time * 0.18) * 0.008;
      ribbons.rotation.y = Math.sin(time * 0.16 + 0.6) * 0.006;
    },
  };
}

function radiusAt(t) {
  return Math.pow(1 - t, 0.92) * BASE_R + 0.14;
}

/* --------------------------- 圆形基座 --------------------------- */
function buildPlatform(mats) {
  const g = new THREE.Group();
  const R = 4.4;
  const H = 0.58;
  // 红白相间的裙板
  const base = new THREE.Mesh(new THREE.CylinderGeometry(R, R + 0.12, H, 48, 1), mats.giftRed);
  base.position.y = H / 2;
  base.castShadow = true;
  base.receiveShadow = true;
  g.add(base);

  const panels = 22;
  for (let i = 0; i < panels; i++) {
    const a = (i / panels) * TAU;
    if (i % 2 === 0) {
      const panel = new THREE.Mesh(boxGeo(0.62, H * 0.66, 0.06, 1.2), mats.creamPaint);
      panel.position.set(Math.sin(a) * (R + 0.1), H * 0.55, Math.cos(a) * (R + 0.1));
      panel.rotation.y = a;
      panel.castShadow = false;
      g.add(panel);
    }
  }
  // 金色上下沿
  for (const [y, rr] of [[0.1, R + 0.13], [H - 0.05, R + 0.06]]) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(rr, 0.055, 8, 64), mats.gold);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = y;
    g.add(ring);
  }
  // 台面
  const top = new THREE.Mesh(new THREE.CylinderGeometry(R - 0.12, R - 0.12, 0.08, 48), mats.gold);
  top.position.y = H + 0.02;
  top.receiveShadow = true;
  g.add(top);
  const carpet = new THREE.Mesh(new THREE.CircleGeometry(R - 0.4, 48), mats.giftRed);
  carpet.rotation.x = -Math.PI / 2;
  carpet.position.y = H + 0.07;
  g.add(carpet);

  // 三级台阶
  for (let i = 0; i < 3; i++) {
    const st = new THREE.Mesh(boxGeo(2.6 - i * 0.34, 0.16, 0.55, 2.0), mats.stoneLight);
    st.position.set(0, 0.08 + i * 0.14, R + 0.34 - i * 0.5);
    st.receiveShadow = true;
    st.castShadow = true;
    g.add(st);
  }
  return g;
}

/* --------------------------- 树干与树冠 --------------------------- */
function buildTrunkAndFoliage(root, mats, rng) {
  const trunk = new THREE.Mesh(cylGeo(0.34, 0.52, 3.6, 10, 1.4), mats.woodDark);
  trunk.position.y = 1.9;
  trunk.castShadow = true;
  root.add(trunk);

  // 基础锥形树体（填充体积）
  const bodyGeo = new THREE.ConeGeometry(BASE_R * 0.82, TREE_H, 26, 8);
  const pos = bodyGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    const t = (y + TREE_H / 2) / TREE_H;
    const wobble = 1 + Math.sin(t * 18.0) * 0.025;
    pos.setX(i, pos.getX(i) * wobble);
    pos.setZ(i, pos.getZ(i) * wobble);
  }
  bodyGeo.computeVertexNormals();
  const body = new THREE.Mesh(bodyGeo, mats.treeGreen);
  body.position.y = BOTTOM_Y + TREE_H / 2;
  body.castShadow = true;
  body.receiveShadow = true;
  root.add(body);

  // 实例化枝簇，打散圆锥轮廓
  const branchGeo = new THREE.ConeGeometry(0.5, 2.0, 5, 1);
  branchGeo.translate(0, 0.72, 0);
  const count = 1250;
  const inst = new THREE.InstancedMesh(branchGeo, new THREE.MeshStandardMaterial({
    color: 0xffffff, roughness: 0.9, metalness: 0.0,
  }), count);
  inst.castShadow = true;
  inst.receiveShadow = true;
  const dummy = new THREE.Object3D();
  const color = new THREE.Color();
  const tiers = 32;
  let idx = 0;
  for (let tier = 0; tier < tiers && idx < count; tier++) {
    const t = tier / (tiers - 1);
    const y = BOTTOM_Y + t * (TREE_H - 0.4);
    const r = radiusAt(t);
    const perTier = Math.max(12, Math.floor(38 * (1 - t) + 10));
    for (let b = 0; b < perTier && idx < count; b++) {
      const a = (b / perTier) * TAU + tier * 0.61 + rng() * 0.2;
      const rr = r * (0.55 + rng() * 0.3);
      dummy.position.set(Math.sin(a) * rr, y + (rng() - 0.5) * 0.22, Math.cos(a) * rr);
      dummy.rotation.set(0, a, 1.52 + (rng() - 0.5) * 0.38, 'YXZ');
      const s = 0.9 + rng() * 0.6;
      dummy.scale.set(s, s * (0.9 + rng() * 0.5), s);
      dummy.updateMatrix();
      inst.setMatrixAt(idx, dummy.matrix);
      color.setHSL(0.31 + rng() * 0.035, 0.34 + rng() * 0.16, 0.16 + rng() * 0.1);
      inst.setColorAt(idx, color);
      idx++;
    }
  }
  inst.instanceMatrix.needsUpdate = true;
  if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
  root.add(inst);
}

/* --------------------------- 礼物盒 --------------------------- */
function buildGifts(root, mats, rng) {
  const wraps = [mats.giftRed, mats.giftGreen, mats.giftCream, mats.giftGold];
  const addGift = (x, y, z, size, rot) => {
    const w = size * (0.85 + rng() * 0.5);
    const h = size * (0.6 + rng() * 0.45);
    const d = size * (0.8 + rng() * 0.4);
    const mat = wraps[Math.floor(rng() * wraps.length)];
    const g = new THREE.Group();
    g.position.set(x, y + h / 2, z);
    g.rotation.y = rot;
    const body = new THREE.Mesh(boxGeo(w, h, d, 1.2), mat);
    body.castShadow = true;
    body.receiveShadow = true;
    g.add(body);
    // 丝带
    const bandMat = mats.ribbon;
    const b1 = new THREE.Mesh(boxGeo(w * 1.02, h * 1.02, d * 0.16, 1.0), bandMat);
    g.add(b1);
    const b2 = new THREE.Mesh(boxGeo(w * 0.16, h * 1.02, d * 1.02, 1.0), bandMat);
    g.add(b2);
    // 蝴蝶结
    const bow = new THREE.Mesh(new THREE.TorusGeometry(size * 0.16, size * 0.045, 5, 10), bandMat);
    bow.rotation.x = Math.PI / 2;
    bow.position.y = h / 2 + 0.02;
    g.add(bow);
    root.add(g);
    return g;
  };

  // 平台上的礼物
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * TAU + 0.3;
    const r = 2.6 + rng() * 0.9;
    addGift(Math.sin(a) * r, 0.66, Math.cos(a) * r, 0.55 + rng() * 0.3, rng() * TAU);
  }
  // 广场上的礼物
  for (let i = 0; i < 12; i++) {
    const a = rng() * TAU;
    const r = 4.8 + rng() * 1.4;
    const x = Math.sin(a) * r;
    const z = Math.cos(a) * r;
    // 给台阶让位
    if (Math.abs(x) < 1.5 && z > 4.5) continue;
    addGift(x, 0.05, z, 0.42 + rng() * 0.45, rng() * TAU);
  }
}

/* --------------------------- 灯串 --------------------------- */
function buildLights(mats, rng) {
  const positions = [];
  const colors = [];
  const sizes = [];
  const phases = [];
  const palette = [
    [1.0, 0.64, 0.2],
    [1.0, 0.78, 0.38],
    [1.0, 0.54, 0.12],
    [1.0, 0.86, 0.55],
    [1.0, 0.7, 0.28],
  ];
  const strands = 5;
  const per = 430;
  for (let s = 0; s < strands; s++) {
    for (let i = 0; i < per; i++) {
      const scatter = rng() < 0.34;
      const t = scatter ? rng() : i / per + (rng() - 0.5) * 0.004;
      const y = BOTTOM_Y + 0.25 + t * (TREE_H - 0.55);
      const tt = (y - BOTTOM_Y) / TREE_H;
      const r = radiusAt(Math.min(1, tt)) * (1.0 + rng() * 0.06);
      const a = scatter
        ? rng() * TAU
        : t * TAU * 6.6 + s * (TAU / strands) + Math.sin(t * 30) * 0.05 + (rng() - 0.5) * 0.05;
      positions.push(
        Math.sin(a) * r,
        y + Math.sin(t * 40 + s) * 0.05,
        Math.cos(a) * r
      );
      const c = palette[Math.floor(rng() * palette.length)];
      colors.push(c[0], c[1], c[2]);
      sizes.push(scatter ? 0.34 + rng() * 0.5 : 0.26 + rng() * 0.4);
      phases.push(rng() * TAU);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('aColor', new THREE.Float32BufferAttribute(colors, 3));
  geo.setAttribute('aSize', new THREE.Float32BufferAttribute(sizes, 1));
  geo.setAttribute('aPhase', new THREE.Float32BufferAttribute(phases, 1));
  geo.computeBoundingSphere();

  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: 0 },
      uMap: { value: mats.glowSprite.map },
      uScale: { value: 1.0 },
    },
    vertexShader: /* glsl */ `
      attribute vec3 aColor;
      attribute float aSize;
      attribute float aPhase;
      uniform float uTime;
      uniform float uScale;
      varying vec3 vColor;
      varying float vTwinkle;
      void main() {
        vColor = aColor;
        vTwinkle = 0.55 + 0.45 * sin(uTime * 2.2 + aPhase);
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = aSize * uScale * (360.0 / -mv.z);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap;
      uniform float uOpacity;
      varying vec3 vColor;
      varying float vTwinkle;
      void main() {
        vec4 t = texture2D(uMap, gl_PointCoord);
        if (t.a < 0.02) discard;
        gl_FragColor = vec4(vColor * 1.12, t.a * uOpacity * (0.5 + vTwinkle * 0.55));
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  points.renderOrder = 3;
  return { lights: points, lightsMat: mat };
}

/* --------------------------- 彩球 --------------------------- */
function buildOrnaments(mats, rng) {
  const count = 150;
  const geo = new THREE.SphereGeometry(0.12, 10, 8);
  const mat = new THREE.MeshStandardMaterial({
    color: 0xffffff, roughness: 0.28, metalness: 0.45,
    emissive: 0x2a0a04, emissiveIntensity: 0.75,
  });
  const inst = new THREE.InstancedMesh(geo, mat, count);
  const dummy = new THREE.Object3D();
  const cols = [0xb5261f, 0xd8a94e, 0xe8dfcb, 0x8f1f1a, 0xc9a25a];
  const c = new THREE.Color();
  for (let i = 0; i < count; i++) {
    const t = Math.pow(rng(), 0.85);
    const y = BOTTOM_Y + 0.7 + t * (TREE_H - 1.0);
    const tt = (y - BOTTOM_Y) / TREE_H;
    const r = radiusAt(Math.min(1, tt)) * (0.98 + rng() * 0.04);
    const a = rng() * TAU;
    dummy.position.set(Math.sin(a) * r, y, Math.cos(a) * r);
    const s = 0.7 + rng() * 0.85;
    dummy.scale.setScalar(s);
    dummy.rotation.set(rng() * 3, rng() * 3, rng() * 3);
    dummy.updateMatrix();
    inst.setMatrixAt(i, dummy.matrix);
    c.setHex(cols[Math.floor(rng() * cols.length)]);
    inst.setColorAt(i, c);
  }
  inst.instanceMatrix.needsUpdate = true;
  inst.castShadow = false;
  return inst;
}

/* --------------------------- 金色缎带 --------------------------- */
function buildRibbons(mats) {
  const root = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({
    color: 0xffd58a, emissive: 0xffa64a, emissiveIntensity: 0.55, roughness: 0.35, metalness: 0.6,
  });
  for (let s = 0; s < 2; s++) {
    const pts = [];
    const turns = 4.4 + s * 0.7;
    for (let i = 0; i <= 220; i++) {
      const t = i / 220;
      const y = BOTTOM_Y + 1.1 + t * (TREE_H - 2.0);
      const tt = (y - BOTTOM_Y) / TREE_H;
      const r = radiusAt(tt) * 1.04;
      const a = t * TAU * turns + s * Math.PI;
      pts.push(new THREE.Vector3(Math.sin(a) * r, y, Math.cos(a) * r));
    }
    const curve = new THREE.CatmullRomCurve3(pts);
    const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 260, 0.045, 5, false), mat);
    tube.castShadow = false;
    root.add(tube);
  }
  return root;
}

/* --------------------------- 顶部金星 --------------------------- */
function buildStar(mats) {
  const group = new THREE.Group();
  const shape = starShape(0.92, 0.4, 5);
  const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.16, bevelEnabled: true, bevelSize: 0.04, bevelThickness: 0.04, bevelSegments: 2 });
  geo.center();
  const material = new THREE.MeshStandardMaterial({
    color: 0xffe8b4, emissive: 0xffc266, emissiveIntensity: 1.0,
    metalness: 0.5, roughness: 0.22,
  });
  const mesh = new THREE.Mesh(geo, material);
  mesh.position.set(0, BOTTOM_Y + TREE_H + 0.82, 0);
  mesh.castShadow = false;
  group.add(mesh);

  const halo = new THREE.Sprite(new THREE.SpriteMaterial({
    map: mats.glowSprite.map, color: 0xffdf9f, transparent: true, opacity: 0.45,
    blending: THREE.AdditiveBlending, depthWrite: false,
  }));
  halo.scale.setScalar(2.3);
  halo.position.copy(mesh.position);
  group.add(halo);

  const light = new THREE.PointLight(0xffd08a, 30, 26, 2);
  light.position.copy(mesh.position);
  group.add(light);

  // 星星的十字光芒（细长面片）
  const rayMat = new THREE.MeshBasicMaterial({
    color: 0xffe0a0, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending,
    depthWrite: false, side: THREE.DoubleSide,
  });
  for (let i = 0; i < 2; i++) {
    const ray = new THREE.Mesh(new THREE.PlaneGeometry(7.5, 0.1), rayMat);
    ray.rotation.z = i * Math.PI / 2;
    ray.position.copy(mesh.position);
    group.add(ray);
  }

  return { group, material, halo, light };
}
