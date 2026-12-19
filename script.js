import * as THREE from "three";

// ============================================================
// STACKHOUSE — cinematic scroll film
// One scroll timeline drives the camera and the burger:
// orbit in -> explode into layers -> griddle close-up -> reassemble
// ============================================================

const canvas = document.getElementById("scene");
const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 100);

// ---------- Lights ----------
scene.add(new THREE.AmbientLight(0xfff2df, 0.5));
const key = new THREE.DirectionalLight(0xffd9a0, 2.4);
key.position.set(4, 7, 5);
key.castShadow = true;
key.shadow.mapSize.set(1024, 1024);
scene.add(key);
const rim = new THREE.PointLight(0xff8c42, 60);
rim.position.set(-6, 2, -4);
scene.add(rim);
const griddleGlow = new THREE.PointLight(0xff5a1f, 0);
griddleGlow.position.set(0, -1.2, 2.5);
scene.add(griddleGlow);

// ---------- Ground shadow ----------
const shadowPlane = new THREE.Mesh(
  new THREE.CircleGeometry(3.4, 48),
  new THREE.ShadowMaterial({ opacity: 0.35 })
);
shadowPlane.rotation.x = -Math.PI / 2;
shadowPlane.position.y = -1.55;
shadowPlane.receiveShadow = true;
scene.add(shadowPlane);

// ---------- Burger construction (original, built from primitives) ----------
const burger = new THREE.Group();
scene.add(burger);

function mat(color, roughness = 0.6, extra = {}) {
  return new THREE.MeshStandardMaterial({ color, roughness, ...extra });
}
function addLayer(mesh, y, explodeY, name) {
  mesh.position.y = y;
  mesh.castShadow = true;
  mesh.userData = { baseY: y, explodeY, name };
  burger.add(mesh);
  return mesh;
}

// Bottom bun
const bunBottom = addLayer(
  new THREE.Mesh(new THREE.CylinderGeometry(1.65, 1.5, 0.42, 48), mat(0xe8a34e, 0.55)),
  -1.05, -1.05, "bun-bottom"
);
// Sauce disc
const sauce = addLayer(
  new THREE.Mesh(new THREE.CylinderGeometry(1.58, 1.58, 0.09, 48), mat(0xf2c14e, 0.35)),
  -0.8, -0.35, "sauce"
);
// Patty with slightly irregular edge
const pattyGeo = new THREE.CylinderGeometry(1.72, 1.72, 0.34, 64);
{
  const pos = pattyGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    const r = Math.hypot(x, z);
    if (r > 1.2) {
      const n = 1 + (Math.sin(Math.atan2(z, x) * 9) * 0.03 + (Math.random() - 0.5) * 0.03);
      pos.setX(i, x * n); pos.setZ(i, z * n);
    }
  }
  pattyGeo.computeVertexNormals();
}
const patty = addLayer(new THREE.Mesh(pattyGeo, mat(0x6e3b1e, 0.85)), -0.58, 0.35, "patty");
// Cheese: thin square rotated 45 degrees, corners drooping via extra small boxes
const cheeseGroup = new THREE.Group();
const cheese = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.07, 2.6), mat(0xffb52e, 0.3, { emissive: 0x7a4a08, emissiveIntensity: 0.25 }));
cheese.rotation.y = Math.PI / 4;
cheese.castShadow = true;
cheeseGroup.add(cheese);
for (let i = 0; i < 4; i++) {
  const drip = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.3, 0.08), cheese.material);
  const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
  drip.position.set(Math.cos(a) * 1.55, -0.14, Math.sin(a) * 1.55);
  drip.rotation.y = -a;
  cheeseGroup.add(drip);
}
addLayer(cheeseGroup, -0.37, 1.05, "cheese");
// Tomato
const tomato = addLayer(
  new THREE.Mesh(new THREE.CylinderGeometry(1.45, 1.45, 0.16, 48), mat(0xd93a2b, 0.35)),
  -0.22, 1.7, "tomato"
);
// Lettuce: wavy flattened torus
const lettuceGeo = new THREE.TorusGeometry(1.35, 0.22, 12, 64);
{
  const pos = lettuceGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i);
    pos.setZ(i, pos.getZ(i) + Math.sin(Math.atan2(y, x) * 7) * 0.09);
  }
  lettuceGeo.computeVertexNormals();
}
const lettuce = addLayer(new THREE.Mesh(lettuceGeo, mat(0x7fb069, 0.5)), -0.05, 2.35, "lettuce");
lettuce.rotation.x = Math.PI / 2;
lettuce.scale.z = 0.55;
// Top bun (dome) + sesame seeds
const bunTopGroup = new THREE.Group();
const bunTop = new THREE.Mesh(
  new THREE.SphereGeometry(1.68, 48, 32, 0, Math.PI * 2, 0, Math.PI / 2),
  mat(0xeda94f, 0.5)
);
bunTop.scale.y = 0.72;
bunTop.castShadow = true;
bunTopGroup.add(bunTop);
const seedGeo = new THREE.SphereGeometry(0.055, 10, 10);
const seedMat = mat(0xfff3d6, 0.4);
for (let i = 0; i < 26; i++) {
  const seed = new THREE.Mesh(seedGeo, seedMat);
  const theta = Math.random() * Math.PI * 2;
  const phi = Math.random() * 0.9;
  seed.position.set(
    Math.sin(phi) * Math.cos(theta) * 1.66,
    Math.cos(phi) * 1.68 * 0.72 + 0.02,
    Math.sin(phi) * Math.sin(theta) * 1.66
  );
  seed.scale.set(1, 0.55, 1.6);
  seed.rotation.y = theta;
  bunTopGroup.add(seed);
}
addLayer(bunTopGroup, 0.08, 3.05, "bun-top");

const layers = [bunBottom, sauce, patty, cheeseGroup, tomato, lettuce, bunTopGroup];

// ---------- Steam (visible in the griddle scene) ----------
function makeSpriteTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const ctx = c.getContext("2d");
  const grad = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, "rgba(255,255,255,1)");
  grad.addColorStop(0.4, "rgba(255,255,255,0.45)");
  grad.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}
const sprite = makeSpriteTexture();
const steamCount = 70;
const steamPos = new Float32Array(steamCount * 3);
const steamData = [];
for (let i = 0; i < steamCount; i++) {
  steamData.push({ x: (Math.random() - 0.5) * 2.4, y: Math.random() * 3, z: (Math.random() - 0.5) * 2.4, speed: 0.4 + Math.random() * 0.5, sway: Math.random() * Math.PI * 2 });
}
const steamGeo = new THREE.BufferGeometry();
steamGeo.setAttribute("position", new THREE.BufferAttribute(steamPos, 3));
const steamMat = new THREE.PointsMaterial({ map: sprite, color: 0xfff3e0, size: 0.6, transparent: true, opacity: 0, depthWrite: false });
const steam = new THREE.Points(steamGeo, steamMat);
scene.add(steam);

// Ambient sparkles
const sparkleCount = 180;
const sparklePos = new Float32Array(sparkleCount * 3);
for (let i = 0; i < sparkleCount; i++) {
  sparklePos[i * 3] = (Math.random() - 0.5) * 24;
  sparklePos[i * 3 + 1] = (Math.random() - 0.5) * 12;
  sparklePos[i * 3 + 2] = -4 - Math.random() * 5;
}
const sparkleGeo = new THREE.BufferGeometry();
sparkleGeo.setAttribute("position", new THREE.BufferAttribute(sparklePos, 3));
scene.add(new THREE.Points(sparkleGeo, new THREE.PointsMaterial({ map: sprite, color: 0xffc98a, size: 0.15, transparent: true, opacity: 0.65, depthWrite: false })));

// ---------- Scroll timeline ----------
const film = document.getElementById("film");
const progressBar = document.getElementById("progressBar");
const scrollHint = document.getElementById("scrollHint");
const labels = document.querySelector(".layer-labels");
const sceneEls = document.querySelectorAll(".film-copy [data-scene]");

function clamp01(v) { return Math.min(1, Math.max(0, v)); }
function smooth(a, b, x) { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); }
function lerp(a, b, t) { return a + (b - a) * t; }

// Camera keyframes: [progress, azimuth, elevation, distance, targetY]
const keys = [
  [0.0, -0.55, 0.62, 9.5, 0.0],
  [0.28, 0.35, 0.35, 8.2, 0.3],
  [0.52, 0.9, 0.22, 8.6, 0.7],
  [0.72, 1.45, -0.05, 6.2, -0.2],
  [0.88, 1.9, 0.18, 7.6, 0.1],
  [1.0, 2.25, 0.4, 10.5, 0.0],
];
function cameraAt(p) {
  for (let i = 0; i < keys.length - 1; i++) {
    const a = keys[i], b = keys[i + 1];
    if (p >= a[0] && p <= b[0]) {
      const t = smooth(a[0], b[0], p);
      return [lerp(a[1], b[1], t), lerp(a[2], b[2], t), lerp(a[3], b[3], t), lerp(a[4], b[4], t)];
    }
  }
  const last = keys[keys.length - 1];
  return [last[1], last[2], last[3], last[4]];
}

function explodeAt(p) {
  // Explode between .30-.52, hold, reassemble .66-.86
  return smooth(0.3, 0.52, p) * (1 - smooth(0.66, 0.86, p));
}
function griddleAt(p) {
  return smooth(0.6, 0.72, p) * (1 - smooth(0.82, 0.92, p));
}

let targetProgress = 0;
let progress = 0;
function readScroll() {
  const rect = film.getBoundingClientRect();
  const total = film.offsetHeight - window.innerHeight;
  targetProgress = clamp01(-rect.top / total);
}
window.addEventListener("scroll", readScroll, { passive: true });
readScroll();

function layout() {
  const w = canvas.clientWidth, h = canvas.clientHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  burger.position.x = w > 820 ? 1.9 : 0;
  burger.position.y = w > 820 ? 0 : 1.1;
  const s = w > 820 ? 1 : 0.78;
  burger.scale.setScalar(s);
  shadowPlane.position.x = burger.position.x;
}
window.addEventListener("resize", layout);
layout();

const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const clock = new THREE.Clock();

function setSceneText(p) {
  const active = p < 0.3 ? "0" : p < 0.58 ? "1" : p < 0.84 ? "2" : "3";
  sceneEls.forEach((el) => {
    const isActive = el.dataset.scene === active;
    el.classList.toggle("active", isActive);
    el.classList.toggle("hidden", !isActive && el.dataset.scene === "0");
  });
  labels.classList.toggle("show", explodeAt(p) > 0.55);
  progressBar.style.width = (p * 100).toFixed(1) + "%";
  scrollHint.style.opacity = p > 0.04 ? "0" : "1";
}

function animate() {
  requestAnimationFrame(animate);
  const t = clock.getElapsedTime();
  progress += (targetProgress - progress) * 0.07;
  const p = reduceMotion ? 0.15 : progress;

  const [az, el, dist, ty] = cameraAt(p);
  const cx = Math.sin(az) * Math.cos(el) * dist + burger.position.x;
  const cy = Math.sin(el) * dist + ty;
  const cz = Math.cos(az) * Math.cos(el) * dist;
  camera.position.set(cx, cy, cz);
  camera.lookAt(burger.position.x, ty, 0);

  const ex = explodeAt(p);
  layers.forEach((layer, i) => {
    const stagger = smooth(0, 1, clamp01(ex * 1.25 - i * 0.035));
    layer.position.y = lerp(layer.userData.baseY, layer.userData.explodeY, stagger);
    layer.rotation.y = stagger * (i % 2 === 0 ? 0.22 : -0.22);
  });
  burger.rotation.y = Math.sin(t * 0.25) * 0.06;
  burger.position.y += Math.sin(t * 1.1) * 0.0009;

  const g = griddleAt(p);
  griddleGlow.intensity = g * 70;
  steamMat.opacity = g * 0.5;
  if (g > 0.02) {
    const pos = steam.geometry.attributes.position.array;
    steamData.forEach((s, i) => {
      s.y += s.speed * 0.016;
      if (s.y > 3.2) s.y = 0;
      pos[i * 3] = burger.position.x + s.x + Math.sin(t * 1.5 + s.sway) * 0.2;
      pos[i * 3 + 1] = -0.4 + s.y;
      pos[i * 3 + 2] = s.z;
    });
    steam.geometry.attributes.position.needsUpdate = true;
  }

  setSceneText(p);
  renderer.render(scene, camera);
}
animate();

// ---------- Scroll reveal for sections below the film ----------
const observer = new IntersectionObserver(
  (entries) => entries.forEach((e) => { if (e.isIntersecting) e.target.classList.add("visible"); }),
  { threshold: 0.15 }
);
document.querySelectorAll(".reveal").forEach((el) => observer.observe(el));
