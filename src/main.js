import * as THREE from 'three';
import './style.css';

const viewport = document.querySelector('#viewport');
const toast = document.querySelector('#toast');
const fileInput = document.querySelector('#file-input');
const worldName = document.querySelector('#world-name');
const entityCount = document.querySelector('#entity-count');
const coordinates = document.querySelector('#coordinates');
const engineStatus = document.querySelector('#engine-status');
const introPanel = document.querySelector('.intro-panel');
const mobileControls = document.querySelector('#mobile-controls');

let worldData;
let entities = [];
let entered = false;
let yaw = 0;
let pitch = 0;
let moveForward = 0;
let moveSide = 0;
let pointerLocked = false;
let touchLook = null;
const keys = new Set();

const scene = new THREE.Scene();
scene.background = new THREE.Color('#9ac6d1');
scene.fog = new THREE.FogExp2('#9ac6d1', 0.012);
const camera = new THREE.PerspectiveCamera(72, 1, 0.1, 700);
camera.position.set(0, 1.7, 8);
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.7));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;
viewport.appendChild(renderer.domElement);

scene.add(new THREE.HemisphereLight('#d7f5ff', '#26364a', 2.0));
const sun = new THREE.DirectionalLight('#fff1d6', 3.1);
sun.position.set(-35, 65, 25);
sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
sun.shadow.camera.left = -70; sun.shadow.camera.right = 70; sun.shadow.camera.top = 70; sun.shadow.camera.bottom = -70;
scene.add(sun);

const worldGroup = new THREE.Group();
scene.add(worldGroup);

function material(color, roughness = 0.9) { return new THREE.MeshStandardMaterial({ color, roughness }); }
function addMesh(geometry, mat, position, cast = true) {
  const mesh = new THREE.Mesh(geometry, mat);
  mesh.position.set(...position);
  mesh.castShadow = cast;
  mesh.receiveShadow = true;
  worldGroup.add(mesh);
  entities.push(mesh);
  return mesh;
}

function seeded(seed) {
  let value = seed >>> 0;
  return () => { value = (value * 1664525 + 1013904223) >>> 0; return value / 4294967296; };
}

function clearWorld() {
  for (const child of [...worldGroup.children]) {
    child.geometry?.dispose();
    if (Array.isArray(child.material)) child.material.forEach(m => m.dispose());
    else child.material?.dispose();
  }
  worldGroup.clear();
  entities = [];
}

function buildWorld(data) {
  clearWorld();
  worldData = data;
  const w = data.world;
  worldName.textContent = (w.name || 'UNTITLED').toUpperCase();
  document.querySelector('#hero-title').innerHTML = (w.title || 'A world<br/><em>without limits.</em>');
  document.querySelector('#world-description').textContent = w.description || 'A new reality awaits.';
  scene.background = new THREE.Color(w.environment?.sky || '#9ac6d1');
  scene.fog.color.set(w.environment?.fog || w.environment?.sky || '#9ac6d1');
  scene.fog.density = w.environment?.fogDensity ?? 0.012;
  const ground = material(w.environment?.ground || '#536b61');
  addMesh(new THREE.PlaneGeometry(500, 500), ground, [0, -0.08, 0], false).rotation.x = -Math.PI / 2;

  const rand = seeded(w.seed || 42);
  const terrainMat = material(w.environment?.terrain || '#718c79');
  for (let i = 0; i < 180; i++) {
    const x = (rand() - .5) * 190;
    const z = (rand() - .5) * 190;
    const radius = 1.5 + rand() * 8;
    const hill = addMesh(new THREE.SphereGeometry(radius, 8, 6), terrainMat, [x, -radius * .72, z], false);
    hill.scale.y = .25 + rand() * .45;
  }

  const palette = w.palette || ['#b8d8c8', '#d5b98c', '#7796a5', '#e2e7d8'];
  const structures = w.structures || [];
  if (structures.length) {
    for (const item of structures) {
      const color = item.color || palette[Math.floor(rand() * palette.length)];
      const mesh = addMesh(new THREE.BoxGeometry(item.size?.[0] || 2, item.size?.[1] || 2, item.size?.[2] || 2), material(color), item.position || [0, 1, 0]);
      mesh.rotation.y = item.rotation || 0;
    }
  } else {
    for (let i = 0; i < 32; i++) {
      const angle = rand() * Math.PI * 2;
      const distance = 13 + rand() * 75;
      const height = 3 + rand() * 17;
      const width = 2.5 + rand() * 5;
      const color = palette[Math.floor(rand() * palette.length)];
      const building = addMesh(new THREE.BoxGeometry(width, height, width), material(color), [Math.cos(angle) * distance, height / 2, Math.sin(angle) * distance]);
      building.rotation.y = rand() * .4;
      const cap = addMesh(new THREE.BoxGeometry(width * .78, .5, width * .78), material('#d9e9df'), [building.position.x, height + .25, building.position.z]);
      cap.rotation.y = building.rotation.y;
    }
    const obelisk = addMesh(new THREE.CylinderGeometry(.25, 1.2, 12, 5), material('#b9eee5'), [0, 6, -18]);
    obelisk.rotation.y = .3;
    for (let i = 0; i < 24; i++) {
      const x = (rand() - .5) * 150, z = (rand() - .5) * 150;
      const trunk = addMesh(new THREE.CylinderGeometry(.16, .28, 2.5, 6), material('#665344'), [x, 1.25, z]);
      const crown = addMesh(new THREE.IcosahedronGeometry(1.7 + rand() * 1.3, 1), material(i % 2 ? '#5c8b78' : '#789d83'), [x, 3.3, z]);
      crown.scale.y = 1.15;
    }
  }
  entityCount.textContent = String(entities.length);
  camera.position.set(...(w.spawn || [0, 1.7, 8]));
  yaw = 0; pitch = 0;
  updateCamera();
  showToast(`Loaded ${w.name || 'world'}`);
}

function updateCamera() {
  camera.rotation.order = 'YXZ';
  camera.rotation.y = yaw;
  camera.rotation.x = pitch;
}

function showToast(message) {
  toast.textContent = message;
  toast.classList.add('show');
  clearTimeout(showToast.timer);
  showToast.timer = setTimeout(() => toast.classList.remove('show'), 2300);
}

function enterWorld() {
  entered = true;
  introPanel.classList.add('hidden');
  introPanel.style.opacity = '0';
  introPanel.style.pointerEvents = 'none';
  mobileControls.style.display = matchMedia('(hover:none)').matches ? 'flex' : 'none';
  if (matchMedia('(pointer:fine)').matches) renderer.domElement.requestPointerLock?.();
  showToast('You entered ' + (worldData.world.name || 'the world'));
}

document.querySelector('#enter-btn').addEventListener('click', enterWorld);
renderer.domElement.addEventListener('click', () => { if (entered && matchMedia('(pointer:fine)').matches && !pointerLocked) renderer.domElement.requestPointerLock?.(); });
document.addEventListener('pointerlockchange', () => { pointerLocked = document.pointerLockElement === renderer.domElement; });
document.addEventListener('mousemove', e => {
  if (!pointerLocked) return;
  yaw -= e.movementX * .0022;
  pitch = THREE.MathUtils.clamp(pitch - e.movementY * .0022, -1.48, 1.48);
  updateCamera();
});
document.addEventListener('keydown', e => { keys.add(e.code); if (['Space','ArrowUp','ArrowDown'].includes(e.code)) e.preventDefault(); });
document.addEventListener('keyup', e => keys.delete(e.code));

const joystick = document.querySelector('#joystick');
const stick = document.querySelector('#stick');
let joystickPointer = null;
joystick.addEventListener('pointerdown', e => { joystickPointer = e.pointerId; joystick.setPointerCapture(e.pointerId); updateJoystick(e); });
joystick.addEventListener('pointermove', e => { if (joystickPointer === e.pointerId) updateJoystick(e); });
function updateJoystick(e) {
  const rect = joystick.getBoundingClientRect();
  const dx = e.clientX - (rect.left + rect.width / 2);
  const dy = e.clientY - (rect.top + rect.height / 2);
  const length = Math.min(36, Math.hypot(dx, dy));
  const angle = Math.atan2(dy, dx);
  const x = Math.cos(angle) * length, y = Math.sin(angle) * length;
  stick.style.transform = `translate(${x}px,${y}px)`;
  moveSide = x / 36;
  moveForward = -y / 36;
}
function releaseJoystick() { joystickPointer = null; moveSide = 0; moveForward = 0; stick.style.transform = ''; }
joystick.addEventListener('pointerup', releaseJoystick);
joystick.addEventListener('pointercancel', releaseJoystick);
renderer.domElement.addEventListener('pointerdown', e => { if (e.pointerType === 'touch' && entered) touchLook = { x: e.clientX, y: e.clientY }; });
renderer.domElement.addEventListener('pointermove', e => {
  if (!touchLook || e.pointerType !== 'touch') return;
  yaw -= (e.clientX - touchLook.x) * .006;
  pitch = THREE.MathUtils.clamp(pitch - (e.clientY - touchLook.y) * .006, -1.48, 1.48);
  touchLook = { x: e.clientX, y: e.clientY };
  updateCamera();
});
renderer.domElement.addEventListener('pointerup', () => touchLook = null);
renderer.domElement.addEventListener('pointercancel', () => touchLook = null);

document.querySelector('#import-btn').addEventListener('click', () => fileInput.click());
fileInput.addEventListener('change', async () => {
  const file = fileInput.files?.[0];
  if (!file) return;
  try {
    const data = JSON.parse(await file.text());
    if (data.format !== 'eternyx-world' || !data.world || data.version !== 1) throw new Error('Unsupported .etx world format');
    buildWorld(data);
  } catch (error) { showToast(error.message || 'Could not load world'); }
  fileInput.value = '';
});
document.querySelector('#export-btn').addEventListener('click', () => {
  if (!worldData) return;
  const blob = new Blob([JSON.stringify(worldData, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = `${(worldData.world.name || 'world').toLowerCase().replace(/[^a-z0-9]+/g, '-')}.etx`;
  a.click(); URL.revokeObjectURL(url);
  showToast('World exported as .etx');
});

const clock = new THREE.Clock();
function animate() {
  requestAnimationFrame(animate);
  const delta = Math.min(clock.getDelta(), .04);
  if (entered) {
    const forward = (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0) - (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0) + moveForward;
    const side = (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0) + moveSide;
    const speed = (keys.has('ShiftLeft') ? 13 : 6) * delta;
    const direction = new THREE.Vector3(side, 0, -forward).normalize().applyAxisAngle(new THREE.Vector3(0,1,0), yaw);
    camera.position.addScaledVector(direction, speed);
    camera.position.y = 1.7;
    coordinates.textContent = `X ${camera.position.x.toFixed(1)}   Y 1.7   Z ${camera.position.z.toFixed(1)}`;
  }
  renderer.render(scene, camera);
}
function resize() {
  const width = viewport.clientWidth, height = viewport.clientHeight;
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
  renderer.setSize(width, height, false);
}
new ResizeObserver(resize).observe(viewport);
resize();
fetch(`${import.meta.env.BASE_URL}worlds/genesis.etx`).then(r => { if (!r.ok) throw new Error('Sample world missing'); return r.json(); }).then(buildWorld).catch(() => showToast('Could not load Genesis world'));
engineStatus.textContent = 'WEBGL · RUNTIME READY';
animate();
