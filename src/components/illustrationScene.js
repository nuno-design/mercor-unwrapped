import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { bindIllustrationMechanisms } from './illustrationMechanisms.js';
import { settle } from '../lib/anatomy/motion.js';

function disposeModel(root) {
  const geometries = new Set();
  const materials = new Set();
  root?.traverse(object => {
    if (!object.isMesh) return;
    geometries.add(object.geometry);
    (Array.isArray(object.material) ? object.material : [object.material]).forEach(material => materials.add(material));
  });
  geometries.forEach(geometry => geometry.dispose());
  materials.forEach(material => material.dispose());
}

export function createIllustrationScene(mount, { modelUrl, kind, onReady, onError, motion = true, reducedMotion = false, playEntrance = true, onEntrance = () => {}, interactionElement = mount, target = [0, 1.4, 0], framePadding = 0 }) {
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'low-power' });
  } catch { onError(); return () => {}; }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
  renderer.setClearColor(0xffffff, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.toneMappingExposure = 1;
  mount.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-2, 2, 2, -2, 0.1, 40);
  camera.position.set(target[0] + 6, target[1] + 6, target[2] + 6);
  camera.lookAt(...target);
  // The Blender models are Z-up, but their GLBs were exported as Y-up.
  // Put the interaction in the original Blender frame so rotating Z turns
  // around the upright axis rather than tipping the model sideways.
  const blenderFrame = new THREE.Group();
  blenderFrame.rotation.x = -Math.PI / 2;
  const group = new THREE.Group();
  const exportedFrame = new THREE.Group();
  exportedFrame.rotation.x = Math.PI / 2;
  group.add(exportedFrame);
  blenderFrame.add(group);
  scene.add(blenderFrame);

  let model = null;
  let frame = 0;
  let disposed = false;
  let lost = false;
  let visible = false;
  let phase = 0;
  let hovered = false;
  let hoverAmount = 0;
  let focused = false;
  let inspection = false;
  let clock = 0;
  let activatedAt = -100;
  let mechanisms = null;
  let touchUntil = -100;
  let entranceVisible = false;
  let entrancePending = playEntrance && motion && !reducedMotion;
  let entranceUntil = -100;
  const pointer = { x: 0, y: 0 };
  const steering = { x: { x: 0, v: 0 }, y: { x: 0, v: 0 } };
  const hover = { x: 0, v: 0 };
  let previous = 0;
  let renderedAt = 0;
  let firstRender = true;

  function onPointerMove(event) {
    if (!motion || reducedMotion || event.pointerType === 'touch') return;
    // Steering follows the viewport, independently of hovering the object.
    pointer.x = THREE.MathUtils.clamp(event.clientX / window.innerWidth * 2 - 1, -1, 1);
    pointer.y = THREE.MathUtils.clamp(event.clientY / window.innerHeight * 2 - 1, -1, 1);
    resume();
  }
  function onPointerEnter(event) {
    if (!motion || reducedMotion || event.pointerType === 'touch') return;
    hovered = true;
    if (hoverAmount < .02) activatedAt = clock;
    onPointerMove(event);
  }
  function clearInteraction() {
    hovered = false;
    pointer.x = pointer.y = 0;
  }
  function onLeave() {
    // Keep screen steering and the part cycle continuous while hover eases out.
    hovered = false;
    resume();
  }
  function onScreenLeave(event) {
    if (event.relatedTarget || event.pointerType === 'touch') return;
    clearInteraction();
    resume();
  }
  function onFocus() {
    if (!motion || !interactionElement.matches(':focus-visible')) return;
    focused = true; activatedAt = clock; resume();
  }
  function onBlur() { focused = false; inspection = false; touchUntil = -100; clearInteraction(); resume(); }
  function activate() {
    if (!motion) return;
    activatedAt = clock;
    if (reducedMotion) inspection = !inspection;
    resume();
  }
  function onPointerDown(event) {
    if (event.pointerType !== 'touch' || !motion) return;
    // Touch has no hover. Begin on contact rather than waiting for a click.
    touchUntil = clock + 1.8;
    activate();
  }
  function onPointerCancel() { touchUntil = -100; clearInteraction(); resume(); }
  function onKeyDown(event) {
    if (!motion || event.altKey || event.ctrlKey || event.metaKey) return;
    if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Enter', ' ', 'Escape', 'Home'].includes(event.key)) return;
    event.preventDefault(); event.stopPropagation();
    const step = event.shiftKey ? .5 : .25;
    if (event.key === 'ArrowLeft') pointer.x = Math.max(-1, pointer.x - step);
    if (event.key === 'ArrowRight') pointer.x = Math.min(1, pointer.x + step);
    if (event.key === 'ArrowUp') pointer.y = Math.max(-1, pointer.y - step);
    if (event.key === 'ArrowDown') pointer.y = Math.min(1, pointer.y + step);
    if (event.key === 'Escape' || event.key === 'Home') { clearInteraction(); focused = false; inspection = false; activatedAt = touchUntil = entranceUntil = -100; }
    else { focused = true; if (event.key === 'Enter' || event.key === ' ') activate(); }
    resume();
  }
  const listeners = { pointerenter: onPointerEnter, pointerleave: onLeave, pointerdown: onPointerDown, pointercancel: onPointerCancel, focus: onFocus, blur: onBlur, keydown: onKeyDown };
  for (const [event, handler] of Object.entries(listeners)) interactionElement.addEventListener(event, handler);
  window.addEventListener('pointermove', onPointerMove, { passive: true });
  window.addEventListener('pointerout', onScreenLeave);
  window.addEventListener('blur', onBlur);

  function render(time) {
    frame = 0;
    if (disposed || lost || !model || !visible || document.hidden) return;
    const calm = !motion || reducedMotion;
    // Wait for the canvas's first visible render, then play the same part
    // gesture as hover once. Preloading near the viewport must not consume it.
    if (entrancePending && entranceVisible && !firstRender) {
      entrancePending = false;
      activatedAt = clock;
      entranceUntil = clock + 1.8;
      entranceObserver.disconnect();
      onEntrance();
    }
    const engaged = reducedMotion ? inspection || pointer.x !== 0 || pointer.y !== 0 : hovered || focused || clock < touchUntil || clock < entranceUntil;
    // Respond on the next display frame while interacting; idle uses 30 fps.
    const steeringActive = Math.abs(steering.x.x - pointer.x) + Math.abs(steering.y.x - pointer.y)
      + Math.abs(steering.x.v) + Math.abs(steering.y.v) > .001;
    if (calm || engaged || hoverAmount > .001 || steeringActive || time - renderedAt >= 1000 / 30) {
      const delta = previous ? Math.min((time - previous) / 1000, 1 / 20) : 0;
      previous = time;
      renderedAt = time;
      // Eight seconds at rest, about 6.4 seconds on hover. Keep the phase
      // continuous so entering or leaving never snaps the rotation.
      // Critically damped motion keeps velocity continuous on entry, exit and
      // direction changes; hover unfolds over roughly half a second.
      settle(hover, +engaged, delta, engaged ? .14 : .18, calm);
      settle(steering.x, pointer.x, delta, .11, calm);
      settle(steering.y, pointer.y, delta, .11, calm);
      hoverAmount = hover.x;
      if (!calm) { clock += delta; phase = (phase + delta * Math.PI / 4 * (1 + hoverAmount * .25)) % (Math.PI * 2); }
      // Screen left = negative Blender Z turn; screen right = positive.
      // A nine-degree swivel is visible while keeping the isometric pose.
      const rotationZ = motion ? steering.x.x * Math.PI / 20 : 0;
      group.rotation.set(0, 0, rotationZ);
      const age = clock - activatedAt;
      const hoverAge = activatedAt >= 0 ? age % 3.6 : -1;
      mechanisms?.update({ engagement: motion ? Math.max(hoverAmount, calm ? 0 : .12 * (1 - Math.cos(phase))) : 0, activity: hoverAmount, engaged, delta, x: steering.x.x, y: steering.y.x, age: hoverAge, calm });
      renderer.render(scene, camera);
      if (firstRender) { firstRender = false; onReady(); }
    }
    if (!calm) frame = requestAnimationFrame(render);
  }
  function resume() {
    // Pointer events must not reset the running clock: that used to make dt
    // zero during continuous movement and stall both the parts and rotation.
    if (!frame && visible && !document.hidden && model && !disposed && !lost) {
      previous = 0;
      frame = requestAnimationFrame(render);
    }
  }
  function pause() {
    cancelAnimationFrame(frame);
    frame = 0;
    previous = 0;
    clearInteraction();
  }
  function resize() {
    // Size the render target before CSS perspective so scrolling cannot distort
    // the camera aspect ratio or leave an off-screen canvas at a tiny resolution.
    const width = mount.clientWidth;
    const height = mount.clientHeight;
    if (!width || !height || disposed || lost) return;
    renderer.setSize(width, height, false);
    const aspect = width / height;
    const viewHeight = 5.2 * Math.sqrt(2 / 3) * Math.max(1, 1 / aspect) * (1 + framePadding * 2);
    camera.left = -viewHeight * aspect / 2;
    camera.right = viewHeight * aspect / 2;
    camera.top = viewHeight / 2;
    camera.bottom = -viewHeight / 2;
    camera.updateProjectionMatrix();
    resume();
  }
  const resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(mount);
  const visibilityObserver = new IntersectionObserver(entries => {
    visible = entries[entries.length - 1].isIntersecting;
    if (visible) resume(); else pause();
  });
  visibilityObserver.observe(mount);
  // Observe the actual illustration, not its larger canvas or whole section:
  // stacked mobile layouts should animate only when the artwork is in view.
  const entranceObserver = new IntersectionObserver(entries => {
    const entry = entries[entries.length - 1];
    entranceVisible = entry.isIntersecting && entry.intersectionRatio >= .35;
    if (entranceVisible) resume();
  }, { threshold: .35, rootMargin: '0px 0px -8% 0px' });
  if (entrancePending) entranceObserver.observe(interactionElement);
  const onVisibility = () => { if (document.hidden) pause(); else resume(); };
  document.addEventListener('visibilitychange', onVisibility);
  function onContextLost(event) {
    event.preventDefault();
    lost = true;
    pause();
    onError();
  }
  renderer.domElement.addEventListener('webglcontextlost', onContextLost);

  new GLTFLoader().loadAsync(modelUrl).then(gltf => {
    if (disposed || lost) { disposeModel(gltf.scene); return; }
    model = gltf.scene;
    if (kind) mechanisms = bindIllustrationMechanisms(model, kind);
    exportedFrame.add(model);
    resize();
    resume();
  }).catch(() => { if (!disposed) onError(); });

  return () => {
    disposed = true;
    pause();
    resizeObserver.disconnect();
    visibilityObserver.disconnect();
    entranceObserver.disconnect();
    document.removeEventListener('visibilitychange', onVisibility);
    for (const [event, handler] of Object.entries(listeners)) interactionElement.removeEventListener(event, handler);
    window.removeEventListener('pointermove', onPointerMove);
    window.removeEventListener('pointerout', onScreenLeave);
    window.removeEventListener('blur', onBlur);
    renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
    disposeModel(model);
    renderer.dispose();
    renderer.domElement.remove();
  };
}
