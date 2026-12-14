import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import './style.css';

const canvas = document.querySelector('#canvas');
const viewport = document.querySelector('#viewport');
const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: true,
  powerPreference: 'high-performance',
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;

const scene = new THREE.Scene();
scene.background = new THREE.Color('#171b23');
scene.fog = new THREE.Fog('#171b23', 28, 70);

const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 150);
camera.position.set(11, 8, 13);

const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true;
controls.dampingFactor = 0.055;
controls.target.set(0, 1.2, 0);
controls.maxPolarAngle = Math.PI * 0.49;

scene.add(new THREE.HemisphereLight('#b9d5ff', '#263144', 1.4));
const sun = new THREE.DirectionalLight('#fff2d2', 3.2);
sun.position.set(10, 14, 8);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.left = -18;
sun.shadow.camera.right = 18;
sun.shadow.camera.top = 18;
sun.shadow.camera.bottom = -18;
sun.shadow.camera.near = 1;
sun.shadow.camera.far = 50;
scene.add(sun);

const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(80, 80),
  new THREE.MeshStandardMaterial({ color: '#242a34', roughness: 0.78, metalness: 0.05 })
);
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
ground.name = 'Ground';
scene.add(ground);

const grid = new THREE.GridHelper(80, 80, '#4a5263', '#303643');
grid.position.y = 0.012;
grid.material.opacity = 0.48;
grid.material.transparent = true;
scene.add(grid);

const lodObjects = [];
let selectedObject = null;
let paused = false;
let lodEnabled = true;

function createLODObject(name, position, scale = 1) {
  const lod = new THREE.LOD();
  lod.name = name;
  lod.position.copy(position);
  lod.scale.setScalar(scale);
  const material = new THREE.MeshStandardMaterial({
    color: '#68b4ad',
    roughness: 0.38,
    metalness: 0.12,
  });
  lod.addLevel(new THREE.Mesh(new THREE.IcosahedronGeometry(1, 3), material), 0);
  lod.addLevel(new THREE.Mesh(new THREE.IcosahedronGeometry(1, 2), material.clone()), 9);
  lod.addLevel(new THREE.Mesh(new THREE.IcosahedronGeometry(1, 1), material.clone()), 18);
  lod.addLevel(new THREE.Mesh(new THREE.IcosahedronGeometry(1, 0), material.clone()), 28);
  lod.children.forEach((level) => {
    level.castShadow = true;
    level.receiveShadow = true;
  });
  lodObjects.push(lod);
  scene.add(lod);
  return lod;
}

createLODObject('Core Sphere', new THREE.Vector3(0, 1.8, 0), 1.5);

const buildingMaterial = new THREE.MeshStandardMaterial({
  color: '#77869c',
  roughness: 0.7,
  metalness: 0.08,
});
for (let i = 0; i < 18; i += 1) {
  const angle = (i / 18) * Math.PI * 2;
  const radius = 5 + (i % 3) * 2.2;
  const height = 1.2 + (i % 5) * 0.55;
  const mesh = new THREE.Mesh(
    new THREE.BoxGeometry(1.1, height, 1.1),
    buildingMaterial
  );
  mesh.position.set(Math.cos(angle) * radius, height / 2, Math.sin(angle) * radius);
  mesh.rotation.y = angle;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.name = `Structure ${i + 1}`;
  scene.add(mesh);
  lodObjects.push(mesh);
}

function refreshOutliner() {
  const tree = document.querySelector('#sceneTree');
  tree.replaceChildren();
  const objects = lodObjects.filter((object) => object.isLOD || object.isMesh);
  objects.forEach((object) => {
    const item = document.createElement('button');
    item.className = 'scene-item';
    if (object === selectedObject) item.classList.add('selected');
    item.textContent = object.name;
    item.addEventListener('click', () => selectObject(object));
    tree.append(item);
  });
}

function selectObject(object) {
  selectedObject = object;
  document.querySelector('#selectedName').textContent = object?.name || 'Scene';
  document.querySelector('#posX').value = object?.position.x.toFixed(2) ?? 0;
  document.querySelector('#posY').value = object?.position.y.toFixed(2) ?? 0;
  document.querySelector('#posZ').value = object?.position.z.toFixed(2) ?? 0;
  refreshOutliner();
}

selectObject(scene.getObjectByName('Core Sphere'));

function updateSize() {
  const rect = viewport.getBoundingClientRect();
  renderer.setSize(rect.width, rect.height, false);
  camera.aspect = rect.width / rect.height;
  camera.updateProjectionMatrix();
}

window.addEventListener('resize', updateSize);
updateSize();

const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();
canvas.addEventListener('pointerdown', (event) => {
  const rect = canvas.getBoundingClientRect();
  pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
  pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
  raycaster.setFromCamera(pointer, camera);
  const hits = raycaster.intersectObjects(lodObjects, true);
  if (hits.length) {
    let hit = hits[0].object;
    while (hit.parent && !lodObjects.includes(hit)) hit = hit.parent;
    selectObject(hit);
  }
});

function updateSelectedPosition() {
  if (!selectedObject) return;
  selectedObject.position.set(
    Number(document.querySelector('#posX').value) || 0,
    Number(document.querySelector('#posY').value) || 0,
    Number(document.querySelector('#posZ').value) || 0
  );
}
['posX', 'posY', 'posZ'].forEach((id) => {
  document.querySelector(`#${id}`).addEventListener('change', updateSelectedPosition);
});

document.querySelector('#shadowToggle').addEventListener('change', (event) => {
  scene.traverse((object) => {
    if (object.isMesh) object.castShadow = event.target.checked;
  });
});

document.querySelector('#lodToggle').addEventListener('change', (event) => {
  lodEnabled = event.target.checked;
  document.querySelector('#lodStatus').textContent = lodEnabled ? 'LOD ON' : 'LOD OFF';
});

document.querySelector('#wireframeToggle').addEventListener('change', (event) => {
  scene.traverse((object) => {
    if (object.isMesh && object.material) object.material.wireframe = event.target.checked;
  });
});

document.querySelector('#pixelRatio').addEventListener('input', (event) => {
  renderer.setPixelRatio(Number(event.target.value) / 100 * Math.min(window.devicePixelRatio, 1.5));
  updateSize();
});

document.querySelector('#resetButton').addEventListener('click', () => {
  camera.position.set(11, 8, 13);
  controls.target.set(0, 1.2, 0);
  controls.update();
});

document.querySelector('#pauseButton').addEventListener('click', (event) => {
  paused = !paused;
  event.currentTarget.textContent = paused ? 'Resume' : 'Pause';
});

document.querySelector('#fullscreenButton').addEventListener('click', () => {
  if (!document.fullscreenElement) document.documentElement.requestFullscreen();
  else document.exitFullscreen();
});

document.querySelector('#addCubeButton').addEventListener('click', () => {
  const count = lodObjects.filter((object) => object.name.startsWith('Cube')).length + 1;
  const mesh = new THREE.Mesh(
    new THREE.BoxGeometry(1, 1, 1),
    new THREE.MeshStandardMaterial({ color: '#9b7dba', roughness: 0.45 })
  );
  mesh.name = `Cube ${count}`;
  mesh.position.set(count * 1.4 - 1, 0.5, -4);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  scene.add(mesh);
  lodObjects.push(mesh);
  selectObject(mesh);
});

let elapsed = 0;
let previousTime = performance.now();
let frameCount = 0;
let fpsElapsed = 0;
function animate(now) {
  requestAnimationFrame(animate);
  const delta = Math.min((now - previousTime) / 1000, 0.05);
  previousTime = now;

  if (!paused) {
    elapsed += delta;
    lodObjects.forEach((object, index) => {
      if (object.isLOD && lodEnabled) object.visible = true;
      if (object.isMesh && object.name.startsWith('Cube') && lodEnabled) {
        object.rotation.y += delta * 0.25;
      }
    });
    const core = scene.getObjectByName('Core Sphere');
    if (core) {
      core.rotation.y += delta * 0.18;
      core.position.y = 1.8 + Math.sin(elapsed * 1.2) * 0.12;
    }
  }

  controls.update();
  lodObjects.forEach((object) => {
    if (object.isLOD) object.visible = lodEnabled;
  });
  renderer.render(scene, camera);

  frameCount += 1;
  fpsElapsed += delta;
  if (fpsElapsed >= 0.5) {
    const fps = Math.round(frameCount / fpsElapsed);
    document.querySelector('#fps').textContent = `${fps} FPS`;
    document.querySelector('#drawCalls').textContent = `${renderer.info.render.calls} DRAW CALLS`;
    document.querySelector('#triangles').textContent = `${renderer.info.render.triangles.toLocaleString()} TRIANGLES`;
    frameCount = 0;
    fpsElapsed = 0;
  }
}
requestAnimationFrame(animate);
