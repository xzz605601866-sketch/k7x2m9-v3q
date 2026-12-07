import * as THREE from 'three';
import { TAU, rand } from '../core/utils.js';

/* ------------------------------------------------------------------ *
 *  广场人群：实例化身体 / 头 / 帽子 / 围巾 / 手臂，约 900 人
 * ------------------------------------------------------------------ */

const COAT_COLORS = [
  0x24313f, 0x3a2a2a, 0x1e2b2a, 0x4a3b2c, 0x2c2a38,
  0x3d2226, 0x233a44, 0x5a4a38, 0x2a2f27, 0x6b5a48,
  0x8a3a32, 0x2d3f56, 0x4a2b3c, 0x3f4a3f, 0x552e28,
];

const SCARF_COLORS = [0xb84a3a, 0xd8b26a, 0x7a94b0, 0xe0d6c0, 0x9a3f48, 0x6d8a6a, 0xc27a3e];

export function createCrowd(mats, rng) {
  const group = new THREE.Group();
  group.name = 'crowd';
  const count = 1150;
  const positions = [];

  // 广场环形人群（离树越近越密），部分散布到河岸
  for (let i = 0; i < count; i++) {
    const a = rng() * TAU;
    let r;
    if (i < count * 0.82) {
      r = 5.15 + 7.45 * Math.pow(rng(), 1.15);
    } else if (i < count * 0.94) {
      r = 12.1 + rng() * 3.2;
    } else {
      r = 5.05 + rng() * 12.9;
    }
    const x = Math.sin(a) * r;
    const z = Math.cos(a) * r;
    // 避开树基座与台阶
    if (Math.abs(x) < 1.7 && z > 4.2 && z < 5.9) continue;
    if (Math.hypot(x, z) < 5.05) continue;
    // 避免站进灯柱 / 树坑
    positions.push({ x, z, scale: 0.86 + rng() * 0.24, face: a + (rng() - 0.5) * 1.2 });
  }

  // 沿河岸看灯的人
  for (let i = 0; i < 70; i++) {
    const x = -17 + rng() * 34;
    const z = 13.9 + rng() * 3.4;
    positions.push({ x, z, scale: 0.86 + rng() * 0.2, face: (rng() - 0.5) * 0.8 });
  }

  const n = positions.length;

  const bodyGeo = new THREE.CapsuleGeometry(0.185, 0.58, 3, 7);
  const shared = { time: { value: 0 }, cheer: { value: 0 } };
  const bodyMat = makeSwayMaterial(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 }), 0.018, shared);
  const body = new THREE.InstancedMesh(bodyGeo, bodyMat, n);
  body.castShadow = false;
  body.receiveShadow = false;

  const headGeo = new THREE.SphereGeometry(0.145, 8, 6);
  const headMat = makeSwayMaterial(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85 }), 0.018, shared);
  const head = new THREE.InstancedMesh(headGeo, headMat, n);

  const hatGeo = new THREE.SphereGeometry(0.155, 8, 5, 0, TAU, 0, Math.PI / 2);
  const hatMat = makeSwayMaterial(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.92 }), 0.018, shared);
  const hatCount = Math.floor(n * 0.66);
  const hat = new THREE.InstancedMesh(hatGeo, hatMat, hatCount);

  const armGeo = new THREE.CapsuleGeometry(0.048, 0.34, 2, 5);
  const armMat = makeSwayMaterial(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 }), 0.018, shared);
  const arms = new THREE.InstancedMesh(armGeo, armMat, n * 2);

  const scarfGeo = new THREE.BoxGeometry(0.33, 0.075, 0.2);
  const scarfMat = makeSwayMaterial(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 }), 0.018, shared);
  const scarfCount = Math.floor(n * 0.55);
  const scarf = new THREE.InstancedMesh(scarfGeo, scarfMat, scarfCount);

  const dummy = new THREE.Object3D();
  const color = new THREE.Color();
  let hi = 0, ai = 0, si = 0;

  for (let i = 0; i < n; i++) {
    const p = positions[i];
    const s = p.scale;
    const coat = COAT_COLORS[Math.floor(rng() * COAT_COLORS.length)];
    const face = p.face;

    // 身体
    dummy.position.set(p.x, 1.0 * s, p.z);
    dummy.rotation.set(0, face, 0);
    dummy.scale.set(s, s * (0.94 + rng() * 0.12), s);
    dummy.updateMatrix();
    body.setMatrixAt(i, dummy.matrix);
    color.setHex(coat);
    body.setColorAt(i, color);

    // 头
    dummy.position.set(p.x, 1.62 * s, p.z);
    dummy.rotation.set(0, face, 0);
    dummy.scale.setScalar(s);
    dummy.updateMatrix();
    head.setMatrixAt(i, dummy.matrix);
    color.setHex(rng() > 0.5 ? 0xc99c76 : 0xb4855f);
    head.setColorAt(i, color);

    // 帽子
    if (hi < hatCount) {
      dummy.position.set(p.x, 1.7 * s, p.z);
      dummy.rotation.set(0, face, 0);
      dummy.scale.setScalar(s * (0.9 + rng() * 0.25));
      dummy.updateMatrix();
      hat.setMatrixAt(hi, dummy.matrix);
      color.setHex(rng() > 0.4 ? 0x8e2f2a : rng() > 0.5 ? 0x2c4250 : 0xd8cbb4);
      hat.setColorAt(hi, color);
      hi++;
    }

    // 双臂
    for (const side of [-1, 1]) {
      dummy.position.set(p.x + Math.cos(face) * 0.24 * side * s, 1.2 * s, p.z - Math.sin(face) * 0.24 * side * s);
      dummy.rotation.set(0, face, side * (0.12 + rng() * 0.16));
      dummy.scale.set(s, s, s);
      dummy.updateMatrix();
      arms.setMatrixAt(ai, dummy.matrix);
      color.setHex(coat);
      arms.setColorAt(ai, color);
      ai++;
    }

    // 围巾
    if (si < scarfCount) {
      dummy.position.set(p.x, 1.46 * s, p.z);
      dummy.rotation.set(0, face, 0);
      dummy.scale.setScalar(s);
      dummy.updateMatrix();
      scarf.setMatrixAt(si, dummy.matrix);
      color.setHex(SCARF_COLORS[Math.floor(rng() * SCARF_COLORS.length)]);
      scarf.setColorAt(si, color);
      si++;
    }
  }

  body.count = n;
  head.count = n;
  hat.count = hi;
  arms.count = ai;
  scarf.count = si;

  for (const m of [body, head, hat, arms, scarf]) {
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
    group.add(m);
  }

  // 少数人手中的暖色小灯
  const lightPositions = [];
  const lightColors = [];
  for (let i = 0; i < 130; i++) {
    const p = positions[Math.floor(rng() * n)];
    if (!p) continue;
    const a = p.face + (rng() - 0.5) * 1.4;
    lightPositions.push(p.x + Math.sin(a) * 0.45, (1.25 + rng() * 0.5) * p.scale, p.z + Math.cos(a) * 0.45);
    const c = rng() > 0.5 ? [1.0, 0.78, 0.45] : [1.0, 0.9, 0.7];
    lightColors.push(c[0], c[1], c[2]);
  }
  const lgeo = new THREE.BufferGeometry();
  lgeo.setAttribute('position', new THREE.Float32BufferAttribute(lightPositions, 3));
  lgeo.setAttribute('color', new THREE.Float32BufferAttribute(lightColors, 3));
  const lmat = new THREE.PointsMaterial({
    map: mats.glowSprite.map, size: 0.22, sizeAttenuation: true, vertexColors: true,
    transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false,
  });
  const handLights = new THREE.Points(lgeo, lmat);
  handLights.frustumCulled = false;
  group.add(handLights);

  return {
    group,
    count: n,
    setCheer(v) {
      shared.cheer.value = v;
    },
    update(time) {
      shared.time.value = time;
      lmat.opacity = 0.72 + Math.sin(time * 2.0) * 0.14;
    },
  };
}

function makeSwayMaterial(material, amplitude, shared) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = shared.time;
    shader.uniforms.uCheer = shared.cheer;
    shader.vertexShader = `uniform float uTime;
uniform float uCheer;
` + shader.vertexShader;
    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      #ifdef USE_INSTANCING
        float ph = instanceMatrix[3].x * 1.9 + instanceMatrix[3].z * 2.7;
        transformed.y += sin(uTime * 1.55 + ph) * ${amplitude.toFixed(3)};
        transformed.y += sin(uTime * 3.2 + ph * 2.0) * ${(amplitude * 0.45).toFixed(3)} * uCheer;
      #endif`
    );
  };
  material.customProgramCacheKey = () => 'crowd-sway-' + amplitude;
  return material;
}
