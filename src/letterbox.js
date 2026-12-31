import * as THREE from 'three';
import { getTerrainHeight } from './terrain.js';

export function createVintageLetterbox(scene, textures) {
  const bx = 2.05;
  const bz = 3.55;
  const by = getTerrainHeight(bx, bz);

  const group = new THREE.Group();
  group.position.set(bx, by - 0.03, bz);
  group.rotation.y = -0.35; // Angled warmly toward spawn viewer
  group.rotation.z = 0.04; // Subtle nostalgic lean of an old vintage mailbox
  scene.add(group);

  const metalMat = new THREE.MeshStandardMaterial({
    map: textures.vintageMetal.map,
    bumpMap: textures.vintageMetal.bumpMap,
    bumpScale: 0.04,
    roughnessMap: textures.vintageMetal.roughnessMap,
    roughness: 0.68,
    metalness: 0.52,
  });

  const brassMat = new THREE.MeshStandardMaterial({
    color: '#b78d4a',
    roughness: 0.42,
    metalness: 0.78,
  });

  const woodPostMat = new THREE.MeshStandardMaterial({
    map: textures.bark.map,
    color: '#6e5846',
    roughness: 0.92,
    metalness: 0.04,
  });

  const flagMat = new THREE.MeshStandardMaterial({
    color: '#9e2a2e',
    roughness: 0.58,
    metalness: 0.25,
  });

  // 1. Weathered Antique Wooden Post + Decorative Base Collar
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.088, 1.38, 10), woodPostMat);
  post.position.y = 0.66;
  group.add(post);

  const baseCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 0.16, 10), metalMat);
  baseCollar.position.y = 0.08;
  group.add(baseCollar);

  // Decorative curved iron support bracket beneath box
  const shelf = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.045, 0.58), woodPostMat);
  shelf.position.set(0, 1.33, 0.04);
  group.add(shelf);

  // 2. Classic Arched-Roof Vintage Mailbox Body
  const boxGroup = new THREE.Group();
  boxGroup.position.set(0, 1.35, 0.04);
  group.add(boxGroup);

  const bodyW = 0.34;
  const bodyH = 0.22;
  const bodyL = 0.62;
  const lowerBox = new THREE.Mesh(new THREE.BoxGeometry(bodyW, bodyH, bodyL), metalMat);
  lowerBox.position.y = bodyH * 0.5;
  boxGroup.add(lowerBox);

  const archRoof = new THREE.Mesh(
    new THREE.CylinderGeometry(bodyW * 0.5, bodyW * 0.5, bodyL, 18, 1, false, 0, Math.PI),
    metalMat
  );
  archRoof.rotation.z = Math.PI / 2;
  archRoof.rotation.y = Math.PI / 2;
  archRoof.position.y = bodyH;
  boxGroup.add(archRoof);

  // Embossed vintage brass trim bands
  [-0.24, 0.24].forEach((zOff) => {
    const rim = new THREE.Mesh(new THREE.TorusGeometry(bodyW * 0.505, 0.012, 8, 22, Math.PI), brassMat);
    rim.position.set(0, bodyH, zOff);
    boxGroup.add(rim);
  });

  // Side embossed "LETTERS" brass plaque
  const plaqueMat = new THREE.MeshStandardMaterial({
    map: textures.letterboxPlaque,
    roughness: 0.45,
    metalness: 0.72,
  });
  const plaque = new THREE.Mesh(new THREE.PlaneGeometry(0.32, 0.1), plaqueMat);
  plaque.position.set(-bodyW * 0.5 - 0.004, bodyH * 0.58, 0);
  plaque.rotation.y = -Math.PI / 2;
  boxGroup.add(plaque);

  // Classic red vintage flag on the right side
  const flagPivot = new THREE.Group();
  flagPivot.position.set(bodyW * 0.5 + 0.018, 0.14, -0.08);
  const flagArm = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.24, 0.025), flagMat);
  flagArm.position.y = 0.11;
  const flagTip = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.09, 0.11), flagMat);
  flagTip.position.set(0, 0.19, -0.055);
  flagPivot.add(flagArm, flagTip);
  flagPivot.rotation.x = -0.08; // Raised! ("You have a letter!")
  boxGroup.add(flagPivot);

  // Hinged Front Door (slightly ajar revealing the wax-sealed letter inside!)
  const doorPivot = new THREE.Group();
  doorPivot.position.set(0, 0.01, bodyL * 0.5);
  const doorPanel = new THREE.Mesh(new THREE.BoxGeometry(bodyW * 0.96, bodyH * 0.96, 0.024), metalMat);
  doorPanel.position.y = bodyH * 0.48;
  const doorKnob = new THREE.Mesh(new THREE.SphereGeometry(0.024, 10, 10), brassMat);
  doorKnob.position.set(0, bodyH * 1.15, 0.032);
  const doorArch = new THREE.Mesh(
    new THREE.CircleGeometry(bodyW * 0.48, 16, 0, Math.PI),
    metalMat
  );
  doorArch.position.set(0, bodyH * 0.95, 0.013);
  doorPivot.add(doorPanel, doorArch, doorKnob);
  doorPivot.rotation.x = 0.42; // Invitingly slightly ajar
  boxGroup.add(doorPivot);

  // Sealed Parchment Letter peeking softly out of the antique letterbox
  const envMat = new THREE.MeshStandardMaterial({
    map: textures.envelope,
    emissive: new THREE.Color('#ffcf8a'),
    emissiveIntensity: 0.26,
    roughness: 0.72,
  });
  const letterPeek = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.012, 0.16), envMat);
  letterPeek.position.set(0, 0.09, bodyL * 0.56);
  letterPeek.rotation.x = 0.28;
  letterPeek.rotation.y = 0.12;
  boxGroup.add(letterPeek);

  // Subtle Antique Hanging Lantern on a curved arm beside the box (warm inviting beacon)
  const armCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.06, 1.15, -0.05),
    new THREE.Vector3(0.32, 1.56, -0.05),
    new THREE.Vector3(0.46, 1.66, -0.02),
    new THREE.Vector3(0.46, 1.52, -0.02),
  ]);
  const armMesh = new THREE.Mesh(new THREE.TubeGeometry(armCurve, 12, 0.014, 6, false), brassMat);
  group.add(armMesh);

  const lanternGlass = new THREE.Mesh(
    new THREE.CylinderGeometry(0.048, 0.04, 0.12, 6),
    new THREE.MeshBasicMaterial({ color: '#ffdfa8' })
  );
  lanternGlass.position.set(0.46, 1.44, -0.02);
  group.add(lanternGlass);

  const lanternCap = new THREE.Mesh(new THREE.ConeGeometry(0.072, 0.065, 6), brassMat);
  lanternCap.position.set(0.46, 1.52, -0.02);
  group.add(lanternCap);

  const lanternLight = new THREE.PointLight('#ffbe70', 2.4, 7.5, 1.7);
  lanternLight.position.set(0.46, 1.42, 0.06);
  group.add(lanternLight);

  // Gentle soft glow halo around the peeking letter so she spots it immediately
  const haloSprite = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: textures.glow,
      color: '#ffd99d',
      transparent: true,
      opacity: 0.48,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  haloSprite.scale.set(0.68, 0.68, 1);
  haloSprite.position.set(0, 0.16, bodyL * 0.62);
  boxGroup.add(haloSprite);

  // Tiny creeping moss/ivy vine curling softly around the old post
  const vineMat = new THREE.MeshStandardMaterial({ color: '#2f5a2b', roughness: 0.85 });
  const vineCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.08, 0.12, 0.02),
    new THREE.Vector3(0.01, 0.38, 0.09),
    new THREE.Vector3(-0.08, 0.68, 0.01),
    new THREE.Vector3(0.02, 0.96, -0.08),
    new THREE.Vector3(0.09, 1.18, 0.02),
  ]);
  group.add(new THREE.Mesh(new THREE.TubeGeometry(vineCurve, 18, 0.012, 5, false), vineMat));

  // Generous invisible hit target for easy desktop click & mobile tap
  const hitMesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.95, 1.25, 1.15),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  hitMesh.position.set(0.06, 1.38, 0.18);
  hitMesh.userData = { interactType: 'letterbox' };
  group.add(hitMesh);

  let isOpen = false;
  let doorAngle = 0.42;

  return {
    group,
    hitMesh,
    worldPos: new THREE.Vector3(bx, by + 1.45, bz),
    setOpen(open) {
      isOpen = open;
    },
    update(dt, elapsed) {
      const target = isOpen ? 1.52 : 0.42;
      doorAngle = THREE.MathUtils.lerp(doorAngle, target, Math.min(1, dt * 6));
      doorPivot.rotation.x = doorAngle;

      // Subtle warm lantern breathing flicker
      lanternLight.intensity = 2.25 + Math.sin(elapsed * 2.7) * 0.22 + Math.sin(elapsed * 6.3) * 0.08;
      haloSprite.material.opacity = isOpen ? 0.12 : 0.36 + 0.18 * Math.sin(elapsed * 2.4);
      letterPeek.position.z = THREE.MathUtils.lerp(letterPeek.position.z, isOpen ? bodyL * 0.68 : bodyL * 0.56, Math.min(1, dt * 6));
    },
  };
}
