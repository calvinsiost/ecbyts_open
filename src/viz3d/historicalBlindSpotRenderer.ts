// AGPL-3.0-only - Clean-room implementation for ecbyts-zero.
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import {
  readHistoricalGlbBytes,
  type HistoricalBlindSpotScene,
  type HistoricalPoint,
  type HistoricalScene,
  type HistoricalView,
} from '../domain/historicalBlindSpotScene.ts';

function vector(point: HistoricalPoint): THREE.Vector3 {
  return new THREE.Vector3(point.x, point.y, point.z);
}
function disposeTree(root: THREE.Object3D): void {
  const textures = new Set<THREE.Texture>();
  const materials = new Set<THREE.Material>();
  const geometries = new Set<THREE.BufferGeometry>();
  root.traverse((node) => {
    if (!(node instanceof THREE.Mesh)) return;
    geometries.add(node.geometry);
    for (const material of Array.isArray(node.material) ? node.material : [node.material]) {
      materials.add(material);
      for (const value of Object.values(material))
        if (value instanceof THREE.Texture) textures.add(value);
    }
  });
  for (const texture of textures) {
    texture.dispose();
    texture.source.data?.close?.();
  }
  for (const material of materials) material.dispose();
  for (const geometry of geometries) geometry.dispose();
}

export function mountHistoricalScene(host: HTMLElement, model: HistoricalBlindSpotScene) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  const visualization = (model.layout.visualization ?? {}) as Record<string, unknown>;
  renderer.shadowMap.enabled = visualization.shadows === true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(
    typeof visualization.background === 'string' ? visualization.background : '#2d2d2d',
  );
  const camera = new THREE.OrthographicCamera(-50, 50, 50, -50, 0.02, 3000);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.minZoom = 0.1;
  controls.maxZoom = 80;
  const stage = new THREE.Group();
  scene.add(stage);
  const intensity = (key: string, fallback: number) =>
    typeof visualization[key] === 'number' ? (visualization[key] as number) : fallback;
  scene.add(new THREE.AmbientLight(0xffffff, intensity('ambientIntensity', 0.36)));
  const sun = new THREE.DirectionalLight(0xffffff, intensity('directionalIntensity', 0.5));
  sun.position.set(23, 40, 18);
  sun.castShadow = renderer.shadowMap.enabled;
  const shadow = sun.shadow.camera;
  shadow.left = -40;
  shadow.right = 40;
  shadow.top = 40;
  shadow.bottom = -40;
  sun.shadow.mapSize.set(1024, 1024);
  scene.add(sun);
  if (visualization.backlightEnabled === true) {
    const fill = new THREE.DirectionalLight(0xffffff, intensity('backlightIntensity', 0.2));
    fill.position.set(-20, 15, -22);
    scene.add(fill);
  }
  const objects = new Map<string, THREE.Group>();
  const sources = new Map(model.elements.map((e) => [e.id, e]));
  const sourcePositions = new Map(
    model.assets.map((asset) => [asset.elementId, vector(asset.position)]),
  );
  for (const element of model.elements) {
    const group = new THREE.Group();
    group.name = element.id;
    group.visible = element.visible;
    objects.set(element.id, group);
    stage.add(group);
  }
  for (const row of model.inOut) {
    const element = sources.get(row.elementId)!;
    const point = element.data.position as HistoricalPoint;
    const marker = new THREE.Mesh(
      new THREE.SphereGeometry(0.24, 12, 8),
      new THREE.MeshBasicMaterial({ color: 0x32bea3 }),
    );
    marker.position.copy(vector(point));
    marker.name = row.elementId;
    objects.get(row.elementId)!.add(marker);
  }
  for (const route of model.routes) {
    const group = objects.get(route.elementId)!;
    for (let i = 1; i < route.path.length; i++) {
      const from = vector(route.path[i - 1]!),
        to = vector(route.path[i]!);
      const dir = to.clone().sub(from),
        length = dir.length();
      if (!length) continue;
      const segment = new THREE.Mesh(
        new THREE.CylinderGeometry(route.width / 2, route.width / 2, length, 8),
        new THREE.MeshBasicMaterial({ color: 0xe2b849 }),
      );
      segment.position.copy(from).lerp(to, 0.5);
      segment.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
      group.add(segment);
    }
  }
  let disposed = false;
  function draw() {
    if (!disposed) renderer.render(scene, camera);
  }
  function applyView(view: HistoricalView) {
    camera.position.copy(vector(view.camera));
    camera.zoom = view.camera.zoom;
    controls.target.copy(vector(view.target));
    host.dataset.cameraPosition = JSON.stringify(camera.position.toArray());
    host.dataset.cameraTarget = JSON.stringify(controls.target.toArray());
    host.dataset.cameraZoom = String(camera.zoom);
    camera.updateProjectionMatrix();
    controls.update();
    draw();
  }
  function applyTime(moment: number, selected?: HistoricalScene) {
    if (selected?.campaignsStart.length) {
      const id = model.campaigns[Math.floor(moment)]?.id;
      const phase = model.scenes.find((v) => v.campaignsStart.includes(id ?? ''));
      if (phase) applyVisibility(phase);
    }
    for (const track of model.motionTracks) {
      const a = Math.floor(moment),
        b = Math.min(a + 1, model.campaigns.length - 1),
        t = moment - a;
      const first = track.keyframes.find((k) => k.campaignId === model.campaigns[a]?.id);
      const next = track.keyframes.find((k) => k.campaignId === model.campaigns[b]?.id) ?? first;
      const group = objects.get(track.elementId),
        origin = sourcePositions.get(track.elementId);
      if (!first || !next || !group || !origin) continue;
      group.position.copy(origin).add(vector(first.offset).lerp(vector(next.offset), t));
      group.rotation.y = first.yawRadians + (next.yawRadians - first.yawRadians) * t;
      host.dataset.movingElement = track.elementId;
      host.dataset.motionOffset = JSON.stringify(group.position.toArray());
      host.dataset.motionYaw = String(group.rotation.y);
    }
    host.dataset.moment = String(moment);
    draw();
  }
  function applyVisibility(view: HistoricalScene) {
    for (const [id, group] of objects)
      group.visible = view.elementVisibility[id] ?? sources.get(id)!.visible;
    host.dataset.visibleElements = JSON.stringify([...objects].filter(([,group]) => group.visible).map(([id]) => id));
  }
  function setView(view: HistoricalScene, end = false) {
    applyVisibility(view);
    applyView(end ? view.viewEnd : view.viewStart);
    host.dataset.view = view.id;
  }
  function resize() {
    const w = Math.max(1, host.clientWidth),
      h = Math.max(1, host.clientHeight);
    // The archived model specifies an orthographic zoom but omits the original viewport dimensions.
    const half = 50;
    camera.left = (-half * w) / h;
    camera.right = (half * w) / h;
    camera.top = half;
    camera.bottom = -half;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
    draw();
  }
  host.replaceChildren(renderer.domElement);
  renderer.domElement.setAttribute('aria-label', 'Cenário tridimensional do caminhão e da van');
  const observer = new ResizeObserver(resize);
  observer.observe(host);
  resize();
  applyView(model.view);
  applyTime(0);
  controls.addEventListener('change', draw);
  const loader = new GLTFLoader();
  // Keep each glTF hierarchy and native punctual lights. The van is already part of the stationary model.
  async function loadModels() {
    for (const asset of model.assets) {
      const gltf = await loader.parseAsync(readHistoricalGlbBytes(asset).buffer, '');
      if (disposed) {
        disposeTree(gltf.scene);
        return;
      }
      gltf.scene.traverse((node) => {
        if (node instanceof THREE.Mesh) {
          node.castShadow = true;
          node.receiveShadow = true;
        }
      });
      const group = objects.get(asset.elementId)!;
      group.position.copy(vector(asset.position));
      group.add(gltf.scene);
    }
    if (!disposed) {
      host.dataset.glbs = String(model.assets.length);
      draw();
      host.dataset.triangles = String(renderer.info.render.triangles);
    }
  }
  function dispose() {
    disposed = true;
    observer.disconnect();
    controls.removeEventListener('change', draw);
    controls.dispose();
    disposeTree(scene);
    sun.shadow.map?.dispose();
    renderer.dispose();
    renderer.domElement.remove();
  }
  return { ready: loadModels(), setView, applyTime, dispose };
}
