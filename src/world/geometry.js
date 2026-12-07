import * as THREE from 'three';

/* ------------------------------------------------------------------ *
 *  几何工具：统一贴图密度、拱券、坡屋顶、栏杆、圆角底座
 * ------------------------------------------------------------------ */

// 让 BoxGeometry 每个面的 UV 按真实尺寸展开，保证不同体量建筑的砖缝一致
export function boxGeo(w, h, d, unit = 2.4) {
  const g = new THREE.BoxGeometry(w, h, d);
  const uv = g.attributes.uv;
  const faceDims = [
    [d, h], [d, h], // +x, -x
    [w, d], [w, d], // +y, -y
    [w, h], [w, h], // +z, -z
  ];
  for (let f = 0; f < 6; f++) {
    const [su, sv] = faceDims[f];
    for (let i = 0; i < 4; i++) {
      const idx = f * 4 + i;
      uv.setXY(idx, uv.getX(idx) * (su / unit), uv.getY(idx) * (sv / unit));
    }
  }
  uv.needsUpdate = true;
  return g;
}

export function planeGeo(w, h, unit = 2.4) {
  const g = new THREE.PlaneGeometry(w, h);
  const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) {
    uv.setXY(i, uv.getX(i) * (w / unit), uv.getY(i) * (h / unit));
  }
  uv.needsUpdate = true;
  return g;
}

export function cylGeo(rt, rb, h, seg = 12, unit = 2.0, open = false) {
  const g = new THREE.CylinderGeometry(rt, rb, h, seg, 1, open);
  const uv = g.attributes.uv;
  const circ = Math.PI * 2 * Math.max(rt, rb) * 0.55;
  for (let i = 0; i < uv.count; i++) {
    uv.setXY(i, uv.getX(i) * (circ / unit), uv.getY(i) * (h / unit));
  }
  uv.needsUpdate = true;
  return g;
}

// 给挤出几何体的 UV 除以贴图物理尺寸
export function normalizeExtrudeUV(g, unit = 2.0) {
  const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) {
    uv.setXY(i, uv.getX(i) / unit, uv.getY(i) / unit);
  }
  uv.needsUpdate = true;
  return g;
}

export function box(w, h, d, mat, unit) {
  return new THREE.Mesh(boxGeo(w, h, d, unit), mat);
}

// 拱券：中部挖半圆洞的墙板（用于骑楼、券廊）
export function archBandGeo(width, height, depth, thickness, springY, unit = 2.0) {
  const r = Math.max(0.2, (width - thickness * 2) / 2);
  const sy = Math.min(springY, height - r - 0.1);
  const shape = new THREE.Shape();
  shape.moveTo(-width / 2, 0);
  shape.lineTo(width / 2, 0);
  shape.lineTo(width / 2, height);
  shape.lineTo(-width / 2, height);
  shape.lineTo(-width / 2, 0);
  const hole = new THREE.Path();
  hole.moveTo(-r, 0);
  hole.lineTo(-r, sy);
  hole.absarc(0, sy, r, Math.PI, 0, true);
  hole.lineTo(r, 0);
  hole.lineTo(-r, 0);
  shape.holes.push(hole);
  const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 14 });
  normalizeExtrudeUV(g, unit);
  return g;
}

// 拱形窗/洞填充面（半圆顶矩形）
export function archPanelGeo(width, height, unit = 2.4) {
  const r = width / 2;
  const sy = Math.max(0, height - r);
  const s = new THREE.Shape();
  s.moveTo(-r, 0);
  s.lineTo(r, 0);
  s.lineTo(r, sy);
  s.absarc(0, sy, r, 0, Math.PI, false);
  s.lineTo(-r, 0);
  const g = new THREE.ShapeGeometry(s, 16);
  const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) {
    uv.setXY(i, (uv.getX(i) + r) / unit, uv.getY(i) / unit);
  }
  uv.needsUpdate = true;
  return g;
}

// 四坡屋顶（含出檐），脊线沿 x 方向；d>w 时自动旋转
export function hipRoofGeo(w, d, h, overhang = 0.55, unit = 1.8) {
  if (d > w * 1.02) {
    const g = hipRoofGeo(d, w, h, overhang, unit);
    g.rotateY(Math.PI / 2);
    return g;
  }
  const W = w / 2 + overhang;
  const D = d / 2 + overhang;
  const ridge = Math.max(0.001, (w - d) / 2 * 0.55);
  const ridgeH = Math.max(0.35, (w - d) / 2 * 0.3);
  const A = new THREE.Vector3(-W, 0, -D);
  const B = new THREE.Vector3(W, 0, -D);
  const C = new THREE.Vector3(W, 0, D);
  const Dp = new THREE.Vector3(-W, 0, D);
  const R1 = new THREE.Vector3(-ridge, h, 0);
  const R2 = new THREE.Vector3(ridge, h, 0);

  const pos = [];
  const uvs = [];
  const push = (p, u, v) => {
    pos.push(p.x, p.y, p.z);
    uvs.push(u, v);
  };
  const quad = (p0, p1, p2, p3) => {
    const u0 = p0.distanceTo(p1) / unit;
    const v0 = p0.distanceTo(p3) / unit;
    push(p0, 0, 0); push(p1, u0, 0); push(p2, u0, v0);
    push(p0, 0, 0); push(p2, u0, v0); push(p3, 0, v0);
  };
  // 前后为梯形
  quad(Dp, C, R2, R1);
  quad(B, A, R1, R2);
  // 左右为三角
  const tri = (p0, p1, p2) => {
    const u0 = p0.distanceTo(p1) / unit;
    const v0 = p0.distanceTo(p2) / unit;
    push(p0, 0, 0); push(p1, u0, 0); push(p2, u0 * 0.5, v0);
  };
  tri(A, Dp, R1);
  tri(C, B, R2);

  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  g.computeVertexNormals();
  return g;
}

// 圆角矩形轮廓
export function roundedRectShape(w, d, r) {
  const hw = w / 2;
  const hd = d / 2;
  const s = new THREE.Shape();
  s.moveTo(-hw + r, -hd);
  s.lineTo(hw - r, -hd);
  s.quadraticCurveTo(hw, -hd, hw, -hd + r);
  s.lineTo(hw, hd - r);
  s.quadraticCurveTo(hw, hd, hw - r, hd);
  s.lineTo(-hw + r, hd);
  s.quadraticCurveTo(-hw, hd, -hw, hd - r);
  s.lineTo(-hw, -hd + r);
  s.quadraticCurveTo(-hw, -hd, -hw + r, -hd);
  return s;
}

export function starShape(outer, inner, points = 5) {
  const s = new THREE.Shape();
  for (let i = 0; i < points * 2; i++) {
    const a = (i / (points * 2)) * Math.PI * 2 - Math.PI / 2;
    const r = i % 2 === 0 ? outer : inner;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i === 0) s.moveTo(x, y);
    else s.lineTo(x, y);
  }
  s.closePath();
  return s;
}

// 沿线段布置栏杆（石栏或铁栏），返回 group
export function makeBalustrade({ x0, z0, x1, z1, y = 0, height = 0.8, spacing = 0.42, post = 0.06, material, top = 0.1, bottom = 0.12, style = 'iron' }) {
  const g = new THREE.Group();
  const dx = x1 - x0;
  const dz = z1 - z0;
  const len = Math.hypot(dx, dz);
  const nx = dx / len;
  const nz = dz / len;
  const count = Math.max(2, Math.round(len / spacing));
  const railGeo = boxGeo(len, top, top, 1.0);
  const rTop = new THREE.Mesh(railGeo, material);
  rTop.position.set(x0 + dx / 2, y + height, z0 + dz / 2);
  rTop.rotation.y = Math.atan2(dx, dz) + Math.PI / 2;
  rTop.castShadow = true;
  g.add(rTop);
  const rBottom = new THREE.Mesh(boxGeo(len, bottom, bottom, 1.0), material);
  rBottom.position.set(x0 + dx / 2, y + bottom / 2 + 0.03, z0 + dz / 2);
  rBottom.rotation.y = rTop.rotation.y;
  g.add(rBottom);
  const postGeo = boxGeo(post, height, post, 1.0);
  for (let i = 0; i <= count; i++) {
    const t = i / count;
    const m = new THREE.Mesh(postGeo, material);
    m.position.set(x0 + dx * t, y + height / 2, z0 + dz * t);
    m.castShadow = false;
    g.add(m);
    if (style === 'stone' && i % 2 === 0) {
      const cap = new THREE.Mesh(boxGeo(post * 1.8, 0.1, post * 1.8, 1.0), material);
      cap.position.set(x0 + dx * t, y + height + 0.06, z0 + dz * t);
      g.add(cap);
    }
  }
  // 中横杆
  if (style === 'iron') {
    const mid = new THREE.Mesh(boxGeo(len, 0.035, 0.035, 1.0), material);
    mid.position.set(x0 + dx / 2, y + height * 0.55, z0 + dz / 2);
    mid.rotation.y = rTop.rotation.y;
    g.add(mid);
  }
  g.userData.axis = { nx, nz, len };
  return g;
}

// 合并静态网格，按材质与阴影属性分组，显著减少 draw call
export function mergeStatic(root, THREE_NS = THREE) {
  root.updateMatrixWorld(true);
  const groups = new Map();
  const removals = [];
  const keeps = [];
  const inv = new THREE.Matrix4().copy(root.matrixWorld).invert();

  root.traverse((obj) => {
    if (obj.isSprite || obj.isPoints || obj.isLine) {
      keeps.push(obj);
      return;
    }
    if (!obj.isMesh || obj.isInstancedMesh || obj.isSkinnedMesh) return;
    if (obj.userData.dynamic) return;
    const key = `${obj.material.uuid}|${obj.castShadow ? 1 : 0}|${obj.receiveShadow ? 1 : 0}`;
    let entry = groups.get(key);
    if (!entry) {
      entry = { material: obj.material, cast: obj.castShadow, receive: obj.receiveShadow, geos: [] };
      groups.set(key, entry);
    }
    const m = new THREE.Matrix4().multiplyMatrices(inv, obj.matrixWorld);
    let geometry = obj.geometry.index ? obj.geometry.toNonIndexed() : obj.geometry.clone();
    geometry.applyMatrix4(m);
    entry.geos.push(geometry);
    removals.push(obj);
  });

  for (const obj of removals) obj.parent && obj.parent.remove(obj);

  const out = new THREE.Group();
  out.name = 'merged-static';

  // 精灵 / 点云 / 实例网格不参与合并，按相对变换搬到输出组
  for (const obj of keeps) {
    obj.updateMatrixWorld(true);
    const rel = new THREE.Matrix4().multiplyMatrices(inv, obj.matrixWorld);
    const clone = obj.clone(true);
    clone.matrixAutoUpdate = true;
    rel.decompose(clone.position, clone.quaternion, clone.scale);
    out.add(clone);
  }

  for (const entry of groups.values()) {
    if (!entry.geos.length) continue;
    const merged = mergeGeometriesSafe(entry.geos);
    if (!merged) continue;
    const mesh = new THREE.Mesh(merged, entry.material);
    mesh.castShadow = entry.cast;
    mesh.receiveShadow = entry.receive;
    out.add(mesh);
    for (const g of entry.geos) g.dispose();
  }
  return out;
}

function mergeGeometriesSafe(geos) {
  if (geos.length === 1) return geos[0];
  const attrNames = ['position', 'normal', 'uv'];
  const total = geos.reduce((s, g) => s + g.attributes.position.count, 0);
  const pos = new Float32Array(total * 3);
  const nor = new Float32Array(total * 3);
  const uv = new Float32Array(total * 2);
  let offset = 0;
  for (const g of geos) {
    const p = g.attributes.position;
    const n = g.attributes.normal;
    const u = g.attributes.uv;
    pos.set(p.array, offset * 3);
    if (n) nor.set(n.array, offset * 3);
    if (u) uv.set(u.array.slice(0, p.count * 2), offset * 2);
    offset += p.count;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  out.computeBoundingSphere();
  return out;
}

// 让几何体所有顶点按矩阵变换后重新计算法线
export function transformed(geo, matrix) {
  const g = geo.clone();
  g.applyMatrix4(matrix);
  return g;
}
