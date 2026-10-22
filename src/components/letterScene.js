import * as THREE from 'three';
import { toCanvas } from 'html-to-image';
import paperGrainUrl from '../../assets/site-grain.svg';
import { subscribeScrollFrame } from '../animation/scrollFrame';

const clamp = value => Math.min(1, Math.max(0, value));
const ease = value => { const t = clamp(value); return t * t * (3 - 2 * t); };

// Three connected panels, with the bottom carried by the middle hinge.
// Coordinates and bend are computed in sheet-height units so resizing is stable.
export function foldedPoint(x, y, panel, progress) {
  const first = ease(progress / 0.57);
  const second = ease((progress - 0.43) / 0.57);
  const a = (1 - first) * Math.PI;
  const b = (1 - second) * Math.PI;
  const hinge = 1 / 6;
  const depth = 0.004 * (1 - progress) * Math.tanh(8 * Math.cos(a));
  if (panel === 0) return [x, y, 0];
  if (panel === 1) {
    const length = hinge - y;
    const bow = 0.035 * Math.sin(Math.PI * first) * Math.sin(length * 3 * Math.PI);
    return [x, hinge - length * Math.cos(a), length * Math.sin(a) - depth + bow];
  }
  const length = -hinge - y;
  const bow = 0.035 * (Math.sin(Math.PI * first) + Math.sin(Math.PI * second)) * Math.sin(length * 3 * Math.PI);
  return [x, hinge - Math.cos(a) / 3 - length * Math.cos(a + b),
    Math.sin(a) / 3 + length * Math.sin(a + b) + depth + bow];
}

export function createLetterScene(host, letter, mount, onFoldMotion) {
  const cover = host.closest('.report-cover');
  const heading = cover?.querySelector('.hero-content');
  const resetParallax = () => {
    cover?.classList.remove('cover-parallax');
    cover?.style.removeProperty('--cover-scroll-height');
    heading?.style.removeProperty('transform');
    heading?.style.removeProperty('opacity');
    host.style.removeProperty('transform');
    delete host.dataset.scrollPhase;
  };
  const showLetter = () => {
    host.classList.remove('fold-pending', 'fold-ready', 'fold-open');
    resetParallax();
  };
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'low-power' });
  } catch { showLetter(); return () => {}; }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setClearColor(0, 0);
  mount.appendChild(renderer.domElement);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 20);
  camera.position.z = 0.8 / Math.tan(18 * Math.PI / 180);
  const group = new THREE.Group();
  scene.add(group);
  const panels = [];
  let texture = null;
  let needsRender = true;
  let layoutDirty = true;
  let previousScroll = NaN;
  let inView = true;
  let resizeTimer = 0;
  let snapshotId = 0;
  let disposed = false;
  let rendererLost = false;
  let lastTime = 0;
  let target = 0;
  let progress = 0;
  let initialized = false;
  let layout = null;

  function measureLayout(height) {
    if (!cover || !heading) return;
    const viewport = window.innerHeight;
    const readingTop = Math.max(88, Math.min(viewport * 0.22, (viewport - height) / 2));
    const startTop = Math.min(
      viewport - height / 3 * 0.45,
      Math.max(heading.offsetTop + heading.offsetHeight + 56, viewport * 0.8),
    );
    const travel = Math.min(500, Math.max(280, viewport * 0.5));
    const opening = Math.min(460, Math.max(320, viewport * 0.55));
    // Short viewports can pan down the open letter before the cover exits.
    const readingPan = Math.max(0, readingTop + height + 40 - viewport);
    const reading = Math.max(180, viewport * 0.28) + readingPan;
    layout = {
      startTop, readingTop, travel, opening, reading, readingPan,
      baseTop: host.offsetTop, letterHeight: height, viewport,
      coverTop: cover.getBoundingClientRect().top + window.scrollY,
      titleLift: Math.min(100, viewport * 0.12),
      pinEnd: travel + opening + reading,
    };
    cover.style.setProperty('--cover-scroll-height', `${layout.pinEnd + viewport}px`);
    cover.classList.add('cover-parallax');
    layoutDirty = true;
  }

  const paperGrain = new THREE.TextureLoader().load(paperGrainUrl, () => {
    if (!disposed && !rendererLost) requestDraw();
  });
  paperGrain.colorSpace = THREE.NoColorSpace;
  paperGrain.wrapS = paperGrain.wrapT = THREE.RepeatWrapping;

  const material = new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    // The snapshot already contains the paper grain and crease marks.
    // Pass its sRGB pixels through unchanged when the sheet is flat.
    toneMapped: false,
    uniforms: {
      map: { value: null },
      paperMap: { value: paperGrain },
      paperRepeat: { value: new THREE.Vector2(1, 1) },
    },
    vertexShader: `
      varying vec2 paperUV;
      void main() {
        paperUV = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      uniform sampler2D map;
      uniform sampler2D paperMap;
      uniform vec2 paperRepeat;
      varying vec2 paperUV;
      void main() {
        vec4 ink = texture2D(map, paperUV);
        vec4 grain = texture2D(paperMap, paperUV * paperRepeat);
        vec3 paper = mix(vec3(1.0), grain.rgb, grain.a);
        // Use the same paper stock on the blank reverse, without the letter text.
        vec3 color = gl_FrontFacing ? ink.rgb : paper;
        gl_FragColor = vec4(color, 1.0);
      }`,
  });

  function draw(time) {
    if (disposed || rendererLost || !texture) return;
    needsRender = false;
    const dt = lastTime ? Math.min((time - lastTime) / 1000, 0.06) : 1 / 60;
    lastTime = time;
    const previousProgress = progress;
    progress += (target - progress) * (1 - Math.exp(-14 * dt));
    if (Math.abs(target - progress) < 0.0002) progress = target;
    // Short recorded paper gestures at each rendered hinge midpoint, in both
    // directions. Scroll speed no longer turns into a continuous noise loop.
    onFoldMotion?.(previousProgress, progress);
    panels.forEach(({ geometry, rest, panel }) => {
      const positions = geometry.attributes.position;
      for (let i = 0; i < positions.count; i++) {
        positions.setXYZ(i, ...foldedPoint(rest[i * 2], rest[i * 2 + 1], panel, progress));
      }
      positions.needsUpdate = true;
    });
    group.rotation.set(-0.025 * (1 - progress), 0, 0.012 * (1 - progress));
    renderer.render(scene, camera);
    host.classList.remove('fold-pending');
    host.classList.add('fold-ready');
    // Only hand off after the geometry is exactly coincident with the DOM sheet.
    host.classList.toggle('fold-open', progress === 1);
    const displayedProgress = progress.toFixed(3);
    if (host.dataset.foldProgress !== displayedProgress) host.dataset.foldProgress = displayedProgress;
  }
  function requestDraw() { needsRender = true; }
  function updateScroll(scroll) {
    if (layout) {
      // Layout is measured only on resize. This path performs no layout reads,
      // so changing transforms cannot force a synchronous reflow while scrolling.
      const { viewport } = layout;
      const elapsed = Math.max(0, scroll - layout.coverTop);
      const rise = ease(elapsed / layout.travel);
      const reading = clamp((elapsed - layout.travel - layout.opening) / layout.reading);
      const pin = Math.min(elapsed, layout.pinEnd);
      const letterY = pin + layout.startTop - layout.baseTop
        - (layout.startTop - layout.readingTop) * rise - layout.readingPan * reading;
      host.style.transform = `translate3d(0, ${letterY}px, 0)`;
      heading.style.transform = `translate3d(0, ${pin - layout.titleLift * rise}px, 0)`;
      // Let the title recede as the letter arrives, then clear the background
      // before reading. Using scroll progress also restores it on the way up.
      const titleFade = ease((elapsed - layout.travel * 0.15) / (layout.travel * 0.85 + layout.opening * 0.65));
      heading.style.opacity = String(1 - titleFade);
      target = clamp((elapsed - layout.travel) / layout.opening);
      const phase = elapsed < layout.travel ? 'travel'
        : elapsed < layout.travel + layout.opening ? 'opening'
          : elapsed < layout.pinEnd ? 'reading' : 'exit';
      if (host.dataset.scrollPhase !== phase) host.dataset.scrollPhase = phase;
      const top = layout.coverTop + layout.baseTop + letterY - scroll;
      inView = top + layout.letterHeight > -viewport * 0.3 && top < viewport * 1.3;
    } else {
      const viewport = window.innerHeight;
      const rect = host.getBoundingClientRect();
      const readingTop = Math.max(80, (viewport - rect.height) / 2);
      target = clamp((viewport * 0.82 - rect.top) / (viewport * 0.82 - readingTop));
    }
    if (!initialized) { progress = target; initialized = true; }
  }
  const unsubscribeFrame = subscribeScrollFrame((time, scroll) => {
    if (disposed || rendererLost) return;
    if (scroll !== previousScroll || layoutDirty) {
      updateScroll(scroll);
      previousScroll = scroll;
      layoutDirty = false;
    }
    if (!inView || document.hidden) { lastTime = 0; return; }
    if (needsRender || progress !== target) draw(time);
    else lastTime = 0;
  });
  async function resize() {
    const id = ++snapshotId;
    const { width, height } = letter.getBoundingClientRect();
    if (!width || !height || disposed || rendererLost) return;
    measureLayout(height);
    let captured;
    try {
      captured = await toCanvas(letter, {
        pixelRatio: Math.min(window.devicePixelRatio || 1, 2),
        width, height, skipFonts: false, backgroundColor: '#ffffff',
        // html-to-image rounds down font-size longhands by 0.1px. Copy the exact
        // font shorthand instead, including every descendant's size and leading.
        includeStyleProperties: ['font', ...Array.from(getComputedStyle(letter)).filter(property => property !== 'font-size')],
        style: { opacity: '1', transition: 'none', position: 'relative', top: '0', left: '0', margin: '0', boxShadow: 'none' },
      });
    } catch { if (!disposed && id === snapshotId) showLetter(); return; }
    if (disposed || rendererLost || id !== snapshotId) return;
    texture?.dispose();
    texture = new THREE.CanvasTexture(captured);
    texture.colorSpace = THREE.NoColorSpace;
    texture.minFilter = THREE.LinearFilter;
    texture.generateMipmaps = false;
    material.uniforms.map.value = texture;
    material.uniforms.paperRepeat.value.set(width / 300, height / 300);
    panels.splice(0).forEach(({ mesh, geometry }) => { group.remove(mesh); geometry.dispose(); });
    for (let panel = 0; panel < 3; panel++) {
      const geometry = new THREE.PlaneGeometry(width / height, 1 / 3, 2, 48);
      const positions = geometry.attributes.position;
      const uv = geometry.attributes.uv;
      const rest = [];
      for (let i = 0; i < positions.count; i++) {
        const y = positions.getY(i) + (1 - panel) / 3;
        rest.push(positions.getX(i), y);
        uv.setY(i, y + 0.5);
      }
      const mesh = new THREE.Mesh(geometry, material);
      mesh.frustumCulled = false;
      group.add(mesh);
      panels.push({ mesh, geometry, rest, panel });
    }
    renderer.setSize(width * 1.6, height * 1.6, false);
    // A longer lens keeps the swinging edge inside narrow mobile gutters.
    camera.fov = window.innerWidth <= 760 ? 24 : 36;
    camera.position.z = 0.8 / Math.tan(camera.fov * Math.PI / 360);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    layoutDirty = true;
    requestDraw();
  }
  const observer = new ResizeObserver(() => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(resize, 120);
  });
  observer.observe(letter);
  function onResize() {
    measureLayout(letter.getBoundingClientRect().height);
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(resize, 120);
  }
  // CSS hot updates can change the paper without changing its dimensions.
  // Refresh the texture too, otherwise scrolling would reveal the old styling.
  function onStyleUpdate({ updates }) {
    if (updates.some(update => update.type === 'css-update' || update.path.endsWith('.css'))) {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(resize, 0);
    }
  }
  import.meta.hot?.on('vite:afterUpdate', onStyleUpdate);
  window.addEventListener('resize', onResize, { passive: true });
  function contextLost(event) {
    event.preventDefault();
    rendererLost = true;
    showLetter();
    unsubscribeFrame();
  }
  renderer.domElement.addEventListener('webglcontextlost', contextLost);
  // Return cleanup immediately so unmounts cannot leave an async capture alive.
  resize();
  return () => {
    disposed = true;
    ++snapshotId;
    unsubscribeFrame();
    clearTimeout(resizeTimer);
    observer.disconnect();
    import.meta.hot?.off('vite:afterUpdate', onStyleUpdate);
    window.removeEventListener('resize', onResize);
    renderer.domElement.removeEventListener('webglcontextlost', contextLost);
    panels.forEach(({ geometry }) => geometry.dispose());
    material.dispose();
    paperGrain.dispose();
    texture?.dispose();
    renderer.dispose();
    renderer.domElement.remove();
    showLetter();
  };
}
