import * as THREE from 'three';

/* ------------------------------------------------------------------ *
 *  夜景灯光：明亮通透的暖色节日夜，而不是黑暗场景
 *  深蓝环境光 + 冷月光投影 + 暖色立面补光 + 局部灯火
 * ------------------------------------------------------------------ */
export function createLighting(scene) {
  const hemi = new THREE.HemisphereLight(0x5377ad, 0x6b4a30, 1.2);
  scene.add(hemi);

  const ambient = new THREE.AmbientLight(0x8fa4c8, 0.4);
  scene.add(ambient);

  // 月光：提供体积感与柔和阴影
  const moon = new THREE.DirectionalLight(0xc6d9ff, 1.95);
  moon.position.set(-26, 36, 20);
  moon.castShadow = true;
  moon.shadow.mapSize.set(2048, 2048);
  moon.shadow.camera.left = -34;
  moon.shadow.camera.right = 34;
  moon.shadow.camera.top = 34;
  moon.shadow.camera.bottom = -34;
  moon.shadow.camera.near = 1;
  moon.shadow.camera.far = 110;
  moon.shadow.bias = -0.0005;
  moon.shadow.normalBias = 0.035;
  moon.target.position.set(0, 0, 0);
  scene.add(moon);
  scene.add(moon.target);

  // 暖色主补光：从东南方向照亮红砖立面
  const warm = new THREE.DirectionalLight(0xffcf9e, 1.35);
  warm.position.set(26, 16, 30);
  warm.target.position.set(0, 4, 0);
  scene.add(warm);
  scene.add(warm.target);

  // 北侧冷色轮廓光，分离屋顶与天空
  const rim = new THREE.DirectionalLight(0x93b8ff, 0.85);
  rim.position.set(-10, 20, -34);
  rim.target.position.set(0, 6, 0);
  scene.add(rim);
  scene.add(rim.target);

  // 左前暖色补光：避免临水一面完全落入阴影
  const fill = new THREE.DirectionalLight(0xffd0a0, 0.45);
  fill.position.set(-26, 15, 24);
  fill.target.position.set(-4, 3, 0);
  scene.add(fill);
  scene.add(fill.target);

  // 低角度水面反射补光，勾勒石岸与船身
  const frontFill = new THREE.DirectionalLight(0xffbb80, 0.3);
  frontFill.position.set(4, 5, 38);
  frontFill.target.position.set(0, -1, 18);
  scene.add(frontFill);
  scene.add(frontFill.target);

  // 广场前侧暖光，照亮人群与地面
  const plazaFill = new THREE.PointLight(0xffb06a, 120, 30, 2);
  plazaFill.position.set(0, 7.5, 10.5);
  scene.add(plazaFill);

  // 钟楼底部泛光
  const clockLight = new THREE.PointLight(0xffb066, 22, 20, 2);
  clockLight.position.set(-8.2, 13.8, -10.5);
  scene.add(clockLight);

  // 右侧骑楼暖光
  const rightLight = new THREE.PointLight(0xffa45a, 70, 18, 2);
  rightLight.position.set(12.6, 4.2, 4.5);
  scene.add(rightLight);

  // 左侧骑楼暖光
  const leftLight = new THREE.PointLight(0xffa45a, 60, 17, 2);
  leftLight.position.set(-12.6, 4.0, 5.4);
  scene.add(leftLight);

  return {
    hemi,
    ambient,
    moon,
    warm,
    rim,
    plazaFill,
    lights: [hemi, ambient, moon, warm, rim, fill, frontFill, plazaFill, clockLight, rightLight, leftLight],
    setExposure() {},
  };
}
