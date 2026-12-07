import * as THREE from 'three';
import {
  boxGeo, planeGeo, cylGeo, roundedRectShape, makeBalustrade,
  mergeStatic, normalizeExtrudeUV,
} from './geometry.js';
import { rand, TAU } from '../core/utils.js';

/* ------------------------------------------------------------------ *
 *  方形微缩底座 / 广场铺地 / 水面 / 河船 / 街灯 / 灯光树
 * ------------------------------------------------------------------ */

const LAMP_POSITIONS = [
  [-10.2, 10.2], [-5.4, 11.7], [0, 12.15], [5.4, 11.7], [10.2, 10.2],
  [-12.0, 4.0], [-12.0, -3.0], [12.0, 4.2], [12.0, -2.8],
  [-6.0, -10.6], [2.0, -11.2], [7.8, -10.4],
  [-17.5, 17.6], [-6.5, 18.25], [6.5, 18.25], [17.5, 17.6],
  [-13.2, 8.4], [13.4, 8.0],
];

const TREE_POSITIONS = [
  { x: -9.9, z: 9.3, h: 5.4, r: 2.1 },
  { x: 9.7, z: 8.8, h: 5.1, r: 2.0 },
  { x: -17.4, z: 16.3, h: 5.9, r: 2.3 },
  { x: 17.9, z: 15.9, h: 5.7, r: 2.2 },
  { x: 13.2, z: -4.0, h: 4.9, r: 1.8 },
  { x: -13.0, z: 2.6, h: 4.7, r: 1.8 },
  { x: -19.3, z: -16.1, h: 8.6, r: 3.2 },
  { x: 19.4, z: -16.5, h: 8.8, r: 3.3 },
  { x: -2.6, z: -18.4, h: 9.4, r: 3.4 },
  { x: 5.0, z: -18.5, h: 9.2, r: 3.3 },
  { x: -11.2, z: -18.2, h: 8.9, r: 3.2 },
  { x: 12.6, z: -18.3, h: 9.0, r: 3.2 },
];

export function createPlaza(mats, rng) {
  const group = new THREE.Group();
  group.name = 'plaza';
  const staticRoot = new THREE.Group();
  const animated = new THREE.Group();
  const extras = new THREE.Group();

  const island = new THREE.Group();
  buildIsland(island, mats);
  staticRoot.add(island);

  const props = new THREE.Group();
  buildLamps(props, mats);
  buildTrees(props, mats, rng);
  buildRailings(props, mats);
  buildPromenade(props, mats);
  buildFestoons(props, mats);
  buildBenches(props, mats);
  staticRoot.add(props);

  const merged = mergeStatic(staticRoot);
  merged.name = 'plaza-merged';
  group.add(merged);
  group.add(extras);

  // 街灯暖光（点精灵与地面光斑，保持独立以便呼吸）
  const lampGlow = makeLampGlow(mats);
  group.add(lampGlow);

  // 河船
  const boat = createBoat(mats, rng);
  boat.position.set(-9.8, -1.58, 21.8);
  boat.rotation.y = 0.38;
  group.add(boat);

  const water = createWater(mats);
  group.add(water.mesh);

  return {
    group,
    water,
    boat,
    update(dt, time) {
      water.update(time);
      boat.position.y = -1.58 + Math.sin(time * 0.7) * 0.05;
      boat.rotation.z = Math.sin(time * 0.55) * 0.012;
      boat.rotation.x = Math.sin(time * 0.42 + 1.2) * 0.008;
    },
  };
}

/* ------------------------------- 底座 ------------------------------- */
function buildIsland(root, mats) {
  const W = 42;
  const D = 39;
  const baseH = 2.0;
  const shape = roundedRectShape(W, D, 2.8);
  const geo = new THREE.ExtrudeGeometry(shape, { depth: baseH, bevelEnabled: false, curveSegments: 18 });
  geo.rotateX(Math.PI / 2);
  normalizeExtrudeUV(geo, 2.2);
  const wall = new THREE.Mesh(geo, mats.stoneQuay);
  wall.receiveShadow = true;
  wall.castShadow = true;
  root.add(wall);

  // 顶部铺地
  const paving = new THREE.Mesh(planeGeo(W - 0.1, D - 0.1, 2.8), mats.paving);
  paving.rotation.x = -Math.PI / 2;
  paving.position.y = 0.015;
  paving.receiveShadow = true;
  root.add(paving);

  // 广场圆形石铺
  const plaza = new THREE.Mesh(new THREE.CircleGeometry(12.65, 96), mats.plaza);
  plaza.rotation.x = -Math.PI / 2;
  plaza.position.y = 0.045;
  plaza.receiveShadow = true;
  root.add(plaza);

  // 广场石环
  const ring = new THREE.Mesh(new THREE.RingGeometry(12.62, 13.12, 96), mats.stoneWarm);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.05;
  ring.receiveShadow = true;
  root.add(ring);

  // 广场花纹外圈（浅色双环）
  const ring2 = new THREE.Mesh(new THREE.RingGeometry(13.24, 13.34, 96), mats.stoneLight);
  ring2.rotation.x = -Math.PI / 2;
  ring2.position.y = 0.052;
  ring2.receiveShadow = true;
  root.add(ring2);

  // 岸线压顶石
  for (const side of [-1, 1]) {
    const lipFront = new THREE.Mesh(boxGeo(W - 2.5, 0.22, 0.9, 2.0), mats.stoneLight);
    lipFront.position.set(0, 0.11, side * (D / 2 - 0.45));
    lipFront.castShadow = true;
    lipFront.receiveShadow = true;
    root.add(lipFront);
  }
  for (const side of [-1, 1]) {
    const lipSide = new THREE.Mesh(boxGeo(0.9, 0.22, D - 2.5, 2.0), mats.stoneLight);
    lipSide.position.set(side * (W / 2 - 0.45), 0.11, 0);
    lipSide.castShadow = true;
    lipSide.receiveShadow = true;
    root.add(lipSide);
  }

  // 底座侧面的分层石线
  const bandGeo = new THREE.ExtrudeGeometry(roundedRectShape(W + 0.22, D + 0.22, 2.9), {
    depth: 0.18, bevelEnabled: false, curveSegments: 18,
  });
  bandGeo.rotateX(Math.PI / 2);
  normalizeExtrudeUV(bandGeo, 2.2);
  const band = new THREE.Mesh(bandGeo, mats.stoneDark);
  band.position.y = -1.35;
  root.add(band);
}

/* ------------------------------- 街灯 ------------------------------- */
function buildLamps(root, mats) {
  const iron = mats.iron;
  const glass = mats.lampGlass;
  for (const [x, z] of LAMP_POSITIONS) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    root.add(g);
    // 基座
    const base = new THREE.Mesh(cylGeo(0.24, 0.34, 0.38, 8, 1.0), iron);
    base.position.y = 0.19;
    base.castShadow = true;
    g.add(base);
    const base2 = new THREE.Mesh(cylGeo(0.18, 0.24, 0.22, 8, 1.0), iron);
    base2.position.y = 0.46;
    g.add(base2);
    // 灯柱
    const post = new THREE.Mesh(cylGeo(0.075, 0.11, 3.25, 8, 1.0), iron);
    post.position.y = 2.15;
    post.castShadow = true;
    g.add(post);
    for (const y of [0.9, 2.2, 3.35]) {
      const ring = new THREE.Mesh(cylGeo(0.13, 0.13, 0.07, 8, 1.0), mats.gold);
      ring.position.y = y;
      g.add(ring);
    }
    // 灯头
    const collar = new THREE.Mesh(cylGeo(0.18, 0.1, 0.2, 8, 1.0), iron);
    collar.position.y = 3.72;
    g.add(collar);
    const lantern = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.34, 0.62, 4, 1, false), glass);
    lantern.position.y = 4.12;
    lantern.rotation.y = Math.PI / 4;
    lantern.castShadow = false;
    g.add(lantern);
    // 灯笼框
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * TAU + Math.PI / 4;
      const bar = new THREE.Mesh(boxGeo(0.035, 0.66, 0.035, 1.0), iron);
      bar.position.set(Math.sin(a) * 0.21, 4.12, Math.cos(a) * 0.21);
      g.add(bar);
    }
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.38, 0.3, 4), iron);
    cap.position.y = 4.55;
    cap.rotation.y = Math.PI / 4;
    g.add(cap);
    const finial = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), mats.gold);
    finial.position.y = 4.76;
    g.add(finial);
    // 地面光斑
    const pool = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 5.6), mats.glowPool);
    pool.rotation.x = -Math.PI / 2;
    pool.position.set(0, 0.06, 0);
    pool.renderOrder = 1;
    g.add(pool);
  }
}

function makeLampGlow(mats) {
  const positions = [];
  for (const [x, z] of LAMP_POSITIONS) positions.push(x, 4.12, z);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  const mat = new THREE.PointsMaterial({
    map: mats.glowSprite.map, color: 0xffc684, size: 0.6, sizeAttenuation: true,
    transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false,
  });
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  return points;
}

/* ------------------------------- 灯光树 ------------------------------- */
function buildTrees(root, mats, rng) {
  const trunks = [];
  const lightPositions = [];
  const foliageA = [];
  const foliageB = [];
  for (const t of TREE_POSITIONS) {
    const { x, z, h, r } = t;
    const trunkH = h * 0.52;
    const trunk = new THREE.Mesh(cylGeo(0.16, 0.4, trunkH, 7, 1.4), mats.woodDark);
    trunk.position.set(x, trunkH / 2, z);
    trunk.castShadow = true;
    trunks.push(trunk);
    // 主枝
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * TAU + rng() * 0.6;
      const br = new THREE.Mesh(cylGeo(0.06, 0.14, h * 0.4, 5, 1.2), mats.woodDark);
      br.position.set(x + Math.sin(a) * r * 0.28, trunkH * 0.85, z + Math.cos(a) * r * 0.28);
      br.rotation.z = Math.sin(a) * 0.4;
      br.rotation.x = Math.cos(a) * 0.4;
      trunks.push(br);
    }
    const clusters = 5 + Math.floor(rng() * 3);
    for (let c = 0; c < clusters; c++) {
      const a = rng() * TAU;
      const rr = r * 0.62 * Math.sqrt(rng());
      const cy = trunkH + (h - trunkH) * (0.12 + rng() * 0.78);
      const cr = r * (0.42 + rng() * 0.34) * (1.05 - (cy / h) * 0.35);
      const geo = new THREE.IcosahedronGeometry(cr, 2);
      // 轻微扰动，避免球形感
      const pos = geo.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const f = 0.92 + rng() * 0.16;
        pos.setXYZ(i, pos.getX(i) * f, pos.getY(i) * f * 0.92, pos.getZ(i) * f);
      }
      geo.computeVertexNormals();
      const mesh = new THREE.Mesh(geo, c % 2 ? mats.treeGreenLight : mats.treeGreen);
      mesh.position.set(x + Math.sin(a) * rr, cy, z + Math.cos(a) * rr);
      mesh.castShadow = true;
      (c % 2 ? foliageA : foliageB).push(mesh);
      // 树上的小灯串
      const n = 16;
      for (let i = 0; i < n; i++) {
        const th = rng() * TAU;
        const ph = Math.acos(2 * rng() - 1);
        const lr = cr * 0.98;
        const lx = mesh.position.x + Math.sin(ph) * Math.cos(th) * lr;
        const ly = mesh.position.y + Math.cos(ph) * lr * 0.85;
        const lz = mesh.position.z + Math.sin(ph) * Math.sin(th) * lr;
        lightPositions.push(lx, ly, lz);
        if (i % 3 === 0) {
          const bulb = new THREE.Mesh(
            new THREE.SphereGeometry(0.055, 5, 4),
            mats.lampGlass
          );
          bulb.position.set(lx, ly, lz);
          bulb.castShadow = false;
          root.add(bulb);
        }
      }
    }
    // 树下光斑
    const pool = new THREE.Mesh(new THREE.PlaneGeometry(r * 3.2, r * 3.2), mats.glowPool);
    pool.rotation.x = -Math.PI / 2;
    pool.position.set(x, 0.055, z);
    pool.renderOrder = 1;
    root.add(pool);
  }
  for (const m of trunks) root.add(m);
  const fg = new THREE.Group();
  for (const m of foliageA) fg.add(m);
  for (const m of foliageB) fg.add(m);
  root.add(fg);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(lightPositions, 3));
  geo.computeBoundingSphere();
  const mat = new THREE.PointsMaterial({
    map: mats.glowSprite.map, color: 0xffc47a, size: 0.16, sizeAttenuation: true,
    transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false,
  });
  const lights = new THREE.Points(geo, mat);
  lights.frustumCulled = false;
  root.add(lights);
}

/* ------------------------------- 栏杆 ------------------------------- */
function buildRailings(root, mats) {
  const mat = mats.iron;
  // 正面长栏杆
  root.add(makeBalustrade({
    x0: -20.2, z0: 18.85, x1: 20.2, z1: 18.85,
    y: 0.2, height: 0.95, spacing: 0.55, post: 0.055, material: mat, style: 'iron',
  }));
  // 左右两侧前段
  root.add(makeBalustrade({
    x0: -20.3, z0: 10.1, x1: -20.3, z1: 18.85,
    y: 0.2, height: 0.95, spacing: 0.55, post: 0.055, material: mat, style: 'iron',
  }));
  root.add(makeBalustrade({
    x0: 20.3, z0: 10.1, x1: 20.3, z1: 18.85,
    y: 0.2, height: 0.95, spacing: 0.55, post: 0.055, material: mat, style: 'iron',
  }));
  // 栏杆柱头小灯（球）
  for (let x = -19.5; x <= 19.5; x += 3.9) {
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.075, 8, 6), mats.lampGlass);
    lamp.position.set(x, 1.2, 18.85);
    root.add(lamp);
  }
  // 拴船柱
  for (const [x, z] of [[-18.6, 19.0], [-8.0, 19.0], [8.0, 19.0], [18.6, 19.0]]) {
    const b = new THREE.Mesh(cylGeo(0.16, 0.22, 0.65, 8, 1.0), mats.iron);
    b.position.set(x, 0.42, z);
    b.castShadow = true;
    root.add(b);
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), mats.iron);
    cap.position.set(x, 0.76, z);
    root.add(cap);
  }
  // 石砌驳岸上的暖色壁灯
  const wallLights = [];
  for (let x = -17.6; x <= 17.6; x += 3.2) wallLights.push(x, -0.32, 19.48);
  for (let z = 9.0; z <= 17.6; z += 3.0) {
    wallLights.push(-20.55, -0.32, z, 20.55, -0.32, z);
  }
  const lg = new THREE.BufferGeometry();
  lg.setAttribute('position', new THREE.Float32BufferAttribute(wallLights, 3));
  const lm = new THREE.PointsMaterial({
    map: mats.glowSprite.map, color: 0xffb46a, size: 0.42, sizeAttenuation: true,
    transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false,
  });
  const lp = new THREE.Points(lg, lm);
  lp.frustumCulled = false;
  root.add(lp);
}

function buildFestoons(root, mats) {
  const bulbs = [];
  const strands = [
    [[-16.4, 5.6, 17.9], [-6.6, 5.6, 18.25], 0.55],
    [[6.6, 5.6, 18.25], [16.4, 5.6, 17.9], 0.55],
    [[13.75, 6.6, 5.9], [11.6, 6.6, 10.4], 0.45],
    [[-13.85, 6.4, 8.7], [-11.3, 6.4, 11.2], 0.4],
  ];
  for (const [a, b, sag] of strands) {
    const p0 = new THREE.Vector3(...a);
    const p1 = new THREE.Vector3(...b);
    const mid = p0.clone().add(p1).multiplyScalar(0.5);
    mid.y -= sag;
    const curve = new THREE.QuadraticBezierCurve3(p0, mid, p1);
    const pts = curve.getPoints(24);
    const wire = new THREE.Mesh(
      new THREE.TubeGeometry(curve, 20, 0.012, 4, false),
      mats.iron
    );
    root.add(wire);
    const n = 14;
    for (let i = 1; i < n; i++) {
      const p = curve.getPoint(i / n);
      bulbs.push(p.x, p.y - 0.12, p.z);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(bulbs, 3));
  const mat = new THREE.PointsMaterial({
    map: mats.glowSprite.map, color: 0xffc98a, size: 0.2, sizeAttenuation: true,
    transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false,
  });
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  root.add(points);
}

function buildBenches(root, mats) {
  const spots = [
    [-14.2, 17.3, 0.06], [-4.4, 17.55, -0.03], [5.0, 17.55, 0.02], [14.4, 17.25, -0.05],
  ];
  for (const [x, z, rot] of spots) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = rot;
    root.add(g);
    // 石基座
    g.add(new THREE.Mesh(boxGeo(2.0, 0.16, 0.7, 1.6), mats.stoneWarm));
    const seat = new THREE.Mesh(boxGeo(1.9, 0.09, 0.52, 1.4), mats.wood);
    seat.position.set(0, 0.5, 0.04);
    seat.castShadow = true;
    g.add(seat);
    const back = new THREE.Mesh(boxGeo(1.9, 0.46, 0.07, 1.4), mats.wood);
    back.position.set(0, 0.8, -0.22);
    back.rotation.x = -0.12;
    g.add(back);
    for (const sx of [-0.8, 0.8]) {
      const leg = new THREE.Mesh(boxGeo(0.08, 0.5, 0.5, 1), mats.iron);
      leg.position.set(sx, 0.28, 0.02);
      g.add(leg);
      const arm = new THREE.Mesh(boxGeo(0.08, 0.08, 0.5, 1), mats.iron);
      arm.position.set(sx, 0.72, -0.02);
      g.add(arm);
    }
  }
  // 河岸花池
  for (const [x, z] of [[-17.6, 14.4], [17.7, 14.1], [-7.6, 17.85], [7.8, 17.85]]) {
    const planter = new THREE.Mesh(boxGeo(1.1, 0.55, 0.7, 1.6), mats.stoneLight);
    planter.position.set(x, 0.28, z);
    planter.castShadow = true;
    planter.receiveShadow = true;
    root.add(planter);
    const bush = new THREE.Mesh(new THREE.IcosahedronGeometry(0.52, 1), mats.treeGreenLight);
    bush.position.set(x, 0.95, z);
    bush.castShadow = true;
    root.add(bush);
    const flower = new THREE.Mesh(new THREE.IcosahedronGeometry(0.16, 0), mats.giftRed);
    flower.position.set(x + 0.25, 1.18, z + 0.1);
    root.add(flower);
  }
}

function buildPromenade(root, mats) {  // 沿河的浅色石板带
  const strip = new THREE.Mesh(planeGeo(40.4, 2.1, 2.0), mats.stoneWarm);
  strip.rotation.x = -Math.PI / 2;
  strip.position.set(0, 0.03, 17.75);
  strip.receiveShadow = true;
  root.add(strip);
  // 铺地收边
  const edge = new THREE.Mesh(boxGeo(41.4, 0.14, 0.18, 2.0), mats.stoneLight);
  edge.position.set(0, 0.07, 16.68);
  root.add(edge);
}

/* ------------------------------- 水面 ------------------------------- */
function createWater(mats) {
  const uniforms = {
    uTime: { value: 0 },
    uDeep: { value: new THREE.Color(0x061620) },
    uTeal: { value: new THREE.Color(0x0d2f3c) },
    uSky: { value: new THREE.Color(0x12294a) },
    uWarm: { value: new THREE.Color(0xff9a4c) },
    uFog: { value: new THREE.Color(0x0b1526) },
  };
  const vertex = /* glsl */ `
    varying vec3 vWorld;
    void main() {
      vec4 wp = modelMatrix * vec4(position, 1.0);
      vWorld = wp.xyz;
      gl_Position = projectionMatrix * viewMatrix * wp;
    }
  `;
  const fragment = /* glsl */ `
    uniform float uTime;
    uniform vec3 uDeep;
    uniform vec3 uTeal;
    uniform vec3 uSky;
    uniform vec3 uWarm;
    uniform vec3 uFog;
    varying vec3 vWorld;

    float hash(vec2 p) {
      return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
    }
    float noise2(vec2 p) {
      vec2 i = floor(p);
      vec2 f = fract(p);
      f = f * f * (3.0 - 2.0 * f);
      float a = hash(i);
      float b = hash(i + vec2(1.0, 0.0));
      float c = hash(i + vec2(0.0, 1.0));
      float d = hash(i + vec2(1.0, 1.0));
      return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
    }

    void main() {
      vec2 p = vWorld.xz;
      float t = uTime;
      float nx = p.x * 0.55;
      float nz = p.y * 0.42;
      float w1 = sin(nx * 1.7 + t * 0.72) * 0.5 + 0.5;
      float w2 = sin(nz * 2.3 - t * 0.54) * 0.5 + 0.5;
      float w3 = noise2(p * 0.55 + vec2(t * 0.06, -t * 0.04));
      float w4 = noise2(p * 1.9 - vec2(t * 0.1, t * 0.07));
      float ripple = w1 * 0.32 + w2 * 0.24 + w3 * 0.28 + w4 * 0.16;

      vec3 col = mix(uDeep, uTeal, ripple * 0.9);
      col = mix(col, uSky, smoothstep(26.0, 120.0, length(p)) * 0.55);

      // 岸边小镇灯火在水面的倒影
      float front = p.y - 19.5;
      float band = smoothstep(0.0, 3.0, front) * exp(-max(front, 0.0) * 0.075);
      float wide = smoothstep(-2.0, 6.0, front) * exp(-max(front, 0.0) * 0.028);
      float side = smoothstep(30.0, 6.0, abs(p.x));
      float flicker = 0.55 + 0.45 * noise2(vec2(p.x * 3.0, p.y * 0.4 - t * 0.8));
      float streaks = smoothstep(0.5, 0.95, w4) * 0.9 + smoothstep(0.55, 0.9, w3) * 0.65;
      float glow = band * side * flicker + wide * side * 0.35;
      col += uWarm * glow * (0.5 + streaks * 0.7);
      col += uWarm * 0.22 * smoothstep(0.7, 1.0, w4) * side * exp(-max(front, 0.0) * 0.14);
      // 灯笼倒影的竖向暖光
      float lanterns = smoothstep(0.86, 0.99, sin(p.x * 1.7) * 0.5 + 0.5);
      col += uWarm * lanterns * 0.16 * exp(-abs(p.y - 24.0) * 0.07) * smoothstep(34.0, 10.0, abs(p.x));

      // 远处微光
      float sparkle = pow(noise2(p * 2.7 + t * 0.15), 18.0);
      col += vec3(1.0, 0.82, 0.6) * sparkle * 0.55;

      // 淡雾融合
      float dist = length(vWorld - cameraPosition);
      col = mix(col, uFog, smoothstep(55.0, 230.0, dist) * 0.55);
      gl_FragColor = vec4(col, 1.0);
    }
  `;
  const material = new THREE.ShaderMaterial({
    uniforms, vertexShader: vertex, fragmentShader: fragment, fog: false,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(420, 420, 1, 1), material);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = -1.55;
  mesh.receiveShadow = false;
  mesh.name = 'water';
  return {
    mesh,
    update(t) { uniforms.uTime.value = t; },
  };
}

/* ------------------------------- 河船 ------------------------------- */
function createBoat(mats, rng) {
  const boat = new THREE.Group();
  const wood = mats.wood;
  const dark = mats.woodDark;

  // 船身侧轮廓
  const s = new THREE.Shape();
  s.moveTo(-3.4, 0.95);
  s.quadraticCurveTo(-3.7, 0.55, -3.0, 0.18);
  s.quadraticCurveTo(-1.2, -0.22, 1.6, 0.04);
  s.quadraticCurveTo(3.2, 0.16, 3.7, 0.72);
  s.lineTo(3.45, 1.08);
  s.quadraticCurveTo(1.0, 0.9, -1.2, 0.96);
  s.quadraticCurveTo(-2.8, 1.02, -3.4, 0.95);
  s.closePath();
  const hullGeo = new THREE.ExtrudeGeometry(s, { depth: 2.3, bevelEnabled: false, curveSegments: 12 });
  hullGeo.translate(0, 0, -1.15);
  normalizeExtrudeUV(hullGeo, 1.5);
  const hull = new THREE.Mesh(hullGeo, wood);
  hull.castShadow = true;
  boat.add(hull);
  // 船舷
  const rim = new THREE.Mesh(new THREE.BoxGeometry(6.9, 0.14, 2.4), mats.gold);
  rim.position.set(0, 1.0, 0);
  boat.add(rim);
  // 船底甲板
  const deck = new THREE.Mesh(new THREE.BoxGeometry(6.3, 0.1, 2.0), wood);
  deck.position.set(0, 0.55, 0);
  boat.add(deck);

  // 船舱
  const cabin = new THREE.Group();
  cabin.position.set(-0.35, 1.0, 0);
  boat.add(cabin);
  const body = new THREE.Mesh(new THREE.BoxGeometry(3.4, 1.35, 2.05), wood);
  body.position.y = 0.67;
  body.castShadow = true;
  cabin.add(body);
  // 金色腰线
  const waist = new THREE.Mesh(new THREE.BoxGeometry(3.44, 0.05, 2.09), mats.gold);
  waist.position.y = 0.35;
  cabin.add(waist);
  const winMat = mats.windowWarm.clone();
  winMat.emissiveIntensity = 2.4;
  // 舱窗（暖光）
  for (let i = 0; i < 4; i++) {
    const pane = new THREE.Mesh(new THREE.PlaneGeometry(0.56, 0.62), winMat);
    pane.position.set(-1.24 + i * 0.82, 0.78, 1.06);
    cabin.add(pane);
    const pane2 = pane.clone();
    pane2.rotation.y = Math.PI;
    pane2.position.z = -1.06;
    cabin.add(pane2);
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.7, 0.06), mats.woodDark);
    frame.position.set(-1.24 + i * 0.82, 0.78, 1.02);
    cabin.add(frame);
    const frame2 = frame.clone();
    frame2.position.z = -1.02;
    cabin.add(frame2);
  }
  // 船舱暖光
  const cabinLight = new THREE.PointLight(0xffb066, 18, 8, 2);
  cabinLight.position.set(0, 1.1, 0);
  boat.add(cabinLight);
  // 舱顶
  const roof = new THREE.Mesh(new THREE.BoxGeometry(3.9, 0.14, 2.45), dark);
  roof.position.y = 1.42;
  cabin.add(roof);
  const roof2 = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.1, 2.2), wood);
  roof2.position.y = 1.5;
  cabin.add(roof2);
  // 船篷立柱
  for (const sx of [-1.7, 0, 1.7]) {
    for (const sz of [-1.05, 1.05]) {
      const post = new THREE.Mesh(boxGeo(0.08, 1.35, 0.08, 1), dark);
      post.position.set(sx, 1.0, sz);
      cabin.add(post);
    }
  }
  // 船头灯柱
  for (const sx of [-1, 1]) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 2.0, 6), dark);
    pole.position.set(sx * 3.15, 1.6, 0);
    boat.add(pole);
    const lantern = new THREE.Mesh(new THREE.SphereGeometry(0.17, 10, 8), mats.lampGlass);
    lantern.position.set(sx * 3.15, 2.6, 0);
    boat.add(lantern);
    const glow = new THREE.Sprite(mats.glowSprite.clone());
    glow.scale.setScalar(1.15);
    glow.material.opacity = 0.55;
    glow.position.set(sx * 3.15, 2.6, 0);
    boat.add(glow);
  }
  // 红灯笼一对
  for (const sx of [-1, 1]) {
    const l = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), mats.giftRed);
    l.scale.y = 1.15;
    l.position.set(sx * 3.1, 2.1, 0);
    boat.add(l);
    const glow = new THREE.Sprite(mats.glowSprite.clone());
    glow.scale.setScalar(1.0);
    glow.material.opacity = 0.45;
    glow.position.set(sx * 3.1, 2.15, 0);
    boat.add(glow);
  }
  // 水面倒影光带
  const refl = new THREE.Mesh(new THREE.PlaneGeometry(9, 4), mats.glowPool.clone());
  refl.material.opacity = 0.32;
  refl.rotation.x = -Math.PI / 2;
  refl.position.set(0, 0.06, 0);
  refl.renderOrder = 3;
  boat.add(refl);
  return boat;
}
