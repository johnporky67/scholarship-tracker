// Realistic 3D cars on the intro page (three.js + glTF models).
// If WebGL or a model is unavailable, the page keeps the flat illustrated car.
import * as THREE from "three";
import { GLTFLoader } from "./vendor/three/examples/jsm/loaders/GLTFLoader.js";
import { DRACOLoader } from "./vendor/three/examples/jsm/loaders/DRACOLoader.js";
import { RoomEnvironment } from "./vendor/three/examples/jsm/environments/RoomEnvironment.js";
import { CARS } from "./cars.js";

const stage = document.getElementById("carStage");
const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
const CAR_KEY = "scholarship-garage:car";
const params = new URLSearchParams(location.search);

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
  const CAM_BASE = params.get("side") ? new THREE.Vector3(8, 1, 0) : new THREE.Vector3(5.6, 1.55, 5.4);
  const LOOK = new THREE.Vector3(0, 0.45, 0);
  camera.position.copy(CAM_BASE);
  camera.lookAt(LOOK);

  const key = new THREE.DirectionalLight(0xffffff, 1.4); key.position.set(3, 6, 4); scene.add(key);
  const rim = new THREE.DirectionalLight(0xffe2c0, 1.0); rim.position.set(-5, 3, -4); scene.add(rim);

  function radialTexture(stops) {
    const c = document.createElement("canvas"); c.width = c.height = 256;
    const g = c.getContext("2d"), grd = g.createRadialGradient(128, 128, 4, 128, 128, 128);
    stops.forEach(([o, col]) => grd.addColorStop(o, col));
    g.fillStyle = grd; g.fillRect(0, 0, 256, 256);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  }
  const floor = new THREE.Mesh(new THREE.CircleGeometry(3, 64), new THREE.MeshBasicMaterial({
    map: radialTexture([[0, "rgba(255,255,255,.16)"], [.6, "rgba(255,255,255,.05)"], [1, "rgba(255,255,255,0)"]]), transparent: true, depthWrite: false,
  }));
  floor.rotation.x = -Math.PI / 2; floor.position.y = 0.001; scene.add(floor);
  const softShadowTex = radialTexture([[0, "rgba(0,0,0,.85)"], [.55, "rgba(0,0,0,.55)"], [1, "rgba(0,0,0,0)"]]);

  const stripes = new THREE.Group();
  const stripeMat = new THREE.MeshBasicMaterial({ color: 0xd8b56a, transparent: true, opacity: 0 });
  for (let i = -12; i <= 12; i++) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.12, 0.9), stripeMat);
    m.rotation.x = -Math.PI / 2; m.position.set(-1.25, 0.002, i * 2); stripes.add(m);
    const m2 = m.clone(); m2.position.x = 1.25; stripes.add(m2);
  }
  scene.add(stripes);

  // 458 materials (that model ships without paint, so we supply it)
  const bodyMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(window.GARAGE_PAINT || "#d10f1f"), metalness: 0.9, roughness: 0.38, clearcoat: 1, clearcoatRoughness: 0.03,
  });
  const detailMat = new THREE.MeshStandardMaterial({ color: 0xdddddd, metalness: 1, roughness: 0.32 });
  const glassMat = new THREE.MeshPhysicalMaterial({ color: 0x111111, metalness: 0.2, roughness: 0, transmission: 0.2, transparent: true, opacity: 0.85 });

  const car = new THREE.Group(); scene.add(car);     // moved by launch / spin
  const swap = new THREE.Group(); car.add(swap);     // scaled during car changes
  let wheels = [];
  let current = null;
  const cache = new Map();

  const draco = new DRACOLoader();
  draco.setDecoderPath("./vendor/three/examples/jsm/libs/draco/gltf/");
  const loader = new GLTFLoader(); loader.setDRACOLoader(draco);

  function load(def) {
    if (cache.has(def.id)) return cache.get(def.id);
    const p = new Promise((resolve, reject) => {
      loader.load(def.file, gltf => resolve(def.special === "458" ? build458(gltf) : buildGeneric(gltf, def)), undefined, reject);
    });
    cache.set(def.id, p);
    p.catch(() => cache.delete(def.id));
    return p;
  }

  function build458(gltf) {
    const model = gltf.scene.children[0];
    const set = (n, m) => { const o = model.getObjectByName(n); if (o) o.material = m; };
    set("body", bodyMat);
    ["rim_fl", "rim_fr", "rim_rr", "rim_rl", "trim"].forEach(n => set(n, detailMat));
    set("glass", glassMat);
    const w = ["wheel_fl", "wheel_fr", "wheel_rl", "wheel_rr"].map(n => model.getObjectByName(n)).filter(Boolean);
    new THREE.TextureLoader().load("./models/ferrari_ao.png", tex => {
      const shadow = new THREE.Mesh(new THREE.PlaneGeometry(0.655 * 4, 1.3 * 4),
        new THREE.MeshBasicMaterial({ map: tex, blending: THREE.MultiplyBlending, toneMapped: false, transparent: true }));
      shadow.rotation.x = -Math.PI / 2; shadow.renderOrder = 2; model.add(shadow);
    });
    const g = new THREE.Group(); g.add(model);
    return { obj: g, wheels: w };
  }

  function buildGeneric(gltf, def) {
    const inner = gltf.scene;
    const pivot = new THREE.Group(); pivot.add(inner);
    // hide flat ground planes that some models include, so they don't skew sizing
    inner.updateMatrixWorld(true);
    let full = new THREE.Box3().setFromObject(inner), fullSize = full.getSize(new THREE.Vector3());
    const span = Math.max(fullSize.x, fullSize.z);
    inner.traverse(o => {
      if (!o.isMesh) return;
      const b = new THREE.Box3().setFromObject(o), sz = b.getSize(new THREE.Vector3());
      if (sz.y < span * 0.01 && Math.max(sz.x, sz.z) > span * 0.6 && b.max.y < full.min.y + fullSize.y * 0.1) o.visible = false;
    });
    // robust bounds: percentiles of sampled vertices, so stray planes or tiny outliers don't count
    const visibleBox = () => {
      pivot.updateMatrixWorld(true);
      const xs = [], ys = [], zs = [], v = new THREE.Vector3();
      let total = 0;
      pivot.traverse(o => { if (o.isMesh && o.visible) total += o.geometry.attributes.position.count; });
      const stride = Math.max(1, Math.floor(total / 150000));
      pivot.traverse(o => {
        if (!o.isMesh || !o.visible) return;
        const pos = o.geometry.attributes.position;
        for (let i = 0; i < pos.count; i += stride) { v.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld); xs.push(v.x); ys.push(v.y); zs.push(v.z); }
      });
      const q = (arr, p) => { arr.sort((a, b) => a - b); return arr[Math.min(arr.length - 1, Math.max(0, Math.round(p * (arr.length - 1))))]; };
      return new THREE.Box3(new THREE.Vector3(q(xs, .002), q(ys, .002), q(zs, .002)), new THREE.Vector3(q(xs, .998), q(ys, .998), q(zs, .998)));
    };
    let box = visibleBox();
    let size = box.getSize(new THREE.Vector3());
    // lay the car's long side along z, then apply the per-model turn
    pivot.rotation.y = (size.x > size.z ? Math.PI / 2 : 0) + (def.yaw || 0);
    box = visibleBox();
    size = box.getSize(new THREE.Vector3());
    const s = 4.45 / Math.max(size.x, size.z);
    const holder = new THREE.Group(); holder.add(pivot);
    const center = box.getCenter(new THREE.Vector3());
    pivot.position.set(-center.x, -box.min.y, -center.z);
    holder.scale.setScalar(s);
    inner.traverse(o => {
      if (o.isMesh) {
        o.frustumCulled = false;
        const mats = Array.isArray(o.material) ? o.material : [o.material];
        mats.forEach(m => { if ("envMapIntensity" in m) m.envMapIntensity = 1.2; });
      }
    });
    const g = new THREE.Group(); g.add(holder);
    const w = Math.min(size.x, size.z) * s;
    const shadow = new THREE.Mesh(new THREE.PlaneGeometry(w * 1.25, 4.45 * 1.12), new THREE.MeshBasicMaterial({ map: softShadowTex, transparent: true, depthWrite: false }));
    shadow.rotation.x = -Math.PI / 2; shadow.position.y = 0.003; g.add(shadow);
    return { obj: g, wheels: [] };
  }

  /* ---------- picker UI ---------- */
  const nameEl = document.getElementById("carName");
  const creditEl = document.getElementById("credit");
  const prevBtn = document.getElementById("carPrev"), nextBtn = document.getElementById("carNext");
  const dotsEl = document.getElementById("carDots");
  function safeGet(k) { try { return localStorage.getItem(k); } catch { return null; } }
  function safeSet(k, v) { try { localStorage.setItem(k, v); } catch {} }
  let index = Math.max(0, CARS.findIndex(c => c.id === (params.get("car") || safeGet(CAR_KEY))));

  if (dotsEl) dotsEl.innerHTML = CARS.map((c, i) => `<button type="button" data-i="${i}" aria-label="Show ${c.name}"></button>`).join("");
  function updateUI() {
    const def = CARS[index];
    if (nameEl) nameEl.textContent = def.name;
    const spec = document.getElementById("carSpec");
    if (spec) spec.textContent = window.EngineAudio?.PROFILES[def.id]?.label || "";
    if (dotsEl) [...dotsEl.children].forEach((d, i) => d.setAttribute("aria-current", String(i === index)));
    if (creditEl) {
      const c = def.credit;
      creditEl.innerHTML = `3D model: <a href="${c.source}" target="_blank" rel="noopener">${c.title}</a> by ${c.author} · ${c.license || "CC BY 4.0"} · <a href="credits.html">All credits</a>`;
      creditEl.hidden = false;
    }
    document.body.classList.toggle("paintable", !!def.paintable);
  }

  let switching = false;
  async function show(i, dir = 1, sound = true) {
    if (switching || mode !== "idle") return;
    switching = true;
    index = (i + CARS.length) % CARS.length;
    safeSet(CAR_KEY, CARS[index].id);
    updateUI();
    const def = CARS[index];
    window.EngineAudio?.preload(def.id);
    const loading = load(def);
    if (current && !reduced) await tween(380, k => { swap.scale.setScalar(Math.max(0.001, 1 - easeIn(k))); swap.rotation.y = dir * easeIn(k) * 1.6; });
    document.body.classList.remove("car-ready");
    let built;
    try { built = await loading; }
    catch {
      document.body.classList.add("car-ready");
      switching = false; return;
    }
    if (current) swap.remove(current.obj);
    current = { def, ...built };
    swap.add(built.obj);
    wheels = built.wheels;
    document.body.classList.add("car-ready");
    document.getElementById("carHint").hidden = false;
    if (sound) window.EngineAudio?.blip(def.id);
    if (!reduced) await tween(700, k => { swap.scale.setScalar(Math.max(0.001, easeOutBack(k))); swap.rotation.y = -dir * (1 - easeOut(k)) * 1.6; });
    swap.scale.setScalar(1); swap.rotation.y = 0;
    switching = false;
    load(CARS[(index + 1) % CARS.length]).catch(() => {}); // preload the next car
  }
  const easeIn = k => k * k * k;
  const easeOut = k => 1 - Math.pow(1 - k, 3);
  const easeOutBack = k => { const c1 = 1.5, c3 = c1 + 1; return 1 + c3 * Math.pow(k - 1, 3) + c1 * Math.pow(k - 1, 2); };
  function tween(ms, fn) {
    return new Promise(res => {
      const t0 = performance.now();
      (function step() {
        const k = Math.min(1, (performance.now() - t0) / ms); fn(k);
        if (k < 1) requestAnimationFrame(step); else res();
      })();
    });
  }
  prevBtn?.addEventListener("click", () => show(index - 1, -1));
  nextBtn?.addEventListener("click", () => show(index + 1, 1));
  dotsEl?.addEventListener("click", e => { const b = e.target.closest("[data-i]"); if (b) show(+b.dataset.i, +b.dataset.i > index ? 1 : -1); });
  document.addEventListener("keydown", e => {
    if (!document.getElementById("intro").classList.contains("active")) return;
    if (e.key === "ArrowRight") show(index + 1, 1);
    if (e.key === "ArrowLeft") show(index - 1, -1);
  });

  /* ---------- sizing ---------- */
  function resize() {
    const w = stage.clientWidth, h = stage.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.userData.dist = camera.aspect < 1.3 ? 1.25 : 1;
    camera.updateProjectionMatrix();
  }
  new ResizeObserver(resize).observe(stage);
  resize();

  /* ---------- interaction: drag to spin, gentle parallax ---------- */
  let spin = params.get("side") ? 0 : -0.6, spinVel = 0, dragging = false, lastX = 0;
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
  let running = true, launchYaw = 0, speed = 0;
  const clock = new THREE.Clock();
  const still = params.get("side") || reduced;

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
    let wheelSpeed = 0;
    const camTarget = CAM_BASE.clone().multiplyScalar(camera.userData.dist || 1);

    if (mode === "idle") {
      if (!dragging) { spinVel *= 0.94; spin += spinVel + (still ? 0 : dt * 0.22); }
      car.rotation.y = spin; car.position.set(0, 0, 0); car.rotation.x = 0;
      camTarget.x += px * 1.2; camTarget.y += -py * 0.6;
    } else if (mode === "rev") {
      car.rotation.y += (launchYaw - car.rotation.y) * Math.min(1, dt * 7);
      car.rotation.x = -0.012 + Math.sin(t * 60) * 0.004;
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

  document.addEventListener("visibilitychange", () => {
    if (document.hidden) running = false;
    else if (document.getElementById("intro").classList.contains("active") && !running) { running = true; clock.getDelta(); requestAnimationFrame(frame); }
  });

  window.Car3D = {
    currentId: () => CARS[index].id,
    setPaint(hex) { bodyMat.color.set(hex); },
    rev() { if (!current || switching) return false; mode = "rev"; launchYaw = shortest(car.rotation.y, screenRightYaw()); return true; },
    launch() { if (!current || mode !== "rev") return false; mode = "launch"; speed = 2; return true; },
    pause() { running = false; },
    reset() {
      mode = "idle"; speed = 0; spinVel = 0; spin = -0.6;
      camera.fov = BASE_FOV; camera.updateProjectionMatrix();
      stripeMat.opacity = 0; car.rotation.set(0, spin, 0); car.position.set(0, 0, 0);
      if (!running) { running = true; clock.getDelta(); requestAnimationFrame(frame); }
      if (!reduced) { swap.scale.setScalar(0.001); tween(800, k => { swap.scale.setScalar(Math.max(0.001, easeOutBack(k))); swap.rotation.y = (1 - easeOut(k)) * -1.6; }); }
    },
  };

  updateUI();
  show(index, 1, false);
}
