import * as THREE from 'three';
import {
  boxGeo, planeGeo, cylGeo, archBandGeo, archPanelGeo, hipRoofGeo,
  makeBalustrade, box, mergeStatic, normalizeExtrudeUV,
} from './geometry.js';

/* ------------------------------------------------------------------ *
 *  赤坎古镇 · 岭南侨乡建筑群
 *  红砖 / 深灰砖 / 灰塑 / 骑楼 / 弧形转角 / 钟楼 / 碉楼
 *  所有构件在建筑局部坐标生成（正面朝 +z），最后统一合并降低 draw call。
 * ------------------------------------------------------------------ */

const WALLS = {
  red: 'brickRed',
  redDeep: 'brickRedDeep',
  ochre: 'brickOchre',
  grey: 'brickGrey',
  charcoal: 'brickCharcoal',
  cream: 'plasterCream',
  warm: 'plasterWarm',
  white: 'plasterWhite',
  stone: 'stoneLight',
};

const TRIMS = {
  brickRed: 'stoneLight',
  brickRedDeep: 'stoneLight',
  brickOchre: 'stoneLight',
  brickGrey: 'stoneWarm',
  brickCharcoal: 'stoneWarm',
  plasterCream: 'stoneLight',
  plasterWarm: 'stoneLight',
  plasterWhite: 'stoneLight',
  stoneLight: 'stoneLight',
};

export function createTown(mats, rng) {
  const group = new THREE.Group();
  group.name = 'town';
  const factory = new BuildingFactory(mats, rng);
  const anchors = {};
  const staticRoot = new THREE.Group();

  for (const spec of BUILDING_SPECS) {
    const b = factory.create(spec);
    b.position.set(spec.x, 0, spec.z);
    b.rotation.y = spec.rotY || 0;
    b.updateMatrixWorld(true);
    staticRoot.add(b);
  }

  const merged = mergeStatic(staticRoot);
  merged.name = 'town-merged';
  group.add(merged);

  // 建筑立面暖光、地面光斑与灯笼留在地面组（不参与合并）
  const extras = factory.consumeExtras();
  group.add(extras);
  for (const a of factory.anchors) anchors[a.name] = a;

  return { group, anchors };
}

const BUILDING_SPECS = [
  // —— 后排 ——
  {
    name: 'back-grey', x: -15.8, z: -14.4, rotY: 0, w: 6.4, d: 5.2, floors: 3, floorH: 3.0,
    wall: 'charcoal', roof: 'hip', roofMat: 'roofGrey', trim: 'stoneWarm',
    balcony: [1], shutters: true, sign: 'sign3', awning: false, cornerBay: false,
  },
  { name: 'clock', x: -8.2, z: -14.2, type: 'clock' },
  {
    name: 'back-center', x: 0.6, z: -15.1, rotY: 0, w: 8.2, d: 5.4, floors: 3, floorH: 3.05,
    wall: 'red', roof: 'gable', roofMat: 'roofRed', trim: 'stoneLight',
    balcony: [1], shutters: false, sign: 'sign1', gable: true, dormer: true,
  },
  {
    name: 'back-red', x: 8.7, z: -15.3, rotY: 0, w: 5.9, d: 5.0, floors: 3, floorH: 2.95,
    wall: 'redDeep', roof: 'hip', roofMat: 'roofGrey', trim: 'stoneLight',
    balcony: [2], shutters: true, sign: 'sign2',
  },
  { name: 'diaolou', x: 14.3, z: -13.9, type: 'diaolou' },
  {
    name: 'right-back', x: 18.2, z: -8.4, rotY: -Math.PI / 2, w: 7.2, d: 5.2, floors: 3, floorH: 2.95,
    wall: 'warm', roof: 'hip', roofMat: 'roofRed', trim: 'stoneLight',
    balcony: [1], shutters: false, sign: 'sign4',
  },

  // —— 左列 ——
  {
    name: 'left-red', x: -17.0, z: -4.2, rotY: Math.PI / 2, w: 10.6, d: 6.4, floors: 4, floorH: 2.95,
    wall: 'red', roof: 'hip', roofMat: 'roofRed', trim: 'stoneLight',
    balcony: [1, 2], shutters: false, cornerBay: true, sign: 'sign1', arcade: false, dormer: true,
  },
  {
    name: 'left-cream', x: -17.0, z: 5.6, rotY: Math.PI / 2, w: 8.4, d: 6.4, floors: 3, floorH: 3.0,
    wall: 'cream', roof: 'hip', roofMat: 'roofRed', trim: 'stoneLight',
    balcony: [1], shutters: true, arcade: true, sign: 'sign2', awning: true,
  },
  {
    name: 'left-corner', type: 'curved', x: -13.7, z: 13.9, rotY: Math.PI / 2,
    w: 7.0, d: 7.0, floors: 2, floorH: 3.5, wall: 'white', roof: 'flat',
    roofMat: 'roofRed', trim: 'stoneLight', cornerSide: 'right', sign: 'sign3',
  },

  // —— 右列 ——
  {
    name: 'right-main', x: 16.9, z: 0, rotY: -Math.PI / 2, w: 12.0, d: 6.2, floors: 3, floorH: 3.0,
    wall: 'ochre', roof: 'hip', roofMat: 'roofRed', trim: 'stoneLight',
    balcony: [1], shutters: true, arcade: true, sign: 'sign4', awning: true, dormer: true,
  },
  {
    name: 'right-corner', type: 'curved', x: 14.2, z: 13.2, rotY: -Math.PI / 2,
    w: 7.2, d: 6.6, floors: 2, floorH: 3.5, wall: 'cream', roof: 'flat',
    roofMat: 'roofRed', trim: 'stoneLight', cornerSide: 'left', sign: 'sign2',
  },
];

/* ------------------------------------------------------------------ */

class BuildingFactory {
  constructor(mats, rng) {
    this.mats = mats;
    this.rng = rng;
    this.extras = new THREE.Group();
    this.extras.name = 'town-extras';
    this.anchors = [];
  }

  consumeExtras() {
    return this.extras;
  }

  mat(name) {
    return this.mats[name] || this.mats.stoneLight;
  }

  create(spec) {
    const g = new THREE.Group();
    g.name = spec.name;
    if (spec.type === 'clock') this.clockTower(g, spec);
    else if (spec.type === 'diaolou') this.diaolou(g, spec);
    else if (spec.type === 'curved') this.curvedCorner(g, spec);
    else this.standard(g, spec);
    return g;
  }

  /* ------------------------- 通用小构件 ------------------------- */
  addMesh(parent, geo, material, x = 0, y = 0, z = 0, ry = 0, cast = true, receive = true) {
    const m = new THREE.Mesh(geo, material);
    m.position.set(x, y, z);
    m.rotation.y = ry;
    m.castShadow = cast;
    m.receiveShadow = receive;
    parent.add(m);
    return m;
  }

  boxAt(parent, w, h, d, material, x, y, z, unit = 2.4, cast = true) {
    return this.addMesh(parent, boxGeo(w, h, d, unit), material, x, y, z, 0, cast);
  }

  plinth(g, w, d, h = 0.55) {
    this.boxAt(g, w + 0.36, h, d + 0.36, this.mats.stoneWarm, 0, h / 2, 0, 2.0);
    this.boxAt(g, w + 0.18, 0.14, d + 0.18, this.mats.stoneLight, 0, h + 0.02, 0, 2.0);
  }

  // 单扇窗（含窗套、窗台、石楣、百叶）
  window(g, { x, y, z, w = 1.05, h = 1.8, ry = 0, variant = 'warm', frame = 'stoneLight', shutters = false, arch = false, pediment = false }) {
    const unit = 2.2;
    const root = new THREE.Group();
    root.position.set(x, y, z);
    root.rotation.y = ry;
    g.add(root);

    const paneMat = this.mat(
      variant === 'dim' ? 'windowDim' : variant === 'cool' ? 'windowCool' : variant === 'amber' ? 'windowAmber' : 'windowWarm'
    );
    const pane = new THREE.Mesh(planeGeo(w * 0.84, h * 0.86, 1), paneMat);
    pane.position.set(0, 0, 0.045);
    pane.castShadow = false;
    pane.receiveShadow = false;
    root.add(pane);

    const frameMat = this.mat(frame);
    const fw = 0.11;
    this.boxAt(root, fw, h * 0.98, 0.13, frameMat, -w / 2, 0, 0.06, unit, false);
    this.boxAt(root, fw, h * 0.98, 0.13, frameMat, w / 2, 0, 0.06, unit, false);
    this.boxAt(root, w + fw, 0.1, 0.13, frameMat, 0, h / 2, 0.06, unit, false);
    // 石窗台
    this.boxAt(root, w + 0.28, 0.09, 0.3, frameMat, 0, -h / 2 - 0.03, 0.1, unit, false);
    this.boxAt(root, w + 0.18, 0.05, 0.16, frameMat, 0, -h / 2 - 0.1, 0.06, unit, false);

    if (arch) {
      const band = new THREE.Mesh(archBandGeo(w + 0.08, h * 0.94 + 0.16, 0.14, 0.1, h * 0.52, unit), frameMat);
      band.position.set(0, -h / 2, 0.02);
      band.castShadow = false;
      root.add(band);
      const aPane = new THREE.Mesh(archPanelGeo(w * 0.84, h * 0.86, 2.2), paneMat);
      aPane.position.set(0, -h / 2, 0.05);
      aPane.castShadow = false;
      aPane.visible = false;
      root.add(aPane);
    }

    if (shutters) {
      const sw = w * 0.2;
      this.boxAt(root, sw, h * 0.9, 0.05, this.mats.woodDark, -w / 2 - sw / 2 + 0.02, 0, 0.15, 1.2, false);
      this.boxAt(root, sw, h * 0.9, 0.05, this.mats.woodDark, w / 2 + sw / 2 - 0.02, 0, 0.15, 1.2, false);
    }

    if (pediment) {
      this.boxAt(root, w + 0.42, 0.12, 0.22, frameMat, 0, h / 2 + 0.16, 0.08, unit, false);
      const shape = new THREE.Shape();
      const pw = (w + 0.4) / 2;
      shape.moveTo(-pw, 0);
      shape.lineTo(pw, 0);
      shape.lineTo(0, 0.34);
      shape.closePath();
      const tri = new THREE.Mesh(normalizeExtrudeUV(new THREE.ExtrudeGeometry(shape, { depth: 0.16, bevelEnabled: false }), unit), frameMat);
      tri.position.set(0, h / 2 + 0.22, 0.04);
      tri.castShadow = false;
      root.add(tri);
    }
    return root;
  }

  // 落地窗 / 阳台门
  frenchDoor(g, x, y, z, w = 1.3, h = 2.35, ry = 0, variant = 'warm') {
    const root = this.window(g, { x, y, z, w, h, ry, variant, frame: 'stoneLight', shutters: false });
    const paneMat = this.mat(variant === 'dim' ? 'windowDim' : 'windowWarm');
    // 添加竖向门棂
    const mm = new THREE.Mesh(boxGeo(0.05, h * 0.82, 0.06, 1.0), this.mats.woodDark);
    mm.position.set(0, 0, 0.1);
    root.add(mm);
    return root;
  }

  // 店招
  sign(g, x, y, z, textureKey, w = 2.6, h = 0.72, ry = 0, hang = false) {
    const root = new THREE.Group();
    root.position.set(x, y, z);
    root.rotation.y = ry;
    g.add(root);
    const mat = this.mat(textureKey);
    this.boxAt(root, w + 0.12, h + 0.12, 0.14, this.mats.woodDark, 0, 0, 0, 1.0, false);
    const board = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
    board.position.z = 0.085;
    board.castShadow = false;
    root.add(board);
    if (hang) {
      this.boxAt(root, 0.06, 0.5, 0.06, this.mats.iron, -w / 2 + 0.2, h / 2 + 0.24, 0, 1, false);
      this.boxAt(root, 0.06, 0.5, 0.06, this.mats.iron, w / 2 - 0.2, h / 2 + 0.24, 0, 1, false);
      this.boxAt(root, w * 0.7, 0.05, 0.05, this.mats.iron, 0, h / 2 + 0.46, 0, 1, false);
    }
    return root;
  }

  awning(g, x, y, z, w = 2.4, ry = 0) {
    const root = new THREE.Group();
    root.position.set(x, y, z);
    root.rotation.y = ry;
    g.add(root);
    const mat = this.mats.awning;
    const slope = new THREE.Mesh(new THREE.PlaneGeometry(w, 1.25, 1, 2), mat);
    slope.rotation.x = -0.62;
    slope.position.set(0, 0, 0.52);
    root.add(slope);
    const valance = new THREE.Mesh(new THREE.PlaneGeometry(w, 0.28), mat);
    valance.position.set(0, -0.46, 0.98);
    root.add(valance);
    this.boxAt(root, w, 0.05, 0.05, this.mats.iron, 0, 0.08, 1.02, 1, false);
    return root;
  }

  // 壁灯
  wallLamp(g, x, y, z, ry = 0, scale = 1) {
    const root = new THREE.Group();
    root.position.set(x, y, z);
    root.rotation.y = ry;
    g.add(root);
    this.boxAt(root, 0.09, 0.09, 0.32, this.mats.iron, 0, 0, 0.16, 1, false);
    this.boxAt(root, 0.24, 0.34, 0.24, this.mats.lampGlass, 0, -0.02, 0.36, 1, false);
    this.boxAt(root, 0.3, 0.06, 0.3, this.mats.iron, 0, 0.18, 0.36, 1, false);
    const glow = new THREE.Sprite(this.mats.glowSprite.clone());
    glow.material.opacity = 0.45;
    glow.scale.setScalar(0.9 * scale);
    glow.position.set(0, -0.02, 0.36);
    root.add(glow);
    return root;
  }

  // 光斑与立面氛围光（不合并）
  facadeGlow(px, pz, y, size = 5.5, opacity = 0.4, ry = 0) {
    const pool = new THREE.Mesh(new THREE.PlaneGeometry(size, size), this.mats.glowPool.clone());
    pool.material.opacity = opacity;
    pool.rotation.x = -Math.PI / 2;
    pool.rotation.z = ry;
    pool.position.set(px, 0.045, pz);
    pool.renderOrder = 2;
    this.extras.add(pool);
    if (y > 0) {
      const sp = new THREE.Sprite(this.mats.glowSprite.clone());
      sp.material.opacity = opacity * 0.55;
      sp.scale.setScalar(size * 0.55);
      sp.position.set(px, y, pz);
      this.extras.add(sp);
    }
  }

  /* ------------------------- 标准建筑 ------------------------- */
  standard(g, cfg) {
    const {
      w, d, floors, floorH = 3.0, wall, roof = 'hip', roofMat = 'roofRed',
      balcony = [], shutters = false, arcade = false, sign = null, awning = false,
      cornerBay = false, gable = false, trim,
    } = cfg;
    const wallMat = this.mat(WALLS[wall] || wall);
    const trimMat = this.mat(trim || TRIMS[WALLS[wall]] || 'stoneLight');
    const roofMaterial = this.mat(roofMat);
    const isPlaster = ['cream', 'warm', 'white'].includes(wall);
    const accentMat = isPlaster ? this.mats.brickRed : trimMat;
    const baseH = 0.55;
    const bodyBottom = baseH;
    const bodyTop = bodyBottom + floors * floorH;
    this.plinth(g, w, d);

    // 主体：骑楼时底层后退
    if (arcade) {
      const upperH = (floors - 1) * floorH;
      this.boxAt(g, w, upperH, d, wallMat, 0, bodyBottom + floorH + upperH / 2, 0, 2.4);
      // 底层侧墙与后墙
      this.boxAt(g, w, floorH, 0.4, wallMat, 0, bodyBottom + floorH / 2, -d / 2 + 0.2, 2.4);
      this.boxAt(g, 0.4, floorH, d, wallMat, -w / 2 + 0.2, bodyBottom + floorH / 2, 0, 2.4);
      this.boxAt(g, 0.4, floorH, d, wallMat, w / 2 - 0.2, bodyBottom + floorH / 2, 0, 2.4);
      // 骑楼内铺面墙
      const shopZ = d / 2 - 1.25;
      this.boxAt(g, w - 0.2, floorH, 0.24, this.mats.plasterWarm, 0, bodyBottom + floorH / 2, shopZ, 2.4);
      this.addArcade(g, cfg, shopZ, floorH, bodyBottom, wallMat, trimMat);
    } else {
      this.boxAt(g, w, floors * floorH, d, wallMat, 0, bodyBottom + floors * floorH / 2, 0, 2.4);
      this.addGroundShops(g, cfg, w, d, floorH, bodyBottom, trimMat);
    }

    // 立面
    this.addFacade(g, cfg, w, d, floors, floorH, bodyBottom, wallMat, trimMat, balcony, shutters, arcade);
    // 转角叠涩石（岭南侨乡常见的隅石）
    for (const side of [-1, 1]) {
      let qi = 0;
      for (let y = bodyBottom + 0.5; y < bodyTop - 0.2; y += 0.64, qi++) {
        const qw = qi % 2 ? 0.36 : 0.54;
        this.boxAt(g, qw, 0.42, 0.17, accentMat, side * (w / 2 - qw / 2 + 0.02), y, d / 2 + 0.055, 1.6, false);
      }
      if (isPlaster) {
        // 灰塑建筑的红砖腰线
        for (let f = 1; f < floors; f++) {
          this.boxAt(g, w + 0.1, 0.09, 0.2, accentMat, 0, bodyBottom + f * floorH - 0.1, d / 2 + 0.08, 2.2, false);
        }
      }
    }
    // 侧立面窗（沿街道更丰富）
    this.addSideFacade(g, cfg, w, d, floors, floorH, bodyBottom, wallMat, trimMat, balcony, shutters, arcade);
    // 背立面（临水一侧同样需要细节）
    this.addRearFacade(g, cfg, w, d, floors, floorH, bodyBottom, trimMat, shutters);

    // 檐口与屋顶
    const dentilY = bodyTop - 0.05;
    this.boxAt(g, w + 0.42, 0.24, d + 0.42, trimMat, 0, dentilY + 0.08, 0, 2.0);
    this.boxAt(g, w + 0.62, 0.16, d + 0.62, trimMat, 0, dentilY + 0.3, 0, 2.0);
    for (let x = -w / 2 + 0.36; x < w / 2 - 0.2; x += 0.46) {
      this.boxAt(g, 0.16, 0.13, 0.2, trimMat, x, dentilY - 0.1, d / 2 + 0.14, 1.0, false);
    }

    if (roof === 'hip') {
      const rh = Math.min(2.6, 1.3 + w * 0.12);
      const roofMesh = new THREE.Mesh(hipRoofGeo(w - 0.1, d - 0.1, rh, 0.62, 1.8), roofMaterial);
      roofMesh.position.y = bodyTop + 0.34;
      roofMesh.castShadow = true;
      roofMesh.receiveShadow = true;
      g.add(roofMesh);
      // 檐口封檐板
      const fasciaY = bodyTop + 0.32;
      this.boxAt(g, w + 1.26, 0.12, 0.16, this.mats.woodDark, 0, fasciaY, d / 2 + 0.57, 1.0, false);
      this.boxAt(g, w + 1.26, 0.12, 0.16, this.mats.woodDark, 0, fasciaY, -d / 2 - 0.57, 1.0, false);
      this.boxAt(g, 0.16, 0.12, d + 1.26, this.mats.woodDark, w / 2 + 0.57, fasciaY, 0, 1.0, false);
      this.boxAt(g, 0.16, 0.12, d + 1.26, this.mats.woodDark, -w / 2 - 0.57, fasciaY, 0, 1.0, false);
      // 正脊
      const ridgeLen = Math.max(0.2, w - d);
      this.boxAt(g, ridgeLen + 0.4, 0.16, 0.24, this.mats.roofGrey, 0, bodyTop + 0.34 + rh - 0.02, 0, 1.4, false);
      // 屋脊小兽
      this.boxAt(g, 0.3, 0.26, 0.3, trimMat, ridgeLen / 2 + 0.28, bodyTop + rh + 0.48, 0, 1, false);
      this.boxAt(g, 0.3, 0.26, 0.3, trimMat, -ridgeLen / 2 - 0.28, bodyTop + rh + 0.48, 0, 1, false);
      // 檐口瓦当与压边
      this.boxAt(g, w + 1.3, 0.09, 0.2, this.mats.roofGrey, 0, bodyTop + 0.4, d / 2 + 0.55, 1.4, false);
      const capGeo = new THREE.CylinderGeometry(0.07, 0.07, 0.18, 6);
      for (let x = -w / 2 - 0.5; x <= w / 2 + 0.5; x += 0.34) {
        const cap = new THREE.Mesh(capGeo, this.mats.roofGrey);
        cap.rotation.x = Math.PI / 2;
        cap.position.set(x, bodyTop + 0.33, d / 2 + 0.62);
        cap.castShadow = false;
        g.add(cap);
      }
      // 烟囱
      if (cfg.chimney !== false) {
        const cx = w * 0.3;
        const cz = -d * 0.12;
        this.boxAt(g, 0.62, 1.7, 0.62, wallMat, cx, bodyTop + rh * 0.55 + 0.6, cz, 2.0);
        this.boxAt(g, 0.78, 0.12, 0.78, trimMat, cx, bodyTop + rh * 0.55 + 1.48, cz, 1.2, false);
      }
      this.addRoofRibs(g, w, d, bodyTop + 0.34, rh);
      if (cfg.dormer) this.addDormer(g, w, d, bodyTop, rh);
    } else {
      // 平屋顶 + 的女儿墙
      const paraH = 0.95;
      this.boxAt(g, w + 0.3, 0.22, d + 0.3, trimMat, 0, bodyTop + 0.1, 0, 2.0);
      this.boxAt(g, 0.22, paraH, d + 0.2, wallMat, -w / 2 - 0.06, bodyTop + paraH / 2 + 0.18, 0, 2.0);
      this.boxAt(g, 0.22, paraH, d + 0.2, wallMat, w / 2 + 0.06, bodyTop + paraH / 2 + 0.18, 0, 2.0);
      this.boxAt(g, w + 0.2, paraH, 0.22, wallMat, 0, bodyTop + paraH / 2 + 0.18, -d / 2 - 0.06, 2.0);
      this.boxAt(g, w + 0.2, paraH, 0.22, wallMat, 0, bodyTop + paraH / 2 + 0.18, d / 2 + 0.06, 2.0);
      const rail = makeBalustrade({
        x0: -w / 2, z0: d / 2 + 0.05, x1: w / 2, z1: d / 2 + 0.05,
        y: bodyTop + 0.3, height: 0.7, spacing: 0.36, post: 0.07, material: trimMat, style: 'stone',
      });
      g.add(rail);
      // 屋顶小亭 / 花池
      this.boxAt(g, 1.2, 0.5, 1.2, this.mats.stoneWarm, w * 0.24, bodyTop + 0.5, -d * 0.15, 1.6);
      this.addMesh(g, new THREE.IcosahedronGeometry(0.55, 1), this.mats.treeGreen, w * 0.24, bodyTop + 1.15, -d * 0.15, 0, true);
    }

    if (gable) this.addGable(g, w, d, bodyTop, trimMat);
    if (cornerBay) this.addCornerBay(g, cfg, w, d, floors, floorH, bodyBottom, trimMat);

    // 店招与雨棚
    if (sign) {
      const sy = bodyBottom + floorH - 0.42;
      this.sign(g, 0, sy, d / 2 + (arcade ? 0.02 : 0.16), sign, Math.min(3.0, w * 0.36), 0.66, 0, false);
      this.facadeGlow(0, d / 2 + 1.3, sy - 0.2, 5.2, 0.24);
    }
    if (awning) this.awning(g, -w * 0.24, bodyBottom + floorH - 0.85, d / 2 + (arcade ? 0.18 : 0.28), Math.min(2.6, w * 0.28));

    // 立面壁灯
    this.wallLamp(g, -w / 2 + 0.5, bodyBottom + floorH + 0.4, d / 2 + 0.08, 0, 1);
    this.wallLamp(g, w / 2 - 0.5, bodyBottom + floorH + 0.4, d / 2 + 0.08, 0, 1);

    this.anchors.push({ name: cfg.name, x: cfg.x, z: cfg.z, y: bodyTop });
  }

  addFacade(g, cfg, w, d, floors, floorH, bodyBottom, wallMat, trimMat, balcony, shutters, arcade) {
    const bayCount = Math.max(2, Math.round(w / 2.35));
    const bayW = w / bayCount;
    const rng = this.rng;
    for (let f = 0; f < floors; f++) {
      const isGround = f === 0;
      const yBase = bodyBottom + f * floorH;
      if (isGround && arcade) continue;
      for (let b = 0; b < bayCount; b++) {
        const x = -w / 2 + bayW * (b + 0.5);
        if (isGround && !arcade) {
          if (b === Math.floor(bayCount / 2)) {
            // 大门
            const doorY = yBase + 1.18;
            this.boxAt(g, 1.65, 2.36, 0.2, this.mats.woodDark, x, doorY, d / 2 + 0.04, 1.4);
            const dm = this.window(g, { x, y: doorY, z: d / 2 + 0.06, w: 1.35, h: 2.08, variant: 'warm', frame: 'stoneLight', arch: true });
            dm.scale.setScalar(1.0);
            // 门头
            this.boxAt(g, 2.3, 0.18, 0.35, trimMat, x, yBase + 2.55, d / 2 + 0.11, 1.6, false);
          } else {
            const variant = rng() > 0.28 ? 'warm' : 'dim';
            this.window(g, {
              x, y: yBase + 1.75, z: d / 2 + 0.05, w: Math.min(1.45, bayW * 0.62), h: 1.65,
              variant, frame: 'stoneLight', shutters: false, pediment: rng() > 0.65,
            });
          }
        } else {
          const isBalconyFloor = balcony.includes(f);
          const variant = rng() > 0.18 ? (rng() > 0.35 ? 'warm' : 'amber') : 'dim';
          if (isBalconyFloor) {
            this.frenchDoor(g, x, yBase + 1.38, d / 2 + 0.05, Math.min(1.25, bayW * 0.58), 2.2, 0, variant);
          } else {
            this.window(g, {
              x, y: yBase + 1.72, z: d / 2 + 0.05, w: Math.min(1.2, bayW * 0.52), h: 1.72,
              variant, frame: 'stoneLight', shutters, arch: f === floors - 1 && rng() > 0.6,
              pediment: f === floors - 1 && rng() > 0.55,
            });
          }
        }
      }
      // 楼层线脚
      if (f > 0 || arcade) {
        this.boxAt(g, w + 0.2, 0.14, 0.22, trimMat, 0, yBase + 0.02, d / 2 + 0.06, 2.0, false);
      }
      // 阳台
      if (balcony.includes(f) && f > 0) this.addBalcony(g, w, d, yBase, trimMat, f);
    }
  }

  addSideFacade(g, cfg, w, d, floors, floorH, bodyBottom, wallMat, trimMat, balcony, shutters, arcade) {
    const rng = this.rng;
    const bays = Math.max(1, Math.round(d / 2.7));
    for (const side of [-1, 1]) {
      for (let f = 0; f < floors; f++) {
        if (f === 0 && arcade) continue;
        for (let b = 0; b < bays; b++) {
          if (rng() < 0.18) continue;
          const z = -d / 2 + (d / bays) * (b + 0.5);
          const y = bodyBottom + f * floorH + 1.7;
          this.window(g, {
            x: side * (w / 2 + 0.04), y, z, w: Math.min(1.0, d / bays * 0.5), h: 1.6,
            ry: side * Math.PI / 2, variant: rng() > 0.3 ? 'warm' : 'dim', frame: 'stoneLight',
            shutters: shutters && rng() > 0.5,
          });
        }
      }
      // 侧墙线脚
      this.boxAt(g, 0.18, 0.14, d + 0.1, trimMat, side * (w / 2 + 0.02), bodyBottom + (floors - 1) * floorH + 0.02, 0, 2.0, false);
    }
  }

  addRearFacade(g, cfg, w, d, floors, floorH, bodyBottom, trimMat, shutters) {
    const rng = this.rng;
    const bays = Math.max(2, Math.round(w / 2.7));
    const bayW = w / bays;
    for (let f = 0; f < floors; f++) {
      const yBase = bodyBottom + f * floorH;
      for (let b = 0; b < bays; b++) {
        const x = -w / 2 + bayW * (b + 0.5);
        if (f === 0) {
          if (b === Math.floor(bays / 2)) {
            this.window(g, {
              x, y: yBase + 1.25, z: -d / 2 - 0.04, w: 1.3, h: 2.15,
              ry: Math.PI, variant: 'warm', frame: 'woodDark', arch: rng() > 0.4,
            });
            this.boxAt(g, 2.3, 0.16, 0.42, trimMat, x, yBase + 2.5, -d / 2 - 0.18, 1.6, false);
            // 小门廊
            const canopy = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.0), this.mats.awning);
            canopy.rotation.x = -2.45;
            canopy.position.set(x, yBase + 2.72, -d / 2 - 0.58);
            g.add(canopy);
          } else if (rng() > 0.42) {
            this.window(g, {
              x, y: yBase + 1.55, z: -d / 2 - 0.04, w: Math.min(1.3, bayW * 0.6), h: 1.5,
              ry: Math.PI, variant: rng() > 0.4 ? 'warm' : 'dim', frame: 'stoneLight',
            });
          }
        } else {
          this.window(g, {
            x, y: yBase + 1.7, z: -d / 2 - 0.04, w: Math.min(1.05, bayW * 0.5), h: 1.65,
            ry: Math.PI, variant: rng() > 0.3 ? 'warm' : 'dim', frame: 'stoneLight',
            shutters: shutters && rng() > 0.6,
          });
        }
      }
      if (f > 0) this.boxAt(g, w + 0.16, 0.12, 0.2, trimMat, 0, yBase + 0.02, -d / 2 - 0.06, 2.0, false);
    }
    // 后侧壁灯与光斑
    this.wallLamp(g, 0, bodyBottom + floorH + 0.3, -d / 2 - 0.1, Math.PI, 0.9);
    this.facadeGlow(0, -d / 2 - 1.2, bodyBottom + 1.8, 5.0, 0.2);
  }

  addBalcony(g, w, d, y, trimMat, floorIdx) {    const depth = 0.95;
    this.boxAt(g, w + 0.2, 0.16, depth, trimMat, 0, y + 0.02, d / 2 + depth / 2 - 0.02, 2.0);
    // 托架
    for (let x = -w / 2 + 0.5; x <= w / 2 - 0.4; x += 1.15) {
      this.boxAt(g, 0.18, 0.36, 0.5, trimMat, x, y - 0.18, d / 2 + 0.24, 1.2, false);
    }
    const rail = makeBalustrade({
      x0: -w / 2 - 0.05, z0: d / 2 + depth - 0.04, x1: w / 2 + 0.05, z1: d / 2 + depth - 0.04,
      y: y + 0.1, height: 0.82, spacing: 0.42, post: 0.075,
      material: trimMat, style: floorIdx >= 2 ? 'iron' : 'stone',
    });
    g.add(rail);
    this.addMesh(g, boxGeo(0.08, 0.8, depth, 1.0), trimMat, -w / 2 - 0.02, y + 0.5, d / 2 + depth / 2, 0, false);
    this.addMesh(g, boxGeo(0.08, 0.8, depth, 1.0), trimMat, w / 2 + 0.02, y + 0.5, d / 2 + depth / 2, 0, false);
  }

  addGroundShops(g, cfg, w, d, floorH, bodyBottom, trimMat) {
    // 底层门洞与橱窗已有窗；这里补充暖光与石柱
    for (const side of [-1, 1]) {
      this.boxAt(g, 0.32, floorH, 0.34, trimMat, side * (w / 2 - 0.16), bodyBottom + floorH / 2, d / 2 - 0.05, 2.0, false);
    }
  }

  addArcade(g, cfg, shopZ, floorH, bodyBottom, wallMat, trimMat) {
    const { w, d } = cfg;
    const bays = Math.max(3, Math.round(w / 2.8));
    const bayW = w / bays;
    const frontZ = d / 2 - 0.18;
    // 柱
    for (let i = 0; i <= bays; i++) {
      const x = -w / 2 + i * bayW;
      const colW = 0.46;
      this.boxAt(g, colW + 0.14, 0.18, colW + 0.14, trimMat, x, bodyBottom + 0.09, frontZ, 1.6);
      this.boxAt(g, colW, floorH - 0.36, colW, trimMat, x, bodyBottom + floorH / 2, frontZ, 2.0);
      this.boxAt(g, colW + 0.16, 0.14, colW + 0.16, trimMat, x, bodyBottom + floorH - 0.16, frontZ, 1.6);
      this.boxAt(g, colW + 0.16, 0.1, colW + 0.16, trimMat, x, bodyBottom + 0.32, frontZ, 1.6);
    }
    // 券洞
    for (let i = 0; i < bays; i++) {
      const x = -w / 2 + bayW * (i + 0.5);
      const band = new THREE.Mesh(
        archBandGeo(bayW - 0.32, floorH - 0.5, 0.28, 0.34, floorH * 0.42, 2.0),
        trimMat
      );
      band.position.set(x, bodyBottom + 0.18, frontZ - 0.12);
      band.castShadow = false;
      g.add(band);
      // 券心石
      this.boxAt(g, 0.22, 0.32, 0.34, trimMat, x, bodyBottom + floorH - 0.38, frontZ + 0.06, 1.2, false);
    }
    // 骑楼天花
    this.boxAt(g, w, 0.14, 1.1, this.mats.woodDark, 0, bodyBottom + floorH - 0.09, d / 2 - 0.62, 1.6, false);
    // 铺面：门与橱窗
    for (let i = 0; i < bays; i++) {
      const x = -w / 2 + bayW * (i + 0.5);
      const isDoor = i % 3 === 1;
      const ww = Math.min(1.9, bayW * 0.7);
      const hh = isDoor ? 2.5 : 1.9;
      this.window(g, {
        x, y: bodyBottom + (isDoor ? 1.36 : 1.6), z: shopZ + 0.13, w: ww, h: hh,
        variant: this.rng() > 0.2 ? 'warm' : 'dim', frame: 'woodDark', shutters: false,
        arch: isDoor && this.rng() > 0.5,
      });
      if (!isDoor) this.awning(g, x, bodyBottom + 2.72, shopZ + 0.2, Math.min(2.2, bayW * 0.62));
    }
    // 骑楼两侧灯
    this.wallLamp(g, -w / 2 + 0.18, bodyBottom + 3.15, d / 2 - 0.35, Math.PI / 2, 0.9);
    this.wallLamp(g, w / 2 - 0.18, bodyBottom + 3.15, d / 2 - 0.35, -Math.PI / 2, 0.9);
    this.facadeGlow(0, d / 2 + 0.7, bodyBottom + 2.4, 7.0, 0.3);
  }

  addRoofRibs(g, w, d, y0, rh) {
    const D = d / 2 + 0.62;
    const W = w / 2 + 0.62;
    const ridge = Math.max(0.001, (w - d) / 2 * 0.55);
    const slope = Math.hypot(D, rh);
    const angle = Math.atan2(rh, D);
    const ribMat = this.mats.roofGrey;
    const step = 0.52;
    for (let x = -W + 0.2; x <= W - 0.2; x += step) {
      const ax = Math.abs(x);
      let factor = 1;
      if (ax > ridge) factor = Math.max(0, (W - ax) / Math.max(0.001, W - ridge));
      if (factor < 0.15) continue;
      const len = slope * factor;
      const y = y0 + (rh * factor) / 2 + 0.04;
      const z = D * (1 - factor / 2);
      const front = new THREE.Mesh(boxGeo(0.07, 0.055, len + 0.1, 1.6), ribMat);
      front.position.set(x, y, z);
      front.rotation.x = angle;
      front.castShadow = false;
      g.add(front);
      const back = new THREE.Mesh(boxGeo(0.07, 0.055, len + 0.1, 1.6), ribMat);
      back.position.set(x, y, -z);
      back.rotation.x = -angle;
      back.castShadow = false;
      g.add(back);
    }
  }

  addDormer(g, w, d, bodyTop, rh) {
    const x = w * 0.18;
    const z = d / 2 - rh * 0.28;
    this.boxAt(g, 1.2, 1.1, 1.0, this.mats.plasterCream, x, bodyTop + 1.2, z, 1.6);
    const roof = new THREE.Mesh(hipRoofGeo(1.3, 1.2, 0.55, 0.18, 1.2), this.mat('roofGrey'));
    roof.position.set(x, bodyTop + 1.75, z);
    g.add(roof);
    this.window(g, { x, y: bodyTop + 1.25, z: z + 0.52, w: 0.6, h: 0.7, variant: 'warm', frame: 'woodDark' });
  }

  // 巴洛克式山花
  addGable(g, w, d, bodyTop, trimMat) {
    const gw = Math.min(w * 0.56, 4.4);
    const gh = 1.9;
    const s = new THREE.Shape();
    s.moveTo(-gw / 2, 0);
    s.lineTo(-gw / 2, 0.42);
    s.quadraticCurveTo(-gw * 0.34, 0.5, -gw * 0.3, gh * 0.72);
    s.quadraticCurveTo(-gw * 0.22, gh, 0, gh);
    s.quadraticCurveTo(gw * 0.22, gh, gw * 0.3, gh * 0.72);
    s.quadraticCurveTo(gw * 0.34, 0.5, gw / 2, 0.42);
    s.lineTo(gw / 2, 0);
    s.closePath();
    const geo = normalizeExtrudeUV(new THREE.ExtrudeGeometry(s, { depth: 0.28, bevelEnabled: false, curveSegments: 16 }), 2.0);
    const m = new THREE.Mesh(geo, trimMat);
    m.position.set(0, bodyTop + 0.34, d / 2 - 0.02);
    m.castShadow = true;
    g.add(m);
    // 中央圆形浮雕
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.16, 20), this.mats.gold);
    disc.rotation.x = Math.PI / 2;
    disc.position.set(0, bodyTop + 1.22, d / 2 + 0.32);
    g.add(disc);
    this.boxAt(g, gw * 0.9, 0.1, 0.2, trimMat, 0, bodyTop + 1.9, d / 2 + 0.1, 1.6, false);
  }

  // 转角凸窗 / 小塔
  addCornerBay(g, cfg, w, d, floors, floorH, bodyBottom, trimMat) {
    const bw = 1.85;
    const bh = 2.9;
    const y = bodyBottom + (floors - 1) * floorH + bh / 2 + 0.35;
    const x = w / 2 - bw / 2;
    const z = d / 2 + 0.25;
    this.boxAt(g, bw, bh, 0.8, this.mat('plasterCream'), x, y, z, 1.8);
    this.window(g, { x: x - bw * 0.24, y, z: z + 0.42, w: 0.6, h: 1.5, variant: 'warm', frame: 'stoneLight', arch: true });
    this.window(g, { x: x + bw * 0.24, y, z: z + 0.42, w: 0.6, h: 1.5, variant: 'warm', frame: 'stoneLight', arch: true });
    this.boxAt(g, bw + 0.3, 0.16, 1.0, trimMat, x, y + bh / 2 + 0.1, z + 0.05, 1.6, false);
    const roof = new THREE.Mesh(hipRoofGeo(bw + 0.2, 1.2, 0.62, 0.2, 1.2), this.mat('roofGrey'));
    roof.position.set(x, y + bh / 2 + 0.2, z);
    g.add(roof);
    this.boxAt(g, 0.1, 0.5, 0.1, this.mats.gold, x, y + bh / 2 + 1.15, z, 1, false);
  }

  /* ------------------------- 弧形转角建筑 ------------------------- */
  curvedCorner(g, cfg) {
    const { w, d, floors, floorH, wall, trim, cornerSide = 'right' } = cfg;
    const wallMat = this.mat(WALLS[wall]);
    const trimMat = this.mat(trim || 'stoneLight');
    const baseH = 0.55;
    const bodyH = floors * floorH;
    const r = Math.min(w, d) * 0.34;
    const sx = cornerSide === 'right' ? 1 : -1;
    this.plinth(g, w, d);

    // 带圆角的平面轮廓
    const hw = w / 2;
    const hd = d / 2;
    const shape = new THREE.Shape();
    shape.moveTo(-hw, -hd);
    shape.lineTo(hw, -hd);
    shape.lineTo(hw, hd - r);
    shape.absarc(hw - r, hd - r, r, 0, Math.PI / 2, false);
    shape.lineTo(-hw + 0.4, hd);
    shape.quadraticCurveTo(-hw, hd, -hw, hd - 0.4);
    shape.lineTo(-hw, -hd + 0.4);
    shape.quadraticCurveTo(-hw, -hd, -hw + 0.4, -hd);
    shape.closePath();
    if (sx < 0) {
      // 镜像到前左角
      const mirrored = new THREE.Shape();
      shape.getPoints(60).forEach((p, i) => {
        if (i === 0) mirrored.moveTo(-p.x, p.y);
        else mirrored.lineTo(-p.x, p.y);
      });
      mirrored.closePath();
      const geo = new THREE.ExtrudeGeometry(mirrored, { depth: bodyH, bevelEnabled: false, curveSegments: 20 });
      this.curvedBody(g, geo, wallMat, bodyH, baseH, w, d, hw, hd, r, sx);
    } else {
      const geo = new THREE.ExtrudeGeometry(shape, { depth: bodyH, bevelEnabled: false, curveSegments: 20 });
      this.curvedBody(g, geo, wallMat, bodyH, baseH, w, d, hw, hd, r, sx);
    }

    // 弧形与平面的窗、阳台
    const cx = sx * (hw - r);
    const cz = hd - r;
    for (let f = 1; f < floors; f++) {
      const yb = baseH + f * floorH;
      // 弧形部分三扇窗
      for (let k = 0; k < 3; k++) {
        const a = (k + 0.5) * (Math.PI / 2) / 3;
        const x = cx + Math.sin(a) * (r + 0.03);
        const z = cz + Math.cos(a) * (r + 0.03);
        this.window(g, {
          x, y: yb + 1.55, z, w: 0.92, h: 1.9, ry: a * sx,
          variant: k === 1 ? 'amber' : 'warm', frame: 'stoneLight', arch: true,
        });
      }
      // 弧形阳台
      this.curvedBalcony(g, cx, cz, r, yb, sx, trimMat);
    }
    // 平直立面窗（弧形转角以外的完整平墙）
    const frontBays = 3;
    const flatStart = sx > 0 ? -hw : -hw + r;
    const flatLen = w - r;
    for (let f = 1; f < floors; f++) {
      const yb = baseH + f * floorH;
      for (let b = 0; b < frontBays; b++) {
        const x = flatStart + flatLen * ((b + 0.5) / frontBays);
        this.window(g, {
          x, y: yb + 1.55, z: hd + 0.05, w: 0.95, h: 1.85,
          variant: b % 2 ? 'warm' : 'amber', frame: 'stoneLight',
        });
      }
      // 侧立面：多扇窗 + 环通阳台
      for (const side of [-1, 1]) {
        for (let k = 0; k < 3; k++) {
          const zz = -hd * 0.62 + k * hd * 0.62;
          this.window(g, {
            x: side * (hw + 0.04), y: yb + 1.55, z: zz, w: 0.9, h: 1.7,
            ry: side * Math.PI / 2, variant: k === 1 ? 'warm' : 'amber', frame: 'stoneLight',
            shutters: k === 0 && (floors > 2),
          });
        }
        // 侧面阳台
        const bx = side * (hw + 0.5);
        this.boxAt(g, 0.95, 0.14, d * 0.72, trimMat, bx, yb + 0.04, 0, 2.0);
        g.add(makeBalustrade({
          x0: side * (hw + 0.92), z0: -d * 0.36, x1: side * (hw + 0.92), z1: d * 0.36,
          y: yb + 0.1, height: 0.78, spacing: 0.4, post: 0.06, material: this.mats.iron, style: 'iron',
        }));
        for (const zz of [-d * 0.3, 0, d * 0.3]) {
          this.boxAt(g, 0.4, 0.3, 0.14, trimMat, bx, yb - 0.14, zz, 1.2, false);
        }
      }
      // 背面窗（朝向河岸的一侧）
      for (let b = 0; b < 3; b++) {
        const bx = -hw + (w / 3) * (b + 0.5);
        this.window(g, {
          x: bx, y: yb + 1.55, z: -hd - 0.04, w: 1.0, h: 1.7,
          ry: Math.PI, variant: b === 1 ? 'warm' : 'amber', frame: 'stoneLight',
        });
      }
    }
    // 侧面底层铺面与雨棚
    for (const side of [-1, 1]) {
      for (let k = 0; k < 2; k++) {
        const zz = -hd * 0.45 + k * hd * 0.55;
        this.window(g, {
          x: side * (hw + 0.05), y: baseH + 1.4, z: zz, w: 1.05, h: 2.05,
          ry: side * Math.PI / 2, variant: 'warm', frame: 'woodDark',
        });
        this.awning(g, side * (hw + 0.26), baseH + 2.7, zz, 1.7, side * Math.PI / 2);
      }
    }
    // 背面底层铺面与雨棚（临河可见）
    for (let b = 0; b < 3; b++) {
      const bx = -hw + (w / 3) * (b + 0.5);
      this.window(g, {
        x: bx, y: baseH + 1.4, z: -hd - 0.05, w: 1.15, h: 2.1,
        ry: Math.PI, variant: 'warm', frame: 'woodDark',
      });
      this.awning(g, bx, baseH + 2.72, -hd - 0.24, 1.9, Math.PI);
    }
    this.wallLamp(g, -hw + 0.4, baseH + 3.1, -hd - 0.1, Math.PI, 1);
    this.wallLamp(g, hw - 0.4, baseH + 3.1, -hd - 0.1, Math.PI, 1);
    this.facadeGlow(0, -hd - 1.4, baseH + 1.9, 6.0, 0.24);
    // 弧形底层铺面，避免弧形转角底层成为大片白墙
    for (let k = 0; k < 3; k++) {
      const a = (k + 0.5) * (Math.PI / 2) / 3;
      const x = cx + Math.sin(a) * (r + 0.05) * sx;
      const z = cz + Math.cos(a) * (r + 0.05);
      this.window(g, {
        x, y: baseH + 1.38, z, w: 1.0, h: 2.1, ry: a * sx,
        variant: 'warm', frame: 'woodDark',
      });
    }
    this.wallLamp(g, cx + Math.sin(Math.PI / 4) * (r + 0.2) * sx, baseH + 3.1, cz + Math.cos(Math.PI / 4) * (r + 0.2), Math.PI / 4 * sx, 0.9);

    // 底层骑楼小券廊
    const shopZ = hd - 1.0;
    for (let b = 0; b < 3; b++) {
      const px = flatStart + flatLen * ((b + 0.5) / 3);
      this.window(g, { x: px, y: baseH + 1.35, z: shopZ + 0.06, w: 1.2, h: 2.15, variant: 'warm', frame: 'woodDark' });
      this.awning(g, px, baseH + 2.68, hd + 0.16, 1.7, 0);
    }
    for (let i = 0; i <= 3; i++) {
      const x = flatStart + flatLen * (i / 3);
      this.boxAt(g, 0.34, 3.0, 0.34, trimMat, x, baseH + 1.5, hd - 0.16, 1.8, false);
      this.boxAt(g, 0.44, 0.12, 0.44, trimMat, x, baseH + 3.0, hd - 0.16, 1.4, false);
    }
    this.boxAt(g, w, 0.14, 1.1, this.mats.woodDark, 0, baseH + 2.95, hd - 0.5, 1.6, false);

    // 檐口、女儿墙、屋顶露台
    const top = baseH + bodyH;
    this.boxAt(g, w + 0.5, 0.3, d + 0.5, trimMat, 0, top + 0.12, 0, 2.0);
    this.boxAt(g, w + 0.7, 0.16, d + 0.7, trimMat, 0, top + 0.36, 0, 2.0);
    const paraH = 0.9;
    this.boxAt(g, w + 0.35, paraH, 0.22, wallMat, 0, top + 0.55 + paraH / 2, d / 2 + 0.1, 2.0);
    this.boxAt(g, w + 0.35, paraH, 0.22, wallMat, 0, top + 0.55 + paraH / 2, -d / 2 - 0.1, 2.0);
    this.boxAt(g, 0.22, paraH, d + 0.35, wallMat, -w / 2 - 0.1, top + 0.55 + paraH / 2, 0, 2.0);
    this.boxAt(g, 0.22, paraH, d + 0.35, wallMat, w / 2 + 0.1, top + 0.55 + paraH / 2, 0, 2.0);
    // 弧形女儿墙
    const thetaStart = sx > 0 ? 0 : -Math.PI / 2;
    const rail = new THREE.Mesh(
      new THREE.CylinderGeometry(r + 0.18, r + 0.18, 0.08, 24, 1, true, thetaStart, Math.PI / 2),
      trimMat
    );
    rail.position.set(cx, top + 1.5, cz);
    g.add(rail);
    for (let k = 0; k < 5; k++) {
      const a = (k / 4) * (Math.PI / 2);
      const x = cx + Math.sin(a) * (r + 0.15) * sx;
      const z = cz + Math.cos(a) * (r + 0.15);
      this.boxAt(g, 0.1, 0.75, 0.1, trimMat, x, top + 1.15, z, 1, false);
    }
    // 角部小亭
    const pavX = sx * (hw - 1.1);
    const pavZ = hd - 1.1;
    this.boxAt(g, 2.2, 2.2, 2.2, this.mat('plasterCream'), pavX, top + 1.6, pavZ, 2.0);
    this.boxAt(g, 2.5, 0.16, 2.5, trimMat, pavX, top + 2.75, pavZ, 1.6);
    this.window(g, { x: pavX, y: top + 1.7, z: pavZ + 1.12, w: 0.8, h: 1.25, variant: 'warm', frame: 'stoneLight', arch: true });
    const pavRoof = new THREE.Mesh(hipRoofGeo(2.7, 2.7, 1.0, 0.3, 1.5), this.mat('roofRed'));
    pavRoof.position.set(pavX, top + 2.85, pavZ);
    g.add(pavRoof);
    this.boxAt(g, 0.08, 0.6, 0.08, this.mats.gold, pavX, top + 4.2, pavZ, 1, false);

    // 屋顶楼梯间与花池、水箱，避免大面积空屋顶
    const sx2 = -sx * (hw - 1.5);
    const sz2 = -hd + 1.6;
    this.boxAt(g, 2.3, 2.1, 2.1, wallMat, sx2, top + 1.35, sz2, 2.2);
    this.boxAt(g, 2.6, 0.16, 2.4, trimMat, sx2, top + 2.45, sz2, 1.6);
    const stairRoof = new THREE.Mesh(hipRoofGeo(2.7, 2.5, 0.9, 0.25, 1.4), this.mat('roofGrey'));
    stairRoof.position.set(sx2, top + 2.5, sz2);
    g.add(stairRoof);
    this.window(g, { x: sx2, y: top + 1.3, z: sz2 + 1.08, w: 0.7, h: 1.1, variant: 'dim', frame: 'woodDark' });
    // 水箱
    const tankX = sx * 1.2;
    const tankZ = -hd + 2.0;
    for (const ox of [-0.5, 0.5]) {
      for (const oz of [-0.5, 0.5]) {
        this.boxAt(g, 0.08, 1.0, 0.08, this.mats.iron, tankX + ox, top + 1.0, tankZ + oz, 1, false);
      }
    }
    const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.7, 1.2, 14), this.mats.stoneWarm);
    tank.position.set(tankX, top + 2.0, tankZ);
    tank.castShadow = true;
    g.add(tank);
    this.boxAt(g, 1.6, 0.1, 1.6, this.mats.iron, tankX, top + 2.65, tankZ, 1, false);
    // 花池
    for (let i = 0; i < 3; i++) {
      const px = -hw + 1.2 + i * 2.0;
      this.boxAt(g, 1.2, 0.5, 0.7, this.mats.stoneWarm, px, top + 0.8, -hd + 0.55, 1.6);
      this.addMesh(g, new THREE.IcosahedronGeometry(0.5, 1), this.mats.treeGreen, px, top + 1.25, -hd + 0.55, 0, true);
    }

    // 屋顶灯笼与灯串
    const lampPosts = [
      [-sx * (hw - 0.75), hd - 0.9],
      [sx * (hw - 0.75), -hd + 0.9],
    ];
    for (const [lx, lz] of lampPosts) {
      this.boxAt(g, 0.09, 1.9, 0.09, this.mats.iron, lx, top + 1.15, lz, 1, false);
      this.boxAt(g, 0.5, 0.08, 0.08, this.mats.iron, lx, top + 2.1, lz, 1, false);
      const lan = new THREE.Mesh(new THREE.SphereGeometry(0.26, 10, 8), this.mats.giftRed);
      lan.scale.y = 1.15;
      lan.position.set(lx, top + 1.92, lz + 0.22);
      g.add(lan);
      this.boxAt(g, 0.16, 0.08, 0.16, this.mats.gold, lx, top + 2.2, lz + 0.22, 1, false);
      const sp = new THREE.Sprite(this.mats.glowSprite.clone());
      sp.material.opacity = 0.38;
      sp.scale.setScalar(1.3);
      sp.position.set(lx, top + 1.94, lz + 0.22);
      g.add(sp);
    }
    const [a0, a1] = lampPosts;
    const lampCurve = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(a0[0], top + 2.1, a0[1]),
      new THREE.Vector3(0, top + 1.65, 0),
      new THREE.Vector3(a1[0], top + 2.1, a1[1])
    );
    g.add(new THREE.Mesh(new THREE.TubeGeometry(lampCurve, 16, 0.012, 4, false), this.mats.iron));
    for (let i = 1; i < 10; i++) {
      const p = lampCurve.getPoint(i / 10);
      this.addMesh(g, new THREE.SphereGeometry(0.075, 6, 5), this.mats.lampGlass, p.x, p.y - 0.09, p.z, 0, false);
    }

    // 店招与壁灯
    if (cfg.sign) {
      this.sign(g, -sx * 1.6, baseH + 2.55, hd + 0.35, cfg.sign, 2.5, 0.6, 0, false);
      this.sign(g, hw + 0.2, baseH + 2.45, 0.2, cfg.sign, 2.1, 0.52, Math.PI / 2, false);
      this.sign(g, 0, baseH + 2.5, -hd - 0.2, cfg.sign, 2.1, 0.52, Math.PI, false);
    }
    // 红砖壁柱，强化侨乡红砖与灰塑的对比
    for (const px of [flatStart + 0.12, flatStart + flatLen - 0.12]) {
      this.boxAt(g, 0.26, bodyH, 0.22, this.mats.brickRed, px, baseH + bodyH / 2, hd + 0.08, 2.2, false);
    }
    this.boxAt(g, w + 0.2, 0.18, 0.22, this.mats.brickRed, 0, top - 0.34, hd + 0.12, 2.2, false);
    this.wallLamp(g, sx * (hw - 0.3), baseH + 3.05, hd + 0.2, 0, 1);
    this.facadeGlow(0, hd + 1.6, baseH + 2.2, 6.0, 0.28);

    this.anchors.push({ name: cfg.name, x: cfg.x, z: cfg.z, y: top });
  }

  curvedBody(g, geo, wallMat, bodyH, baseH, w, d, hw, hd, r, sx) {
    geo.rotateX(Math.PI / 2);
    geo.translate(0, baseH + bodyH, 0);
    // 挤出后 2D 的 y 轴变成 +z；整体绕 Y 镜像修正前左角
    if (sx < 0) geo.scale(1, 1, 1);
    normalizeExtrudeUV(geo, 2.4);
    const m = new THREE.Mesh(geo, wallMat);
    m.castShadow = true;
    m.receiveShadow = true;
    g.add(m);
    // 顶部封板，避免看到空心
    this.boxAt(g, w - 0.1, 0.08, d - 0.1, this.mats.stoneWarm, 0, baseH + bodyH - 0.02, 0, 2.0, false);
  }

  curvedBalcony(g, cx, cz, r, y, sx, trimMat) {
    const pts = [];
    // 弧形栏杆：立柱 + 上下横杆
    for (let k = 0; k <= 10; k++) {
      const a = (k / 10) * (Math.PI / 2);
      const x = cx + Math.sin(a) * (r + 0.55) * sx;
      const z = cz + Math.cos(a) * (r + 0.55);
      pts.push(new THREE.Vector3(x, y + 0.92, z));
      this.boxAt(g, 0.07, 0.8, 0.07, this.mats.iron, x, y + 0.5, z, 1, false);
      if (k % 2 === 0) this.boxAt(g, 0.12, 0.9, 0.12, trimMat, x, y + 0.52, z, 1, false);
    }
    const curve = new THREE.CatmullRomCurve3(pts);
    const rail = new THREE.Mesh(new THREE.TubeGeometry(curve, 24, 0.035, 5, false), this.mats.iron);
    g.add(rail);
    // 弧形楼板
    const thetaStart = sx > 0 ? 0 : -Math.PI / 2;
    const slab = new THREE.Mesh(
      new THREE.CylinderGeometry(r + 0.62, r + 0.62, 0.14, 24, 1, false, thetaStart, Math.PI / 2),
      trimMat
    );
    slab.position.set(cx, y + 0.02, cz);
    g.add(slab);
  }

  /* ------------------------- 钟楼 ------------------------- */
  clockTower(g, cfg) {
    const brick = this.mats.brickRed;
    const trim = this.mats.stoneLight;
    const cream = this.mats.plasterCream;
    const w = 5.2;
    const shaftH = 12.6;
    const baseH = 0.7;
    this.plinth(g, w, w, 0.7);

    // 塔身
    this.boxAt(g, w, shaftH, w, brick, 0, baseH + shaftH / 2, 0, 2.4);
    // 角柱
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        this.boxAt(g, 0.58, shaftH, 0.58, trim, sx * (w / 2 - 0.18), baseH + shaftH / 2, sz * (w / 2 - 0.18), 2.0);
      }
    }
    // 楼层线脚
    for (const y of [4.3, 8.7, 12.4]) {
      this.boxAt(g, w + 0.3, 0.24, w + 0.3, trim, 0, baseH + y, 0, 2.0, false);
    }
    // 拱窗（四立面）
    for (const [dx, dz, ry] of [[0, 1, 0], [0, -1, Math.PI], [1, 0, Math.PI / 2], [-1, 0, -Math.PI / 2]]) {
      // 底层门
      if (dz === 1) {
        this.window(g, {
          x: 0, y: baseH + 1.5, z: w / 2 + 0.04, w: 1.65, h: 2.55,
          variant: 'warm', frame: 'stoneLight', arch: true,
        });
      }
      for (const yy of [5.4, 9.4]) {
        this.window(g, {
          x: dx * (w / 2 + 0.04) + dz * 0, y: baseH + yy, z: dz * (w / 2 + 0.04),
          ry, w: 1.05, h: 2.1, variant: yy > 6 ? 'warm' : 'amber', frame: 'stoneLight', arch: true,
        });
      }
    }
    // 塔身竖向壁柱装饰
    for (const sx of [-1, 1]) {
      this.boxAt(g, 0.3, 8.0, 0.16, trim, sx * (w / 2 - 1.1), baseH + 7.8, w / 2 + 0.08, 1.6, false);
    }

    // 钟楼层
    const clockY = baseH + shaftH + 1.25;
    const clockStageH = 2.5;
    this.boxAt(g, w + 0.5, clockStageH, w + 0.5, cream, 0, baseH + shaftH + clockStageH / 2, 0, 2.4);
    this.boxAt(g, w + 0.85, 0.22, w + 0.85, trim, 0, baseH + shaftH + clockStageH, 0, 2.0);
    // 四面钟盘
    for (const [dx, dz, ry] of [[0, 1, 0], [0, -1, Math.PI], [1, 0, Math.PI / 2], [-1, 0, -Math.PI / 2]]) {
      const dial = new THREE.Group();
      dial.position.set(dx * (w / 2 + 0.31), clockY, dz * (w / 2 + 0.31));
      dial.rotation.y = ry;
      g.add(dial);
      const face = new THREE.Mesh(new THREE.CircleGeometry(1.18, 40), this.mats.clockFace);
      face.position.z = 0.06;
      dial.add(face);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(1.21, 0.075, 8, 40), this.mats.gold);
      ring.position.z = 0.09;
      dial.add(ring);
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        const tick = new THREE.Mesh(boxGeo(0.055, 0.16, 0.03, 1), this.mats.iron);
        tick.position.set(Math.sin(a) * 0.98, Math.cos(a) * 0.98, 0.1);
        tick.rotation.z = -a;
        dial.add(tick);
      }
      const hh = new THREE.Mesh(boxGeo(0.075, 0.62, 0.035, 1), this.mats.iron);
      hh.position.set(0, 0.25, 0.13);
      hh.rotation.z = 0.5;
      dial.add(hh);
      const mh = new THREE.Mesh(boxGeo(0.05, 0.9, 0.035, 1), this.mats.iron);
      mh.position.set(0, 0.4, 0.14);
      mh.rotation.z = -1.9;
      dial.add(mh);
      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), this.mats.gold);
      cap.position.z = 0.16;
      dial.add(cap);
    }
    // 钟层小壁灯
    for (const [dx, dz, ry] of [[0, 1, 0], [0, -1, Math.PI], [1, 0, Math.PI / 2], [-1, 0, -Math.PI / 2]]) {
      this.wallLamp(g, dx * (w / 2 + 0.2) + dz * 1.6, clockY - 1.55, dz * (w / 2 + 0.2) + dx * 1.6, ry, 0.9);
    }

    // 观景平台与栏杆
    const deckY = baseH + shaftH + clockStageH + 0.2;
    this.boxAt(g, w + 1.5, 0.22, w + 1.5, trim, 0, deckY, 0, 2.0);
    for (const [x0, z0, x1, z1] of [
      [-w / 2 - 0.6, w / 2 + 0.6, w / 2 + 0.6, w / 2 + 0.6],
      [-w / 2 - 0.6, -w / 2 - 0.6, w / 2 + 0.6, -w / 2 - 0.6],
      [-w / 2 - 0.6, -w / 2 - 0.6, -w / 2 - 0.6, w / 2 + 0.6],
      [w / 2 + 0.6, -w / 2 - 0.6, w / 2 + 0.6, w / 2 + 0.6],
    ]) {
      g.add(makeBalustrade({ x0, z0, x1, z1, y: deckY + 0.1, height: 0.72, spacing: 0.4, post: 0.08, material: trim, style: 'stone' }));
    }

    // 钟亭（四面拱券）
    const belfryY = deckY + 0.25;
    const belfryH = 3.1;
    const bw = 4.4;
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        this.boxAt(g, 0.5, belfryH, 0.5, trim, sx * (bw / 2 - 0.1), belfryY + belfryH / 2, sz * (bw / 2 - 0.1), 2.0);
      }
    }
    for (const [dx, dz, ry] of [[0, 1, 0], [0, -1, Math.PI], [1, 0, Math.PI / 2], [-1, 0, -Math.PI / 2]]) {
      const band = new THREE.Mesh(archBandGeo(3.5, 2.65, 0.3, 0.42, 1.5, 2.0), trim);
      band.position.set(dx * (bw / 2 - 0.1), belfryY + 0.1, dz * (bw / 2 - 0.1));
      band.rotation.y = ry;
      g.add(band);
      // 亭内暖光
      const glow = new THREE.Mesh(new THREE.PlaneGeometry(2.5, 2.2), new THREE.MeshBasicMaterial({
        color: 0xffb35c, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false,
      }));
      glow.position.set(dx * (bw / 2 - 0.22), belfryY + 1.2, dz * (bw / 2 - 0.22));
      glow.rotation.y = ry;
      g.add(glow);
    }
    this.boxAt(g, bw + 0.7, 0.28, bw + 0.7, trim, 0, belfryY + belfryH, 0, 2.0);
    // 铜钟
    const bell = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.62, 1.15, 16, 1, true), this.mats.copper);
    bell.position.set(0, belfryY + 1.6, 0);
    g.add(bell);
    this.boxAt(g, 0.12, 0.25, 0.12, this.mats.copper, 0, belfryY + 2.35, 0, 1, false);

    // 鼓座与穹顶
    const drumY = belfryY + belfryH + 0.28;
    const drum = new THREE.Mesh(cylGeo(2.35, 2.55, 1.05, 16, 2.0), cream);
    drum.position.set(0, drumY + 0.52, 0);
    drum.castShadow = true;
    g.add(drum);
    this.boxAt(g, 5.5, 0.14, 5.5, trim, 0, drumY + 0.05, 0, 2.0, false);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(2.45, 24, 14, 0, Math.PI * 2, 0, Math.PI / 2), cream);
    dome.position.set(0, drumY + 1.02, 0);
    dome.castShadow = true;
    g.add(dome);
    // 穹顶铜肋
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const rib = new THREE.Mesh(new THREE.TorusGeometry(2.45, 0.035, 4, 24, Math.PI / 2), this.mats.gold);
      rib.rotation.y = a;
      rib.rotation.x = 0;
      rib.rotation.z = 0;
      rib.position.set(0, drumY + 1.02, 0);
      // Torus 默认在 XY 平面，旋转使其沿经线
      rib.rotation.set(0, a, 0);
      g.add(rib);
    }
    // 顶部穹顶观景灯与尖顶
    this.boxAt(g, 0.5, 0.5, 0.5, this.mats.gold, 0, drumY + 3.45, 0, 1, false);
    const finial = new THREE.Mesh(new THREE.ConeGeometry(0.18, 1.2, 8), this.mats.gold);
    finial.position.set(0, drumY + 4.15, 0);
    g.add(finial);
    const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), this.mats.goldBright);
    star.position.set(0, drumY + 4.85, 0);
    g.add(star);

    // 暖光光班
    this.facadeGlow(0, w / 2 + 2.0, 0, 9, 0.32);
    this.anchors.push({ name: 'clock', x: cfg.x, z: cfg.z, y: 20, anchors: true });
  }

  /* ------------------------- 碉楼 ------------------------- */
  diaolou(g, cfg) {
    const w = 4.6;
    const h = 14.6;
    const baseH = 0.6;
    const concrete = this.mats.plasterGrey.clone();
    concrete.color.setHex(0xd2bda3);
    const trim = this.mats.stoneWarm;
    this.plinth(g, w, w, 0.65);

    this.boxAt(g, w, h, w, concrete, 0, baseH + h / 2, 0, 2.6);
    // 竖向壁柱与横向线脚
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        this.boxAt(g, 0.36, h, 0.36, trim, sx * (w / 2 - 0.06), baseH + h / 2, sz * (w / 2 - 0.06), 2.0);
      }
    }
    for (let y = 3.2; y < h; y += 3.1) {
      this.boxAt(g, w + 0.18, 0.12, w + 0.18, trim, 0, baseH + y, 0, 2.0, false);
      this.boxAt(g, w + 0.26, 0.06, w + 0.26, this.mats.brickRed, 0, baseH + y - 0.13, 0, 2.0, false);
    }
    // 窄窗
    const half = w / 2;
    for (const [dx, dz, ry] of [[0, 1, 0], [0, -1, Math.PI], [1, 0, Math.PI / 2], [-1, 0, -Math.PI / 2]]) {
      for (const yy of [4.6, 7.7, 10.8]) {
        for (const off of [-0.95, 0.95]) {
          const x = dx * (half + 0.03) + (dz !== 0 ? off : 0);
          const z = dz * (half + 0.03) + (dx !== 0 ? off : 0);
          this.window(g, {
            x, y: baseH + yy, z, w: 0.62, h: 1.35, ry,
            variant: yy === 7.7 ? 'amber' : 'warm', frame: 'stoneWarm', arch: true,
          });
        }
      }
      // 底层铁门
      if (dz === 1) {
        this.window(g, { x: 0, y: baseH + 1.35, z: half + 0.04, w: 1.2, h: 2.2, variant: 'warm', frame: 'stoneWarm', arch: true });
        this.boxAt(g, 1.7, 0.16, 0.3, trim, 0, baseH + 2.6, half + 0.1, 1.6, false);
      }
    }
    // 挑台与女儿墙
    const crownY = baseH + h;
    this.boxAt(g, w + 1.1, 0.28, w + 1.1, trim, 0, crownY + 0.14, 0, 2.0);
    // 牛腿
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
      this.boxAt(g, 0.36, 0.5, 0.36, trim, Math.cos(a) * (w / 2 + 0.18), crownY - 0.28, Math.sin(a) * (w / 2 + 0.18), 1, false);
    }
    // 四角小塔
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        this.boxAt(g, 0.95, 1.9, 0.95, concrete, sx * (w / 2 + 0.2), crownY + 1.25, sz * (w / 2 + 0.2), 2.0);
        const cap = new THREE.Mesh(new THREE.ConeGeometry(0.62, 0.7, 4), this.mat('roofGrey'));
        cap.rotation.y = Math.PI / 4;
        cap.position.set(sx * (w / 2 + 0.2), crownY + 2.55, sz * (w / 2 + 0.2));
        g.add(cap);
        this.boxAt(g, 0.4, 0.9, 0.4, this.mats.iron, sx * (w / 2 + 0.2), crownY + 1.35, sz * (w / 2 + 0.2), 1, false);
      }
    }
    // 平台上栏杆
    g.add(makeBalustrade({
      x0: -w / 2, z0: w / 2 + 0.42, x1: w / 2, z1: w / 2 + 0.42,
      y: crownY + 0.3, height: 0.8, spacing: 0.4, post: 0.08, material: trim, style: 'stone',
    }));
    // 顶部小楼
    const pavY = crownY + 0.35;
    this.boxAt(g, 2.9, 2.5, 2.9, concrete, 0, pavY + 1.25, 0, 2.2);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
      this.window(g, {
        x: Math.cos(a) * 1.48, y: pavY + 1.35, z: Math.sin(a) * 1.48, w: 0.62, h: 1.15,
        ry: Math.atan2(Math.cos(a), Math.sin(a)), variant: 'warm', frame: 'stoneWarm', arch: true,
      });
    }
    this.boxAt(g, 3.5, 0.2, 3.5, trim, 0, pavY + 2.6, 0, 1.8, false);
    const pavRoof = new THREE.Mesh(hipRoofGeo(3.7, 3.7, 1.15, 0.35, 1.4), this.mat('roofGrey'));
    pavRoof.position.set(0, pavY + 2.68, 0);
    pavRoof.castShadow = true;
    g.add(pavRoof);
    this.boxAt(g, 0.1, 0.85, 0.1, this.mats.gold, 0, pavY + 4.3, 0, 1, false);

    // 顶层壁灯与红灯笼
    this.wallLamp(g, -1.4, baseH + 13.0, half + 0.12, 0, 0.8);
    this.wallLamp(g, 1.4, baseH + 13.0, half + 0.12, 0, 0.8);
    for (const sx of [-1, 1]) {
      const lx = sx * (half + 0.45);
      const lz = half + 0.35;
      const lan = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 8), this.mats.giftRed);
      lan.scale.y = 1.15;
      lan.position.set(lx, crownY + 1.05, lz);
      g.add(lan);
      const sp = new THREE.Sprite(this.mats.glowSprite.clone());
      sp.material.opacity = 0.35;
      sp.scale.setScalar(1.2);
      sp.position.set(lx, crownY + 1.08, lz);
      g.add(sp);
    }

    this.facadeGlow(0, w / 2 + 1.8, 0, 8, 0.3);
    this.anchors.push({ name: 'diaolou', x: cfg.x, z: cfg.z, y: 18, anchors: true });
  }
}
