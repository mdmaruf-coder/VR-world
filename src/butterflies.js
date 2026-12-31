import * as THREE from 'three';
import { getTerrainHeight } from './terrain.js';

function createButterflyMesh(wingTex) {
  const group = new THREE.Group();

  const bodyMat = new THREE.MeshStandardMaterial({ color: '#1b141a', roughness: 0.7 });
  const thorax = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.006, 0.095, 5), bodyMat);
  thorax.rotation.x = Math.PI / 2;
  group.add(thorax);

  const wingMat = new THREE.MeshBasicMaterial({
    map: wingTex,
    transparent: true,
    alphaTest: 0.25,
    side: THREE.DoubleSide,
  });

  // Left and right hinged wing planes pivoted cleanly along the center body
  const makeHalf = (side) => {
    const pivot = new THREE.Group();
    const wGeo = new THREE.PlaneGeometry(0.16, 0.16);
    wGeo.rotateX(-Math.PI / 2);
    wGeo.translate(0.08, 0, 0);
    const mesh = new THREE.Mesh(wGeo, wingMat);
    if (side === -1) mesh.scale.x = -1;
    pivot.add(mesh);
    return pivot;
  };

  const leftWing = makeHalf(-1);
  const rightWing = makeHalf(1);
  group.add(leftWing, rightWing);

  return { group, leftWing, rightWing };
}

export function createButterflies(scene, textures, isMobile) {
  const root = new THREE.Group();
  scene.add(root);

  const total = isMobile ? 28 : 44;
  const companionCount = isMobile ? 12 : 16; // Orbit lovingly around the player ("her")!
  const entries = [];

  for (let i = 0; i < total; i++) {
    const tex = textures.butterflyWings[i % textures.butterflyWings.length];
    const bf = createButterflyMesh(tex);
    const isCompanion = i < companionCount;
    const scale = (isCompanion ? 0.72 : 0.75) + Math.random() * 0.36;
    bf.group.scale.setScalar(scale);

    const entry = {
      ...bf,
      isCompanion,
      orbitRadius: isCompanion ? 2.6 + Math.random() * 4.2 : 3.2 + Math.random() * 14.0,
      orbitSpeed: (isCompanion ? 0.32 : 0.2) + Math.random() * 0.34,
      orbitAngle: Math.random() * Math.PI * 2,
      baseHeight: isCompanion ? 1.15 + Math.random() * 1.35 : 1.05 + Math.random() * 3.6,
      flapSpeed: 9.5 + Math.random() * 6.5,
      phase: Math.random() * Math.PI * 2,
      pos: new THREE.Vector3(),
      prevPos: new THREE.Vector3(),
      dir: Math.random() > 0.5 ? 1 : -1,
    };

    root.add(bf.group);
    entries.push(entry);
  }

  return {
    root,
    update(dt, elapsed, playerPos) {
      for (const e of entries) {
        e.prevPos.copy(e.pos);
        const ang = e.orbitAngle + elapsed * e.orbitSpeed * e.dir;
        const wobbleR = Math.sin(elapsed * 0.9 + e.phase) * (e.isCompanion ? 0.65 : 1.5);
        const r = Math.max(e.isCompanion ? 2.35 : 2.1, e.orbitRadius + wobbleR);

        // Companion butterflies stay lovingly around her wherever she explores in the endless garden;
        // Others float gracefully around the giant tree blossoms & surrounding tulip rows!
        const cx = e.isCompanion ? playerPos.x : playerPos.x * 0.35;
        const cz = e.isCompanion ? playerPos.z : playerPos.z * 0.35;

        const tx = cx + Math.cos(ang) * r;
        const tz = cz + Math.sin(ang) * r;
        const gy = getTerrainHeight(tx, tz);
        const ty = gy + e.baseHeight + Math.sin(elapsed * 1.85 + e.phase) * 0.42;

        // Smooth organic butterfly drift
        if (e.pos.lengthSq() === 0) {
          e.pos.set(tx, ty, tz);
        } else {
          e.pos.x = THREE.MathUtils.lerp(e.pos.x, tx, Math.min(1, dt * 2.2));
          e.pos.y = THREE.MathUtils.lerp(e.pos.y, ty, Math.min(1, dt * 2.5));
          e.pos.z = THREE.MathUtils.lerp(e.pos.z, tz, Math.min(1, dt * 2.2));
        }

        e.group.position.copy(e.pos);
        if (e.pos.distanceToSquared(e.prevPos) > 0.000001) {
          e.group.lookAt(
            e.pos.x + (e.pos.x - e.prevPos.x),
            e.pos.y + (e.pos.y - e.prevPos.y) * 0.4,
            e.pos.z + (e.pos.z - e.prevPos.z)
          );
        }

        // Graceful flapping with subtle glide pauses
        const flapCycle = Math.sin(elapsed * e.flapSpeed + e.phase);
        const wingAngle = flapCycle * 0.92 + 0.14;
        e.leftWing.rotation.z = -wingAngle;
        e.rightWing.rotation.z = wingAngle;
      }
    },
  };
}
