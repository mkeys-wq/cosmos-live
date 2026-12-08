// COSMOS · globo 3D do Planeta Agora (three.js, carregado só quando é pedido).
// A textura é uma imagem global equirretangular pedida ao WMS do NASA GIBS para a data escolhida,
// com a camada de fundo e, opcionalmente, uma camada de dados sobreposta (composição feita pelo GIBS).
import * as THREE from 'three';
import { OrbitControls } from '../vendor/three-0.170.0/OrbitControls.js';

export function createGlobe(container, { onError } = {}) {
  const W = () => container.clientWidth, H = () => container.clientHeight;
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(W(), H());
  renderer.domElement.setAttribute('role', 'img');
  renderer.domElement.setAttribute('aria-label', 'Globo da Terra com imagens de satélite. Arrasta para rodar, usa a roda ou os botões para aproximar.');
  renderer.domElement.tabIndex = 0;
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(35, W() / H(), 0.1, 100);
  // Começar virado para Portugal: longitude -8°, latitude 39°.
  const lat0 = 39 * Math.PI / 180, lon0 = -8 * Math.PI / 180, R = 3.4;
  camera.position.set(R * Math.cos(lat0) * Math.sin(lon0), R * Math.sin(lat0), R * Math.cos(lat0) * Math.cos(lon0));

  const geo = new THREE.SphereGeometry(1, 128, 64);
  const mat = new THREE.MeshBasicMaterial({ color: 0x223044 });
  const earth = new THREE.Mesh(geo, mat);
  // A textura equirretangular começa em -180°; a esfera do three.js põe u=0 em -90° de rotação: compensar.
  earth.rotation.y = -Math.PI / 2;
  scene.add(earth);
  // halo atmosférico discreto
  const halo = new THREE.Mesh(new THREE.SphereGeometry(1.03, 64, 32), new THREE.MeshBasicMaterial({ color: 0x7bb4e3, transparent: true, opacity: 0.08, side: THREE.BackSide }));
  scene.add(halo);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true; controls.dampingFactor = 0.08;
  controls.enablePan = false; controls.minDistance = 1.4; controls.maxDistance = 6;
  controls.rotateSpeed = 0.5; controls.zoomSpeed = 0.6;
  controls.listenToKeyEvents(renderer.domElement); // setas do teclado rodam o globo

  const loader = new THREE.TextureLoader(); loader.setCrossOrigin('anonymous');
  const cache = new Map();
  function load(url) {
    if (cache.has(url)) return cache.get(url);
    const p = new Promise((ok, fail) => loader.load(url, t => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; ok(t); }, undefined, fail));
    cache.set(url, p);
    p.catch(() => cache.delete(url));
    return p;
  }
  async function show(url) {
    try {
      const t = await load(url);
      mat.map = t; mat.color.set(0xffffff); mat.needsUpdate = true;
      return true;
    } catch (e) { onError?.(e); return false; }
  }

  let raf = 0, alive = true;
  const loop = () => { if (!alive) return; controls.update(); renderer.render(scene, camera); raf = requestAnimationFrame(loop); };
  loop();
  const ro = new ResizeObserver(() => { camera.aspect = W() / H(); camera.updateProjectionMatrix(); renderer.setSize(W(), H()); });
  ro.observe(container);

  return {
    show, preload: load,
    zoom(f) { const d = camera.position.length(); camera.position.setLength(Math.min(6, Math.max(1.4, d * f))); return R / camera.position.length(); },
    level() { return R / camera.position.length(); },
    dispose() { alive = false; cancelAnimationFrame(raf); ro.disconnect(); controls.dispose(); renderer.dispose(); container.innerHTML = ''; },
  };
}
