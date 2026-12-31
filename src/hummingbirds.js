import * as THREE from 'three';

const BIRD_COLORS = [
  { body: '#0c9b72', throat: '#d83862', wings: '#8ff2da' }, // Emerald Ruby
  { body: '#1276b8', throat: '#5ce6ff', wings: '#9bd8ff' }, // Sapphire Teal
  { body: '#7c48b8', throat: '#ffbe66', wings: '#e0c4ff' }, // Amethyst Gold
  { body: '#1fa18a', throat: '#ff7ca8', wings: '#b4f5e8' }, // Jade Rose
  { body: '#c46632', throat: '#38d89c', wings: '#ffd0ad' }, // Copper Emerald
  { body: '#199bb0', throat: '#e288ff', wings: '#a8efff' }, // Turquoise Violet
];

function createSingleHummingbird(spec, textures, index) {
  const bird = new THREE.Group();

  const bodyMat = new THREE.MeshPhysicalMaterial({
    color: spec.body,
    metalness: 0.72,
    roughness: 0.24,
    iridescence: 0.9,
    iridescenceIOR: 1.4,
    clearcoat: 0.6,
  });
  const throatMat = new THREE.MeshPhysicalMaterial({
    color: spec.throat,
    emissive: new THREE.Color(spec.throat),
    emissiveIntensity: 0.28,
    metalness: 0.65,
    roughness: 0.22,
  });
  const beakMat = new THREE.MeshStandardMaterial({ color: '#1b1820', roughness: 0.4, metalness: 0.5 });
  const eyeMat = new THREE.MeshBasicMaterial({ color: '#0c0b10' });

  // Sleek aerodynamic body tilted slightly upward for authentic hummingbird hover
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.055, 12, 10), bodyMat);
  body.scale.set(0.76, 0.86, 1.85);
  body.rotation.x = -0.35;
  bird.add(body);

  // Shimmering gorget (throat jewel)
  const throat = new THREE.Mesh(new THREE.SphereGeometry(0.042, 10, 8), throatMat);
  throat.scale.set(0.75, 0.75, 1.1);
  throat.position.set(0, 0.024, 0.072);
  bird.add(throat);

  // Head
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.036, 10, 8), bodyMat);
  head.position.set(0, 0.058, 0.088);
  bird.add(head);

  // Tiny glossy eyes
  [-1, 1].forEach((s) => {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.008, 6, 6), eyeMat);
    eye.position.set(s * 0.024, 0.064, 0.112);
    bird.add(eye);
  });

  // Slender elongated beak
  const beak = new THREE.Mesh(new THREE.ConeGeometry(0.007, 0.135, 6), beakMat);
  beak.rotation.x = Math.PI * 0.5 + 0.08;
  beak.position.set(0, 0.054, 0.18);
  bird.add(beak);

  // Delicate fanned tail feathers
  const tailGeo = new THREE.ConeGeometry(0.048, 0.14, 5);
  tailGeo.scale(1.0, 1.0, 0.18);
  const tail = new THREE.Mesh(tailGeo, bodyMat);
  tail.rotation.x = Math.PI * 0.62;
  tail.position.set(0, -0.028, -0.14);
  bird.add(tail);

  // Rapidly blurring translucent curved teardrop wings
  const wingMat = new THREE.MeshBasicMaterial({
    color: spec.wings,
    transparent: true,
    opacity: 0.48,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const makeWing = (side) => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.032, 0.035, 0.02);
    const shape = new THREE.Shape();
    shape.moveTo(0, 0);
    shape.quadraticCurveTo(side * 0.11, 0.045, side * 0.23, 0.024);
    shape.quadraticCurveTo(side * 0.19, -0.025, side * 0.06, -0.028);
    shape.quadraticCurveTo(side * 0.015, -0.022, 0, 0);
    const wGeo = new THREE.ShapeGeometry(shape, 10);
    const wMesh = new THREE.Mesh(wGeo, wingMat);
    wMesh.rotation.x = -0.3;
    pivot.add(wMesh);
    return pivot;
  };
  const leftWing = makeWing(-1);
  const rightWing = makeWing(1);
  bird.add(leftWing, rightWing);

  // Carried Wax-Sealed Miniature Letter suspended gracefully from beak!
  const envGroup = new THREE.Group();
  envGroup.position.set(0, -0.068, 0.235);
  const envMat = new THREE.MeshStandardMaterial({
    map: textures.envelope,
    emissive: new THREE.Color('#d8b07a'),
    emissiveIntensity: 0.12,
    roughness: 0.78,
  });
  const envelope = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.138, 0.012), envMat);
  envGroup.add(envelope);

  // Delicate tiny crimson ribbon connecting beak tip to envelope top
  const ribbon = new THREE.Mesh(
    new THREE.CylinderGeometry(0.0028, 0.0028, 0.056, 4),
    new THREE.MeshBasicMaterial({ color: '#b83244' })
  );
  ribbon.position.set(0, 0.088, 0);
  envGroup.add(ribbon);

  // Soft warm sparkle halo behind letter so tapping on phones is magical & effortless
  const halo = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: textures.glow,
      color: '#ffe0ad',
      transparent: true,
      opacity: 0.36,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  halo.scale.set(0.42, 0.42, 1);
  halo.position.z = -0.015;
  envGroup.add(halo);
  bird.add(envGroup);

  // Generous invisible hit sphere for easy clicking & mobile tapping
  const hitMesh = new THREE.Mesh(
    new THREE.SphereGeometry(0.24, 10, 10),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  hitMesh.position.set(0, -0.01, 0.19);
  hitMesh.userData = { interactType: 'hummingbird', index };
  bird.add(hitMesh);

  bird.scale.setScalar(1.22);

  return {
    bird,
    leftWing,
    rightWing,
    envGroup,
    halo,
    hitMesh,
    index,
    phase: index * 1.15,
    currentPos: new THREE.Vector3(0, 9.5, -2.0),
    departVel: new THREE.Vector3(),
    targetPos: new THREE.Vector3(),
  };
}

export function createHummingbirds(scene, textures) {
  const group = new THREE.Group();
  scene.add(group);

  const birds = BIRD_COLORS.map((spec, idx) => {
    const b = createSingleHummingbird(spec, textures, idx);
    b.bird.visible = false;
    group.add(b.bird);
    return b;
  });

  // State machine: 'idle_away' | 'approaching' | 'hovering' | 'departing'
  let state = 'idle_away';
  let stateTimer = 0;
  let idleStillTimer = 0;
  let cooldownTimer = 0;
  let hasAutoAppearedOnce = false;
  const anchorCamPos = new THREE.Vector3();
  const anchorCamFwd = new THREE.Vector3();
  const anchorCamRight = new THREE.Vector3();
  const tmpVec = new THREE.Vector3();

  function computeFormationTargets(camera) {
    anchorCamPos.copy(camera.position);
    camera.getWorldDirection(anchorCamFwd);
    anchorCamFwd.y = Math.max(-0.08, Math.min(0.12, anchorCamFwd.y));
    anchorCamFwd.normalize();
    anchorCamRight.crossVectors(anchorCamFwd, new THREE.Vector3(0, 1, 0)).normalize();

    const isPortrait = camera.aspect < 0.85;
    // Arrange 6 hummingbirds gracefully right in front of her face at comfortable eye level!
    birds.forEach((b, i) => {
      if (isPortrait) {
        const col = (i % 3) - 1;
        const row = i < 3 ? 0 : 1;
        const spreadX = col * 0.44;
        const spreadY = row === 0 ? 0.14 : -0.24;
        const dist = 1.62 + Math.abs(col) * 0.12;
        b.targetPos
          .copy(anchorCamPos)
          .addScaledVector(anchorCamFwd, dist)
          .addScaledVector(anchorCamRight, spreadX);
        b.targetPos.y += spreadY;
      } else {
        const t = i / (birds.length - 1) - 0.5;
        const spreadX = t * 1.68;
        const arcY = Math.cos(t * Math.PI) * 0.16 - 0.12 + (i % 2 === 0 ? 0.08 : -0.08);
        const dist = 1.48 + Math.abs(t) * 0.34;
        b.targetPos
          .copy(anchorCamPos)
          .addScaledVector(anchorCamFwd, dist)
          .addScaledVector(anchorCamRight, spreadX);
        b.targetPos.y += arcY;
      }
    });
  }

  function summon(camera, audio) {
    if (state === 'approaching' || state === 'hovering') return;
    computeFormationTargets(camera);
    state = 'approaching';
    stateTimer = 0;
    hasAutoAppearedOnce = true;

    birds.forEach((b, i) => {
      b.bird.visible = true;
      const side = i % 2 === 0 ? -1 : 1;
      // Swoop gracefully from wide twilight canopy arcs toward the player's view
      b.currentPos
        .copy(anchorCamPos)
        .addScaledVector(anchorCamFwd, 5.5 + i * 0.8)
        .addScaledVector(anchorCamRight, side * (4.2 + i * 0.65));
      b.currentPos.y += 2.6 + (i % 3) * 0.7;
      b.bird.position.copy(b.currentPos);
    });

    if (audio) audio.playBirdArrival();
  }

  function dismiss(camera) {
    if (state === 'idle_away' || state === 'departing') return;
    state = 'departing';
    stateTimer = 0;
    cooldownTimer = 14.0; // Allow returning calmly later if she stands still again
    idleStillTimer = 0;

    const right = new THREE.Vector3();
    const fwd = new THREE.Vector3();
    camera.getWorldDirection(fwd);
    right.crossVectors(fwd, new THREE.Vector3(0, 1, 0)).normalize();

    birds.forEach((b, i) => {
      const side = i % 2 === 0 ? -1 : 1;
      b.departVel
        .set(0, 1.3 + Math.random() * 0.7, 0)
        .addScaledVector(right, side * (2.6 + Math.random() * 1.4))
        .addScaledVector(fwd, 1.8 + Math.random() * 1.6);
    });
  }

  return {
    group,
    hitMeshes: birds.map((b) => b.hitMesh),
    get state() {
      return state;
    },
    summon,
    dismiss,
    update(dt, elapsed, camera, { isIntroActive, isModalOpen, isMoving, audio }) {
      if (isIntroActive) return;

      if (cooldownTimer > 0) cooldownTimer -= dt;

      // Auto-summon 5-6 hummingbirds carrying letters when the character stands still!
      if (state === 'idle_away' && !isModalOpen && cooldownTimer <= 0) {
        if (!isMoving) {
          idleStillTimer += dt;
          const waitTime = hasAutoAppearedOnce ? 11.0 : 3.2;
          if (idleStillTimer >= waitTime) {
            summon(camera, audio);
          }
        } else {
          idleStillTimer = Math.max(0, idleStillTimer - dt * 1.5);
        }
      }

      if (state === 'idle_away') return;

      stateTimer += dt;

      // If player walks far away while birds are hovering, smoothly drift them along
      if (state === 'hovering' && !isModalOpen) {
        const distFromAnchor = camera.position.distanceTo(anchorCamPos);
        if (distFromAnchor > 2.4) {
          computeFormationTargets(camera);
        }
      }

      for (const b of birds) {
        // Ultra-fast translucent hummingbird wingbeats (~32 Hz illusion)
        const flap = Math.sin(elapsed * 58.0 + b.phase * 4.0);
        b.leftWing.rotation.z = flap * 0.68 + 0.12;
        b.rightWing.rotation.z = -flap * 0.68 - 0.12;
        b.leftWing.rotation.y = Math.cos(elapsed * 58.0 + b.phase * 4.0) * 0.25;
        b.rightWing.rotation.y = -Math.cos(elapsed * 58.0 + b.phase * 4.0) * 0.25;

        // Subtle pendulum sway on the tiny carried envelope
        b.envGroup.rotation.z = Math.sin(elapsed * 2.8 + b.phase) * 0.08;
        b.envGroup.rotation.x = Math.cos(elapsed * 2.1 + b.phase) * 0.06;
        b.halo.material.opacity = 0.42 + 0.22 * Math.sin(elapsed * 3.1 + b.phase);

        if (state === 'approaching') {
          const speed = Math.min(1, dt * (2.6 + b.index * 0.12));
          tmpVec.copy(b.targetPos);
          tmpVec.y += Math.sin(elapsed * 2.6 + b.phase) * 0.08;
          b.currentPos.lerp(tmpVec, speed);
          b.bird.position.copy(b.currentPos);
          b.bird.lookAt(camera.position);
          if (stateTimer > 2.2) state = 'hovering';
        } else if (state === 'hovering') {
          tmpVec.copy(b.targetPos);
          tmpVec.x += Math.sin(elapsed * 1.4 + b.phase) * 0.05;
          tmpVec.y += Math.sin(elapsed * 2.8 + b.phase) * 0.065;
          b.currentPos.lerp(tmpVec, Math.min(1, dt * 4.5));
          b.bird.position.copy(b.currentPos);
          b.bird.lookAt(camera.position);
        } else if (state === 'departing') {
          b.currentPos.addScaledVector(b.departVel, dt * (1.2 + stateTimer * 0.65));
          b.departVel.y += dt * 0.65;
          b.bird.position.copy(b.currentPos);
          tmpVec.copy(b.currentPos).add(b.departVel);
          b.bird.lookAt(tmpVec);
          if (stateTimer > 3.2) {
            b.bird.visible = false;
          }
        }
      }

      if (state === 'departing' && stateTimer > 3.3) {
        state = 'idle_away';
      }
    },
  };
}
