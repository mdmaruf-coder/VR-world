import * as THREE from 'three';
import { getTerrainHeight } from './terrain.js';

export function createUnifiedControls({
  domElement,
  camera,
  joystickZone,
  joystickBase,
  joystickKnob,
  isBlocked,
  onInteract,
  onHover,
  onFirstMove,
  getInteractables,
}) {
  const keys = { w: false, a: false, s: false, d: false, shift: false };
  const playerPos = new THREE.Vector3(4.8, getTerrainHeight(4.8, 10.6), 10.6);
  let yaw = 0.36; // Faces giant tree & golden sunset after intro
  let pitch = 0.11;
  const eyeHeight = 2.05;

  // Touch / Mouse look drag state
  let dragging = false;
  let dragPointerId = null;
  let lastX = 0;
  let lastY = 0;
  let downX = 0;
  let downY = 0;
  let movedDist = 0;

  // Virtual Joystick state
  const joyVec = new THREE.Vector2(0, 0);
  let joyPointerId = null;
  let joyCenter = { x: 0, y: 0 };
  const maxJoyRadius = 38;

  const raycaster = new THREE.Raycaster();
  const pointerNdc = new THREE.Vector2();
  const forward = new THREE.Vector3();
  const right = new THREE.Vector3();
  let didNotifyMove = false;
  let isMoving = false;

  function setPose(pos, newYaw, newPitch) {
    playerPos.copy(pos);
    yaw = newYaw;
    pitch = newPitch;
  }

  function applyCamera() {
    camera.position.set(playerPos.x, getTerrainHeight(playerPos.x, playerPos.z) + eyeHeight, playerPos.z);
    camera.rotation.order = 'YXZ';
    camera.rotation.y = yaw;
    camera.rotation.x = pitch;
  }

  function raycastAt(clientX, clientY) {
    const rect = domElement.getBoundingClientRect();
    pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointerNdc, camera);
    const targets = getInteractables().filter((o) => o && (!o.parent || o.parent.visible));
    const hits = raycaster.intersectObjects(targets, false);
    return hits.length > 0 ? hits[0].object : null;
  }

  // Keyboard listeners
  const onKeyDown = (e) => {
    if (isBlocked()) return;
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
    const k = e.key.toLowerCase();
    if (k === 'w' || k === 'arrowup') keys.w = true;
    if (k === 's' || k === 'arrowdown') keys.s = true;
    if (k === 'a' || k === 'arrowleft') keys.a = true;
    if (k === 'd' || k === 'arrowright') keys.d = true;
    if (k === 'shift') keys.shift = true;
  };
  const onKeyUp = (e) => {
    const k = e.key.toLowerCase();
    if (k === 'w' || k === 'arrowup') keys.w = false;
    if (k === 's' || k === 'arrowdown') keys.s = false;
    if (k === 'a' || k === 'arrowleft') keys.a = false;
    if (k === 'd' || k === 'arrowright') keys.d = false;
    if (k === 'shift') keys.shift = false;
  };

  // Pointer drag-look & tap/click raycasting
  const onPointerDown = (e) => {
    if (isBlocked()) return;
    if (e.target !== domElement) return;
    dragging = true;
    dragPointerId = e.pointerId;
    lastX = downX = e.clientX;
    lastY = downY = e.clientY;
    movedDist = 0;
  };

  const onPointerMove = (e) => {
    if (isBlocked()) return;
    if (dragging && e.pointerId === dragPointerId) {
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      lastX = e.clientX;
      lastY = e.clientY;
      movedDist += Math.hypot(dx, dy);

      const sens = e.pointerType === 'touch' ? 0.0046 : 0.0034;
      yaw -= dx * sens;
      pitch = Math.max(-0.62, Math.min(1.18, pitch - dy * sens));
      if (movedDist > 12 && !didNotifyMove) {
        didNotifyMove = true;
        if (onFirstMove) onFirstMove();
      }
    } else if (e.pointerType === 'mouse' && onHover) {
      const hit = raycastAt(e.clientX, e.clientY);
      domElement.style.cursor = hit ? 'pointer' : 'grab';
      onHover(hit);
    }
  };

  const onPointerUp = (e) => {
    if (dragging && e.pointerId === dragPointerId) {
      dragging = false;
      dragPointerId = null;
      const tapDist = Math.hypot(e.clientX - downX, e.clientY - downY);
      if (tapDist < 12 && !isBlocked()) {
        const hit = raycastAt(e.clientX, e.clientY);
        if (hit && onInteract) onInteract(hit);
      }
    }
  };

  // Mobile Virtual Joystick handlers
  const updateJoystickKnob = (dx, dy) => {
    const len = Math.hypot(dx, dy);
    const clamped = Math.min(len, maxJoyRadius);
    const nx = len > 0 ? (dx / len) * clamped : 0;
    const ny = len > 0 ? (dy / len) * clamped : 0;
    joystickKnob.style.transform = `translate(${nx}px, ${ny}px)`;
    joyVec.set(nx / maxJoyRadius, -ny / maxJoyRadius);
  };

  const onJoyDown = (e) => {
    e.stopPropagation();
    e.preventDefault();
    if (isBlocked()) return;
    joyPointerId = e.pointerId;
    const rect = joystickBase.getBoundingClientRect();
    joyCenter = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
    joystickZone.setPointerCapture(e.pointerId);
    updateJoystickKnob(e.clientX - joyCenter.x, e.clientY - joyCenter.y);
  };

  const onJoyMove = (e) => {
    if (e.pointerId !== joyPointerId) return;
    e.stopPropagation();
    e.preventDefault();
    updateJoystickKnob(e.clientX - joyCenter.x, e.clientY - joyCenter.y);
  };

  const onJoyUp = (e) => {
    if (e.pointerId !== joyPointerId) return;
    joyPointerId = null;
    updateJoystickKnob(0, 0);
  };

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  domElement.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointermove', onPointerMove);
  window.addEventListener('pointerup', onPointerUp);
  window.addEventListener('pointercancel', onPointerUp);

  joystickZone.addEventListener('pointerdown', onJoyDown);
  joystickZone.addEventListener('pointermove', onJoyMove);
  joystickZone.addEventListener('pointerup', onJoyUp);
  joystickZone.addEventListener('pointercancel', onJoyUp);

  return {
    playerPos,
    get isMoving() {
      return isMoving;
    },
    setPose,
    getYaw: () => yaw,
    getPitch: () => pitch,
    applyCamera,
    update(dt) {
      if (isBlocked()) {
        isMoving = false;
        return;
      }

      let moveZ = (keys.w ? 1 : 0) - (keys.s ? 1 : 0) + joyVec.y;
      let moveX = (keys.d ? 1 : 0) - (keys.a ? 1 : 0) + joyVec.x;

      const mag = Math.hypot(moveX, moveZ);
      isMoving = mag > 0.08;

      if (isMoving) {
        if (!didNotifyMove) {
          didNotifyMove = true;
          if (onFirstMove) onFirstMove();
        }
        if (mag > 1) {
          moveX /= mag;
          moveZ /= mag;
        }
        const speed = keys.shift ? 8.2 : 4.6;
        forward.set(-Math.sin(yaw), 0, -Math.cos(yaw));
        right.set(Math.cos(yaw), 0, -Math.sin(yaw));

        const nextX = playerPos.x + (forward.x * moveZ + right.x * moveX) * speed * dt;
        const nextZ = playerPos.z + (forward.z * moveZ + right.z * moveX) * speed * dt;

        // Gentle trunk collision cylinder at (0,0) so player never walks inside the giant tree!
        const distFromTree = Math.hypot(nextX, nextZ);
        if (distFromTree > 1.78) {
          playerPos.x = nextX;
          playerPos.z = nextZ;
        } else if (distFromTree > 0.001) {
          playerPos.x = (nextX / distFromTree) * 1.78;
          playerPos.z = (nextZ / distFromTree) * 1.78;
        }
      }

      applyCamera();
    },
    dispose() {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      domElement.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
      joystickZone.removeEventListener('pointerdown', onJoyDown);
      joystickZone.removeEventListener('pointermove', onJoyMove);
      joystickZone.removeEventListener('pointerup', onJoyUp);
      joystickZone.removeEventListener('pointercancel', onJoyUp);
    },
  };
}
