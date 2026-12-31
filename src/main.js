import * as THREE from 'three';
import './style.css';
import {
  createTulipPetalTextures,
  createTulipLeafTexture,
  createBarkTextures,
  createLeafClusterTexture,
  createBlossomTexture,
  createFruitTexture,
  createSquirrelFurTexture,
  createButterflyWingTextures,
  createVintageMetalTextures,
  createLetterboxPlaqueTexture,
  createEnvelopeTexture,
  createGlowTexture,
  createDriftingPetalTexture,
  createGroundTexture,
} from './textures.js';
import { getTerrainHeight } from './terrain.js';
import { createSkyAndIntro, SUN_DIR } from './skyIntro.js';
import { createTulipField } from './tulipField.js';
import { createGiantTreeAndClearing } from './giantTree.js';
import { createVintageLetterbox } from './letterbox.js';
import { createHummingbirds } from './hummingbirds.js';
import { createButterflies } from './butterflies.js';
import { createAmbientAudio } from './audio.js';
import { createUnifiedControls } from './controls.js';
import { loadLetters, saveLetters, buildShareUrl } from './letters.js';
import { createGraphicsFX } from './graphics.js';

// Detect touch / mobile devices for adaptive WebGL density & joystick UI
const isMobile =
  window.matchMedia('(hover: none) and (pointer: coarse)').matches ||
  Math.min(window.innerWidth, window.innerHeight) < 700;

// DOM references
const container = document.getElementById('scene-container');
const loadingOverlay = document.getElementById('loading-overlay');
const introControls = document.getElementById('intro-controls');
const btnSkipIntro = document.getElementById('btn-skip-intro');
const hudToolbar = document.getElementById('hud-toolbar');
const btnSound = document.getElementById('btn-sound');
const iconSoundOff = document.getElementById('icon-sound-off');
const iconSoundOn = document.getElementById('icon-sound-on');
const btnReplaySky = document.getElementById('btn-replay-sky');
const btnSummonBirds = document.getElementById('btn-summon-birds');
const btnEditLetters = document.getElementById('btn-edit-letters');
const contextHint = document.getElementById('context-hint');
const guideToast = document.getElementById('guide-toast');
const moveHint = document.getElementById('move-hint');
const joystickZone = document.getElementById('joystick-zone');
const joystickBase = document.getElementById('joystick-base');
const joystickKnob = document.getElementById('joystick-knob');

// Letter Reading Modal
const letterModal = document.getElementById('letter-modal');
const btnCloseLetter = document.getElementById('btn-close-letter');
const btnDoneLetter = document.getElementById('btn-done-letter');
const letterBadge = document.getElementById('letter-badge');
const letterTitle = document.getElementById('letter-title');
const letterBody = document.getElementById('letter-body');
const letterSignoff = document.getElementById('letter-signoff');
const letterNav = document.getElementById('letter-nav');
const btnPrevLetter = document.getElementById('btn-prev-letter');
const btnNextLetter = document.getElementById('btn-next-letter');
const letterCounter = document.getElementById('letter-counter');

// Letter Editor Modal
const editorModal = document.getElementById('editor-modal');
const btnCloseEditor = document.getElementById('btn-close-editor');
const editorTabs = Array.from(document.querySelectorAll('.editor-tab'));
const editTitle = document.getElementById('edit-letter-title');
const editBody = document.getElementById('edit-letter-body');
const editSignoff = document.getElementById('edit-letter-signoff');
const btnSaveLetter = document.getElementById('btn-save-letter');
const btnCopyShare = document.getElementById('btn-copy-share');
const editorToast = document.getElementById('editor-toast');

// App state
let lettersData = loadLetters();
let activeLetterSource = null; // 'letterbox' | 'hummingbird'
let activeBirdIndex = 0;
let isEditorOpen = false;
let currentEditTarget = 'letterbox';
let hintTimeout = null;

// Renderer setup
const renderer = new THREE.WebGLRenderer({
  antialias: true,
  powerPreference: 'high-performance',
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2.0));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;
container.appendChild(renderer.domElement);

// Scene & Camera
const scene = new THREE.Scene();
scene.background = new THREE.Color('#231d36');
scene.fog = new THREE.FogExp2('#2c1e38', 0.0024);

function computeFov(aspect) {
  if (aspect < 0.72) return 72; // Tall portrait phones see giant tree + all 6 birds gracefully
  if (aspect < 1.0) return 66;
  return 56;
}

const initialAspect = window.innerWidth / window.innerHeight;
const camera = new THREE.PerspectiveCamera(computeFov(initialAspect), initialAspect, 0.12, 1200);

// Balanced Sunset-vs-Twilight Lighting
const hemiLight = new THREE.HemisphereLight('#9a7290', '#1c2c18', 0.45);
scene.add(hemiLight);

const sunsetLight = new THREE.DirectionalLight('#e8743c', 0.85);
sunsetLight.position.copy(SUN_DIR).multiplyScalar(80);
scene.add(sunsetLight);

const nightRimLight = new THREE.DirectionalLight('#7d98e0', 0.68);
nightRimLight.position.set(22, 34, 64);
scene.add(nightRimLight);

// Soft warm fill around the giant tree clearing under the canopy
const clearingGlow = new THREE.PointLight('#ffd096', 2.8, 26, 1.4);
clearingGlow.position.set(1.5, 4.2, 6.2);
scene.add(clearingGlow);

// Generate High-Resolution Procedural PBR Textures
const textures = {
  tulipPetal: createTulipPetalTextures(),
  tulipLeaf: createTulipLeafTexture(),
  bark: createBarkTextures(),
  leafCluster: createLeafClusterTexture(),
  blossom: createBlossomTexture(),
  fruit: createFruitTexture(),
  squirrelFur: createSquirrelFurTexture(),
  butterflyWings: createButterflyWingTextures(),
  vintageMetal: createVintageMetalTextures(),
  letterboxPlaque: createLetterboxPlaqueTexture(),
  envelope: createEnvelopeTexture(),
  glow: createGlowTexture(),
  driftingPetal: createDriftingPetalTexture(),
  ground: createGroundTexture(),
};

// Audio
const audio = createAmbientAudio();

// Build the Living 3D World!
const skyIntro = createSkyAndIntro(scene, textures.glow, isMobile);
const tulipField = createTulipField(scene, textures, isMobile);
const treeSystem = createGiantTreeAndClearing(scene, textures, isMobile);
const letterbox = createVintageLetterbox(scene, textures);
const hummingbirds = createHummingbirds(scene, textures);
const butterflies = createButterflies(scene, textures, isMobile);

// Graphics upgrade: bloom/colour grading, shadows, softbox key light,
// volumetric shafts, reflective pond, pollen particles.
const graphicsFX = createGraphicsFX(scene, renderer, camera, textures, isMobile, {
  sunsetLight,
  treeSystem,
  letterbox,
});

// UI helpers
function showContextHint(text) {
  if (!text) {
    contextHint.classList.add('hidden');
    return;
  }
  contextHint.textContent = text;
  contextHint.classList.remove('hidden');
}

// Gentle guide notifications: only if the visitor notices nothing for a while
let letterboxOpened = false;
let hummingbirdOpened = false;
let guideTimersStarted = false;
function showGuideToast(text, ms = 3500) {
  guideToast.textContent = text;
  guideToast.classList.remove('hidden');
  requestAnimationFrame(() => guideToast.classList.add('show'));
  setTimeout(() => {
    guideToast.classList.remove('show');
    setTimeout(() => guideToast.classList.add('hidden'), 750);
  }, ms);
}
function startGuideTimers() {
  if (guideTimersStarted) return;
  guideTimersStarted = true;
  setTimeout(() => {
    if (!letterboxOpened && !isLetterModalOpen()) showGuideToast('Check the mailbox ✉', 4000);
  }, 40000);
  setTimeout(() => {
    if (!hummingbirdOpened && !isLetterModalOpen()) showGuideToast('Watch your back in the sky 🕊', 3000);
  }, 90000);
}

function isLetterModalOpen() {
  return !letterModal.classList.contains('hidden');
}

function renderActiveLetter() {
  if (activeLetterSource === 'letterbox') {
    const l = lettersData.letterbox;
    letterBadge.textContent = l.badge || 'From the Old Letterbox';
    letterTitle.textContent = l.title;
    letterBody.textContent = l.body;
    letterSignoff.textContent = l.signoff;
    letterNav.classList.add('hidden');
  } else if (activeLetterSource === 'hummingbird') {
    const l = lettersData.hummingbirds[activeBirdIndex];
    letterBadge.textContent = l.badge || `Hummingbird Note · ${activeBirdIndex + 1}`;
    letterTitle.textContent = l.title;
    letterBody.textContent = l.body;
    letterSignoff.textContent = l.signoff;
    letterCounter.textContent = `${activeBirdIndex + 1} / ${lettersData.hummingbirds.length}`;
    letterNav.classList.remove('hidden');
  }
}

function openLetterboxModal() {
  letterboxOpened = true;
  activeLetterSource = 'letterbox';
  letterbox.setOpen(true);
  renderActiveLetter();
  letterModal.classList.remove('hidden');
  showContextHint('');
  audio.playPaperRustle();
}

function openHummingbirdModal(idx) {
  hummingbirdOpened = true;
  activeLetterSource = 'hummingbird';
  activeBirdIndex = idx;
  renderActiveLetter();
  letterModal.classList.remove('hidden');
  showContextHint('');
  audio.playPaperRustle();
}

function closeLetterModal() {
  const prevSource = activeLetterSource;
  letterModal.classList.add('hidden');
  activeLetterSource = null;
  if (prevSource === 'letterbox') {
    letterbox.setOpen(false);
  } else if (prevSource === 'hummingbird') {
    // Prompt requirement: After reading & closing the letter, the hummingbirds fly away!
    hummingbirds.dismiss(camera);
  }
}

function showHudAfterIntro() {
  introControls.classList.add('hidden');
  hudToolbar.classList.remove('hidden');
  moveHint.classList.remove('hidden');
  if (isMobile) {
    joystickZone.classList.remove('hidden');
  }
  startGuideTimers();
  clearTimeout(hintTimeout);
  hintTimeout = setTimeout(() => {
    moveHint.classList.add('hidden');
  }, 8500);
}

// Unified Desktop & Mobile Controls
const controls = createUnifiedControls({
  domElement: renderer.domElement,
  camera,
  joystickZone,
  joystickBase,
  joystickKnob,
  isBlocked: () => skyIntro.isIntroActive || isLetterModalOpen() || isEditorOpen,
  getInteractables: () => [letterbox.hitMesh, ...hummingbirds.hitMeshes],
  onFirstMove: () => {
    moveHint.classList.add('hidden');
  },
  onHover: (hit) => {
    if (!hit) {
      showContextHint('');
      return;
    }
    if (hit.userData.interactType === 'letterbox') {
      showContextHint('Click to open the old letterbox');
    } else if (hit.userData.interactType === 'hummingbird') {
      showContextHint('Tap to read hummingbird letter');
    }
  },
  onInteract: (hit) => {
    if (hit.userData.interactType === 'letterbox') {
      openLetterboxModal();
    } else if (hit.userData.interactType === 'hummingbird') {
      openHummingbirdModal(hit.userData.index);
    }
  },
});

// Wire toolbar & modal events
btnSkipIntro.addEventListener('click', () => {
  skyIntro.skipIntro();
  controls.setPose(new THREE.Vector3(4.8, getTerrainHeight(4.8, 10.6), 10.6), 0.36, 0.11);
  showHudAfterIntro();
});

btnSound.addEventListener('click', () => {
  const on = audio.toggle();
  iconSoundOn.classList.toggle('hidden', !on);
  iconSoundOff.classList.toggle('hidden', on);
});

btnReplaySky.addEventListener('click', () => {
  closeLetterModal();
  hummingbirds.dismiss(camera);
  hudToolbar.classList.add('hidden');
  joystickZone.classList.add('hidden');
  moveHint.classList.add('hidden');
  introControls.classList.remove('hidden');
  controls.setPose(new THREE.Vector3(4.8, getTerrainHeight(4.8, 10.6), 10.6), -0.14, 0.51);
  skyIntro.startIntro();
});

btnSummonBirds.addEventListener('click', () => {
  if (skyIntro.isIntroActive || isLetterModalOpen() || isEditorOpen) return;
  hummingbirds.summon(camera, audio);
});

btnCloseLetter.addEventListener('click', closeLetterModal);
btnDoneLetter.addEventListener('click', closeLetterModal);
letterModal.addEventListener('click', (e) => {
  if (e.target === letterModal) closeLetterModal();
});

btnPrevLetter.addEventListener('click', () => {
  activeBirdIndex = (activeBirdIndex - 1 + lettersData.hummingbirds.length) % lettersData.hummingbirds.length;
  renderActiveLetter();
  audio.playPaperRustle();
});

btnNextLetter.addEventListener('click', () => {
  activeBirdIndex = (activeBirdIndex + 1) % lettersData.hummingbirds.length;
  renderActiveLetter();
  audio.playPaperRustle();
});

// Letter Editor Modal Logic
function populateEditorFields(target) {
  currentEditTarget = target;
  const item = target === 'letterbox' ? lettersData.letterbox : lettersData.hummingbirds[Number(target)];
  editTitle.value = item.title || '';
  editBody.value = item.body || '';
  editSignoff.value = item.signoff || '';
  editorTabs.forEach((tab) => {
    tab.classList.toggle('active', tab.dataset.target === target);
  });
}

function showEditorToast(msg) {
  editorToast.textContent = msg;
  editorToast.classList.remove('hidden');
  setTimeout(() => editorToast.classList.add('hidden'), 3200);
}

function commitCurrentEditorField() {
  const item =
    currentEditTarget === 'letterbox'
      ? lettersData.letterbox
      : lettersData.hummingbirds[Number(currentEditTarget)];
  item.title = editTitle.value;
  item.body = editBody.value;
  item.signoff = editSignoff.value;
}

btnEditLetters.addEventListener('click', () => {
  isEditorOpen = true;
  populateEditorFields(currentEditTarget);
  editorModal.classList.remove('hidden');
});

btnCloseEditor.addEventListener('click', () => {
  commitCurrentEditorField();
  saveLetters(lettersData);
  isEditorOpen = false;
  editorModal.classList.add('hidden');
});

editorModal.addEventListener('click', (e) => {
  if (e.target === editorModal) {
    commitCurrentEditorField();
    saveLetters(lettersData);
    isEditorOpen = false;
    editorModal.classList.add('hidden');
  }
});

editorTabs.forEach((tab) => {
  tab.addEventListener('click', () => {
    commitCurrentEditorField();
    populateEditorFields(tab.dataset.target);
  });
});

btnSaveLetter.addEventListener('click', () => {
  commitCurrentEditorField();
  saveLetters(lettersData);
  showEditorToast('Saved! Your letters are ready inside the garden.');
});

btnCopyShare.addEventListener('click', async () => {
  commitCurrentEditorField();
  saveLetters(lettersData);
  const shareUrl = buildShareUrl(lettersData);
  try {
    await navigator.clipboard.writeText(shareUrl);
    showEditorToast('Link copied with your custom letters!');
  } catch {
    showEditorToast('Saved! Copy the browser URL to share.');
    window.history.replaceState(null, '', shareUrl);
  }
});

// Handle Window Resize & Phone Orientation Changes
window.addEventListener('resize', () => {
  const w = window.innerWidth;
  const h = window.innerHeight;
  const aspect = w / h;
  camera.fov = computeFov(aspect);
  camera.aspect = aspect;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h);
  graphicsFX.resize(w, h);
});

// Keyboard Escape closes open modals cleanly
window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    if (isEditorOpen) {
      isEditorOpen = false;
      editorModal.classList.add('hidden');
    } else if (isLetterModalOpen()) {
      closeLetterModal();
    }
  }
});

// Main Render Loop
let lastTimeMs = performance.now();
let elapsed = 0;
let firstFrameDrawn = false;

function animate(nowMs = performance.now()) {
  requestAnimationFrame(animate);
  const dt = Math.min(Math.max(0.001, (nowMs - lastTimeMs) * 0.001), 0.05);
  lastTimeMs = nowMs;
  elapsed += dt;

  // Sky dome & intro camera choreography
  const introPose = skyIntro.update(dt, elapsed, controls.playerPos, audio, () => {
    showHudAfterIntro();
  });

  if (introPose) {
    controls.setPose(controls.playerPos, introPose.yaw, introPose.pitch);
    controls.applyCamera();
  } else {
    controls.update(dt);
  }

  // Update living world systems
  tulipField.update(elapsed, controls.playerPos);
  treeSystem.update(elapsed);
  letterbox.update(dt, elapsed);
  butterflies.update(dt, elapsed, controls.playerPos);
  hummingbirds.update(dt, elapsed, camera, {
    isIntroActive: skyIntro.isIntroActive,
    isModalOpen: isLetterModalOpen() || isEditorOpen,
    isMoving: controls.isMoving,
    audio,
  });

  graphicsFX.update(dt, elapsed);
  graphicsFX.render();

  // Gracefully lift the loading curtain after first crisp frame renders
  if (!firstFrameDrawn) {
    firstFrameDrawn = true;
    introControls.classList.remove('hidden');
    loadingOverlay.style.opacity = '0';
    loadingOverlay.style.visibility = 'hidden';
  }
}

// Expose read-only debug hooks for smooth visual verification
window.__TULIP_WORLD__ = {
  skipIntro: () => {
    skyIntro.skipIntro();
    controls.setPose(new THREE.Vector3(4.8, getTerrainHeight(4.8, 10.6), 10.6), 0.36, 0.11);
    controls.applyCamera();
    showHudAfterIntro();
  },
  jumpIntroTo: (targetSec) => {
    skyIntro.startIntro();
    // Advance intro cleanly by simulating smooth steps
    let rem = targetSec;
    while (rem > 0) {
      const step = Math.min(0.05, rem);
      const pose = skyIntro.update(step, elapsed, controls.playerPos, null, () => showHudAfterIntro());
      if (pose) {
        controls.setPose(controls.playerPos, pose.yaw, pose.pitch);
        controls.applyCamera();
      }
      rem -= step;
    }
  },
  lookAt: (x, y, z, yaw, pitch) => {
    skyIntro.skipIntro();
    controls.setPose(new THREE.Vector3(x, y, z), yaw, pitch);
    controls.applyCamera();
    showHudAfterIntro();
  },
  summonBirds: () => hummingbirds.summon(camera, audio),
  openLetterbox: () => openLetterboxModal(),
  openBirdLetter: (i = 0) => openHummingbirdModal(i),
  closeLetter: () => closeLetterModal(),
  getState: () => ({
    introActive: skyIntro.isIntroActive,
    birdState: hummingbirds.state,
    playerPos: controls.playerPos.toArray(),
    yaw: controls.getYaw(),
    pitch: controls.getPitch(),
  }),
};

animate();
