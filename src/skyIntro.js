import * as THREE from 'three';

export const SUN_DIR = new THREE.Vector3(-0.22, 0.14, -0.96).normalize(); // Sunset side (-Z)
export const NIGHT_DIR = new THREE.Vector3(0.18, 0.44, 0.88).normalize(); // Night sky message side (+Z)

function sampleTextPoints(lines, { width = 1024, height = 384, fontSizes = [110], step = 4, scaleX = 28, scaleY = 10.5 } = {}) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const total = lines.length;
  lines.forEach((line, idx) => {
    const fSize = fontSizes[idx] || fontSizes[fontSizes.length - 1];
    ctx.font = `600 ${fSize}px "Cormorant Garamond", Georgia, serif`;
    const y = height * (total === 1 ? 0.5 : total === 3 ? [0.2, 0.47, 0.79][idx] : idx === 0 ? 0.34 : 0.72);
    ctx.fillText(line, width / 2, y);
  });

  const data = ctx.getImageData(0, 0, width, height).data;
  const pts = [];
  for (let y = 0; y < height; y += step) {
    for (let x = 0; x < width; x += step) {
      const alpha = data[(y * width + x) * 4 + 3];
      if (alpha > 110) {
        const nx = (x / width - 0.5) * scaleX + (Math.random() - 0.5) * 0.18;
        const ny = (0.5 - y / height) * scaleY + (Math.random() - 0.5) * 0.14;
        const nz = (Math.random() - 0.5) * 0.45;
        pts.push(nx, ny, nz);
      }
    }
  }
  return new Float32Array(pts);
}

// Create a soft crisp glowing sky-text billboard texture for extra legibility alongside twinkling stars
function createTextHaloTexture(lines, { width = 1024, height = 384, fontSizes = [150], color = '#fff0d6', glow = '#ff9d7a' } = {}) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, width, height);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const total = lines.length;
  lines.forEach((line, idx) => {
    const fSize = fontSizes[idx] || fontSizes[fontSizes.length - 1];
    ctx.font = `600 ${fSize}px "Cormorant Garamond", Georgia, serif`;
    const y = height * (total === 1 ? 0.5 : total === 3 ? [0.2, 0.47, 0.79][idx] : idx === 0 ? 0.34 : 0.72);

    // Wide luminous halo
    ctx.shadowColor = glow;
    ctx.shadowBlur = 42;
    ctx.fillStyle = color;
    ctx.globalAlpha = 0.55;
    ctx.fillText(line, width / 2, y);

    // Crisp luminous core
    ctx.shadowBlur = 14;
    ctx.globalAlpha = 0.92;
    ctx.fillText(line, width / 2, y);
  });

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createSkyAndIntro(scene, glowTexture, isMobile) {
  const group = new THREE.Group();
  scene.add(group);

  // 1. Custom Dual-Horizon Sunset ↔ Night Sky Dome Shader (matching IMG_2108)
  const skyGeo = new THREE.SphereGeometry(850, 48, 32);
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uTime: { value: 0 },
      uSunDir: { value: SUN_DIR.clone() },
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorldDir;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldDir = normalize(position);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uSunDir;
      varying vec3 vWorldDir;

      float hash(vec2 p) {
        p = fract(p * vec2(127.1, 311.7));
        p += dot(p, p + 34.5);
        return fract(p.x * p.y);
      }

      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        float a = hash(i);
        float b = hash(i + vec2(1.0, 0.0));
        float c = hash(i + vec2(0.0, 1.0));
        float d = hash(i + vec2(1.0, 1.0));
        return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
      }

      float fbm(vec2 p) {
        float v = 0.0;
        float a = 0.5;
        mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
        for (int i = 0; i < 4; i++) {
          v += a * noise(p);
          p = rot * p * 2.06;
          a *= 0.5;
        }
        return v;
      }

      void main() {
        vec3 d = normalize(vWorldDir);
        float h = clamp(d.y, 0.0, 1.0);
        float sunDot = dot(d, normalize(uSunDir));
        // 1.0 on sunset side (-Z), 0.0 on deep night side (+Z)
        float sunsetSide = smoothstep(-0.55, 0.85, sunDot);

        // Deep starry night gradient (+Z side)
        vec3 nightHorizon = vec3(0.11, 0.10, 0.22);
        vec3 nightMid     = vec3(0.05, 0.06, 0.17);
        vec3 nightZenith  = vec3(0.025, 0.032, 0.11);
        vec3 nightCol = mix(nightHorizon, nightMid, smoothstep(0.0, 0.34, h));
        nightCol = mix(nightCol, nightZenith, smoothstep(0.28, 0.85, h));

        // Subtle sapphire-lavender nebula glow on night side
        float neb = fbm(d.xz * 2.4 + vec2(2.1, -1.4));
        nightCol += vec3(0.07, 0.05, 0.14) * neb * smoothstep(0.05, 0.45, h) * (1.0 - sunsetSide);

        // Dreamy golden-coral sunset gradient (-Z side, matching IMG_2108)
        vec3 sunHorizon = vec3(0.45, 0.15, 0.11);
        vec3 sunRose    = vec3(0.30, 0.12, 0.24);
        vec3 sunMauve   = vec3(0.13, 0.09, 0.24);
        vec3 sunZenith  = vec3(0.07, 0.08, 0.20);
        vec3 sunsetCol = mix(sunHorizon, sunRose, smoothstep(0.0, 0.18, h));
        sunsetCol = mix(sunsetCol, sunMauve, smoothstep(0.14, 0.48, h));
        sunsetCol = mix(sunsetCol, sunZenith, smoothstep(0.42, 0.88, h));

        vec3 col = mix(nightCol, sunsetCol, sunsetSide);

        // Soft warm setting sun orb & atmospheric aureole
        float sunGlowWide = pow(max(0.0, sunDot), 7.0) * (1.0 - smoothstep(0.0, 0.52, h));
        float sunGlowTight = pow(max(0.0, sunDot), 48.0);
        float sunDisk = smoothstep(0.9982, 0.9994, sunDot);
        col += vec3(0.95, 0.32, 0.16) * sunGlowWide * 0.20;
        // sun has set: no disk, no tight glow, only red afterglow
        

        // Soft backlit sunset wisps / clouds (only above horizon)
        if (d.y > 0.02) {
          vec2 cUv = d.xz / (d.y + 0.18) * 1.35 + vec2(uTime * 0.008, -uTime * 0.004);
          float cShape = fbm(cUv);
          float cloudMask = smoothstep(0.46, 0.78, cShape) * smoothstep(0.02, 0.16, d.y) * smoothstep(0.88, 0.25, d.y);
          vec3 cloudWarm = mix(vec3(0.98, 0.63, 0.52), vec3(1.0, 0.82, 0.64), smoothstep(0.48, 0.8, cShape));
          vec3 cloudCool = vec3(0.24, 0.20, 0.36);
          vec3 cloudCol = mix(cloudCool, cloudWarm, smoothstep(-0.2, 0.75, sunDot));
          col = mix(col, cloudCol, cloudMask * mix(0.22, 0.56, sunsetSide));
        }

        // Subtle atmospheric horizon veil matching scene fog
        vec3 fogBlend = mix(vec3(0.14, 0.12, 0.25), vec3(0.38, 0.18, 0.22), sunsetSide * 0.85);
        col = mix(fogBlend, col, smoothstep(-0.02, 0.13, d.y));

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const skyDome = new THREE.Mesh(skyGeo, skyMat);
  group.add(skyDome);

  // 2. Twinkling 3D Starfield (heaviest on the dark night side!)
  const starCount = isMobile ? 1600 : 2800;
  const starPositions = new Float32Array(starCount * 3);
  const starColors = new Float32Array(starCount * 3);
  const starSizes = new Float32Array(starCount);
  const starPhases = new Float32Array(starCount);

  const starPalette = [
    new THREE.Color('#fff9ee'),
    new THREE.Color('#d8e6ff'),
    new THREE.Color('#ffe1c4'),
    new THREE.Color('#e6d4ff'),
  ];

  let placed = 0;
  let attempts = 0;
  while (placed < starCount && attempts < starCount * 5) {
    attempts++;
    const u = Math.random();
    const v = Math.random();
    const theta = u * Math.PI * 2;
    const phi = Math.acos(Math.max(0.06, v * 0.96 + 0.04)); // Upper hemisphere
    const sx = Math.sin(phi) * Math.cos(theta);
    const sy = Math.cos(phi);
    const sz = Math.sin(phi) * Math.sin(theta);
    const dir = new THREE.Vector3(sx, sy, sz);
    const sunDot = dir.dot(SUN_DIR);

    // Keep stars dense on night side, sparse fading gracefully toward sunset
    if (sunDot > 0.35 && Math.random() > 0.14) continue;
    const fade = sunDot > 0.0 ? 1 - Math.min(1, sunDot * 1.15) : 1.0;

    const r = 680 + Math.random() * 80;
    starPositions[placed * 3] = sx * r;
    starPositions[placed * 3 + 1] = sy * r;
    starPositions[placed * 3 + 2] = sz * r;

    const c = starPalette[Math.floor(Math.random() * starPalette.length)];
    const bright = (0.55 + Math.random() * 0.45) * (0.4 + 0.6 * fade);
    starColors[placed * 3] = c.r * bright;
    starColors[placed * 3 + 1] = c.g * bright;
    starColors[placed * 3 + 2] = c.b * bright;

    starSizes[placed] = (1.6 + Math.pow(Math.random(), 3) * 4.5) * (0.5 + 0.5 * fade);
    starPhases[placed] = Math.random() * Math.PI * 2;
    placed++;
  }

  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions.subarray(0, placed * 3), 3));
  starGeo.setAttribute('color', new THREE.BufferAttribute(starColors.subarray(0, placed * 3), 3));
  starGeo.setAttribute('aSize', new THREE.BufferAttribute(starSizes.subarray(0, placed), 1));
  starGeo.setAttribute('aPhase', new THREE.BufferAttribute(starPhases.subarray(0, placed), 1));

  const starMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
    },
    vertexShader: /* glsl */ `
      attribute float aSize;
      attribute float aPhase;
      varying vec3 vColor;
      varying float vTwinkle;
      uniform float uTime;
      uniform float uPixelRatio;
      void main() {
        vColor = color;
        vTwinkle = 0.55 + 0.45 * sin(uTime * (1.2 + fract(aPhase) * 2.2) + aPhase * 6.0);
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = aSize * uPixelRatio * (1.1 + 0.35 * vTwinkle);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec3 vColor;
      varying float vTwinkle;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        if (d > 0.5) discard;
        float glow = smoothstep(0.5, 0.0, d);
        glow = pow(glow, 1.8);
        gl_FragColor = vec4(vColor * vTwinkle, glow * vTwinkle);
      }
    `,
    vertexColors: true,
  });
  const stars = new THREE.Points(starGeo, starMat);
  group.add(stars);

  // 3. Giant Glowing "SORRY" in the Dusk Sky (above open sunset sky, clear of giant tree!)
  const sorryGroup = new THREE.Group();
  const sorryAnchor = new THREE.Vector3(24, 24, -40);
  sorryGroup.position.copy(sorryAnchor);
  sorryGroup.lookAt(0, 2.2, 0);
  group.add(sorryGroup);

  const sorryHaloTex = createTextHaloTexture(['SORRY'], {
    width: 1024,
    height: 320,
    fontSizes: [210],
    color: '#fff5e4',
    glow: '#ff967d',
  });
  const sorryHaloMat = new THREE.MeshBasicMaterial({
    map: sorryHaloTex,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
  const sorryHaloMesh = new THREE.Mesh(new THREE.PlaneGeometry(34, 10.6), sorryHaloMat);
  sorryGroup.add(sorryHaloMesh);

  // Sparkle particles forming "SORRY" — matched 1:1 to halo plane!
  const sorryPts = sampleTextPoints(['SORRY'], {
    width: 1024,
    height: 320,
    fontSizes: [210],
    step: isMobile ? 7 : 5,
    scaleX: 34,
    scaleY: 10.6,
  });
  const sorryCount = sorryPts.length / 3;
  const sorryScatter = new Float32Array(sorryPts.length);
  const sorrySeeds = new Float32Array(sorryCount);
  for (let i = 0; i < sorryCount; i++) {
    sorryScatter[i * 3] = sorryPts[i * 3] + (Math.random() - 0.5) * 18;
    sorryScatter[i * 3 + 1] = sorryPts[i * 3 + 1] + (Math.random() - 0.5) * 12 + 4;
    sorryScatter[i * 3 + 2] = (Math.random() - 0.5) * 14;
    sorrySeeds[i] = Math.random();
  }
  const sorryGeo = new THREE.BufferGeometry();
  sorryGeo.setAttribute('position', new THREE.BufferAttribute(sorryPts.slice(), 3));
  sorryGeo.setAttribute('aScatter', new THREE.BufferAttribute(sorryScatter, 3));
  sorryGeo.setAttribute('aSeed', new THREE.BufferAttribute(sorrySeeds, 1));

  const sorryMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: 0 },
      uDissolve: { value: 0 },
      uSprite: { value: glowTexture },
      uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
    },
    vertexShader: /* glsl */ `
      attribute vec3 aScatter;
      attribute float aSeed;
      uniform float uTime;
      uniform float uDissolve;
      uniform float uPixelRatio;
      varying float vTwinkle;
      void main() {
        float drift = smoothstep(0.0, 1.0, clamp(uDissolve * 1.15 - aSeed * 0.25, 0.0, 1.0));
        vec3 pos = mix(position, aScatter, drift);
        pos.y += sin(uTime * 1.6 + aSeed * 20.0) * 0.14;
        pos.x += cos(uTime * 1.1 + aSeed * 15.0) * 0.08;
        vTwinkle = 0.72 + 0.28 * sin(uTime * 3.8 + aSeed * 40.0);
        vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
        gl_PointSize = (28.0 + aSeed * 22.0) * uPixelRatio / max(10.0, -mvPos.z) * 12.0 * (1.0 - drift * 0.35);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uSprite;
      uniform float uOpacity;
      varying float vTwinkle;
      void main() {
        vec4 tex = texture2D(uSprite, gl_PointCoord);
        vec3 col = mix(vec3(1.0, 0.74, 0.62), vec3(1.0, 0.96, 0.88), vTwinkle);
        gl_FragColor = vec4(col, tex.a * uOpacity * vTwinkle);
      }
    `,
  });
  sorryGroup.add(new THREE.Points(sorryGeo, sorryMat));

  // 4. Night Sky "HAPPY NEW YEAR 2027" Formed by Shooting Stars!
  const nyGroup = new THREE.Group();
  const nyAnchor = new THREE.Vector3(0, 25, 44);
  nyGroup.position.copy(nyAnchor);
  nyGroup.lookAt(0, 2.2, 0);
  group.add(nyGroup);

  const nyHaloTex = createTextHaloTexture(['HAPPY NEW YEAR', '2027', 'SHUPTI'], {
    width: 1024,
    height: 560,
    fontSizes: [88, 135, 215],
    color: '#fff8e8',
    glow: '#a7c6ff',
  });
  const nyHaloMat = new THREE.MeshBasicMaterial({
    map: nyHaloTex,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
  const nyHaloMesh = new THREE.Mesh(new THREE.PlaneGeometry(33, 18), nyHaloMat);
  nyGroup.add(nyHaloMesh);

  const nyPts = sampleTextPoints(['HAPPY NEW YEAR', '2027', 'SHUPTI'], {
    width: 1024,
    height: 560,
    fontSizes: [88, 135, 215],
    step: isMobile ? 6 : 4,
    scaleX: 33,
    scaleY: 18,
  });
  const nyCount = nyPts.length / 3;
  const nyStart = new Float32Array(nyPts.length);
  const nySeeds = new Float32Array(nyCount);
  const nyColors = new Float32Array(nyPts.length);
  const nyColPalette = [
    new THREE.Color('#fff9ea'),
    new THREE.Color('#ffe0a8'),
    new THREE.Color('#c8deff'),
    new THREE.Color('#ffd0dc'),
  ];
  for (let i = 0; i < nyCount; i++) {
    // Launch shooting stars from wide arcs across the night sky
    const side = i % 2 === 0 ? -1 : 1;
    const angle = Math.random() * Math.PI * 2;
    const radius = 34 + Math.random() * 44;
    nyStart[i * 3] = side * (22 + Math.random() * 38) + Math.cos(angle) * 8;
    nyStart[i * 3 + 1] = 14 + Math.random() * 28;
    nyStart[i * 3 + 2] = -12 + Math.sin(angle) * radius * 0.35;
    nySeeds[i] = Math.random();

    const c = nyColPalette[Math.floor(Math.random() * nyColPalette.length)];
    nyColors[i * 3] = c.r;
    nyColors[i * 3 + 1] = c.g;
    nyColors[i * 3 + 2] = c.b;
  }

  const nyGeo = new THREE.BufferGeometry();
  nyGeo.setAttribute('position', new THREE.BufferAttribute(nyPts.slice(), 3));
  nyGeo.setAttribute('aStart', new THREE.BufferAttribute(nyStart, 3));
  nyGeo.setAttribute('aSeed', new THREE.BufferAttribute(nySeeds, 1));
  nyGeo.setAttribute('aColor', new THREE.BufferAttribute(nyColors, 3));

  const nyMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uProgress: { value: 0 },
      uOpacity: { value: 0 },
      uSprite: { value: glowTexture },
      uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
    },
    vertexShader: /* glsl */ `
      attribute vec3 aStart;
      attribute float aSeed;
      attribute vec3 aColor;
      uniform float uTime;
      uniform float uProgress;
      uniform float uPixelRatio;
      varying vec3 vColor;
      varying float vTwinkle;
      varying float vArrive;

      void main() {
        float delay = aSeed * 0.42;
        float t = clamp((uProgress - delay) / 0.58, 0.0, 1.0);
        // Smooth energetic ease-out cubic with curved swirl
        float ease = 1.0 - pow(1.0 - t, 3.0);
        vec3 arc = vec3(
          sin(t * 3.14159) * (aSeed - 0.5) * 14.0,
          sin(t * 3.14159) * (8.0 + aSeed * 10.0),
          sin(t * 3.14159) * -6.0
        );
        vec3 pos = mix(aStart, position, ease) + arc * (1.0 - ease * 0.25);
        pos.y += sin(uTime * 1.4 + aSeed * 31.0) * 0.09 * ease;

        vColor = mix(vec3(1.0, 0.96, 0.85), aColor, ease);
        vTwinkle = 0.65 + 0.35 * sin(uTime * 3.2 + aSeed * 45.0);
        vArrive = smoothstep(0.0, 0.15, t);
        vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
        float streakBoost = (1.0 - ease) * 1.45;
        gl_PointSize = (24.0 + aSeed * 20.0) * (1.0 + streakBoost) * uPixelRatio / max(10.0, -mvPos.z) * 12.0;
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uSprite;
      uniform float uOpacity;
      varying vec3 vColor;
      varying float vTwinkle;
      varying float vArrive;
      void main() {
        vec4 tex = texture2D(uSprite, gl_PointCoord);
        gl_FragColor = vec4(vColor, tex.a * uOpacity * vArrive * vTwinkle);
      }
    `,
  });
  nyGroup.add(new THREE.Points(nyGeo, nyMat));

  // 5. Dramatic Trailing Shooting Stars (burst during intro + periodic ambient meteors)
  const meteors = [];
  const meteorCount = 14;
  for (let i = 0; i < meteorCount; i++) {
    const segs = 12;
    const positions = new Float32Array(segs * 3);
    const alphas = new Float32Array(segs);
    for (let s = 0; s < segs; s++) alphas[s] = 1 - s / (segs - 1);
    const mGeo = new THREE.BufferGeometry();
    mGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    mGeo.setAttribute('aAlpha', new THREE.BufferAttribute(alphas, 1));
    const mMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uOpacity: { value: 0 },
        uColor: { value: new THREE.Color(i % 3 === 0 ? '#ffe5b8' : i % 3 === 1 ? '#d8e8ff' : '#ffd6e2') },
      },
      vertexShader: /* glsl */ `
        attribute float aAlpha;
        varying float vAlpha;
        void main() {
          vAlpha = aAlpha;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uOpacity;
        uniform vec3 uColor;
        varying float vAlpha;
        void main() {
          gl_FragColor = vec4(uColor, vAlpha * vAlpha * uOpacity);
        }
      `,
    });
    const line = new THREE.Line(mGeo, mMat);
    group.add(line);

    meteors.push({
      line,
      mat: mMat,
      geo: mGeo,
      active: false,
      t: 0,
      duration: 1.2,
      start: new THREE.Vector3(),
      ctrl: new THREE.Vector3(),
      end: new THREE.Vector3(),
    });
  }

  function spawnMeteor(m, targetNearText = false) {
    m.active = true;
    m.t = 0;
    m.duration = targetNearText ? 0.95 + Math.random() * 0.75 : 1.1 + Math.random() * 1.1;
    if (targetNearText) {
      const side = Math.random() > 0.5 ? 1 : -1;
      m.start.set(side * (35 + Math.random() * 35), 42 + Math.random() * 26, 28 + Math.random() * 24);
      m.end.set(
        nyAnchor.x + (Math.random() - 0.5) * 28,
        nyAnchor.y + (Math.random() - 0.5) * 10,
        nyAnchor.z + (Math.random() - 0.5) * 4
      );
      m.ctrl.set(
        (m.start.x + m.end.x) * 0.5 + side * 8,
        Math.max(m.start.y, m.end.y) + 12,
        (m.start.z + m.end.z) * 0.5 - 6
      );
    } else {
      // Ambient night sky shooting star across +Z hemisphere
      const sx = (Math.random() - 0.5) * 120;
      const sy = 45 + Math.random() * 55;
      const sz = 45 + Math.random() * 75;
      m.start.set(sx, sy, sz);
      m.end.set(sx + (Math.random() - 0.5) * 55, sy - (20 + Math.random() * 24), sz + (Math.random() - 0.5) * 25);
      m.ctrl.lerpVectors(m.start, m.end, 0.5).add(new THREE.Vector3(0, 6, 0));
    }
  }

  const tmpPos = new THREE.Vector3();
  function evalQuadBezier(a, b, c, t, out) {
    const it = 1 - t;
    out.set(
      it * it * a.x + 2 * it * t * b.x + t * t * c.x,
      it * it * a.y + 2 * it * t * b.y + t * t * c.y,
      it * it * a.z + 2 * it * t * b.z + t * t * c.z
    );
    return out;
  }

  // Intro Choreography State
  // Timeline (seconds):
  // 0.0 -> 4.8 : Facing UP toward dusk sunset sky, huge glowing "SORRY" rises & sparkles
  // 4.8 -> 7.4 : "SORRY" dissolves into stardust; camera sweeps gracefully to dark night side (+Z)
  // 6.4 -> 11.4: Shooting stars race & form "HAPPY NEW YEAR 2027"
  // 11.4 -> 14.2: Camera glides gently down to eye-level facing the giant tree, letterbox, & tulips!
  const INTRO_DURATION = 14.0;
  let introTime = 0;
  let introActive = true;
  let meteorBurstFired = false;
  let chimeSorryFired = false;
  let chimeNewYearFired = false;
  let nextAmbientMeteor = 1.8;

  const camState = {
    pos: new THREE.Vector3(0, 2.2, 8.2),
    yaw: 0,
    pitch: 0.48,
  };

  function startIntro() {
    introTime = 0;
    introActive = true;
    meteorBurstFired = false;
    chimeSorryFired = false;
    chimeNewYearFired = false;
    nyMat.uniforms.uProgress.value = 0;
    nyMat.uniforms.uOpacity.value = 0;
    nyHaloMat.opacity = 0;
    sorryMat.uniforms.uOpacity.value = 0;
    sorryMat.uniforms.uDissolve.value = 0;
    sorryHaloMat.opacity = 0;
  }

  function skipIntro() {
    introActive = false;
    introTime = INTRO_DURATION;
    sorryMat.uniforms.uOpacity.value = 0;
    sorryHaloMat.opacity = 0;
    nyMat.uniforms.uProgress.value = 1;
    nyMat.uniforms.uOpacity.value = 0.78;
    nyHaloMat.opacity = 0.42;
  }

  function easeInOutCubic(x) {
    return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
  }

  function smoothstep(a, b, x) {
    const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
    return t * t * (3 - 2 * t);
  }

  return {
    group,
    get isIntroActive() {
      return introActive;
    },
    startIntro,
    skipIntro,
    update(dt, elapsed, playerPos, audio, onIntroComplete) {
      // Keep sky dome & starfield anchored around player so the sky is infinitely distant
      group.position.set(playerPos.x, 0, playerPos.z);

      skyMat.uniforms.uTime.value = elapsed;
      starMat.uniforms.uTime.value = elapsed;
      sorryMat.uniforms.uTime.value = elapsed;
      nyMat.uniforms.uTime.value = elapsed;

      // Update meteors
      nextAmbientMeteor -= dt;
      if (nextAmbientMeteor <= 0) {
        const free = meteors.find((m) => !m.active);
        if (free) spawnMeteor(free, false);
        nextAmbientMeteor = 2.4 + Math.random() * 3.8;
      }

      for (const m of meteors) {
        if (!m.active) continue;
        m.t += dt / m.duration;
        if (m.t >= 1) {
          m.active = false;
          m.mat.uniforms.uOpacity.value = 0;
          continue;
        }
        const posAttr = m.geo.attributes.position;
        const segs = posAttr.count;
        for (let s = 0; s < segs; s++) {
          const st = Math.max(0, m.t - s * 0.022);
          evalQuadBezier(m.start, m.ctrl, m.end, Math.min(1, st), tmpPos);
          posAttr.setXYZ(s, tmpPos.x, tmpPos.y, tmpPos.z);
        }
        posAttr.needsUpdate = true;
        m.mat.uniforms.uOpacity.value = Math.sin(m.t * Math.PI) * 0.95;
      }

      if (introActive) {
        introTime += dt;

        // "SORRY" appearance & dissolve
        const sorryIn = smoothstep(0.4, 2.0, introTime);
        const sorryOut = smoothstep(4.6, 6.4, introTime);
        const sorryAlpha = sorryIn * (1 - sorryOut);
        sorryMat.uniforms.uOpacity.value = sorryAlpha;
        sorryMat.uniforms.uDissolve.value = sorryOut;
        sorryHaloMat.opacity = sorryAlpha * 0.72;

        if (!chimeSorryFired && introTime > 0.6 && audio) {
          chimeSorryFired = true;
          audio.playSorryChime();
        }

        // Camera sweep from sunset sky (-Z) to dark night sky (+Z)
        // Yaw = 0 faces -Z; Yaw = Math.PI faces +Z!
        const panT = easeInOutCubic(smoothstep(4.5, 7.3, introTime));
        const settleT = easeInOutCubic(smoothstep(11.3, 14.0, introTime));

        // Fire shooting-star burst as we turn toward night sky
        if (!meteorBurstFired && introTime > 6.1) {
          meteorBurstFired = true;
          meteors.forEach((m, i) => {
            if (i < 11) {
              spawnMeteor(m, true);
              m.t = -i * 0.08;
            }
          });
        }

        if (!chimeNewYearFired && introTime > 6.8 && audio) {
          chimeNewYearFired = true;
          audio.playNewYearChime();
        }

        // "HAPPY NEW YEAR 2027" shooting star formation
        const nyProg = smoothstep(6.2, 10.6, introTime);
        nyMat.uniforms.uProgress.value = nyProg;
        nyMat.uniforms.uOpacity.value = smoothstep(6.1, 6.8, introTime) * (1.0 - settleT * 0.22);
        nyHaloMat.opacity = smoothstep(8.2, 10.5, introTime) * (0.76 - settleT * 0.34);

        // Camera orientation choreography
        let yaw;
        let pitch;
        if (introTime < 11.3) {
          yaw = THREE.MathUtils.lerp(-0.54, Math.PI, panT);
          pitch = THREE.MathUtils.lerp(0.45, 0.46, panT);
        } else {
          // Sweep smoothly back around to frame the giant tree & vintage letterbox (+sunset backdrop behind the tree!)
          yaw = THREE.MathUtils.lerp(Math.PI, Math.PI * 2 + 0.36, settleT);
          pitch = THREE.MathUtils.lerp(0.46, 0.11, settleT);
        }

        camState.yaw = yaw;
        camState.pitch = pitch;

        if (introTime >= INTRO_DURATION) {
          introActive = false;
          if (onIntroComplete) onIntroComplete();
        }
        return camState;
      }

      // Gentle persistent shimmer of "HAPPY NEW YEAR 2027" high in the dark night sky
      nyMat.uniforms.uProgress.value = 1;
      nyMat.uniforms.uOpacity.value = 0.68 + 0.12 * Math.sin(elapsed * 0.9);
      nyHaloMat.opacity = 0.32 + 0.08 * Math.sin(elapsed * 0.9);
      return null;
    },
  };
}
