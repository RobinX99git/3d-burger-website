import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

// ============================================================
// STACKHOUSE — cinematic scroll film with a REAL 3D burger
// Model: "Classic Cheeseburger" by Mint, CC0 (public domain)
// https://mint.gg/free-3d-models/classic-cheeseburger
// The single mesh is sliced into layer bands at load time so
// the scroll film can explode it layer by layer.
// ============================================================

const MODEL_URL = "https://cdn.mint.gg/owned-artifacts/b75ef0713d6f3a61b8c2a3a05b251e624b9358a6533929e2599e98ea03cb1301";

const canvas = document.getElementById("scene");
const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 100);

// ---------- Lights ----------
scene.add(new THREE.AmbientLight(0xfff2df, 0.55));
const key = new THREE.DirectionalLight(0xffd9a0, 2.6);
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

// ---------- Burger: real model, sliced into layers ----------
const burger = new THREE.Group();
scene.add(burger);
let layers = [];
let modelReady = false;

// Layer bands by height (model Y range is about -0.678 .. 0.678)
const BANDS = [
  { max: -0.38, explode: -0.7 },  // bottom bun
  { max: -0.18, explode: -0.22 }, // patty
  { max: 0.02, explode: 0.26 },   // cheese
  { max: 0.18, explode: 0.74 },   // tomato & greens
  { max: 0.32, explode: 1.22 },   // lettuce
  { max: Infinity, explode: 1.74 }, // top bun
];

function sliceIntoLayers(sourceMesh) {
  const geo = sourceMesh.geometry.toNonIndexed();
  const pos = geo.attributes.position;
  const nor = geo.attributes.normal;
  const uv = geo.attributes.uv;
  const triCount = pos.count / 3;
  const bandTris = BANDS.map(() => []);
  for (let t = 0; t < triCount; t++) {
    const cy = (pos.getY(t * 3) + pos.getY(t * 3 + 1) + pos.getY(t * 3 + 2)) / 3;
    const band = BANDS.findIndex((b) => cy <= b.max);
    bandTris[band === -1 ? BANDS.length - 1 : band].push(t);
  }
  return bandTris.map((tris, i) => {
    const positions = new Float32Array(tris.length * 9);
    const normals = new Float32Array(tris.length * 9);
    const uvs = uv ? new Float32Array(tris.length * 6) : null;
    tris.forEach((t, k) => {
      for (let v = 0; v < 3; v++) {
        const src = t * 3 + v;
        positions.set([pos.getX(src), pos.getY(src), pos.getZ(src)], (k * 3 + v) * 3);
        normals.set([nor.getX(src), nor.getY(src), nor.getZ(src)], (k * 3 + v) * 3);
        if (uvs) uvs.set([uv.getX(src), uv.getY(src)], (k * 3 + v) * 2);
      }
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    g.setAttribute("normal", new THREE.BufferAttribute(normals, 3));
    if (uvs) g.setAttribute("uv", new THREE.BufferAttribute(uvs, 2));
    const mesh = new THREE.Mesh(g, sourceMesh.material);
    mesh.castShadow = true;
    mesh.userData = { baseY: 0, explodeY: BANDS[i].explode };
    return mesh;
  });
}

const modelLoading = document.getElementById("modelLoading");
new GLTFLoader().load(
  MODEL_URL,
  (gltf) => {
    let source = null;
    gltf.scene.traverse((o) => { if (o.isMesh && !source) source = o; });
    if (!source) {
      if (modelLoading) modelLoading.textContent = "🍔 The 3D burger could not load — please refresh.";
      return;
    }
    layers = sliceIntoLayers(source);
    layers.forEach((l) => burger.add(l));
    burger.scale.setScalar(1.85);
    modelReady = true;
    if (modelLoading) modelLoading.classList.add("done");
    layout();
  },
  undefined,
  (err) => {
    console.error("Burger model failed to load", err);
    if (modelLoading) modelLoading.textContent = "🍔 The 3D burger could not load — please refresh.";
  }
);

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
  [0.28, 0.35, 0.35, 8.8, 0.3],
  [0.52, 0.9, 0.22, 10.6, 0.5],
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

  if (modelReady) {
    const ex = explodeAt(p);
    layers.forEach((layer, i) => {
      const stagger = smooth(0, 1, clamp01(ex * 1.25 - i * 0.035));
      layer.position.y = lerp(layer.userData.baseY, layer.userData.explodeY, stagger);
      layer.rotation.y = stagger * (i % 2 === 0 ? 0.12 : -0.12);
    });
    burger.rotation.y = Math.sin(t * 0.25) * 0.06;
  }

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

// ---------- Theme colour picker ----------
const THEMES = {
  cheddar: { rim: 0xff8c42, key: 0xffd9a0 },
  tomato: { rim: 0xff4b3e, key: 0xffc4b8 },
  mint: { rim: 0x3fd0a7, key: 0xc8f5e4 },
  berry: { rim: 0xc86bfa, key: 0xe9d5ff },
};
const themeDots = document.querySelectorAll(".theme-dot");
function applyTheme(name) {
  if (!THEMES[name]) name = "cheddar";
  document.documentElement.dataset.theme = name;
  rim.color.setHex(THEMES[name].rim);
  key.color.setHex(THEMES[name].key);
  themeDots.forEach((d) => d.classList.toggle("active", d.dataset.theme === name));
  try { localStorage.setItem("stackhouse-theme", name); } catch (e) { /* private mode */ }
}
themeDots.forEach((d) => d.addEventListener("click", () => applyTheme(d.dataset.theme)));
applyTheme((() => { try { return localStorage.getItem("stackhouse-theme") || "cheddar"; } catch (e) { return "cheddar"; } })());

// ---------- Scroll reveal for sections below the film ----------
const observer = new IntersectionObserver(
  (entries) => entries.forEach((e) => { if (e.isIntersecting) e.target.classList.add("visible"); }),
  { threshold: 0.15 }
);
document.querySelectorAll(".reveal").forEach((el) => observer.observe(el));
