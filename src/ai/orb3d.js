import * as THREE from 'three';

/**
 * Interactive Three.js 3D AI Orb Companion with expressive glowing eyes,
 * real-time cursor tracking, natural blinking, gyroscopic rings, and AI thinking states.
 */
export function initOrb3D(canvas, { prefersReducedMotion = false } = {}) {
  if (!canvas) return { setThinking() {}, setOpen() {}, setPaused() {} };

  const size = 92;
  const renderer = new THREE.WebGLRenderer({
    canvas,
    alpha: true,
    antialias: true,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(size, size, false);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.25;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 20);
  camera.position.set(0, 0, 4.1);

  // Studio Lights matching the liquid indigo / cyan / magenta theme
  scene.add(new THREE.AmbientLight(0x3b2478, 1.5));

  const keyLight = new THREE.DirectionalLight(0x38bdf8, 3.2);
  keyLight.position.set(-3, 4, 4);
  scene.add(keyLight);

  const rimLight = new THREE.DirectionalLight(0xe838ff, 3.4);
  rimLight.position.set(3.5, -3, 2.5);
  scene.add(rimLight);

  const frontFill = new THREE.PointLight(0x7dd3fc, 2.2, 10);
  frontFill.position.set(0, 0.5, 3.2);
  scene.add(frontFill);

  // Root group for floating + pointer tracking
  const orbRoot = new THREE.Group();
  scene.add(orbRoot);

  const headPivot = new THREE.Group();
  orbRoot.add(headPivot);

  // Outer glossy iridescent liquid-chrome shell
  const bodyMat = new THREE.MeshPhysicalMaterial({
    color: 0x15063b,
    metalness: 0.35,
    roughness: 0.1,
    iridescence: 1.0,
    iridescenceIOR: 1.45,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
  });
  const bodyMesh = new THREE.Mesh(new THREE.SphereGeometry(0.92, 40, 40), bodyMat);
  headPivot.add(bodyMesh);

  // Sleek dark recessed visor dome on front face
  const visorMat = new THREE.MeshPhysicalMaterial({
    color: 0x050214,
    metalness: 0.15,
    roughness: 0.05,
    clearcoat: 1.0,
    clearcoatRoughness: 0.03,
  });
  const visorMesh = new THREE.Mesh(new THREE.SphereGeometry(0.76, 36, 36), visorMat);
  visorMesh.position.set(0, 0, 0.24);
  visorMesh.scale.set(1.02, 0.86, 0.82);
  headPivot.add(visorMesh);

  // Expressive glowing 3D capsule eyes + inner pupil highlights
  const eyeMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x38bdf8,
    emissiveIntensity: 2.1,
    roughness: 0.15,
  });

  const eyeGeo = new THREE.CapsuleGeometry(0.115, 0.16, 12, 20);
  const leftEye = new THREE.Mesh(eyeGeo, eyeMat);
  const rightEye = new THREE.Mesh(eyeGeo, eyeMat);

  leftEye.position.set(-0.27, 0.04, 0.84);
  rightEye.position.set(0.27, 0.04, 0.84);
  leftEye.rotation.z = 0.06;
  rightEye.rotation.z = -0.06;

  // Crisp inner white specular pupils
  const pupilMat = new THREE.MeshBasicMaterial({ color: 0xe0f2fe });
  const pupilGeo = new THREE.SphereGeometry(0.042, 12, 12);
  const leftPupil = new THREE.Mesh(pupilGeo, pupilMat);
  const rightPupil = new THREE.Mesh(pupilGeo, pupilMat);
  leftPupil.position.set(0.03, 0.06, 0.105);
  rightPupil.position.set(0.03, 0.06, 0.105);
  leftEye.add(leftPupil);
  rightEye.add(rightPupil);

  headPivot.add(leftEye, rightEye);

  // Dual tilted 3D gyroscopic rings around the orb
  const ringMatCyan = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0ea5e9,
    emissiveIntensity: 1.4,
    roughness: 0.25,
    metalness: 0.6,
  });
  const ringMatMag = new THREE.MeshStandardMaterial({
    color: 0xe838ff,
    emissive: 0xd900ff,
    emissiveIntensity: 1.4,
    roughness: 0.25,
    metalness: 0.6,
  });

  const ringA = new THREE.Mesh(new THREE.TorusGeometry(1.18, 0.026, 12, 72), ringMatCyan);
  ringA.rotation.set(1.22, 0.35, 0);
  const ringB = new THREE.Mesh(new THREE.TorusGeometry(1.31, 0.02, 12, 72), ringMatMag);
  ringB.rotation.set(-1.1, 0.45, 0);
  orbRoot.add(ringA, ringB);

  // Interaction & animation state
  let targetYaw = 0;
  let targetPitch = 0;
  let yaw = 0;
  let pitch = 0;
  let isHovering = false;
  let isThinking = false;
  let isOpen = false;
  let isPaused = Boolean(prefersReducedMotion);
  let blinkTimer = 2.4;
  let blinkProgress = 0;
  let elapsed = 0;
  let lastNow = performance.now();
  let rafId = 0;

  const colorIdle = new THREE.Color(0x38bdf8);
  const colorThink = new THREE.Color(0xe838ff);
  const colorHover = new THREE.Color(0x67e8f9);
  const currentColor = colorIdle.clone();

  const updatePointerTarget = (e) => {
    const rect = canvas.getBoundingClientRect();
    const cx = rect.left + rect.width * 0.5;
    const cy = rect.top + rect.height * 0.5;
    const dx = Math.max(-1, Math.min(1, (e.clientX - cx) / (window.innerWidth * 0.45)));
    const dy = Math.max(-1, Math.min(1, (e.clientY - cy) / (window.innerHeight * 0.45)));
    targetYaw = dx * 0.52;
    targetPitch = dy * 0.36;
    if (isPaused) {
      yaw = targetYaw;
      pitch = targetPitch;
      headPivot.rotation.set(pitch, yaw, 0);
      renderer.render(scene, camera);
    }
  };

  window.addEventListener('pointermove', updatePointerTarget, { passive: true });
  canvas.parentElement?.addEventListener('pointerenter', () => {
    isHovering = true;
  });
  canvas.parentElement?.addEventListener('pointerleave', () => {
    isHovering = false;
  });

  function renderFrame(dt) {
    if (!isPaused) {
      elapsed += dt * (isThinking ? 2.4 : 1.0);
    }

    // Smooth eye/head cursor tracking
    yaw += (targetYaw - yaw) * 0.12;
    pitch += (targetPitch - pitch) * 0.12;

    if (isOpen && !isHovering) {
      headPivot.rotation.x += (pitch * 0.5 - 0.08 - headPivot.rotation.x) * 0.1;
      headPivot.rotation.y += (yaw * 0.5 - 0.24 - headPivot.rotation.y) * 0.1;
    } else {
      headPivot.rotation.x = pitch;
      headPivot.rotation.y = yaw;
    }

    // Gentle 3D levitation bob
    orbRoot.position.y = isPaused ? 0 : Math.sin(elapsed * 2.1) * 0.07;

    // Spin gyroscopic rings
    ringA.rotation.z = elapsed * (isThinking ? 1.8 : 0.65);
    ringB.rotation.z = -elapsed * (isThinking ? 1.4 : 0.48);

    // Natural eye blinking
    if (!isPaused) {
      blinkTimer -= dt;
      if (blinkTimer <= 0) {
        blinkProgress += dt * 7.5;
        if (blinkProgress >= Math.PI) {
          blinkProgress = 0;
          blinkTimer = isThinking ? 1.6 : 2.6 + Math.random() * 2.5;
        }
      }
    }

    const blinkScale = blinkProgress > 0 ? Math.max(0.08, 1 - Math.sin(blinkProgress) * 0.92) : 1;
    const hoverScale = isHovering ? 1.14 : 1.0;
    const thinkPulse = isThinking ? 1 + Math.sin(elapsed * 8) * 0.08 : 1.0;

    leftEye.scale.set(hoverScale * thinkPulse, blinkScale * hoverScale * thinkPulse, 1);
    rightEye.scale.set(hoverScale * thinkPulse, blinkScale * hoverScale * thinkPulse, 1);

    // Shift eye glow color smoothly by state
    const targetCol = isThinking ? colorThink : isHovering ? colorHover : colorIdle;
    currentColor.lerp(targetCol, 0.12);
    eyeMat.color.copy(currentColor);
    eyeMat.emissive.copy(currentColor);
    eyeMat.emissiveIntensity = isThinking ? 2.6 + Math.sin(elapsed * 8) * 0.5 : isHovering ? 2.4 : 2.0;

    renderer.render(scene, camera);
  }

  function loop(now) {
    const dt = Math.min(0.05, (now - lastNow) / 1000);
    lastNow = now;
    renderFrame(dt);
    if (!isPaused) {
      rafId = requestAnimationFrame(loop);
    } else {
      rafId = 0;
    }
  }

  renderFrame(0);
  if (!isPaused) {
    rafId = requestAnimationFrame(loop);
  }

  return {
    setThinking(active) {
      isThinking = Boolean(active);
      if (isPaused) renderFrame(0);
    },
    setOpen(open) {
      isOpen = Boolean(open);
      if (isPaused) renderFrame(0);
    },
    setPaused(paused) {
      isPaused = Boolean(paused);
      lastNow = performance.now();
      if (!isPaused && !rafId) {
        rafId = requestAnimationFrame(loop);
      } else if (isPaused) {
        renderFrame(0);
      }
    },
  };
}
