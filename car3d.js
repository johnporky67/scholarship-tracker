// Realistic 3D car on the intro page (three.js + a glTF model).
// If WebGL or the model is unavailable, the page keeps the flat illustrated car.
import * as THREE from "three";
import { GLTFLoader } from "./vendor/three/examples/jsm/loaders/GLTFLoader.js";
import { DRACOLoader } from "./vendor/three/examples/jsm/loaders/DRACOLoader.js";
import { RoomEnvironment } from "./vendor/three/examples/jsm/environments/RoomEnvironment.js";

const stage = document.getElementById("carStage");
const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;

function webglOK() {
  try { const c = document.createElement("canvas"); return !!(c.getContext("webgl2") || c.getContext("webgl")); } catch { return false; }
}

if (stage && webglOK()) init();

function init() {
  document.body.classList.add("has3d");

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.95;
  renderer.setClearColor(0x000000, 0);
  stage.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(renderer), 0.04).texture;

  const BASE_FOV = 30;
  const camera = new THREE.PerspectiveCamera(BASE_FOV, 16 / 10, 0.1, 100);
  const CAM_BASE = new THREE.Vector3(5.6, 1.55, 5.4);
  const LOOK = new THREE.Vector3(0, 0.45, 0);
  camera.position.copy(CAM_BASE);
  camera.lookAt(LOOK);

  // studio lights for extra highlights on the paint
  const key = new THREE.DirectionalLight(0xffffff, 1.4); key.position.set(3, 6, 4); scene.add(key);
  const rim = new THREE.DirectionalLight(0xffe2c0, 1.0); rim.position.set(-5, 3, -4); scene.add(rim);

  // glossy floor ring that fades out
  const floorTex = (() => {
    const c = document.createElement("canvas"); c.width = c.height = 256;
    const g = c.getContext("2d"), grd = g.createRadialGradient(128, 128, 10, 128, 128, 128);
    grd.addColorStop(0, "rgba(255,255,255,.16)"); grd.addColorStop(.6, "rgba(255,255,255,.05)"); grd.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = grd; g.fillRect(0, 0, 256, 256);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  })();
  const floor = new THREE.Mesh(new THREE.CircleGeometry(3, 64), new THREE.MeshBasicMaterial({ map: floorTex, transparent: true, depthWrite: false }));
  floor.rotation.x = -Math.PI / 2; floor.position.y = 0.001; scene.add(floor);

  // moving lane stripes, visible while launching
  const stripes = new THREE.Group();
  const stripeMat = new THREE.MeshBasicMaterial({ color: 0xd8b56a, transparent: true, opacity: 0 });
  for (let i = -12; i <= 12; i++) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.12, 0.9), stripeMat);
    m.rotation.x = -Math.PI / 2; m.position.set(-1.25, 0.002, i * 2); stripes.add(m);
    const m2 = m.clone(); m2.position.x = 1.25; stripes.add(m2);
  }
  scene.add(stripes);

  const bodyMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(window.GARAGE_PAINT || "#d10f1f"), metalness: 0.9, roughness: 0.38, clearcoat: 1, clearcoatRoughness: 0.03,
  });
  const detailMat = new THREE.MeshStandardMaterial({ color: 0xdddddd, metalness: 1, roughness: 0.32 });
  const glassMat = new THREE.MeshPhysicalMaterial({ color: 0x111111, metalness: 0.2, roughness: 0, transmission: 0.2, transparent: true, opacity: 0.85 });

  const car = new THREE.Group(); scene.add(car);
  const wheels = [];
  let model = null;

  const draco = new DRACOLoader();
  draco.setDecoderPath("./vendor/three/examples/jsm/libs/draco/gltf/");
  const loader = new GLTFLoader(); loader.setDRACOLoader(draco);

  loader.load("./models/ferrari.glb", gltf => {
    model = gltf.scene.children[0];
    const set = (n, m) => { const o = model.getObjectByName(n); if (o) o.material = m; };
    set("body", bodyMat);
    ["rim_fl", "rim_fr", "rim_rr", "rim_rl", "trim"].forEach(n => set(n, detailMat));
    set("glass", glassMat);
    ["wheel_fl", "wheel_fr", "wheel_rl", "wheel_rr"].forEach(n => { const w = model.getObjectByName(n); if (w) wheels.push(w); });

    new THREE.TextureLoader().load("./models/ferrari_ao.png", tex => {
      const shadow = new THREE.Mesh(new THREE.PlaneGeometry(0.655 * 4, 1.3 * 4),
        new THREE.MeshBasicMaterial({ map: tex, blending: THREE.MultiplyBlending, toneMapped: false, transparent: true }));
      shadow.rotation.x = -Math.PI / 2; shadow.renderOrder = 2; model.add(shadow);
    });

    car.add(model);
    document.body.classList.add("car-ready");
    document.getElementById("credit").hidden = false;
    document.getElementById("carHint").hidden = false;
    // drive-in entrance
    entranceT = performance.now();
  }, undefined, () => {
    // model failed: fall back to the illustrated car
    document.body.classList.remove("has3d");
    running = false;
  });

  /* ---------- sizing ---------- */
  function resize() {
    const w = stage.clientWidth, h = stage.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // pull the camera back on narrow screens so the whole car fits
    camera.userData.dist = camera.aspect < 1.3 ? 1.25 : 1;
    camera.updateProjectionMatrix();
  }
  new ResizeObserver(resize).observe(stage);
  resize();

  /* ---------- interaction: drag to spin, gentle parallax ---------- */
  let spin = -0.6, spinVel = 0, dragging = false, lastX = 0;
  let px = 0, py = 0;
  stage.addEventListener("pointerdown", e => { dragging = true; lastX = e.clientX; stage.setPointerCapture(e.pointerId); });
  stage.addEventListener("pointermove", e => {
    if (!dragging) return;
    const dx = e.clientX - lastX; lastX = e.clientX;
    spinVel = dx * 0.008; spin += spinVel;
  });
  const end = () => { dragging = false; };
  stage.addEventListener("pointerup", end); stage.addEventListener("pointercancel", end);
  addEventListener("pointermove", e => { px = e.clientX / innerWidth - .5; py = e.clientY / innerHeight - .5; });

  /* ---------- states ---------- */
  let mode = "idle"; // idle | rev | launch
  let modeT = 0, running = true, entranceT = -1;
  let launchYaw = 0, speed = 0;
  const clock = new THREE.Clock();

  function screenRightYaw() {
    const right = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 0);
    return Math.atan2(right.x, right.z);
  }
  function shortest(from, to) { let d = (to - from) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return from + d; }

  function frame() {
    if (!running) return;
    requestAnimationFrame(frame);
    const dt = Math.min(clock.getDelta(), 0.05);
    const t = clock.elapsedTime;
    modeT += dt;

    let wheelSpeed = 0;
    const dist = camera.userData.dist || 1;
    const camTarget = CAM_BASE.clone().multiplyScalar(dist);

    if (mode === "idle") {
      if (!dragging) { spinVel *= 0.94; spin += spinVel + (reduced ? 0 : dt * 0.22); }
      car.rotation.y = spin;
      car.position.set(0, 0, 0);
      car.rotation.x = 0;
      camTarget.x += px * 1.2; camTarget.y += -py * 0.6;
      // entrance: glide in from the left
      if (entranceT >= 0 && !reduced) {
        const k = Math.min((performance.now() - entranceT) / 1400, 1), e = 1 - Math.pow(1 - k, 3);
        car.position.x = (1 - e) * -9; wheelSpeed = (1 - e) * 20;
        if (k >= 1) entranceT = -1;
      }
    } else if (mode === "rev") {
      car.rotation.y += (launchYaw - car.rotation.y) * Math.min(1, dt * 7);
      car.rotation.x = -0.012 + Math.sin(t * 60) * 0.004; // squat + engine shake
      car.position.y = Math.sin(t * 75) * 0.006;
      wheelSpeed = 6;
      camTarget.x += (Math.random() - .5) * 0.04; camTarget.y += (Math.random() - .5) * 0.03;
    } else if (mode === "launch") {
      speed += dt * 38;
      const fwd = new THREE.Vector3(Math.sin(car.rotation.y), 0, Math.cos(car.rotation.y));
      car.position.addScaledVector(fwd, speed * dt);
      car.rotation.x = -0.03;
      wheelSpeed = 40 + speed * 3;
      camera.fov += (55 - camera.fov) * Math.min(1, dt * 4);
      camera.updateProjectionMatrix();
      stripeMat.opacity = Math.min(.6, stripeMat.opacity + dt * 2);
      stripes.rotation.y = car.rotation.y;
      stripes.children.forEach(m => { m.position.z -= speed * dt; if (m.position.z < -24) m.position.z += 50; });
      camTarget.x += (Math.random() - .5) * 0.06;
    }

    wheels.forEach(w => { w.rotation.x += wheelSpeed * dt; });
    camera.position.lerp(camTarget, mode === "idle" ? Math.min(1, dt * 3) : 1);
    camera.lookAt(LOOK);
    renderer.render(scene, camera);
  }
  requestAnimationFrame(frame);

  // pause rendering when the intro is off-screen or the tab is hidden
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) running = false;
    else if (document.getElementById("intro").classList.contains("active") && !running) { running = true; clock.getDelta(); requestAnimationFrame(frame); }
  });

  window.Car3D = {
    setPaint(hex) { bodyMat.color.set(hex); },
    rev() { if (!model) return false; mode = "rev"; modeT = 0; launchYaw = shortest(car.rotation.y, screenRightYaw()); return true; },
    launch() { if (!model) return false; mode = "launch"; modeT = 0; speed = 2; return true; },
    pause() { running = false; },
    reset() {
      mode = "idle"; speed = 0; spinVel = 0; spin = -0.6;
      camera.fov = BASE_FOV; camera.updateProjectionMatrix();
      stripeMat.opacity = 0; car.rotation.set(0, spin, 0); car.position.set(0, 0, 0);
      entranceT = model ? performance.now() : -1;
      if (!running) { running = true; clock.getDelta(); requestAnimationFrame(frame); }
    },
  };
}
