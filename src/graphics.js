// Graphics upgrade layer — post-processing, shadows, softbox key light,
// fake volumetric god-ray shafts, a small reflective pond, and pollen
// particles. Everything here is additive: it does not touch letters,
// controls, UI, or gameplay. Phone-performance-safe via isMobile scaling.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';
import { SUN_DIR } from './skyIntro.js';
import { getTerrainHeight } from './terrain.js';

// Small deterministic value-noise for procedural displacement / scattering.
function hash2(x, y) {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s);
}
function vnoise(x, y) {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  return (
    hash2(ix, iy) * (1 - ux) * (1 - uy) +
    hash2(ix + 1, iy) * ux * (1 - uy) +
    hash2(ix, iy + 1) * (1 - ux) * uy +
    hash2(ix + 1, iy + 1) * ux * uy
  );
}

export function createGraphicsFX(scene, renderer, camera, textures, isMobile, opts = {}) {
  const { sunsetLight = null, treeSystem = null, letterbox = null } = opts;
  const group = new THREE.Group();
  scene.add(group);

  // ---------------------------------------------------------------
  // 1. Shadow mapping (PCFSoft). Casters: trunk/branches/roots,
  //    fruit, squirrels, letterbox. NOT the instanced tulips/grass/
  //    canopy cards (custom instancing shaders have no depth pass,
  //    and thousands of casters would kill phone frame rate).
  // ---------------------------------------------------------------
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  if (sunsetLight) {
    sunsetLight.castShadow = true;
    sunsetLight.shadow.mapSize.set(2048, 2048);
    // Tight ortho frustum around tree + clearing + letterbox + spawn.
    const sc = sunsetLight.shadow.camera;
    sc.left = -19;
    sc.right = 19;
    sc.top = 19;
    sc.bottom = -19;
    sc.near = 30;
    sc.far = 150;
    sc.updateProjectionMatrix();
    sunsetLight.shadow.bias = -0.0004;
    sunsetLight.shadow.normalBias = 0.06;
    sunsetLight.target.position.set(0, 0, 4);
    scene.add(sunsetLight.target);
  }

  const enableCast = (root, { skipInstanced = true } = {}) => {
    if (!root) return;
    root.traverse((o) => {
      if (!o.isMesh) return;
      if (skipInstanced && o.isInstancedMesh) return;
      if (o.material && o.material.visible === false) return; // hit targets
      if (o.material && o.material.transparent && o.material.blending === THREE.AdditiveBlending) return;
      o.castShadow = true;
      o.receiveShadow = true;
    });
  };
  if (treeSystem) enableCast(treeSystem.rootGroup);
  if (letterbox) enableCast(letterbox.group);

  // The ground carpet is a custom ShaderMaterial (no shadow chunks), so
  // shadows land on a terrain-conforming ShadowMaterial overlay instead.
  {
    const radius = 16;
    const geo = new THREE.CircleGeometry(radius, 72, 0, Math.PI * 2);
    geo.rotateX(-Math.PI / 2);
    // Subdivide-ish displacement: CircleGeometry is a fan, so displace the
    // rim + centre; interior follows via a second ring geometry below.
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      pos.setY(i, getTerrainHeight(x, z) + 0.035);
    }
    geo.computeVertexNormals();
    const catcher = new THREE.Mesh(
      geo,
      new THREE.ShadowMaterial({ opacity: 0.34, depthWrite: false })
    );
    catcher.receiveShadow = true;
    catcher.renderOrder = 1;
    group.add(catcher);

    // Inner disc with real subdivision so the mound curvature is followed.
    const inner = new THREE.PlaneGeometry(20, 20, 40, 40);
    inner.rotateX(-Math.PI / 2);
    const ip = inner.attributes.position;
    for (let i = 0; i < ip.count; i++) {
      const x = ip.getX(i);
      const z = ip.getZ(i);
      ip.setY(i, getTerrainHeight(x, z) + 0.04);
    }
    inner.computeVertexNormals();
    const innerCatcher = new THREE.Mesh(
      inner,
      new THREE.ShadowMaterial({ opacity: 0.34, depthWrite: false })
    );
    innerCatcher.receiveShadow = true;
    innerCatcher.renderOrder = 1;
    group.add(innerCatcher);
  }

  // ---------------------------------------------------------------
  // 2. Softbox key light: large warm RectAreaLight from the sunset
  //    side, giving soft wrap-around key light on PBR surfaces
  //    (trunk bark, letterbox metal, fruit, pond rocks).
  // ---------------------------------------------------------------
  RectAreaLightUniformsLib.init();
  const softbox = new THREE.RectAreaLight('#e87a4a', 0.9, 26, 15);
  softbox.position.copy(SUN_DIR).multiplyScalar(34);
  softbox.position.y = 13;
  softbox.lookAt(0, 2, 4);
  group.add(softbox);

  // ---------------------------------------------------------------
  // 3. Volumetric light (fake god-ray shafts): crossed additive
  //    shader planes angled along the sunset direction through the
  //    canopy, noise-animated, very subtle.
  // ---------------------------------------------------------------
  const rayUniformsList = [];
  {
    const lightTravel = SUN_DIR.clone().negate().normalize(); // sun -> garden
    const shaftSpecs = [
      { x: -3.4, y: 8.6, z: -2.6, w: 1.7, len: 17, o: 0.085 },
      { x: -1.2, y: 9.4, z: -3.4, w: 1.1, len: 18, o: 0.07 },
      { x: 1.4, y: 9.0, z: -2.8, w: 1.45, len: 17, o: 0.08 },
      { x: 3.6, y: 8.2, z: -2.0, w: 0.95, len: 15, o: 0.06 },
      { x: -5.4, y: 7.6, z: -1.4, w: 1.25, len: 15, o: 0.055 },
      { x: 5.6, y: 7.8, z: -1.6, w: 1.15, len: 15, o: 0.05 },
    ];
    const up = new THREE.Vector3(0, 1, 0);
    const quat = new THREE.Quaternion().setFromUnitVectors(up, lightTravel.clone().negate());

    shaftSpecs.forEach((sp, idx) => {
      const uniforms = {
        uTime: { value: 0 },
        uOpacity: { value: sp.o },
        uSeed: { value: idx * 7.31 },
        uColor: { value: new THREE.Color('#ffc98f') },
      };
      rayUniformsList.push(uniforms);
      const mat = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        uniforms,
        vertexShader: /* glsl */ `
          varying vec2 vUv;
          void main() {
            vUv = uv;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: /* glsl */ `
          uniform float uTime;
          uniform float uOpacity;
          uniform float uSeed;
          uniform vec3 uColor;
          varying vec2 vUv;
          float hash(float n) { return fract(sin(n) * 43758.5453); }
          float noise(vec2 p) {
            vec2 i = floor(p); vec2 f = fract(p);
            f = f * f * (3.0 - 2.0 * f);
            return mix(mix(hash(i.x + i.y * 57.0), hash(i.x + 1.0 + i.y * 57.0), f.x),
                       mix(hash(i.x + (i.y + 1.0) * 57.0), hash(i.x + 1.0 + (i.y + 1.0) * 57.0), f.x), f.y);
          }
          void main() {
            // Fade at both ends of the shaft and across its width.
            float along = smoothstep(0.0, 0.28, vUv.y) * (1.0 - smoothstep(0.62, 1.0, vUv.y));
            float across = pow(sin(vUv.x * 3.14159), 1.6);
            float streaks = 0.55 + 0.45 * noise(vec2(vUv.x * 5.0 + uSeed, vUv.y * 2.2 - uTime * 0.045));
            float breathe = 0.82 + 0.18 * sin(uTime * 0.35 + uSeed * 3.0);
            float a = uOpacity * along * across * streaks * breathe;
            gl_FragColor = vec4(uColor, a);
          }
        `,
      });
      const geo = new THREE.PlaneGeometry(sp.w, sp.len, 1, 1);
      geo.translate(0, -sp.len * 0.32, 0); // pivot near the canopy end
      for (let k = 0; k < 2; k++) {
        const plane = new THREE.Mesh(geo, mat);
        plane.position.set(sp.x, sp.y, sp.z);
        plane.quaternion.copy(quat);
        if (k === 1) plane.rotateY(Math.PI / 2); // crossed pair, never edge-on
        plane.renderOrder = 6;
        plane.frustumCulled = false;
        group.add(plane);
      }
    });
  }

  // ---------------------------------------------------------------
  // 4. Reflective pond: one small pond at the clearing edge, left
  //    of the spawn -> letterbox path. Procedural noise-displaced
  //    rim, instanced scattered rocks with per-instance colour /
  //    roughness variation, custom fresnel water shader with
  //    animated ripple normals + sun specular glint.
  // ---------------------------------------------------------------
  const pondUniforms = {
    uTime: { value: 0 },
    uSunDir: { value: SUN_DIR.clone() },
    uSkyHorizon: { value: new THREE.Color('#e8907c') },
    uSkyZenith: { value: new THREE.Color('#3d3a63') },
    uDeep: { value: new THREE.Color('#1d2b3a') },
  };
  {
    const cx = -4.9;
    const cz = 5.9;
    const rx = 1.95;
    const rz = 1.35;
    const rot = 0.5;
    const waterY = getTerrainHeight(cx, cz) + 0.045;

    // Dark wet-earth rim under the water edge.
    const rimGeo = new THREE.CircleGeometry(1, 56);
    rimGeo.rotateX(-Math.PI / 2);
    const rp = rimGeo.attributes.position;
    for (let i = 0; i < rp.count; i++) {
      const x = rp.getX(i);
      const z = rp.getZ(i);
      const d = Math.hypot(x, z);
      if (d > 0.01) {
        const ang = Math.atan2(z, x);
        const wobble = 1 + (vnoise(Math.cos(ang) * 2.2 + 9, Math.sin(ang) * 2.2 + 4) - 0.5) * 0.34;
        rp.setX(i, x * wobble);
        rp.setZ(i, z * wobble);
      }
    }
    rimGeo.computeVertexNormals();
    const rim = new THREE.Mesh(
      rimGeo,
      new THREE.MeshStandardMaterial({
        color: '#2e2a20',
        roughness: 0.55, // wet earth: lower roughness than dry ground
        metalness: 0.0,
        bumpMap: textures.bark ? textures.bark.bumpMap : null,
        bumpScale: 0.05,
      })
    );
    rim.scale.set(rx * 1.22, 1, rz * 1.22);
    rim.rotation.y = rot;
    rim.position.set(cx, waterY - 0.03, cz);
    rim.receiveShadow = true;
    group.add(rim);

    // Water surface.
    const waterGeo = new THREE.CircleGeometry(1, 56);
    waterGeo.rotateX(-Math.PI / 2);
    const wp = waterGeo.attributes.position;
    for (let i = 0; i < wp.count; i++) {
      const x = wp.getX(i);
      const z = wp.getZ(i);
      const d = Math.hypot(x, z);
      if (d > 0.01) {
        const ang = Math.atan2(z, x);
        const wobble = 1 + (vnoise(Math.cos(ang) * 2.2 + 9, Math.sin(ang) * 2.2 + 4) - 0.5) * 0.3;
        wp.setX(i, x * wobble);
        wp.setZ(i, z * wobble);
      }
    }
    const waterMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: pondUniforms,
      vertexShader: /* glsl */ `
        varying vec3 vWorldPos;
        varying vec2 vLocal;
        void main() {
          vLocal = position.xz;
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform vec3 uSunDir;
        uniform vec3 uSkyHorizon;
        uniform vec3 uSkyZenith;
        uniform vec3 uDeep;
        varying vec3 vWorldPos;
        varying vec2 vLocal;
        float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float noise(vec2 p) {
          vec2 i = floor(p); vec2 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x),
                     mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
        }
        void main() {
          // Animated ripple normal from scrolling value noise.
          vec2 p = vWorldPos.xz * 2.6;
          float e = 0.09;
          float h  = noise(p + vec2(uTime * 0.16, uTime * 0.11));
          float hx = noise(p + vec2(e, 0.0) + vec2(uTime * 0.16, uTime * 0.11));
          float hz = noise(p + vec2(0.0, e) + vec2(uTime * 0.16, uTime * 0.11));
          float h2  = noise(p * 2.7 - vec2(uTime * 0.23, uTime * 0.17));
          float h2x = noise(p * 2.7 + vec2(e, 0.0) - vec2(uTime * 0.23, uTime * 0.17));
          float h2z = noise(p * 2.7 + vec2(0.0, e) - vec2(uTime * 0.23, uTime * 0.17));
          vec3 n = normalize(vec3(
            -((hx - h) + (h2x - h2) * 0.6) * 1.6,
            1.0,
            -((hz - h) + (h2z - h2) * 0.6) * 1.6
          ));
          vec3 viewDir = normalize(cameraPosition - vWorldPos);
          float fresnel = pow(1.0 - max(dot(viewDir, n), 0.0), 3.0);
          fresnel = mix(0.22, 1.0, fresnel);
          // Twilight sky reflection: warm toward the sunset side.
          vec3 reflDir = reflect(-viewDir, n);
          float sunAmount = pow(max(dot(reflDir, normalize(uSunDir)), 0.0), 3.0);
          vec3 skyCol = mix(uSkyZenith, uSkyHorizon, clamp(1.0 - reflDir.y, 0.0, 1.0));
          skyCol += vec3(1.0, 0.55, 0.3) * sunAmount * 0.55;
          vec3 col = mix(uDeep, skyCol, fresnel);
          // Sun specular glint on the ripples.
          vec3 halfVec = normalize(viewDir + normalize(uSunDir));
          float spec = pow(max(dot(n, halfVec), 0.0), 140.0);
          col += vec3(1.0, 0.62, 0.38) * spec * 1.6;
          // Soft shoreline fade.
          float edge = smoothstep(1.0, 0.82, length(vLocal));
          gl_FragColor = vec4(col, 0.92 * edge);
        }
      `,
    });
    const water = new THREE.Mesh(waterGeo, waterMat);
    water.scale.set(rx, 1, rz);
    water.rotation.y = rot;
    water.position.set(cx, waterY, cz);
    water.renderOrder = 3;
    group.add(water);

    // Instanced scattered rim rocks: procedural noise-displaced
    // dodecahedrons, per-instance colour variation (roughness feel).
    const rockGeo = new THREE.DodecahedronGeometry(0.16, 1);
    const rpos = rockGeo.attributes.position;
    const rv = new THREE.Vector3();
    for (let i = 0; i < rpos.count; i++) {
      rv.fromBufferAttribute(rpos, i);
      const n = vnoise(rv.x * 9 + 3, rv.y * 9 + rv.z * 7);
      rv.multiplyScalar(0.82 + n * 0.42);
      rv.y *= 0.62; // flattened, half-buried look
      rpos.setXYZ(i, rv.x, rv.y, rv.z);
    }
    rockGeo.computeVertexNormals();
    const rockMat = new THREE.MeshStandardMaterial({
      color: '#ffffff',
      roughness: 0.62,
      metalness: 0.02,
      bumpMap: textures.bark ? textures.bark.bumpMap : null,
      bumpScale: 0.04,
      flatShading: true,
    });
    const rockCount = 40;
    const rocks = new THREE.InstancedMesh(rockGeo, rockMat, rockCount);
    const dummy = new THREE.Object3D();
    const col = new THREE.Color();
    for (let i = 0; i < rockCount; i++) {
      const ang = (i / rockCount) * Math.PI * 2 + hash2(i, 7) * 0.35;
      const wobble = 1 + (vnoise(Math.cos(ang) * 2.2 + 9, Math.sin(ang) * 2.2 + 4) - 0.5) * 0.3;
      const lx = Math.cos(ang) * rx * wobble * (1.0 + hash2(i, 3) * 0.16);
      const lz = Math.sin(ang) * rz * wobble * (1.0 + hash2(i, 5) * 0.16);
      const wx = cx + lx * Math.cos(rot) - lz * Math.sin(rot);
      const wz = cz + lx * Math.sin(rot) + lz * Math.cos(rot);
      dummy.position.set(wx, getTerrainHeight(wx, wz) + 0.02, wz);
      dummy.rotation.set(hash2(i, 11) * 0.6, ang + hash2(i, 13) * 2.0, hash2(i, 17) * 0.6);
      const s = 0.55 + hash2(i, 19) * 1.15;
      dummy.scale.set(s, s * (0.7 + hash2(i, 23) * 0.5), s);
      dummy.updateMatrix();
      rocks.setMatrixAt(i, dummy.matrix);
      // Grey-warm variation; wetter (darker) rocks near the waterline.
      const tone = 0.32 + hash2(i, 29) * 0.3;
      col.setRGB(tone * 1.05, tone * 0.98, tone * 0.9);
      rocks.setColorAt(i, col);
    }
    rocks.instanceMatrix.needsUpdate = true;
    if (rocks.instanceColor) rocks.instanceColor.needsUpdate = true;
    rocks.castShadow = true;
    rocks.receiveShadow = true;
    group.add(rocks);
  }

  // ---------------------------------------------------------------
  // 5. Pollen / firefly particle system drifting around the
  //    clearing (complements the existing canopy fireflies).
  // ---------------------------------------------------------------
  const pollenUniforms = {
    uTime: { value: 0 },
    uSprite: { value: textures.glow },
    uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
  };
  {
    const count = 900;
    const pos = new Float32Array(count * 3);
    const seeds = new Float32Array(count * 2);
    for (let i = 0; i < count; i++) {
      const r = 1.6 + Math.sqrt(hash2(i, 31)) * 10.5;
      const a = hash2(i, 37) * Math.PI * 2;
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r + 2.0;
      pos[i * 3] = x;
      pos[i * 3 + 1] = getTerrainHeight(x, z) + 0.3 + hash2(i, 41) * 2.3;
      pos[i * 3 + 2] = z;
      seeds[i * 2] = hash2(i, 43) * Math.PI * 2;
      seeds[i * 2 + 1] = 0.5 + hash2(i, 47);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 2));
    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: pollenUniforms,
      vertexShader: /* glsl */ `
        attribute vec2 aSeed;
        uniform float uTime;
        uniform float uPixelRatio;
        varying float vTwinkle;
        void main() {
          vec3 p = position;
          p.x += sin(uTime * 0.22 * aSeed.y + aSeed.x) * 0.9 + uTime * 0.0;
          p.y += sin(uTime * 0.4 * aSeed.y + aSeed.x * 2.1) * 0.32;
          p.z += cos(uTime * 0.18 * aSeed.y + aSeed.x * 1.3) * 0.9;
          vTwinkle = 0.35 + 0.65 * pow(0.5 + 0.5 * sin(uTime * (0.9 + aSeed.y) + aSeed.x * 6.0), 2.0);
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          gl_PointSize = (9.0 + vTwinkle * 10.0) * uPixelRatio / max(1.0, -mv.z) * 3.6;
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform sampler2D uSprite;
        varying float vTwinkle;
        void main() {
          vec4 tex = texture2D(uSprite, gl_PointCoord);
          gl_FragColor = vec4(vec3(1.0, 0.88, 0.45), tex.a * vTwinkle * 0.9);
        }
      `,
    });
    const points = new THREE.Points(geo, mat);
    points.frustumCulled = false;
    points.renderOrder = 7;
    group.add(points);
  }

  // ---------------------------------------------------------------
  // 6. Post-processing: subtle emissive bloom + ACES colour
  //    grading via OutputPass. Threshold is high so only the
  //    lantern, sun highlights, fireflies and specular glints
  //    bloom — no glow wash over the garden.
  // ---------------------------------------------------------------
  const pixelRatio = Math.min(window.devicePixelRatio || 1, 2.0);
  const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(window.innerWidth, window.innerHeight, { samples: 4, type: THREE.HalfFloatType }));
  composer.setPixelRatio(pixelRatio);
  composer.setSize(window.innerWidth, window.innerHeight);
  composer.addPass(new RenderPass(scene, camera));
  const bloomResolution = new THREE.Vector2(
    Math.max(2, Math.floor(window.innerWidth / 2)),
    Math.max(2, Math.floor(window.innerHeight / 2))
  );
  const bloomPass = new UnrealBloomPass(bloomResolution, 0.22, 0.45, 0.92);
  composer.addPass(bloomPass);
  composer.addPass(new OutputPass());
  // Slight exposure compensation: the composer chain now applies ACES +
  // sRGB once at OutputPass (custom shaders previously bypassed it).
  renderer.toneMappingExposure = 0.84;

  return {
    composer,
    bloomPass,
    update(dt, elapsed) {
      pondUniforms.uTime.value = elapsed;
      pollenUniforms.uTime.value = elapsed;
      for (const u of rayUniformsList) u.uTime.value = elapsed;
    },
    resize(w, h) {
      composer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2.0));
      composer.setSize(w, h);
      pollenUniforms.uPixelRatio.value = Math.min(window.devicePixelRatio || 1, 2);
    },
    render() {
      composer.render();
    },
  };
}
