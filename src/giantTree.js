import * as THREE from 'three';
import { CLEARING_RADIUS, getTerrainHeight } from './terrain.js';
import { SUN_DIR } from './skyIntro.js';

function taperedTubeGeometry(points, rStart, rEnd, tubularSegments = 16, radialSegments = 10) {
  const curve = new THREE.CatmullRomCurve3(points);
  const geo = new THREE.TubeGeometry(curve, tubularSegments, 1, radialSegments, false);
  const pos = geo.attributes.position;
  const ring = radialSegments + 1;

  for (let i = 0; i <= tubularSegments; i++) {
    const t = i / tubularSegments;
    const center = curve.getPointAt(t);
    const radius = THREE.MathUtils.lerp(rStart, rEnd, Math.pow(Math.max(0, t), 0.78));
    for (let j = 0; j < ring; j++) {
      const idx = i * ring + j;
      const vx = pos.getX(idx) - center.x;
      const vy = pos.getY(idx) - center.y;
      const vz = pos.getZ(idx) - center.z;
      const theta = ((j % radialSegments) / radialSegments) * Math.PI * 2;
      const ridge = 1 + Math.sin(theta * 4.0 + t * 12.0) * 0.065;
      pos.setXYZ(
        idx,
        center.x + vx * radius * ridge,
        center.y + vy * radius * ridge,
        center.z + vz * radius * ridge
      );
    }
  }
  geo.computeVertexNormals();
  return { geo, curve };
}

// Build an adorable detailed realistic squirrel with fluffy bushy tail
function createSquirrel(furTex) {
  const squirrel = new THREE.Group();
  const furMat = new THREE.MeshStandardMaterial({
    map: furTex,
    roughness: 0.88,
    metalness: 0.02,
  });
  const bellyMat = new THREE.MeshStandardMaterial({
    color: '#e8ceb0',
    roughness: 0.9,
  });
  const darkMat = new THREE.MeshStandardMaterial({
    color: '#1b1412',
    roughness: 0.35,
  });

  // Plump torso
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.145, 14, 12), furMat);
  body.scale.set(0.85, 0.96, 1.38);
  body.position.set(0, 0.14, 0);
  squirrel.add(body);

  // Cream belly patch
  const belly = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 10), bellyMat);
  belly.scale.set(0.76, 0.88, 1.15);
  belly.position.set(0, 0.11, 0.055);
  squirrel.add(belly);

  // Head group
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.27, 0.14);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.095, 12, 10), furMat);
  head.scale.set(0.92, 0.9, 1.12);
  headGroup.add(head);

  // Snout & nose
  const snout = new THREE.Mesh(new THREE.SphereGeometry(0.044, 10, 8), furMat);
  snout.scale.set(0.9, 0.8, 1.25);
  snout.position.set(0, -0.012, 0.09);
  headGroup.add(snout);

  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.015, 8, 8), darkMat);
  nose.position.set(0, -0.005, 0.14);
  headGroup.add(nose);

  // Bright little eyes
  [-1, 1].forEach((s) => {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.016, 8, 8), darkMat);
    eye.position.set(s * 0.056, 0.02, 0.07);
    headGroup.add(eye);

    // Rounded tufted ears
    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.028, 0.072, 7), furMat);
    ear.position.set(s * 0.052, 0.092, -0.012);
    ear.rotation.z = -s * 0.24;
    ear.rotation.x = -0.1;
    headGroup.add(ear);
  });
  squirrel.add(headGroup);

  // Tiny paws
  const pawPositions = [
    [-0.075, 0.08, 0.13], [0.075, 0.08, 0.13],
    [-0.09, 0.045, -0.09], [0.09, 0.045, -0.09],
  ];
  pawPositions.forEach(([px, py, pz], i) => {
    const paw = new THREE.Mesh(new THREE.SphereGeometry(i < 2 ? 0.028 : 0.042, 8, 8), furMat);
    paw.scale.set(0.9, 1.1, 1.3);
    paw.position.set(px, py, pz);
    squirrel.add(paw);
  });

  // Big lush fluffy curled bushy tail!
  const tailGroup = new THREE.Group();
  tailGroup.position.set(0, 0.12, -0.16);
  const tailCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0, 0.13, -0.11),
    new THREE.Vector3(0, 0.30, -0.14),
    new THREE.Vector3(0, 0.42, -0.05),
    new THREE.Vector3(0, 0.39, 0.04),
  ]);
  const tailGeo = new THREE.TubeGeometry(tailCurve, 14, 1, 9, false);
  const tp = tailGeo.attributes.position;
  for (let i = 0; i <= 14; i++) {
    const t = i / 14;
    const c = tailCurve.getPointAt(t);
    const rad = 0.045 + Math.sin(t * Math.PI * 0.88) * 0.068;
    for (let j = 0; j < 10; j++) {
      const idx = i * 10 + j;
      tp.setXYZ(
        idx,
        c.x + (tp.getX(idx) - c.x) * rad * 0.82,
        c.y + (tp.getY(idx) - c.y) * rad,
        c.z + (tp.getZ(idx) - c.z) * rad * 1.18
      );
    }
  }
  tailGeo.computeVertexNormals();
  const tailMesh = new THREE.Mesh(tailGeo, furMat);
  tailGroup.add(tailMesh);
  squirrel.add(tailGroup);

  squirrel.scale.setScalar(1.25);
  return { squirrel, headGroup, tailGroup };
}

export function createGiantTreeAndClearing(scene, textures, isMobile) {
  const rootGroup = new THREE.Group();
  const groundY = getTerrainHeight(0, 0);
  rootGroup.position.set(0, groundY - 0.12, 0);
  scene.add(rootGroup);

  const barkMat = new THREE.MeshStandardMaterial({
    map: textures.bark.map,
    color: '#c9b29d',
    bumpMap: textures.bark.bumpMap,
    bumpScale: 0.16,
    roughnessMap: textures.bark.roughnessMap,
    roughness: 0.88,
    metalness: 0.02,
  });

  // 1. Massive Sculpted Ancient Trunk
  const trunkData = taperedTubeGeometry(
    [
      new THREE.Vector3(0, -0.3, 0),
      new THREE.Vector3(0.14, 1.8, 0.08),
      new THREE.Vector3(-0.08, 4.1, -0.1),
      new THREE.Vector3(0.06, 6.4, 0.05),
      new THREE.Vector3(0.18, 8.6, -0.06),
    ],
    1.38,
    0.58,
    24,
    14
  );
  const trunkMesh = new THREE.Mesh(trunkData.geo, barkMat);
  trunkMesh.castShadow = true;
  trunkMesh.receiveShadow = true;
  rootGroup.add(trunkMesh);

  // 2. Gnarled Buttress Roots anchoring gracefully into the mossy grass mound
  const rootCount = 8;
  for (let i = 0; i < rootCount; i++) {
    const angle = (i / rootCount) * Math.PI * 2 + (i % 2) * 0.22;
    const len = 3.2 + (i % 3) * 0.75;
    const pts = [
      new THREE.Vector3(Math.cos(angle) * 0.65, 1.65, Math.sin(angle) * 0.65),
      new THREE.Vector3(Math.cos(angle) * 1.45, 0.65, Math.sin(angle) * 1.45),
      new THREE.Vector3(Math.cos(angle + 0.12) * len * 0.72, 0.18, Math.sin(angle + 0.12) * len * 0.72),
      new THREE.Vector3(Math.cos(angle + 0.2) * len, -0.32, Math.sin(angle + 0.2) * len),
    ];
    const rTube = taperedTubeGeometry(pts, 0.42, 0.11, 14, 9);
    const rMesh = new THREE.Mesh(rTube.geo, barkMat);
    rMesh.receiveShadow = true;
    rootGroup.add(rMesh);
  }

  // 3. Sweeping Majestic Primary Boughs & Secondary Limbs
  const leafAnchors = [];
  const fruitAnchors = [];
  const boughCurves = [];

  const primarySpecs = [
    { angle: 0.15, h: 5.4, reach: 7.4, rise: 4.5, r0: 0.46 },
    { angle: 1.05, h: 5.9, reach: 6.8, rise: 5.2, r0: 0.42 },
    { angle: 2.02, h: 5.6, reach: 7.6, rise: 4.6, r0: 0.45 },
    { angle: 2.95, h: 6.1, reach: 6.6, rise: 5.0, r0: 0.41 },
    { angle: 3.85, h: 5.3, reach: 7.8, rise: 4.3, r0: 0.48 },
    { angle: 4.78, h: 6.2, reach: 7.0, rise: 5.3, r0: 0.42 },
    { angle: 5.62, h: 6.6, reach: 6.2, rise: 5.6, r0: 0.36 },
    { angle: 0.55, h: 7.6, reach: 4.2, rise: 6.1, r0: 0.34 },
  ];

  primarySpecs.forEach((sp, idx) => {
    const dx = Math.cos(sp.angle);
    const dz = Math.sin(sp.angle);
    const p0 = new THREE.Vector3(dx * 0.35, sp.h, dz * 0.35);
    const p1 = new THREE.Vector3(dx * sp.reach * 0.38, sp.h + sp.rise * 0.36, dz * sp.reach * 0.38);
    const p2 = new THREE.Vector3(
      dx * sp.reach * 0.72 + Math.sin(idx) * 0.6,
      sp.h + sp.rise * 0.74,
      dz * sp.reach * 0.72 + Math.cos(idx) * 0.6
    );
    const p3 = new THREE.Vector3(dx * sp.reach, sp.h + sp.rise * 0.94, dz * sp.reach);
    const branch = taperedTubeGeometry([p0, p1, p2, p3], sp.r0, 0.085, 16, 9);
    rootGroup.add(new THREE.Mesh(branch.geo, barkMat));
    boughCurves.push(branch.curve);

    // Collect lush canopy anchors around outer half
    for (let k = 0; k < 5; k++) {
      const pt = branch.curve.getPointAt(0.45 + k * 0.13);
      leafAnchors.push(pt.clone());
    }

    // 2–3 secondary limbs fanning from each primary bough
    for (let s = 0; s < 3; s++) {
      const bt = 0.38 + s * 0.24;
      const start = branch.curve.getPointAt(bt);
      const subAngle = sp.angle + (s - 1) * 0.78 + (idx % 2 === 0 ? 0.2 : -0.2);
      const subLen = 2.6 + ((idx + s) % 3) * 0.85;
      const sdx = Math.cos(subAngle);
      const sdz = Math.sin(subAngle);
      const end = new THREE.Vector3(
        start.x + sdx * subLen,
        start.y + 1.45 + (s % 2) * 0.85,
        start.z + sdz * subLen
      );
      const mid = start.clone().lerp(end, 0.52);
      mid.y += 0.55;
      const sub = taperedTubeGeometry([start, mid, end], sp.r0 * 0.42, 0.045, 9, 6);
      rootGroup.add(new THREE.Mesh(sub.geo, barkMat));
      leafAnchors.push(end.clone(), mid.clone());

      // Hang delicious glowing rosy orchard fruits under lower graceful limbs
      if (s === 0 || s === 2) {
        const fp = sub.curve.getPointAt(0.68);
        fruitAnchors.push(fp.clone().add(new THREE.Vector3((Math.random() - 0.5) * 0.5, -0.35, (Math.random() - 0.5) * 0.5)));
        fruitAnchors.push(end.clone().add(new THREE.Vector3((Math.random() - 0.5) * 0.7, -0.45, (Math.random() - 0.5) * 0.7)));
      }
    }
  });

  // Crown apex clusters for full lush rounded silhouette
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2;
    const rad = 1.4 + (i % 3) * 1.4;
    leafAnchors.push(new THREE.Vector3(Math.cos(a) * rad, 11.4 + (i % 3) * 1.1, Math.sin(a) * rad));
  }

  // 4. Lush Animated Wind-Swaying Canopy Leaves (Instanced crossed cards)
  const leafCardGeo = new THREE.PlaneGeometry(2.55, 2.55);
  const leafPerAnchor = isMobile ? 4 : 7;
  const leafTotal = leafAnchors.length * leafPerAnchor;
  const leafMat = new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uTex: { value: textures.leafCluster },
      uSunDir: { value: SUN_DIR.clone() },
      uIsBlossom: { value: 0.0 },
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      attribute vec3 aOffset;
      attribute float aScale;
      attribute float aSeed;
      varying vec2 vUv;
      varying vec3 vWorldPos;
      varying float vShade;
      void main() {
        vUv = uv;
        // Billowing foliage wind flutter
        float sway = sin(uTime * 1.35 + aOffset.x * 0.45 + aOffset.z * 0.42 + aSeed * 6.283) * 0.22;
        float rustle = cos(uTime * 2.8 + aSeed * 25.0) * 0.07;
        vec3 p = position * aScale;
        vec3 instPos = aOffset + vec3(sway + rustle, sin(uTime * 1.1 + aSeed * 12.0) * 0.09, sway * 0.65);

        // Rotate cards naturally around Y + slight tilt
        float ang = aSeed * 6.283;
        float cs = cos(ang);
        float sn = sin(ang);
        p.xz = mat2(cs, -sn, sn, cs) * p.xz;
        p.xy = mat2(cos(aSeed * 0.9 - 0.45), -sin(aSeed * 0.9 - 0.45), sin(aSeed * 0.9 - 0.45), cos(aSeed * 0.9 - 0.45)) * p.xy;

        vec4 wp = modelMatrix * vec4(instPos + p, 1.0);
        vWorldPos = wp.xyz;
        // Canopy inner ambient occlusion + crown sunlit warmth
        vShade = clamp((instPos.y - 6.0) / 7.5, 0.0, 1.0);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uTex;
      uniform vec3 uSunDir;
      uniform float uIsBlossom;
      varying vec2 vUv;
      varying vec3 vWorldPos;
      varying float vShade;
      void main() {
        vec4 tex = texture2D(uTex, vUv);
        if (tex.a < 0.42) discard;

        vec3 toSun = normalize(uSunDir);
        vec3 dirFromCenter = normalize(vec3(vWorldPos.x, max(0.2, vWorldPos.y - 9.0), vWorldPos.z) + 0.001);
        float sunSide = smoothstep(-0.4, 0.85, dot(dirFromCenter, toSun));
        vec3 viewDir = normalize(cameraPosition - vWorldPos);
        float rimGlow = pow(max(0.0, dot(-viewDir, toSun)), 2.5) * 0.45;

        vec3 col = tex.rgb * mix(0.54, 1.12, vShade);
        if (uIsBlossom < 0.5) col *= vec3(0.42, 0.72, 0.45); // deep green leaves
        vec3 tint = mix(vec3(0.48, 0.52, 0.72), vec3(1.16, 0.84, 0.64), sunSide);
        col *= tint;
        col += (uIsBlossom > 0.5 ? vec3(1.0, 0.72, 0.78) : vec3(0.85, 0.62, 0.28)) * rimGlow * (0.5 + 0.5 * vShade);
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });

  const makeCanopyInstanced = (count, tex, scaleMin, scaleMax, isBlossom) => {
    const geo = leafCardGeo.clone();
    const offsets = new Float32Array(count * 3);
    const scales = new Float32Array(count);
    const seeds = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      const a = leafAnchors[i % leafAnchors.length];
      offsets[i * 3] = a.x + (Math.random() - 0.5) * 2.4;
      offsets[i * 3 + 1] = a.y + (Math.random() - 0.5) * 1.9;
      offsets[i * 3 + 2] = a.z + (Math.random() - 0.5) * 2.4;
      scales[i] = scaleMin + Math.random() * (scaleMax - scaleMin);
      seeds[i] = Math.random();
    }
    geo.setAttribute('aOffset', new THREE.InstancedBufferAttribute(offsets, 3));
    geo.setAttribute('aScale', new THREE.InstancedBufferAttribute(scales, 1));
    geo.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seeds, 1));
    const mat = leafMat.clone();
    mat.uniforms.uTex.value = tex;
    mat.uniforms.uIsBlossom.value = isBlossom ? 1.0 : 0.0;
    const mesh = new THREE.InstancedMesh(geo, mat, count);
    mesh.frustumCulled = false;
    rootGroup.add(mesh);
    return mat;
  };

  const canopyLeafMat = makeCanopyInstanced(leafTotal, textures.leafCluster, 0.85, 1.38, false);
  const blossomCount = Math.floor(leafAnchors.length * (isMobile ? 1.1 : 1.7));
  const canopyBlossomMat = makeCanopyInstanced(blossomCount, textures.blossom, 0.44, 0.76, true);

  // 5. Realistic Rosy Orchard Fruits hanging from lower boughs
  const fruitMat = new THREE.MeshStandardMaterial({
    map: textures.fruit,
    roughness: 0.34,
    metalness: 0.04,
  });
  const fruitStemMat = new THREE.MeshStandardMaterial({ color: '#3b2c1a', roughness: 0.9 });
  const fruitGeo = new THREE.SphereGeometry(0.145, 12, 10);
  fruitGeo.scale(1.0, 0.94, 1.0);
  const stemGeo = new THREE.CylinderGeometry(0.012, 0.01, 0.16, 5);
  const hangingFruits = [];
  fruitAnchors.forEach((fp, i) => {
    const fGroup = new THREE.Group();
    fGroup.position.copy(fp);
    const fMesh = new THREE.Mesh(fruitGeo, fruitMat);
    fMesh.position.y = -0.14;
    const sMesh = new THREE.Mesh(stemGeo, fruitStemMat);
    sMesh.position.y = -0.02;
    fGroup.add(fMesh, sMesh);
    rootGroup.add(fGroup);
    hangingFruits.push({ group: fGroup, phase: i * 1.1 });
  });

  // 6. Three Animated Squirrels!
  const sq1 = createSquirrel(textures.squirrelFur); // Perched on thick lower branch facing clearing
  const branchPoint = boughCurves[0].getPointAt(0.32);
  sq1.squirrel.position.set(branchPoint.x, branchPoint.y + 0.28, branchPoint.z);
  sq1.squirrel.rotation.y = Math.PI * 0.75;
  rootGroup.add(sq1.squirrel);

  const sq2 = createSquirrel(textures.squirrelFur); // Climbing playfully up/down main trunk
  rootGroup.add(sq2.squirrel);

  const sq3 = createSquirrel(textures.squirrelFur); // Hopping on a mossy root beside wildflowers
  sq3.squirrel.position.set(-2.35, 0.18, 2.05);
  sq3.squirrel.rotation.y = 0.8;
  rootGroup.add(sq3.squirrel);

  // 7. Cozy Grass Blades Patch beneath the Giant Tree
  const grassCount = isMobile ? 1600 : 3200;
  const bladeGeo = new THREE.PlaneGeometry(0.085, 0.48, 1, 4);
  const bp = bladeGeo.attributes.position;
  for (let i = 0; i < bp.count; i++) {
    const y = bp.getY(i) + 0.24;
    const t = Math.max(0, Math.min(1, y / 0.48));
    bp.setX(i, bp.getX(i) * (1 - t * 0.88));
    bp.setY(i, y);
    bp.setZ(i, Math.pow(t, 1.8) * 0.09);
  }
  bladeGeo.computeVertexNormals();

  const gOff = new Float32Array(grassCount * 2);
  const gScale = new Float32Array(grassCount);
  const gSeed = new Float32Array(grassCount);
  let gi = 0;
  while (gi < grassCount) {
    const rad = Math.sqrt(Math.random()) * (CLEARING_RADIUS + 0.9);
    if (rad < 1.35) continue; // Keep inside trunk radius clear
    const ang = Math.random() * Math.PI * 2;
    gOff[gi * 2] = Math.cos(ang) * rad;
    gOff[gi * 2 + 1] = Math.sin(ang) * rad;
    gScale[gi] = 0.65 + Math.random() * 0.95;
    gSeed[gi] = Math.random();
    gi++;
  }
  bladeGeo.setAttribute('aOffset', new THREE.InstancedBufferAttribute(gOff, 2));
  bladeGeo.setAttribute('aScale', new THREE.InstancedBufferAttribute(gScale, 1));
  bladeGeo.setAttribute('aSeed', new THREE.InstancedBufferAttribute(gSeed, 1));

  const grassMat = new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uSunDir: { value: SUN_DIR.clone() },
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      attribute vec2 aOffset;
      attribute float aScale;
      attribute float aSeed;
      varying float vH;
      varying float vSeed;
      varying vec3 vWorldPos;
      void main() {
        vSeed = aSeed;
        float t = clamp(position.y / 0.48, 0.0, 1.0);
        vH = t;
        float ang = aSeed * 6.283;
        vec3 p = position * aScale;
        p.xz = mat2(cos(ang), -sin(ang), sin(ang), cos(ang)) * p.xz;

        float sway = sin(uTime * 1.9 + aOffset.x * 0.55 + aOffset.y * 0.48 + aSeed * 6.28) * 0.095 * t * t;
        p.x += sway;
        p.z += sway * 0.5;

        // Follow subtle mound height near origin
        float d2 = dot(aOffset, aOffset);
        float y = exp(-d2 / (6.8 * 6.8)) * 0.38;
        vec3 wp = vec3(aOffset.x + p.x, y - 0.14 + p.y, aOffset.y + p.z);
        vWorldPos = wp;
        gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uSunDir;
      varying float vH;
      varying float vSeed;
      varying vec3 vWorldPos;
      void main() {
        vec3 rootCol = vec3(0.09, 0.18, 0.08);
        vec3 tipCol = mix(vec3(0.32, 0.52, 0.21), vec3(0.46, 0.62, 0.26), vSeed);
        vec3 col = mix(rootCol, tipCol, vH);
        // Soft warm sunset rim
        vec3 viewDir = normalize(cameraPosition - vWorldPos);
        float back = pow(max(0.0, dot(-viewDir, normalize(uSunDir))), 2.6) * vH * 0.42;
        col += vec3(0.75, 0.68, 0.28) * back;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const grassMesh = new THREE.InstancedMesh(bladeGeo, grassMat, grassCount);
  grassMesh.frustumCulled = false;
  scene.add(grassMesh);

  // 8. Tiny Wildflowers (white daisies, buttercups, soft blush buds, lavender) swaying on the grass!
  const wfGroup = new THREE.Group();
  const wfCount = isMobile ? 160 : 280;
  const wfColors = ['#fff9ee', '#ffebf0', '#ffe38a', '#dfd0ff', '#ffc2cf'];
  const wfStemMat = new THREE.MeshStandardMaterial({ color: '#395d2d', roughness: 0.85 });
  const wfCenterMat = new THREE.MeshStandardMaterial({ color: '#e8ad38', roughness: 0.7 });
  const wfPetalMats = wfColors.map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.6 }));

  const wfStemGeo = new THREE.CylinderGeometry(0.008, 0.01, 0.26, 4);
  wfStemGeo.translate(0, 0.13, 0);
  const wfCenterGeo = new THREE.SphereGeometry(0.026, 6, 6);
  const wfPetalGeo = new THREE.CircleGeometry(0.032, 5);
  const wildflowerSway = [];

  for (let i = 0; i < wfCount; i++) {
    const rad = 1.9 + Math.sqrt(Math.random()) * (CLEARING_RADIUS - 1.7);
    const ang = Math.random() * Math.PI * 2;
    const wx = Math.cos(ang) * rad;
    const wz = Math.sin(ang) * rad;
    const wy = getTerrainHeight(wx, wz);

    const flower = new THREE.Group();
    flower.position.set(wx, wy - 0.02, wz);
    const stem = new THREE.Mesh(wfStemGeo, wfStemMat);
    const sc = 0.65 + Math.random() * 0.75;
    flower.scale.setScalar(sc);

    const head = new THREE.Group();
    head.position.y = 0.26;
    const center = new THREE.Mesh(wfCenterGeo, wfCenterMat);
    head.add(center);

    const pMat = wfPetalMats[i % wfPetalMats.length];
    const pCount = 5 + (i % 2);
    for (let p = 0; p < pCount; p++) {
      const pa = (p / pCount) * Math.PI * 2;
      const pm = new THREE.Mesh(wfPetalGeo, pMat);
      pm.position.set(Math.cos(pa) * 0.042, 0.005, Math.sin(pa) * 0.042);
      pm.rotation.x = -Math.PI * 0.44;
      pm.rotation.z = pa;
      head.add(pm);
    }
    flower.add(stem, head);
    wfGroup.add(flower);
    wildflowerSway.push({ flower, phase: Math.random() * Math.PI * 2, wx, wz });
  }
  scene.add(wfGroup);

  // 9. Gentle Glowing Twilight Fireflies beneath the Giant Tree Canopy
  const ffCount = isMobile ? 36 : 64;
  const ffPos = new Float32Array(ffCount * 3);
  const ffSeeds = new Float32Array(ffCount * 2);
  for (let i = 0; i < ffCount; i++) {
    const r = 1.8 + Math.random() * 8.2;
    const a = Math.random() * Math.PI * 2;
    ffPos[i * 3] = Math.cos(a) * r;
    ffPos[i * 3 + 1] = 0.8 + Math.random() * 4.5;
    ffPos[i * 3 + 2] = Math.sin(a) * r;
    ffSeeds[i * 2] = Math.random() * Math.PI * 2;
    ffSeeds[i * 2 + 1] = 0.4 + Math.random() * 0.9;
  }
  const ffGeo = new THREE.BufferGeometry();
  ffGeo.setAttribute('position', new THREE.BufferAttribute(ffPos, 3));
  ffGeo.setAttribute('aSeed', new THREE.BufferAttribute(ffSeeds, 2));
  const ffMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uSprite: { value: textures.glow },
      uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
    },
    vertexShader: /* glsl */ `
      attribute vec2 aSeed;
      uniform float uTime;
      uniform float uPixelRatio;
      varying float vPulse;
      void main() {
        vec3 p = position;
        p.x += sin(uTime * 0.45 * aSeed.y + aSeed.x) * 0.8;
        p.y += cos(uTime * 0.65 * aSeed.y + aSeed.x * 1.7) * 0.45;
        p.z += sin(uTime * 0.38 * aSeed.y + aSeed.x * 2.3) * 0.8;
        vPulse = smoothstep(-0.2, 0.95, sin(uTime * (1.2 + aSeed.y) + aSeed.x * 5.0));
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_PointSize = (18.0 + vPulse * 14.0) * uPixelRatio / max(1.0, -mv.z) * 4.5;
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uSprite;
      varying float vPulse;
      void main() {
        vec4 tex = texture2D(uSprite, gl_PointCoord);
        gl_FragColor = vec4(vec3(1.0, 0.88, 0.52), tex.a * vPulse * 0.9);
      }
    `,
  });
  scene.add(new THREE.Points(ffGeo, ffMat));

  return {
    rootGroup,
    update(elapsed) {
      canopyLeafMat.uniforms.uTime.value = elapsed;
      canopyBlossomMat.uniforms.uTime.value = elapsed;
      grassMat.uniforms.uTime.value = elapsed;
      ffMat.uniforms.uTime.value = elapsed;

      // Gentle fruit bobbing on branches
      for (const f of hangingFruits) {
        f.group.rotation.z = Math.sin(elapsed * 1.2 + f.phase) * 0.08;
        f.group.rotation.x = Math.cos(elapsed * 0.95 + f.phase) * 0.06;
      }

      // Gentle wildflower sway in the grass clearing
      for (const wf of wildflowerSway) {
        const s = Math.sin(elapsed * 1.65 + wf.wx * 0.6 + wf.wz * 0.5 + wf.phase) * 0.13;
        wf.flower.rotation.z = s;
        wf.flower.rotation.x = s * 0.55;
      }

      // Squirrel 1: Perched happily on lower bough, twitching bushy tail & looking curiously
      sq1.tailGroup.rotation.x = Math.sin(elapsed * 4.2) * 0.18;
      sq1.headGroup.rotation.y = Math.sin(elapsed * 1.4) * 0.45;
      sq1.headGroup.rotation.x = Math.sin(elapsed * 3.1) * 0.08;

      // Squirrel 2: Playfully scurrying up & down the giant trunk in a curved spiral!
      const climbT = (Math.sin(elapsed * 0.42) * 0.5 + 0.5);
      const climbY = 1.6 + climbT * 3.6;
      const climbAng = -0.65 + Math.sin(elapsed * 0.32) * 0.5;
      const trunkR = THREE.MathUtils.lerp(1.22, 0.86, climbT);
      sq2.squirrel.position.set(Math.cos(climbAng) * trunkR, climbY, Math.sin(climbAng) * trunkR);
      sq2.squirrel.rotation.set(Math.cos(elapsed * 0.42) > 0 ? -Math.PI * 0.48 : Math.PI * 0.48, -climbAng + Math.PI * 0.5, 0);
      sq2.tailGroup.rotation.x = Math.sin(elapsed * 7.5) * 0.22;

      // Squirrel 3: Hopping playfully on the grassy mound beside the roots
      const hopPhase = Math.max(0, Math.sin(elapsed * 2.8));
      sq3.squirrel.position.y = 0.18 + hopPhase * 0.11;
      sq3.squirrel.rotation.y = 0.8 + Math.sin(elapsed * 0.55) * 0.55;
      sq3.tailGroup.rotation.x = Math.sin(elapsed * 5.2) * 0.24;
      sq3.headGroup.rotation.y = Math.cos(elapsed * 1.8) * 0.38;
    },
  };
}
