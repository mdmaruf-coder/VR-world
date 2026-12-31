import * as THREE from 'three';

function makeCanvas(width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

function finalizeTexture(canvas, { repeatX = 1, repeatY = 1, srgb = true, maxAnisotropy = 8 } = {}) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = repeatX > 1 ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  tex.wrapT = repeatY > 1 ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = maxAnisotropy;
  tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

// Deterministic pseudo-random helper for crisp reproducible textures
function createRng(seed = 1337) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

// 1. High-resolution Tulip Petal Texture (albedo multiplier + bump)
// Subtle silky longitudinal veins, cream-gold inner base, delicately feathered upper edge
export function createTulipPetalTextures() {
  const size = 512;
  const rng = createRng(101);
  const colCanvas = makeCanvas(size, size);
  const bumpCanvas = makeCanvas(size, size);
  const ctx = colCanvas.getContext('2d');
  const bCtx = bumpCanvas.getContext('2d');

  // Vertical gradient: slightly deeper warm base -> pure satin mid -> soft luminous tip
  const grad = ctx.createLinearGradient(0, size, 0, 0);
  grad.addColorStop(0.0, '#d8c49a');
  grad.addColorStop(0.18, '#efe6dc');
  grad.addColorStop(0.55, '#ffffff');
  grad.addColorStop(0.92, '#fff7f7');
  grad.addColorStop(1.0, '#ffffff');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);

  // Longitudinal silky veins converging toward base
  for (let i = 0; i < 64; i++) {
    const t = i / 63;
    const xBase = size * (0.28 + t * 0.44);
    const xTop = size * (t * 1.04 - 0.02);
    const xMid = (xBase + xTop) * 0.5 + (t - 0.5) * 44;

    ctx.beginPath();
    ctx.moveTo(xBase, size);
    ctx.quadraticCurveTo(xMid, size * 0.48, xTop, 0);
    ctx.strokeStyle = `rgba(185, 160, 155, ${0.08 + rng() * 0.1})`;
    ctx.lineWidth = 1.2 + rng() * 2.2;
    ctx.stroke();

    bCtx.beginPath();
    bCtx.moveTo(xBase, size);
    bCtx.quadraticCurveTo(xMid, size * 0.48, xTop, 0);
    bCtx.strokeStyle = i % 2 === 0 ? 'rgba(215,215,215,0.28)' : 'rgba(60,60,60,0.22)';
    bCtx.lineWidth = 1.6 + rng() * 2.5;
    bCtx.stroke();
  }

  // Velvet micro sheen
  for (let i = 0; i < 1800; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const a = 0.02 + rng() * 0.04;
    ctx.fillStyle = rng() > 0.5 ? `rgba(255,255,255,${a})` : `rgba(140,115,110,${a * 0.5})`;
    ctx.fillRect(x, y, 2, 6);
  }

  return {
    map: finalizeTexture(colCanvas, { srgb: true }),
    bumpMap: finalizeTexture(bumpCanvas, { srgb: false }),
  };
}

// 2. Tulip Leaf Texture (waxy sage-emerald with fine parallel striations)
export function createTulipLeafTexture() {
  const w = 256;
  const h = 512;
  const rng = createRng(202);
  const canvas = makeCanvas(w, h);
  const ctx = canvas.getContext('2d');

  const g = ctx.createLinearGradient(0, h, 0, 0);
  g.addColorStop(0.0, '#1e3522');
  g.addColorStop(0.35, '#2e5230');
  g.addColorStop(0.8, '#416f3c');
  g.addColorStop(1.0, '#5c874b');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);

  // Subtle pale waxy midrib
  const mid = ctx.createLinearGradient(w * 0.42, 0, w * 0.58, 0);
  mid.addColorStop(0, 'rgba(130, 175, 110, 0)');
  mid.addColorStop(0.5, 'rgba(155, 198, 128, 0.24)');
  mid.addColorStop(1, 'rgba(130, 175, 110, 0)');
  ctx.fillStyle = mid;
  ctx.fillRect(w * 0.42, 0, w * 0.16, h);

  // Fine parallel veins
  for (let i = 0; i < 42; i++) {
    const x = (i / 41) * w;
    ctx.strokeStyle = `rgba(190, 220, 165, ${0.06 + rng() * 0.08})`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x, h);
    ctx.lineTo(x + (rng() - 0.5) * 6, 0);
    ctx.stroke();
  }

  return finalizeTexture(canvas, { srgb: true });
}

// 3. Giant Tree Bark PBR Textures (1024x1024 albedo, bump, roughness)
export function createBarkTextures() {
  const size = 1024;
  const rng = createRng(303);
  const colC = makeCanvas(size, size);
  const bumpC = makeCanvas(size, size);
  const roughC = makeCanvas(size, size);
  const ctx = colC.getContext('2d');
  const bCtx = bumpC.getContext('2d');
  const rCtx = roughC.getContext('2d');

  // Deep ancient oak/banyan umber base
  ctx.fillStyle = '#3c2d23';
  ctx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#505050';
  bCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#d8d8d8';
  rCtx.fillRect(0, 0, size, size);

  // Interlocking rugged vertical bark ridges
  for (let i = 0; i < 190; i++) {
    const startX = rng() * size;
    const width = 8 + rng() * 24;
    const shade = rng();
    const r = Math.floor(66 + shade * 46);
    const g = Math.floor(49 + shade * 35);
    const b = Math.floor(36 + shade * 24);

    let y = -40;
    let x = startX;
    ctx.beginPath();
    bCtx.beginPath();
    ctx.moveTo(x, y);
    bCtx.moveTo(x, y);
    while (y < size + 40) {
      y += 45 + rng() * 45;
      x += (rng() - 0.5) * 26;
      ctx.lineTo(x, y);
      bCtx.lineTo(x, y);
    }

    ctx.strokeStyle = `rgb(${r},${g},${b})`;
    ctx.lineWidth = width;
    ctx.lineCap = 'round';
    ctx.stroke();

    // Dark fissure along edge
    ctx.strokeStyle = `rgba(22, 16, 12, ${0.42 + rng() * 0.25})`;
    ctx.lineWidth = 3 + rng() * 5;
    ctx.stroke();

    const bv = Math.floor(110 + shade * 130);
    bCtx.strokeStyle = `rgb(${bv},${bv},${bv})`;
    bCtx.lineWidth = width * 0.85;
    bCtx.lineCap = 'round';
    bCtx.stroke();
  }

  // Deep crevice scratches
  for (let i = 0; i < 550; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const len = 30 + rng() * 95;
    ctx.strokeStyle = `rgba(18, 12, 9, ${0.28 + rng() * 0.3})`;
    ctx.lineWidth = 1.5 + rng() * 3.5;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + (rng() - 0.5) * 14, y + len);
    ctx.stroke();

    bCtx.strokeStyle = 'rgba(18,18,18,0.55)';
    bCtx.lineWidth = 2 + rng() * 3;
    bCtx.beginPath();
    bCtx.moveTo(x, y);
    bCtx.lineTo(x + (rng() - 0.5) * 14, y + len);
    bCtx.stroke();
  }

  // Subtle living moss & lichen tufts in bark grooves
  for (let i = 0; i < 140; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const rad = 10 + rng() * 32;
    const mg = ctx.createRadialGradient(x, y, 2, x, y, rad);
    mg.addColorStop(0, `rgba(68, 92, 48, ${0.22 + rng() * 0.26})`);
    mg.addColorStop(1, 'rgba(68, 92, 48, 0)');
    ctx.fillStyle = mg;
    ctx.beginPath();
    ctx.arc(x, y, rad, 0, Math.PI * 2);
    ctx.fill();

    rCtx.fillStyle = 'rgba(240,240,240,0.4)';
    rCtx.beginPath();
    rCtx.arc(x, y, rad * 0.8, 0, Math.PI * 2);
    rCtx.fill();
  }

  return {
    map: finalizeTexture(colC, { repeatX: 2, repeatY: 3, srgb: true }),
    bumpMap: finalizeTexture(bumpC, { repeatX: 2, repeatY: 3, srgb: false }),
    roughnessMap: finalizeTexture(roughC, { repeatX: 2, repeatY: 3, srgb: false }),
  };
}

// 4. Giant Tree Canopy Leaf Cluster Cutout (512x512 alpha)
export function createLeafClusterTexture() {
  const size = 512;
  const rng = createRng(404);
  const canvas = makeCanvas(size, size);
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, size, size);

  // Soft interior dark foliage backdrop so clusters feel thick and lush without harsh gaps
  const bgGrad = ctx.createRadialGradient(size * 0.5, size * 0.5, 20, size * 0.5, size * 0.5, size * 0.36);
  bgGrad.addColorStop(0, 'rgba(34, 58, 28, 0.85)');
  bgGrad.addColorStop(0.65, 'rgba(42, 70, 32, 0.45)');
  bgGrad.addColorStop(1, 'rgba(42, 70, 32, 0.0)');
  ctx.fillStyle = bgGrad;
  ctx.beginPath();
  ctx.arc(size * 0.5, size * 0.5, size * 0.38, 0, Math.PI * 2);
  ctx.fill();

  // Paint 64 lush overlapping individual rounded leaves with midribs & sunlit tips
  for (let i = 0; i < 64; i++) {
    const angle = rng() * Math.PI * 2;
    const dist = Math.sqrt(rng()) * size * 0.32;
    const cx = size * 0.5 + Math.cos(angle) * dist;
    const cy = size * 0.5 + Math.sin(angle) * dist;
    const rot = Math.atan2(cy - size * 0.5, cx - size * 0.5) + (rng() - 0.5) * 0.9;
    const lw = 30 + rng() * 24;
    const lh = 52 + rng() * 32;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rot);

    const depth = i / 64;
    const g = ctx.createLinearGradient(0, -lh * 0.5, 0, lh * 0.5);
    const r0 = Math.floor(42 + depth * 56);
    const g0 = Math.floor(74 + depth * 66);
    const b0 = Math.floor(32 + depth * 20);
    g.addColorStop(0, `rgb(${r0 + 30}, ${g0 + 32}, ${b0 + 12})`);
    g.addColorStop(0.55, `rgb(${r0}, ${g0}, ${b0})`);
    g.addColorStop(1, `rgb(${Math.max(18, r0 - 16)}, ${Math.max(36, g0 - 18)}, ${Math.max(16, b0 - 10)})`);

    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(0, -lh * 0.5);
    ctx.bezierCurveTo(lw * 0.78, -lh * 0.25, lw * 0.8, lh * 0.34, 0, lh * 0.5);
    ctx.bezierCurveTo(-lw * 0.8, lh * 0.34, -lw * 0.78, -lh * 0.25, 0, -lh * 0.5);
    ctx.closePath();
    ctx.fill();

    // Soft central vein
    ctx.strokeStyle = `rgba(190, 222, 136, ${0.24 + depth * 0.22})`;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(0, lh * 0.4);
    ctx.lineTo(0, -lh * 0.34);
    ctx.stroke();

    ctx.restore();
  }

  return finalizeTexture(canvas, { srgb: true });
}

// 5. Delicate Pink-Cream Tree Blossom Cluster Cutout
export function createBlossomTexture() {
  const size = 256;
  const rng = createRng(505);
  const canvas = makeCanvas(size, size);
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, size, size);

  const flowers = [
    { x: 128, y: 128, r: 58 },
    { x: 68, y: 102, r: 42 },
    { x: 186, y: 108, r: 40 },
    { x: 102, y: 186, r: 36 },
    { x: 168, y: 176, r: 38 },
  ];

  flowers.forEach((f) => {
    for (let p = 0; p < 5; p++) {
      const a = (p / 5) * Math.PI * 2 + rng() * 0.3;
      ctx.save();
      ctx.translate(f.x + Math.cos(a) * f.r * 0.48, f.y + Math.sin(a) * f.r * 0.48);
      ctx.rotate(a);
      const pg = ctx.createRadialGradient(0, 0, 2, 0, 0, f.r * 0.55);
      pg.addColorStop(0, '#fff7f8');
      pg.addColorStop(0.55, '#f9c2cf');
      pg.addColorStop(1, '#e882a0');
      ctx.fillStyle = pg;
      ctx.beginPath();
      ctx.ellipse(0, 0, f.r * 0.48, f.r * 0.34, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    // Golden center stamens
    ctx.fillStyle = '#f2be5c';
    ctx.beginPath();
    ctx.arc(f.x, f.y, f.r * 0.14, 0, Math.PI * 2);
    ctx.fill();
  });

  return finalizeTexture(canvas, { srgb: true });
}

// 6. Tree Fruit Texture (rosy peach-crimson speckled orchard apple/peach)
export function createFruitTexture() {
  const size = 256;
  const rng = createRng(606);
  const canvas = makeCanvas(size, size);
  const ctx = canvas.getContext('2d');

  const g = ctx.createLinearGradient(0, 0, 0, size);
  g.addColorStop(0.0, '#c82b3a');
  g.addColorStop(0.45, '#e85b4c');
  g.addColorStop(0.85, '#f3a159');
  g.addColorStop(1.0, '#dca45c');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 420; i++) {
    ctx.fillStyle = `rgba(255, 240, 210, ${0.12 + rng() * 0.25})`;
    ctx.beginPath();
    ctx.arc(rng() * size, rng() * size, 0.7 + rng() * 1.4, 0, Math.PI * 2);
    ctx.fill();
  }

  return finalizeTexture(canvas, { srgb: true });
}

// 7. Squirrel Fur Texture
export function createSquirrelFurTexture() {
  const size = 256;
  const rng = createRng(707);
  const canvas = makeCanvas(size, size);
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#8b4c28';
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 2400; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const tone = rng();
    ctx.strokeStyle =
      tone < 0.35
        ? 'rgba(182, 110, 62, 0.55)'
        : tone < 0.75
        ? 'rgba(92, 46, 22, 0.5)'
        : 'rgba(225, 178, 128, 0.32)';
    ctx.lineWidth = 1.2 + rng() * 1.5;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + (rng() - 0.5) * 4, y + 6 + rng() * 9);
    ctx.stroke();
  }

  return finalizeTexture(canvas, { srgb: true });
}

// 8. Six Distinct Realistic Butterfly Wing Cutouts (left/right wing half)
export function createButterflyWingTextures() {
  const species = [
    { name: 'monarch', c1: '#ff962e', c2: '#d94816', vein: '#1b1110', rim: '#161010', spots: '#fff5e4' },
    { name: 'morpho', c1: '#23d2ff', c2: '#1357c9', vein: '#0c234d', rim: '#0d1424', spots: '#c8f4ff' },
    { name: 'swallowtail', c1: '#ffe66d', c2: '#e8a825', vein: '#241c12', rim: '#201812', spots: '#fff9da' },
    { name: 'rose', c1: '#ffacc4', c2: '#c93a6e', vein: '#3b1524', rim: '#2b101b', spots: '#ffe9f0' },
    { name: 'violet', c1: '#caa6ff', c2: '#6b36b8', vein: '#211238', rim: '#190e2b', spots: '#f1e6ff' },
    { name: 'emerald', c1: '#6cf0b8', c2: '#1c8c6c', vein: '#0d2b22', rim: '#10241e', spots: '#f7e49e' },
  ];

  return species.map((sp) => {
    const w = 256;
    const h = 256;
    const canvas = makeCanvas(w, h);
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, w, h);

    // Wing silhouette anchored cleanly at x=0 (body axis) extending to x=240
    const drawWingPath = (target) => {
      target.beginPath();
      // Forewing (upper lobe)
      target.moveTo(4, 126);
      target.bezierCurveTo(38, 42, 165, 6, 240, 38);
      target.bezierCurveTo(252, 74, 212, 128, 128, 134);
      // Hindwing (lower lobe)
      target.bezierCurveTo(192, 148, 210, 210, 152, 238);
      target.bezierCurveTo(96, 254, 22, 214, 4, 146);
      target.closePath();
    };

    drawWingPath(ctx);
    const grad = ctx.createRadialGradient(42, 120, 10, 145, 118, 215);
    grad.addColorStop(0.0, sp.c1);
    grad.addColorStop(0.68, sp.c2);
    grad.addColorStop(0.88, sp.rim);
    grad.addColorStop(1.0, sp.rim);
    ctx.fillStyle = grad;
    ctx.fill();

    // Clip interior for delicate vein pattern
    ctx.save();
    drawWingPath(ctx);
    ctx.clip();

    ctx.strokeStyle = sp.vein;
    ctx.lineWidth = 4.2;
    const veins = [
      [10, 118, 120, 48, 238, 42],
      [10, 122, 128, 86, 228, 82],
      [10, 126, 118, 116, 198, 124],
      [10, 138, 104, 168, 194, 196],
      [10, 142, 82, 198, 134, 240],
      [10, 146, 54, 206, 74, 242],
    ];
    veins.forEach(([x0, y0, cx, cy, x1, y1]) => {
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.quadraticCurveTo(cx, cy, x1, y1);
      ctx.stroke();
    });

    // Rim border band
    drawWingPath(ctx);
    ctx.strokeStyle = sp.rim;
    ctx.lineWidth = 22;
    ctx.stroke();

    // Delicate white/gold lace spots along rim
    ctx.fillStyle = sp.spots;
    const spotPts = [
      [216, 54, 5], [220, 74, 4.5], [212, 95, 4], [198, 112, 3.8],
      [182, 166, 4.2], [184, 190, 4.5], [168, 212, 4.2], [142, 226, 3.8],
      [112, 232, 3.5], [82, 226, 3.2],
    ];
    spotPts.forEach(([sx, sy, sr]) => {
      ctx.beginPath();
      ctx.arc(sx, sy, sr, 0, Math.PI * 2);
      ctx.fill();
    });

    ctx.restore();
    return finalizeTexture(canvas, { srgb: true });
  });
}

// 9. Vintage Antique Letterbox Metal Texture (weathered verdigris teal & aged brass patina)
export function createVintageMetalTextures() {
  const size = 512;
  const rng = createRng(808);
  const colC = makeCanvas(size, size);
  const bumpC = makeCanvas(size, size);
  const roughC = makeCanvas(size, size);
  const ctx = colC.getContext('2d');
  const bCtx = bumpC.getContext('2d');
  const rCtx = roughC.getContext('2d');

  // Deep antique dark sage-teal enamel
  ctx.fillStyle = '#2d4b46';
  ctx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#999999';
  rCtx.fillRect(0, 0, size, size);

  // Subtle weathered patina blotches & soft copper oxidation
  for (let i = 0; i < 220; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const rad = 8 + rng() * 38;
    const g = ctx.createRadialGradient(x, y, 1, x, y, rad);
    const roll = rng();
    if (roll < 0.45) {
      g.addColorStop(0, `rgba(92, 134, 120, ${0.18 + rng() * 0.16})`);
      g.addColorStop(1, 'rgba(92, 134, 120, 0)');
    } else if (roll < 0.78) {
      g.addColorStop(0, `rgba(116, 72, 42, ${0.18 + rng() * 0.22})`);
      g.addColorStop(1, 'rgba(116, 72, 42, 0)');
      rCtx.fillStyle = 'rgba(235,235,235,0.35)';
      rCtx.beginPath();
      rCtx.arc(x, y, rad * 0.7, 0, Math.PI * 2);
      rCtx.fill();
    } else {
      g.addColorStop(0, `rgba(24, 34, 32, ${0.24 + rng() * 0.18})`);
      g.addColorStop(1, 'rgba(24, 34, 32, 0)');
    }
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, rad, 0, Math.PI * 2);
    ctx.fill();
  }

  // Aged scratches & chipped paint flecks
  for (let i = 0; i < 360; i++) {
    const x = rng() * size;
    const y = rng() * size;
    ctx.fillStyle = rng() > 0.45 ? 'rgba(96, 62, 38, 0.35)' : 'rgba(182, 162, 122, 0.28)';
    ctx.fillRect(x, y, 1 + rng() * 3, 1 + rng() * 6);
    bCtx.fillStyle = 'rgba(40,40,40,0.45)';
    bCtx.fillRect(x, y, 2, 3);
  }

  return {
    map: finalizeTexture(colC, { srgb: true }),
    bumpMap: finalizeTexture(bumpC, { srgb: false }),
    roughnessMap: finalizeTexture(roughC, { srgb: false }),
  };
}

// 10. Vintage Embossed "LETTERS" Brass Plaque Texture
export function createLetterboxPlaqueTexture() {
  const w = 512;
  const h = 160;
  const canvas = makeCanvas(w, h);
  const ctx = canvas.getContext('2d');

  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#c89e5a');
  g.addColorStop(0.5, '#9d7438');
  g.addColorStop(1, '#755324');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);

  ctx.strokeStyle = '#4a3214';
  ctx.lineWidth = 8;
  ctx.strokeRect(12, 12, w - 24, h - 24);
  ctx.strokeStyle = 'rgba(255, 232, 180, 0.45)';
  ctx.lineWidth = 2;
  ctx.strokeRect(20, 20, w - 40, h - 40);

  ctx.fillStyle = '#36210c';
  ctx.font = 'bold 58px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('LETTERS', w / 2, h / 2 + 2);

  return finalizeTexture(canvas, { srgb: true });
}

// 11. Miniature Sealed Envelope Texture (carried by hummingbirds & peeking from letterbox)
export function createEnvelopeTexture() {
  const w = 256;
  const h = 176;
  const canvas = makeCanvas(w, h);
  const ctx = canvas.getContext('2d');

  // Aged warm cream parchment
  const g = ctx.createLinearGradient(0, 0, w, h);
  g.addColorStop(0, '#fbf1dc');
  g.addColorStop(0.6, '#efe0c0');
  g.addColorStop(1, '#dec59a');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);

  // Subtle folded envelope flap lines
  ctx.strokeStyle = 'rgba(130, 94, 52, 0.45)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(w / 2, h * 0.56);
  ctx.lineTo(w, 0);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(130, 94, 52, 0.25)';
  ctx.beginPath();
  ctx.moveTo(0, h);
  ctx.lineTo(w * 0.38, h * 0.46);
  ctx.moveTo(w, h);
  ctx.lineTo(w * 0.62, h * 0.46);
  ctx.stroke();

  // Outer deckle border
  ctx.strokeStyle = 'rgba(120, 82, 42, 0.35)';
  ctx.lineWidth = 5;
  ctx.strokeRect(2, 2, w - 4, h - 4);

  // Crimson wax seal heart center
  const cx = w / 2;
  const cy = h * 0.56;
  const sg = ctx.createRadialGradient(cx - 5, cy - 5, 3, cx, cy, 24);
  sg.addColorStop(0, '#d64758');
  sg.addColorStop(0.65, '#911f2c');
  sg.addColorStop(1, '#581119');
  ctx.fillStyle = sg;
  ctx.beginPath();
  ctx.arc(cx, cy, 22, 0, Math.PI * 2);
  ctx.fill();

  return finalizeTexture(canvas, { srgb: true });
}

// 12. Soft Radial Glow Sprite (for stars, shooting stars, sparkles, fireflies, drifting halo)
export function createGlowTexture() {
  const size = 128;
  const canvas = makeCanvas(size, size);
  const ctx = canvas.getContext('2d');
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0.0, 'rgba(255, 255, 255, 1.0)');
  g.addColorStop(0.22, 'rgba(255, 248, 232, 0.85)');
  g.addColorStop(0.48, 'rgba(255, 214, 180, 0.28)');
  g.addColorStop(1.0, 'rgba(255, 190, 150, 0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  return finalizeTexture(canvas, { srgb: true });
}

// 13. Delicate Drifting Tulip Petal Sprite
export function createDriftingPetalTexture() {
  const size = 128;
  const canvas = makeCanvas(size, size);
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, size, size);

  const g = ctx.createRadialGradient(64, 70, 6, 64, 62, 54);
  g.addColorStop(0.0, '#fff0f2');
  g.addColorStop(0.45, '#f9a8ba');
  g.addColorStop(1.0, 'rgba(220, 92, 128, 0.0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(64, 64, 34, 48, 0.25, 0, Math.PI * 2);
  ctx.fill();

  return finalizeTexture(canvas, { srgb: true });
}

// 14. Rich Tulip Soil & Moss Ground Texture (tiled subtly beneath grass/tulips)
export function createGroundTexture() {
  const size = 512;
  const rng = createRng(909);
  const canvas = makeCanvas(size, size);
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#253920';
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 650; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const r = 6 + rng() * 24;
    const roll = rng();
    ctx.fillStyle =
      roll < 0.45
        ? `rgba(48, 76, 36, ${0.22 + rng() * 0.24})`
        : roll < 0.8
        ? `rgba(34, 52, 26, ${0.24 + rng() * 0.22})`
        : `rgba(56, 44, 30, ${0.18 + rng() * 0.16})`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Fine blade flecks
  for (let i = 0; i < 2000; i++) {
    const x = rng() * size;
    const y = rng() * size;
    ctx.fillStyle = rng() > 0.5 ? 'rgba(72, 108, 48, 0.28)' : 'rgba(24, 42, 18, 0.3)';
    ctx.fillRect(x, y, 2, 4);
  }

  return finalizeTexture(canvas, { repeatX: 24, repeatY: 24, srgb: true });
}
