import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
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

const pmremGenerator = new THREE.PMREMGenerator(renderer);
const environment = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
scene.environment = environment.texture;
pmremGenerator.dispose();

const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, null));
const bloomPass = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.45, 0.35, 0.82);
bloomPass.enabled = false;
composer.addPass(bloomPass);
composer.addPass(new OutputPass());

const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 150);
camera.position.set(11, 8, 13);
composer.passes[0].camera = camera;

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
  lod.autoUpdate = lodEnabled;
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
const buildingGeometry = new THREE.BoxGeometry(1.1, 1, 1.1);
const structures = new THREE.InstancedMesh(buildingGeometry, buildingMaterial, 18);
structures.name = 'Structures (18)';
structures.castShadow = true;
structures.receiveShadow = true;
const buildingTransform = new THREE.Object3D();
for (let i = 0; i < 18; i += 1) {
  const angle = (i / 18) * Math.PI * 2;
  const radius = 5 + (i % 3) * 2.2;
  const height = 1.2 + (i % 5) * 0.55;
  buildingTransform.position.set(Math.cos(angle) * radius, height / 2, Math.sin(angle) * radius);
  buildingTransform.rotation.set(0, angle, 0);
  buildingTransform.scale.set(1, height, 1);
  buildingTransform.updateMatrix();
  structures.setMatrixAt(i, buildingTransform.matrix);
}
structures.instanceMatrix.needsUpdate = true;
scene.add(structures);
lodObjects.push(structures);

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
  composer.setSize(rect.width, rect.height);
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
  lodObjects.forEach((object) => {
    if (object.isLOD) object.autoUpdate = lodEnabled;
  });
  document.querySelector('#lodStatus').textContent = lodEnabled ? 'LOD ON' : 'LOD OFF';
});

document.querySelector('#bloomToggle').addEventListener('change', (event) => {
  bloomPass.enabled = event.target.checked;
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

const modelInput = document.querySelector('#modelInput');
const toast = document.querySelector('#toast');
let toastTimeout;
function showToast(message) {
  toast.textContent = message;
  toast.classList.add('visible');
  window.clearTimeout(toastTimeout);
  toastTimeout = window.setTimeout(() => toast.classList.remove('visible'), 3200);
}

async function importGLB(file) {
  if (!file || !file.name.toLowerCase().endsWith('.glb')) {
    showToast('Choose a binary glTF (.glb) file.');
    return;
  }
  try {
    const data = await file.arrayBuffer();
    const gltf = await new GLTFLoader().parseAsync(data, '');
    const model = gltf.scene;
    model.name = file.name.replace(/\.glb$/i, '') || 'Imported Model';
    const bounds = new THREE.Box3().setFromObject(model);
    if (!bounds.isEmpty()) {
      const center = bounds.getCenter(new THREE.Vector3());
      model.position.set(-center.x, -bounds.min.y, -center.z);
    }
    model.traverse((object) => {
      if (object.isMesh) {
        object.castShadow = true;
        object.receiveShadow = true;
      }
    });
    scene.add(model);
    lodObjects.push(model);
    selectObject(model);
    showToast(`Imported ${model.name}`);
  } catch (error) {
    console.error('Unable to import GLB model:', error);
    showToast('Could not import this GLB. Check that the file is valid.');
  } finally {
    modelInput.value = '';
  }
}

document.querySelector('#importButton').addEventListener('click', () => modelInput.click());
modelInput.addEventListener('change', (event) => importGLB(event.target.files[0]));

const dropHint = document.querySelector('#dropHint');
viewport.addEventListener('dragover', (event) => {
  event.preventDefault();
  dropHint.classList.add('visible');
});
viewport.addEventListener('dragleave', (event) => {
  if (!viewport.contains(event.relatedTarget)) dropHint.classList.remove('visible');
});
viewport.addEventListener('drop', (event) => {
  event.preventDefault();
  dropHint.classList.remove('visible');
  const file = [...event.dataTransfer.files].find((item) => item.name.toLowerCase().endsWith('.glb'));
  if (file) importGLB(file);
  else showToast('Drop a binary glTF (.glb) file to import.');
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
    lodObjects.forEach((object) => {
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
  if (bloomPass.enabled) composer.render();
  else renderer.render(scene, camera);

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
