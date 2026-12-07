import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { initMaterials } from './world/materials.js';
import { createTown } from './world/buildings.js';
import { createPlaza } from './world/plaza.js';
import { createChristmasTree } from './world/tree.js';
import { createCrowd } from './world/crowd.js';
import { createSky } from './world/sky.js';
import { createLighting } from './world/lighting.js';
import { createControls } from './core/controls.js';
import { mulberry32 } from './core/utils.js';
import { createUI } from './ui.js';

/* ------------------------------------------------------------------ *
 *  赤坎古镇 · 圣诞点灯仪式
 *  Three.js 互动微缩场景 —— 主入口
 * ------------------------------------------------------------------ */

let ui;
let app = null;

function boot() {
  const canvas = document.getElementById('scene');
  const rng = mulberry32(20241225);

  ui = createUI({
    onCeremony: () => runCeremony(false),
    onReset: () => resetView(),
    onSnow: () => toggleSnow(),
  });

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: 'high-performance',
      alpha: false,
      stencil: false,
    });
  } catch (err) {
    ui.fail('当前浏览器无法创建 WebGL 场景');
    console.error(err);
    return;
  }

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x050b16);

  const camera = new THREE.PerspectiveCamera(36, window.innerWidth / window.innerHeight, 0.1, 800);
  if (window.innerWidth / window.innerHeight < 0.95) {
    camera.fov = 50;
    camera.updateProjectionMatrix();
  }

  // 先显示远景，再缓缓推入
  camera.position.set(37, 34, 72);
  const controlsRig = createControls(camera, canvas);
  controlsRig.controls.target.set(0, 6.4, 0);
  controlsRig.controls.enabled = false;
  if (window.innerWidth / window.innerHeight < 0.95) {
    controlsRig.home.set(35, 31, 71);
    controlsRig.homeTarget.set(0, 6.8, 0);
    camera.position.copy(controlsRig.home);
    controlsRig.controls.target.copy(controlsRig.homeTarget);
  }
  controlsRig.controls.update();

  const mats = initMaterials();
  ui.setProgress(0.28);
  ui.setTip('正在搭建侨乡骑楼 …');

  const sky = createSky(mats, rng);
  const town = createTown(mats, rng);
  ui.setProgress(0.52);
  ui.setTip('铺开广场与河岸灯火 …');

  const plaza = createPlaza(mats, rng);
  const tree = createChristmasTree(mats, rng);
  const crowd = createCrowd(mats, rng);
  ui.setProgress(0.78);
  ui.setTip('点亮圣诞树与万家灯火 …');

  scene.add(sky.group);
  scene.add(plaza.group);
  scene.add(town.group);
  scene.add(tree.group);
  scene.add(crowd.group);

  const lighting = createLighting(scene);
  ui.setProgress(0.9);

  // 后期：轻微辉光（阈值较高，避免窗户与树灯过曝）
  const size = new THREE.Vector2(window.innerWidth, window.innerHeight);
  const composer = new EffectComposer(renderer);
  composer.setSize(size.x, size.y);
  const renderPass = new RenderPass(scene, camera);
  const bloom = new UnrealBloomPass(size, 0.34, 0.55, 0.9);
  const outputPass = new OutputPass();
  composer.addPass(renderPass);
  composer.addPass(bloom);
  composer.addPass(outputPass);

  tree.lightsMat.uniforms.uScale.value = renderer.getPixelRatio();

  const clock = new THREE.Clock();
  let snowOn = true;
  let ceremonyBusy = false;
  let ceremonyTimer = [];

  // 镜头入场
  const portrait = window.innerWidth / window.innerHeight < 0.95;
  const intro = {
    active: true,
    t: 0,
    dur: 3.1,
    fromPos: portrait ? new THREE.Vector3(52, 46, 108) : new THREE.Vector3(37, 34, 72),
    fromTarget: new THREE.Vector3(0, 8.2, 0),
    toPos: controlsRig.home.clone(),
    toTarget: controlsRig.homeTarget.clone(),
  };
  const easeOut = (t) => 1 - Math.pow(1 - t, 3);

  function runCeremony(auto) {
    if (ceremonyBusy) return;
    ceremonyBusy = true;
    ui.toggleBusy(true);
    tree.setLit(0.06);
    if (!auto) ui.toast('点灯仪式 · 长街灯火次第亮起');
    ceremonyTimer.forEach(clearTimeout);
    ceremonyTimer = [
      setTimeout(() => tree.setLit(1), 420),
      setTimeout(() => { sky.fireworks.volley(); crowd.setCheer(1); }, 520),
      setTimeout(() => crowd.setCheer(0), 4200),
      setTimeout(() => {
        ceremonyBusy = false;
        ui.toggleBusy(false);
        if (!auto) ui.toast('圣诞快乐 · 赤坎古镇');
      }, 5400),
    ];
  }

  function resetView() {
    controlsRig.reset(true);
    ui.toast('视角已复位');
  }

  function toggleSnow() {
    snowOn = !snowOn;
    sky.setSnow(snowOn);
    ui.setSnowActive(snowOn);
    ui.toast(snowOn ? '小雪 · 落满侨乡' : '雪停了');
  }

  // 交互：双击复位
  canvas.addEventListener('dblclick', resetView);
  window.addEventListener('keydown', (e) => {
    if (e.target instanceof HTMLInputElement) return;
    if (e.key === 'r' || e.key === 'R') resetView();
    if (e.key === 'l' || e.key === 'L') runCeremony(false);
    if (e.key === 's' || e.key === 'S') toggleSnow();
  });

  function onResize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    camera.aspect = w / h;
    camera.fov = w / h < 0.95 ? 50 : 36;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(w, h);
    composer.setSize(w, h);
    bloom.setSize(w, h);
    tree.lightsMat.uniforms.uScale.value = renderer.getPixelRatio();
  }
  window.addEventListener('resize', onResize);

  function animate() {
    requestAnimationFrame(animate);
    const dt = Math.min(clock.getDelta(), 0.05);
    const t = clock.elapsedTime;

    if (intro.active) {
      intro.t += dt / intro.dur;
      const k = easeOut(Math.min(1, intro.t));
      camera.position.lerpVectors(intro.fromPos, intro.toPos, k);
      controlsRig.controls.target.lerpVectors(intro.fromTarget, intro.toTarget, k);
      camera.lookAt(controlsRig.controls.target);
      if (intro.t >= 1) {
        intro.active = false;
        controlsRig.controls.enabled = true;
        controlsRig.controls.update();
      }
    } else {
      controlsRig.update(dt);
    }

    tree.update(dt, t);
    crowd.update(t);
    plaza.update(dt, t);
    sky.update(dt, t);

    composer.render();
  }

  animate();

  ui.setProgress(1);
  ui.setTip('灯已点亮');
  ui.hideLoader(650);
  setTimeout(() => {
    runCeremony(true);
  }, 1500);

  app = {
    THREE, scene, camera, renderer, composer, controls: controlsRig.controls,
    town, plaza, tree, crowd, sky, lighting, bloom,
    resetView, runCeremony, toggleSnow,
    forceReady() {
      intro.active = false;
      intro.t = 1;
      camera.position.copy(controlsRig.home);
      controlsRig.controls.target.copy(controlsRig.homeTarget);
      controlsRig.controls.enabled = true;
      controlsRig.controls.update();
      tree.finishLit();
      sky.fireworks.burst(new THREE.Vector3(...sky.fireworks.launchSpots[0]), 'gold', 260, 1.0);
    },
  };
  window.__chikan = app;

  // 便于自动化检查
  console.info('[chikan] scene ready', {
    buildings: town.group.children.length,
    people: crowd.count,
    drawCalls: renderer.info.render.calls,
  });
}

window.addEventListener('error', (e) => {
  if (ui) ui.fail('场景加载出错：' + (e.message || '未知错误'));
});

boot();
