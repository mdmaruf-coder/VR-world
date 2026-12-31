import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { CLEARING_RADIUS, TERRAIN_GLSL } from './terrain.js';
import { SUN_DIR } from './skyIntro.js';

// Build a sculpted, realistic 3D tulip geometry with:
// - slender slightly curved stem
// - 2 graceful arched lance leaves
// - 6 overlapping cupped goblet petals (3 inner + 3 outer)
// Vertex attribute `aPart`: 0 = stem/leaf, 1 = petal
function buildHighDetailTulipGeometry() {
  const stemGeos = [];
  const petalGeos = [];

  // 1. Curved stem
  const stemCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0.012, 0.25, 0.008),
    new THREE.Vector3(-0.006, 0.50, -0.004),
    new THREE.Vector3(0, 0.72, 0),
  ]);
  const stem = new THREE.TubeGeometry(stemCurve, 4, 0.017, 4, false);
  stemGeos.push(stem);

  // 2. Two arched broad tulip leaves wrapping stem base
  for (let i = 0; i < 2; i++) {
    const angle = i * Math.PI + 0.35 + (i === 0 ? 0 : 0.45);
    const leafH = i === 0 ? 0.56 : 0.48;
    const leafGeo = new THREE.PlaneGeometry(0.15, leafH, 2, 3);
    const pos = leafGeo.attributes.position;
    for (let k = 0; k < pos.count; k++) {
      const lx = pos.getX(k);
      const ly = pos.getY(k) + leafH * 0.5;
      const t = Math.max(0, Math.min(1, ly / leafH));
      const widthScale = Math.sin(Math.pow(t, 0.72) * Math.PI) * 1.12;
      const cupped = Math.abs(lx) * 0.55;
      const archOut = Math.pow(t, 1.5) * (i === 0 ? 0.22 : 0.19);
      const nx = lx * widthScale;
      const ny = ly * (0.94 - t * 0.12);
      const nz = 0.025 + archOut - cupped * 0.45;
      pos.setXYZ(k, nx, ny, nz);
    }
    leafGeo.rotateY(angle);
    leafGeo.computeVertexNormals();
    stemGeos.push(leafGeo);
  }

  // 3. Six cupped overlapping goblet petals (3 inner, 3 outer)
  const makePetal = (ringOffset, radialOffset, height, width, flare) => {
    const geo = new THREE.PlaneGeometry(width, height, 2, 3);
    const pos = geo.attributes.position;
    for (let k = 0; k < pos.count; k++) {
      const px = pos.getX(k);
      const py = pos.getY(k) + height * 0.5;
      const t = Math.max(0, Math.min(1, py / height));
      const u = px / (width * 0.5);

      const wCurve = Math.sin(Math.pow(t, 0.62) * Math.PI * 0.96) * 0.95 + 0.16 * (1 - t);
      const nx = px * wCurve;
      const cupRadius =
        radialOffset +
        Math.sin(t * Math.PI * 0.85) * 0.11 +
        Math.pow(Math.max(0, t - 0.72), 1.6) * flare;
      const lateralCup = (1 - u * u) * 0.045 * Math.sin(t * Math.PI);
      const nz = cupRadius + lateralCup;
      const ny = 0.69 + py * 0.96;
      pos.setXYZ(k, nx, ny, nz);
    }
    geo.rotateY(ringOffset);
    geo.computeVertexNormals();
    return geo;
  };

  // Outer 3 petals
  for (let p = 0; p < 3; p++) {
    petalGeos.push(makePetal((p * Math.PI * 2) / 3, 0.036, 0.285, 0.195, 0.22));
  }
  // Inner 3 petals (rotated 60 deg, slightly taller and tighter)
  for (let p = 0; p < 3; p++) {
    petalGeos.push(makePetal(((p + 0.5) * Math.PI * 2) / 3, 0.024, 0.295, 0.175, 0.12));
  }

  const normalizeForMerge = (g, partFlag) => {
    const nonIndexed = g.index ? g.toNonIndexed() : g.clone();
    const count = nonIndexed.attributes.position.count;
    const partArr = new Float32Array(count).fill(partFlag);
    nonIndexed.setAttribute('aPart', new THREE.BufferAttribute(partArr, 1));
    if (!nonIndexed.attributes.uv) {
      nonIndexed.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(count * 2), 2));
    }
    // Keep only position, normal, uv, aPart
    for (const key of Object.keys(nonIndexed.attributes)) {
      if (!['position', 'normal', 'uv', 'aPart'].includes(key)) {
        nonIndexed.deleteAttribute(key);
      }
    }
    return nonIndexed;
  };

  const parts = [
    ...stemGeos.map((g) => normalizeForMerge(g, 0.0)),
    ...petalGeos.map((g) => normalizeForMerge(g, 1.0)),
  ];
  const merged = mergeGeometries(parts, false);
  merged.computeVertexNormals();
  return merged;
}

// Lighter sculptural tulip geometry for distant swaying horizon field
function buildFarTulipGeometry() {
  const parts = [];
  // Simple crossed stem+leaf silhouette
  const leaf = new THREE.PlaneGeometry(0.18, 0.62, 1, 1);
  leaf.translate(0, 0.31, 0);
  parts.push(leaf);

  // Simple 4-sided tulip goblet cup
  const cup = new THREE.CylinderGeometry(0.135, 0.06, 0.32, 5, 1, true);
  cup.translate(0, 0.72, 0);
  parts.push(cup);

  const normalize = (g, flag) => {
    const ni = g.index ? g.toNonIndexed() : g.clone();
    const c = ni.attributes.position.count;
    ni.setAttribute('aPart', new THREE.BufferAttribute(new Float32Array(c).fill(flag), 1));
    return ni;
  };
  return mergeGeometries([normalize(parts[0], 0.0), normalize(parts[1], 1.0)], false);
}

// Shared GPU vertex/fragment shader for toroidally wrapped endless swaying tulips
function createTulipShaderMaterial({ span, petalMap, leafMap, isFar }) {
  return new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uPlayerPos: { value: new THREE.Vector3() },
      uSpan: { value: span },
      uClearingRadius: { value: CLEARING_RADIUS },
      uSunDir: { value: SUN_DIR.clone() },
      uPetalMap: { value: petalMap },
      uLeafMap: { value: leafMap },
      uIsFar: { value: isFar ? 1.0 : 0.0 },
      uFogColorNight: { value: new THREE.Color('#1d1931') },
      uFogColorSunset: { value: new THREE.Color('#b86862') },
    },
    vertexShader: /* glsl */ `
      ${TERRAIN_GLSL}

      attribute vec2 aOffset;
      attribute float aSeed;
      attribute float aScale;
      attribute float aRot;
      attribute float aPart;

      uniform float uTime;
      uniform vec3 uPlayerPos;
      uniform float uSpan;
      uniform float uClearingRadius;
      uniform float uIsFar;

      varying vec2 vUv;
      varying vec3 vNormalW;
      varying vec3 vWorldPos;
      varying vec3 vFlowerCol;
      varying float vPart;
      varying float vSeed;

      void main() {
        vUv = uv;
        vPart = aPart;
        vSeed = aSeed;

        // Infinite toroidal wrap around the player so tulips NEVER end!
        vec2 rel = mod(aOffset - uPlayerPos.xz + uSpan * 0.5, uSpan) - uSpan * 0.5;
        vec2 worldXZ = uPlayerPos.xz + rel;

        float distFromOrigin = length(worldXZ);
        // Leave the cozy grassy wildflower clearing around the giant tree at (0,0)
        float clearingMask = smoothstep(uClearingRadius - 0.6, uClearingRadius + 2.4, distFromOrigin);

        // Keep far-LOD tulips strictly in the distance (>22m) so nearby blooms are always 6-petal high-detail!
        float lodMask = uIsFar > 0.5 ? smoothstep(21.0, 29.0, length(rel)) : 1.0;

        // Rotate tulip slightly around Y
        float cs = cos(aRot);
        float sn = sin(aRot);
        vec3 local = position * aScale * clearingMask * lodMask;
        local.xz = mat2(cs, -sn, sn, cs) * local.xz;

        // Organic wind wave sway (bends gracefully from root at y=0 to petals at top)
        float bend = clamp(local.y / (0.95 * max(0.01, aScale)), 0.0, 1.3);
        bend = bend * bend;
        float windPhase = worldXZ.x * 0.14 + worldXZ.y * 0.11 + uTime * 1.45 + aSeed * 6.283;
        float gust = sin(uTime * 0.55 + worldXZ.x * 0.045 - worldXZ.y * 0.032) * 0.5 + 0.5;
        float swayX = (sin(windPhase) * 0.11 + sin(windPhase * 2.1 + 1.3) * 0.035) * (0.65 + gust * 0.85);
        float swayZ = (cos(windPhase * 0.85 + 0.7) * 0.085) * (0.65 + gust * 0.75);
        local.x += swayX * bend;
        local.z += swayZ * bend;
        // Subtle head nod when leaning
        local.y -= (swayX * swayX + swayZ * swayZ) * 0.18 * bend;

        float groundY = getTerrainHeight(worldXZ);
        vec3 worldPos = vec3(worldXZ.x + local.x, groundY + local.y, worldXZ.y + local.z);

        vec3 n = normal;
        n.xz = mat2(cs, -sn, sn, cs) * n.xz;
        vNormalW = normalize(n);
        vWorldPos = worldPos;
        vFlowerCol = sampleTulipColor(worldXZ, aSeed);

        gl_Position = projectionMatrix * viewMatrix * vec4(worldPos, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uSunDir;
      uniform sampler2D uPetalMap;
      uniform sampler2D uLeafMap;
      uniform float uIsFar;
      uniform vec3 uFogColorNight;
      uniform vec3 uFogColorSunset;

      varying vec2 vUv;
      varying vec3 vNormalW;
      varying vec3 vWorldPos;
      varying vec3 vFlowerCol;
      varying float vPart;
      varying float vSeed;

      void main() {
        vec3 viewDir = normalize(cameraPosition - vWorldPos);
        vec3 sunDir = normalize(uSunDir);
        vec3 n = normalize(vNormalW);
        if (!gl_FrontFacing) n = -n;

        // Warm sunset directional light + cool twilight sky ambient
        float ndl = dot(n, sunDir) * 0.5 + 0.5;
        vec3 warmLight = vec3(1.0, 0.72, 0.54) * (0.48 + 0.72 * ndl);
        vec3 coolAmbient = vec3(0.32, 0.34, 0.52) * (0.4 + 0.6 * clamp(n.y * 0.5 + 0.5, 0.0, 1.0));

        vec3 baseCol;
        if (vPart > 0.5) {
          // Satin textured tulip petal with subtle backlit translucency!
          vec3 petalTex = texture2D(uPetalMap, vUv).rgb;
          baseCol = vFlowerCol * petalTex;
          float backlit = pow(max(0.0, dot(-viewDir, sunDir)), 2.2) * 0.52;
          baseCol *= (warmLight + coolAmbient * 0.68);
          baseCol += vFlowerCol * vec3(1.0, 0.72, 0.58) * backlit;
          // Gentle creamy cup base AO
          baseCol *= mix(0.66, 1.06, smoothstep(0.0, 0.65, vUv.y));
        } else {
          // Waxy sage-emerald leaf/stem
          vec3 leafTex = uIsFar > 0.5
            ? vec3(0.18, 0.33, 0.17)
            : texture2D(uLeafMap, vUv).rgb;
          baseCol = leafTex * (warmLight * 0.72 + coolAmbient * 0.78);
          float sss = pow(max(0.0, dot(-viewDir, sunDir)), 3.0) * 0.28;
          baseCol += vec3(0.32, 0.48, 0.20) * sss;
        }

        // Seamless directional twilight horizon fog (warm rose toward sunset, indigo toward night)
        vec3 flatView = normalize(vec3(vWorldPos.x - cameraPosition.x, 0.0, vWorldPos.z - cameraPosition.z) + vec3(0.0001, 0.0, 0.0));
        float sunMix = smoothstep(-0.55, 0.75, dot(flatView, normalize(vec3(uSunDir.x, 0.0, uSunDir.z))));
        vec3 fogCol = mix(uFogColorNight, uFogColorSunset, sunMix * 0.85);
        float dist = length(vWorldPos.xz - cameraPosition.xz);
        float fogFactor = smoothstep(26.0, 210.0, dist);
        baseCol = mix(baseCol, fogCol, fogFactor * 0.92);

        gl_FragColor = vec4(baseCol, 1.0);
      }
    `,
  });
}

function populateInstanceAttributes(geo, count, span, seedOffset, minScale, maxScale) {
  const offsets = new Float32Array(count * 2);
  const seeds = new Float32Array(count);
  const scales = new Float32Array(count);
  const rots = new Float32Array(count);

  const gridSide = Math.ceil(Math.sqrt(count));
  const cell = span / gridSide;

  let idx = 0;
  for (let gx = 0; gx < gridSide && idx < count; gx++) {
    for (let gz = 0; gz < gridSide && idx < count; gz++) {
      const r1 = Math.abs(Math.sin((gx * 127.1 + gz * 311.7 + seedOffset) * 1.13)) % 1;
      const r2 = Math.abs(Math.sin((gx * 269.5 + gz * 183.3 + seedOffset) * 1.71)) % 1;
      const r3 = Math.abs(Math.sin((gx * 419.2 + gz * 371.9 + seedOffset) * 2.07)) % 1;

      // Subtle planted-row feel mixed with lush organic jitter
      offsets[idx * 2] = (gx + 0.15 + r1 * 0.7) * cell - span * 0.5;
      offsets[idx * 2 + 1] = (gz + 0.18 + r2 * 0.64) * cell - span * 0.5;
      seeds[idx] = r3;
      scales[idx] = minScale + (r1 * 0.6 + r2 * 0.4) * (maxScale - minScale);
      rots[idx] = r2 * Math.PI * 2;
      idx++;
    }
  }

  geo.setAttribute('aOffset', new THREE.InstancedBufferAttribute(offsets, 2));
  geo.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seeds, 1));
  geo.setAttribute('aScale', new THREE.InstancedBufferAttribute(scales, 1));
  geo.setAttribute('aRot', new THREE.InstancedBufferAttribute(rots, 1));
}

export function createTulipField(scene, textures, isMobile) {
  const group = new THREE.Group();
  scene.add(group);

  // 1. Infinite Undulating Ground Carpet Shader (follows player XZ)
  // Lush emerald meadow beneath the giant tree + endless velvet tulip-ribbon horizon!
  const floorGeo = new THREE.PlaneGeometry(520, 520, isMobile ? 90 : 128, isMobile ? 90 : 128);
  floorGeo.rotateX(-Math.PI / 2);

  const floorMat = new THREE.ShaderMaterial({
    uniforms: {
      uPlayerPos: { value: new THREE.Vector3() },
      uClearingRadius: { value: CLEARING_RADIUS },
      uSunDir: { value: SUN_DIR.clone() },
      uGroundTex: { value: textures.ground },
      uFogColorNight: { value: new THREE.Color('#1d1931') },
      uFogColorSunset: { value: new THREE.Color('#b86862') },
    },
    vertexShader: /* glsl */ `
      ${TERRAIN_GLSL}
      uniform vec3 uPlayerPos;
      varying vec2 vWorldXZ;
      varying float vDist;
      void main() {
        // Snap grid in coarse steps to avoid texture shimmer while scrolling infinitely
        vec2 snap = floor(uPlayerPos.xz / 4.0) * 4.0;
        vec2 worldXZ = position.xz + snap;
        float h = getTerrainHeight(worldXZ);
        vec3 wp = vec3(worldXZ.x, h, worldXZ.y);
        vWorldXZ = worldXZ;
        vDist = length(wp.xz - uPlayerPos.xz);
        gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      ${TERRAIN_GLSL}
      uniform vec3 uSunDir;
      uniform float uClearingRadius;
      uniform sampler2D uGroundTex;
      uniform vec3 uFogColorNight;
      uniform vec3 uFogColorSunset;
      varying vec2 vWorldXZ;
      varying float vDist;

      void main() {
        vec3 groundTex = texture2D(uGroundTex, vWorldXZ * 0.14).rgb;
        float dOrigin = length(vWorldXZ);
        // Meadow moss & dark rich loam under the giant tree
        vec3 meadowGrass = mix(vec3(0.14, 0.27, 0.12), vec3(0.24, 0.42, 0.18), groundTex.g * 2.2);
        vec3 tulipUnderstory = mix(vec3(0.11, 0.20, 0.10), vec3(0.18, 0.29, 0.14), groundTex.g * 1.9);

        float meadowMask = 1.0 - smoothstep(uClearingRadius - 1.2, uClearingRadius + 2.8, dOrigin);
        vec3 nearCol = mix(tulipUnderstory, meadowGrass, meadowMask);

        // Distant tulip carpet so the garden blends seamlessly into infinite blooming color bands!
        vec3 ribbonCol = sampleTulipColor(vWorldXZ, vnoise(vWorldXZ * 0.65));
        float carpetBlend = smoothstep(24.0, 96.0, vDist) * (1.0 - meadowMask);
        vec3 col = mix(nearCol, mix(tulipUnderstory, ribbonCol * 0.78, 0.84), carpetBlend);

        // Gentle sunset warmth across undulating soil & distant petals
        float warmth = 0.55 + 0.45 * smoothstep(-0.6, 0.8, dot(normalize(vWorldXZ - cameraPosition.xz + 0.001), normalize(uSunDir.xz)));
        col *= mix(vec3(0.62, 0.64, 0.84), vec3(1.12, 0.86, 0.72), warmth * 0.72);

        // Horizon twilight fog
        vec3 flatView = normalize(vec3(vWorldXZ.x - cameraPosition.x, 0.0, vWorldXZ.y - cameraPosition.z) + vec3(0.0001, 0.0, 0.0));
        float sunMix = smoothstep(-0.55, 0.75, dot(flatView, normalize(vec3(uSunDir.x, 0.0, uSunDir.z))));
        vec3 fogCol = mix(uFogColorNight, uFogColorSunset, sunMix * 0.85);
        float fogF = smoothstep(32.0, 235.0, vDist);
        col = mix(col, fogCol, fogF);

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const floorMesh = new THREE.Mesh(floorGeo, floorMat);
  floorMesh.frustumCulled = false;
  group.add(floorMesh);

  // 2. Near High-Detail 3D Tulips (wrapped endlessly around the player)
  const nearCount = isMobile ? 2800 : 5400;
  const nearSpan = isMobile ? 48 : 62;
  const nearGeo = buildHighDetailTulipGeometry();
  populateInstanceAttributes(nearGeo, nearCount, nearSpan, 11.7, 0.94, 1.42);
  const nearMat = createTulipShaderMaterial({
    span: nearSpan,
    petalMap: textures.tulipPetal.map,
    leafMap: textures.tulipLeaf,
    isFar: false,
  });
  const nearTulips = new THREE.InstancedMesh(nearGeo, nearMat, nearCount);
  nearTulips.frustumCulled = false;
  group.add(nearTulips);

  // 3. Far Dense Tulips Layer (extends rolling blooming ribbons far toward the horizon!)
  const farCount = isMobile ? 3800 : 7800;
  const farSpan = isMobile ? 128 : 168;
  const farGeo = buildFarTulipGeometry();
  populateInstanceAttributes(farGeo, farCount, farSpan, 73.3, 1.15, 1.75);
  const farMat = createTulipShaderMaterial({
    span: farSpan,
    petalMap: textures.tulipPetal.map,
    leafMap: textures.tulipLeaf,
    isFar: true,
  });
  const farTulips = new THREE.InstancedMesh(farGeo, farMat, farCount);
  farTulips.frustumCulled = false;
  group.add(farTulips);

  // 4. Drifting Blush Pink Tulip Petals floating in the golden breeze (IMG_2108 mood!)
  const petalCount = isMobile ? 95 : 180;
  const pPos = new Float32Array(petalCount * 3);
  const pSeeds = new Float32Array(petalCount * 3);
  for (let i = 0; i < petalCount; i++) {
    pPos[i * 3] = (Math.random() - 0.5) * 38;
    pPos[i * 3 + 1] = 0.6 + Math.random() * 8.5;
    pPos[i * 3 + 2] = (Math.random() - 0.5) * 38;
    pSeeds[i * 3] = 0.5 + Math.random() * 0.9; // speed
    pSeeds[i * 3 + 1] = Math.random() * Math.PI * 2; // phase
    pSeeds[i * 3 + 2] = 0.5 + Math.random() * 0.8; // size
  }
  const petalGeo = new THREE.BufferGeometry();
  petalGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
  petalGeo.setAttribute('aSeed', new THREE.BufferAttribute(pSeeds, 3));

  const petalMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uTime: { value: 0 },
      uPlayerPos: { value: new THREE.Vector3() },
      uSprite: { value: textures.driftingPetal },
      uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
    },
    vertexShader: /* glsl */ `
      attribute vec3 aSeed;
      uniform float uTime;
      uniform vec3 uPlayerPos;
      uniform float uPixelRatio;
      varying float vAlpha;
      void main() {
        vec3 rel = position;
        rel.x = mod(rel.x + uTime * (0.9 + aSeed.x * 0.7) - uPlayerPos.x + 19.0, 38.0) - 19.0;
        rel.z = mod(rel.z + sin(uTime * 0.5 + aSeed.y) * 3.0 - uPlayerPos.z + 19.0, 38.0) - 19.0;
        rel.y = mod(rel.y - uTime * (0.25 + aSeed.x * 0.16), 8.5) + 0.45;
        vec3 wp = vec3(uPlayerPos.x + rel.x, rel.y, uPlayerPos.z + rel.z);
        float dist = length(wp - cameraPosition);
        vAlpha = smoothstep(0.6, 2.2, dist) * smoothstep(22.0, 8.0, dist) * 0.85;
        vec4 mv = modelViewMatrix * vec4(wp, 1.0);
        gl_PointSize = (24.0 * aSeed.z) * uPixelRatio / max(1.0, -mv.z) * 5.0;
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uSprite;
      varying float vAlpha;
      void main() {
        vec4 tex = texture2D(uSprite, gl_PointCoord);
        if (tex.a < 0.05) discard;
        gl_FragColor = vec4(tex.rgb, tex.a * vAlpha);
      }
    `,
  });
  const driftingPetals = new THREE.Points(petalGeo, petalMat);
  driftingPetals.frustumCulled = false;
  group.add(driftingPetals);

  return {
    group,
    update(elapsed, playerPos) {
      floorMat.uniforms.uPlayerPos.value.copy(playerPos);
      nearMat.uniforms.uTime.value = elapsed;
      nearMat.uniforms.uPlayerPos.value.copy(playerPos);
      farMat.uniforms.uTime.value = elapsed;
      farMat.uniforms.uPlayerPos.value.copy(playerPos);
      petalMat.uniforms.uTime.value = elapsed;
      petalMat.uniforms.uPlayerPos.value.copy(playerPos);
    },
  };
}
