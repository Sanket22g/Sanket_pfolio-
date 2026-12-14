import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RESUME_DATA } from '../data/portfolioData.js';

function createSoftGlowTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  const grad = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
  grad.addColorStop(0.28, 'rgba(186, 230, 253, 0.85)');
  grad.addColorStop(0.6, 'rgba(232, 56, 255, 0.28)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildStudioEnvironment(renderer) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0x06021a);

  const addPanel = (color, intensity, pos, rot, scale) => {
    const mat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(color).multiplyScalar(intensity),
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat);
    mesh.position.set(...pos);
    mesh.rotation.set(...rot);
    mesh.scale.set(...scale);
    envScene.add(mesh);
  };

  // Studio panels matching 2570987.jpg: cyan-blue sky top, neon magenta bottom bounce
  addPanel('#0088ff', 2.8, [0, 8, 2], [Math.PI / 2, 0, 0], [18, 12, 1]);
  addPanel('#38bdf8', 3.4, [-9, 4, 4], [0, Math.PI / 2.6, 0], [12, 10, 1]);
  addPanel('#e100ff', 3.6, [6, -7, 3], [-Math.PI / 2.2, 0, 0], [16, 12, 1]);
  addPanel('#7c3aed', 2.2, [9, 1, -4], [0, -Math.PI / 2, 0], [12, 10, 1]);

  const rt = pmrem.fromScene(envScene, 0.04);
  pmrem.dispose();
  return rt.texture;
}

export class SceneManager {
  constructor(canvas, { prefersReducedMotion = false } = {}) {
    this.canvas = canvas;
    this.isPaused = Boolean(prefersReducedMotion);
    this.scrollTarget = 0;
    this.scrollSmooth = 0;
    this.scrollVelocity = 0;
    this.pointer = new THREE.Vector2(0, 0);
    this.pointerSmooth = new THREE.Vector2(0, 0);
    this.skillFilter = 'all';
    this.aiThinking = false;
    this.aiEnergy = 0;
    this.clock = new THREE.Clock();
    this.elapsed = 0.6;
    this.rafId = 0;

    this.initRenderer();
    this.initCameraAndSpline();
    this.initLights();
    this.initBackdropParticles();
    this.initZones();
    this.bindEvents();
    this.onResize();
    this.renderOnce();

    if (!this.isPaused) {
      this.start();
    }
  }

  initRenderer() {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x060218);
    this.scene.fog = new THREE.FogExp2(0x060218, 0.0155);

    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.18;

    this.scene.environment = buildStudioEnvironment(this.renderer);

    this.camera = new THREE.PerspectiveCamera(
      52,
      window.innerWidth / window.innerHeight,
      0.1,
      220
    );

    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(window.innerWidth, window.innerHeight),
      0.52,
      0.68,
      0.58
    );
    this.composer.addPass(this.bloomPass);
    this.composer.addPass(new OutputPass());
  }

  initCameraAndSpline() {
    // Curved 3D camera fly-through path spanning Z = +11.8 down to Z = -171
    this.camCurve = new THREE.CatmullRomCurve3(
      [
        new THREE.Vector3(0, 0.5, 11.8),      // 0: Hero Liquid Core
        new THREE.Vector3(-2.3, 1.0, -11.5),  // 1: System Telemetry + 3D Portrait
        new THREE.Vector3(3.8, -0.7, -36.0),  // 2: Experience Tunnel
        new THREE.Vector3(-2.4, 1.8, -58.5),  // 3: Projects Arc
        new THREE.Vector3(-1.1, 0.7, -81.0),  // 4a: RememberX Fly-By
        new THREE.Vector3(1.5, 0.5, -102.0),  // 4b: MyAiUpdate & SignGloves Fly-By
        new THREE.Vector3(3.2, 0.5, -127.0),  // 5: 3D Neural Skill Sphere
        new THREE.Vector3(-1.2, 0.7, -150.0), // 6: Credentials Portal
        new THREE.Vector3(0, 0.25, -171.0),   // 7: Contact Singularity
      ],
      false,
      'catmullrom',
      0.45
    );

    this.lookCurve = new THREE.CatmullRomCurve3(
      [
        new THREE.Vector3(0, 0.1, 0.0),       // Looking at Hero Core
        new THREE.Vector3(-0.7, 0.25, -23.2), // Looking toward 3D Portrait & Telemetry
        new THREE.Vector3(0, 0.0, -48.0),     // Looking down Experience Helix
        new THREE.Vector3(0, 0.3, -71.0),     // Looking across 3D Project Monoliths
        new THREE.Vector3(-1.4, 0.25, -92.5), // Looking past RememberX toward MyAiUpdate
        new THREE.Vector3(-0.5, 0.25, -114.5),// Looking past MyAiUpdate toward SignGloves
        new THREE.Vector3(-0.6, 0.1, -138.0), // Looking at Neural Constellation
        new THREE.Vector3(0, 0.2, -161.0),    // Looking through Portal Arches
        new THREE.Vector3(0, 0.15, -182.0),   // Looking at Contact Singularity
      ],
      false,
      'catmullrom',
      0.45
    );
  }

  initLights() {
    this.scene.add(new THREE.AmbientLight(0x281856, 1.1));

    const keyBlue = new THREE.DirectionalLight(0x38bdf8, 2.8);
    keyBlue.position.set(-10, 14, 12);
    this.scene.add(keyBlue);

    const rimMagenta = new THREE.DirectionalLight(0xe838ff, 3.0);
    rimMagenta.position.set(10, -10, 6);
    this.scene.add(rimMagenta);

    // Moving camera headlamp point light to illuminate sculptures as camera flies past
    this.camLight = new THREE.PointLight(0x7dd3fc, 16, 42, 1.5);
    this.scene.add(this.camLight);

    this.accentLight = new THREE.PointLight(0xe100ff, 20, 46, 1.4);
    this.scene.add(this.accentLight);
  }

  initBackdropParticles() {
    const count = 2400;
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const cCyan = new THREE.Color(0x38bdf8);
    const cMag = new THREE.Color(0xe838ff);
    const cWhite = new THREE.Color(0xe0f2fe);

    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const radius = 5.5 + Math.random() * 26;
      positions[i * 3] = Math.cos(angle) * radius;
      positions[i * 3 + 1] = Math.sin(angle) * radius * 0.72;
      positions[i * 3 + 2] = 18 - Math.random() * 222;

      const pick = Math.random();
      const col = pick < 0.45 ? cCyan : pick < 0.82 ? cMag : cWhite;
      colors[i * 3] = col.r;
      colors[i * 3 + 1] = col.g;
      colors[i * 3 + 2] = col.b;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    const mat = new THREE.PointsMaterial({
      size: 0.36,
      map: createSoftGlowTexture(),
      vertexColors: true,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    this.starfield = new THREE.Points(geo, mat);
    this.scene.add(this.starfield);
  }

  initZones() {
    this.liquidMat = new THREE.MeshPhysicalMaterial({
      color: 0x130430,
      metalness: 0.25,
      roughness: 0.08,
      iridescence: 1.0,
      iridescenceIOR: 1.48,
      clearcoat: 1.0,
      clearcoatRoughness: 0.05,
      envMapIntensity: 1.65,
    });

    this.cyanWireMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      wireframe: true,
      transparent: true,
      opacity: 0.32,
    });

    this.magGlowMat = new THREE.MeshStandardMaterial({
      color: 0xe838ff,
      emissive: 0xd900ff,
      emissiveIntensity: 1.45,
      roughness: 0.2,
      metalness: 0.5,
    });

    this.cyanGlowMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0ea5e9,
      emissiveIntensity: 1.35,
      roughness: 0.2,
      metalness: 0.5,
    });

    // === ZONE 0: Hero Liquid Sculpture (z = 0) ===
    this.heroGroup = new THREE.Group();
    this.heroGroup.position.set(0, 0, 0);

    const heroGeo = new THREE.IcosahedronGeometry(2.35, 4);
    this.heroBasePositions = heroGeo.attributes.position.array.slice();
    this.heroBlob = new THREE.Mesh(heroGeo, this.liquidMat);
    this.heroGroup.add(this.heroBlob);

    // Floating liquid droplets around hero matching 2570987.jpg
    this.heroSatellites = [];
    const satSpecs = [
      { r: 0.72, orbit: 3.9, speed: 0.55, yOff: 0.9, phase: 0.2 },
      { r: 0.54, orbit: 4.5, speed: -0.45, yOff: -1.1, phase: 2.1 },
      { r: 0.36, orbit: 3.4, speed: 0.85, yOff: 0.35, phase: 4.1 },
      { r: 0.62, orbit: 4.9, speed: 0.38, yOff: -0.5, phase: 5.2 },
    ];
    satSpecs.forEach((s) => {
      const m = new THREE.Mesh(new THREE.SphereGeometry(s.r, 32, 32), this.liquidMat);
      this.heroGroup.add(m);
      this.heroSatellites.push({ mesh: m, ...s });
    });

    this.heroRingA = new THREE.Mesh(new THREE.TorusGeometry(4.1, 0.045, 20, 120), this.cyanGlowMat);
    this.heroRingA.rotation.set(1.15, 0.35, 0);
    this.heroGroup.add(this.heroRingA);

    this.heroRingB = new THREE.Mesh(new THREE.TorusGeometry(5.1, 0.035, 20, 120), this.magGlowMat);
    this.heroRingB.rotation.set(0.65, -0.55, 0.4);
    this.heroGroup.add(this.heroRingB);

    this.scene.add(this.heroGroup);

    // === ZONE 1: 3D Holographic Portrait + Telemetry Monument (z = -23 to -26) ===
    this.portraitGroup = new THREE.Group();
    this.portraitGroup.position.set(-4.1, 0.35, -22.6);
    this.portraitGroup.rotation.y = 0.22;

    const texLoader = new THREE.TextureLoader();
    const portraitTex = texLoader.load('/sanket-cutout.png');
    portraitTex.colorSpace = THREE.SRGBColorSpace;
    portraitTex.anisotropy = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());

    // Soft bottom-edge alpha mask so portrait blends smoothly into its 3D orbital base
    const maskCanvas = document.createElement('canvas');
    maskCanvas.width = 64;
    maskCanvas.height = 256;
    const mctx = maskCanvas.getContext('2d');
    const grad = mctx.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0.0, '#ffffff');
    grad.addColorStop(0.76, '#ffffff');
    grad.addColorStop(1.0, '#000000');
    mctx.fillStyle = grad;
    mctx.fillRect(0, 0, 64, 256);
    const alphaMaskTex = new THREE.CanvasTexture(maskCanvas);

    const portraitMat = new THREE.MeshBasicMaterial({
      map: portraitTex,
      alphaMap: alphaMaskTex,
      transparent: true,
      alphaTest: 0.03,
      side: THREE.DoubleSide,
    });
    this.portraitPlane = new THREE.Mesh(new THREE.PlaneGeometry(4.8, 4.85), portraitMat);
    this.portraitGroup.add(this.portraitPlane);

    // Glowing holographic halo & orbital rings behind/around the 3D portrait
    const haloDisc = new THREE.Mesh(
      new THREE.CircleGeometry(2.55, 64),
      new THREE.MeshBasicMaterial({
        map: createSoftGlowTexture(),
        color: 0x60a5fa,
        transparent: true,
        opacity: 0.55,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    haloDisc.position.z = -0.35;
    this.portraitGroup.add(haloDisc);

    this.portraitRingA = new THREE.Mesh(new THREE.TorusGeometry(2.75, 0.036, 16, 96), this.cyanGlowMat);
    this.portraitRingA.position.z = -0.15;
    this.portraitGroup.add(this.portraitRingA);

    this.portraitRingB = new THREE.Mesh(new THREE.TorusGeometry(3.15, 0.028, 16, 96), this.magGlowMat);
    this.portraitRingB.rotation.set(0.55, 0.25, 0);
    this.portraitGroup.add(this.portraitRingB);

    this.portraitBaseRing = new THREE.Mesh(new THREE.TorusGeometry(2.2, 0.04, 16, 80), this.cyanGlowMat);
    this.portraitBaseRing.position.y = -2.25;
    this.portraitBaseRing.rotation.x = Math.PI / 2;
    this.portraitGroup.add(this.portraitBaseRing);

    this.scene.add(this.portraitGroup);

    this.telemetryGroup = new THREE.Group();
    this.telemetryGroup.position.set(1.5, 0.1, -26.5);

    this.telemetryKnot = new THREE.Mesh(
      new THREE.TorusKnotGeometry(1.85, 0.4, 150, 24),
      this.liquidMat
    );
    this.telemetryGroup.add(this.telemetryKnot);

    this.telemetryRing = new THREE.Mesh(new THREE.TorusGeometry(3.8, 0.038, 16, 100), this.cyanGlowMat);
    this.telemetryRing.rotation.x = Math.PI * 0.38;
    this.telemetryGroup.add(this.telemetryRing);

    this.scene.add(this.telemetryGroup);

    // === ZONE 2: Experience Helical Conduit (z = -38 to -56) ===
    this.helixGroup = new THREE.Group();
    const helixPtsA = [];
    const helixPtsB = [];
    for (let i = 0; i <= 90; i++) {
      const u = i / 90;
      const z = -37 - u * 20;
      const a = u * Math.PI * 4.5;
      const rad = 4.2;
      helixPtsA.push(new THREE.Vector3(Math.cos(a) * rad, Math.sin(a) * rad * 0.72, z));
      helixPtsB.push(new THREE.Vector3(Math.cos(a + Math.PI) * rad, Math.sin(a + Math.PI) * rad * 0.72, z));
    }
    this.helixCurveA = new THREE.CatmullRomCurve3(helixPtsA);
    this.helixCurveB = new THREE.CatmullRomCurve3(helixPtsB);

    this.helixGroup.add(
      new THREE.Mesh(new THREE.TubeGeometry(this.helixCurveA, 96, 0.055, 8, false), this.cyanGlowMat),
      new THREE.Mesh(new THREE.TubeGeometry(this.helixCurveB, 96, 0.055, 8, false), this.magGlowMat)
    );

    this.helixPulses = [];
    const pulseGeo = new THREE.SphereGeometry(0.18, 16, 16);
    for (let i = 0; i < 14; i++) {
      const m = new THREE.Mesh(pulseGeo, i % 2 === 0 ? this.cyanGlowMat : this.magGlowMat);
      this.helixGroup.add(m);
      this.helixPulses.push({ mesh: m, offset: i / 14, strand: i % 2 });
    }
    this.scene.add(this.helixGroup);

    // === ZONE 3: 3D Project Monoliths Arc (z = -71) ===
    this.projectsGroup = new THREE.Group();
    this.projectsGroup.position.set(0, 0.3, -71);
    this.projectSculptures = [];

    const positions = [
      new THREE.Vector3(-5.8, 0.6, 2.2),
      new THREE.Vector3(0, 0.1, -1.8),
      new THREE.Vector3(5.8, -0.4, 2.2),
    ];

    positions.forEach((pos, idx) => {
      const pod = new THREE.Group();
      pod.position.copy(pos);

      const frame = new THREE.Mesh(new THREE.TorusGeometry(2.05, 0.04, 16, 80), idx === 1 ? this.magGlowMat : this.cyanGlowMat);
      pod.add(frame);

      const shell = new THREE.Mesh(new THREE.IcosahedronGeometry(1.55, 1), this.cyanWireMat);
      pod.add(shell);

      const innerCore = new THREE.Group();
      if (idx === 0) {
        // VentureIQ: 5 orbiting agent nodes
        for (let k = 0; k < 5; k++) {
          const a = (k / 5) * Math.PI * 2;
          const orb = new THREE.Mesh(new THREE.SphereGeometry(0.24, 20, 20), this.magGlowMat);
          orb.position.set(Math.cos(a) * 1.05, Math.sin(a) * 1.05, 0);
          innerCore.add(orb);
        }
        innerCore.add(new THREE.Mesh(new THREE.OctahedronGeometry(0.58, 0), this.liquidMat));
      } else if (idx === 1) {
        // Low-Latency LLM: quantized crystal core
        innerCore.add(new THREE.Mesh(new THREE.OctahedronGeometry(0.95, 1), this.liquidMat));
      } else {
        // Reddit MLOps: 5-stage pipeline rings
        for (let k = 0; k < 5; k++) {
          const r = new THREE.Mesh(new THREE.TorusGeometry(0.45 + k * 0.18, 0.03, 12, 48), this.cyanGlowMat);
          r.rotation.x = k * 0.45;
          r.rotation.y = k * 0.35;
          innerCore.add(r);
        }
      }
      pod.add(innerCore);
      this.projectsGroup.add(pod);
      this.projectSculptures.push({ pod, frame, shell, innerCore });
    });
    this.scene.add(this.projectsGroup);

    // === ZONE 4: Shipped Apps 3D Logo Fly-By Corridor (z = -90 to -116) ===
    this.appsGroup = new THREE.Group();
    this.appStations = [];
    const appLoader = new THREE.TextureLoader();
    const maxAniso = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());

    const appSpecs = [
      {
        id: 'rememberx',
        logo: '/apps/rememberx-logo.png',
        size: [3.2, 3.2],
        pos: [-4.4, 0.3, -90],
        rotY: 0.35,
        ringColor: this.cyanGlowMat,
      },
      {
        id: 'myaiupdate',
        logo: '/apps/myaiupdate-logo.png',
        banner: '/apps/myaiupdate-banner.jpg',
        size: [3.7, 2.9],
        pos: [4.3, 0.35, -104],
        rotY: -0.38,
        ringColor: this.magGlowMat,
      },
      {
        id: 'signgloves',
        logo: '/apps/signglove-logo.png',
        size: [3.4, 3.4],
        pos: [-4.2, 0.25, -116.5],
        rotY: 0.36,
        ringColor: this.cyanGlowMat,
      },
    ];

    appSpecs.forEach((spec, idx) => {
      const station = new THREE.Group();
      station.position.set(...spec.pos);
      station.rotation.y = spec.rotY;

      const logoTex = appLoader.load(spec.logo);
      logoTex.colorSpace = THREE.SRGBColorSpace;
      logoTex.anisotropy = maxAniso;

      const logoMesh = new THREE.Mesh(
        new THREE.PlaneGeometry(spec.size[0], spec.size[1]),
        new THREE.MeshBasicMaterial({
          map: logoTex,
          transparent: true,
          alphaTest: 0.04,
          side: THREE.DoubleSide,
        })
      );
      station.add(logoMesh);

      const halo = new THREE.Mesh(
        new THREE.CircleGeometry(2.6, 48),
        new THREE.MeshBasicMaterial({
          map: createSoftGlowTexture(),
          color: idx === 1 ? 0xe838ff : 0x38bdf8,
          transparent: true,
          opacity: 0.42,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        })
      );
      halo.position.z = -0.3;
      station.add(halo);

      const ringOuter = new THREE.Mesh(new THREE.TorusGeometry(2.55, 0.036, 16, 84), spec.ringColor);
      ringOuter.position.z = -0.18;
      const ringInner = new THREE.Mesh(
        new THREE.TorusGeometry(2.95, 0.025, 14, 84),
        idx === 1 ? this.cyanGlowMat : this.magGlowMat
      );
      ringInner.rotation.set(0.65, 0.2, 0);
      station.add(ringOuter, ringInner);

      // Floating MyAiUpdate Banner Hologram alongside MyAiUpdate logo
      if (spec.banner) {
        const bannerTex = appLoader.load(spec.banner);
        bannerTex.colorSpace = THREE.SRGBColorSpace;
        bannerTex.anisotropy = maxAniso;
        const bannerMesh = new THREE.Mesh(
          new THREE.PlaneGeometry(5.0, 2.42),
          new THREE.MeshBasicMaterial({
            map: bannerTex,
            transparent: true,
            opacity: 0.92,
            side: THREE.DoubleSide,
          })
        );
        bannerMesh.position.set(1.2, -0.3, -2.2);
        bannerMesh.rotation.y = -0.18;
        station.add(bannerMesh);
      }

      this.appsGroup.add(station);
      this.appStations.push({ station, ringOuter, ringInner, baseY: spec.pos[1], baseRotY: spec.rotY });
    });
    this.scene.add(this.appsGroup);

    // === ZONE 5: 3D Neural Skill Constellation (z = -138) ===
    this.skillGroup3D = new THREE.Group();
    this.skillGroup3D.position.set(-0.6, 0.1, -138);

    const skills = RESUME_DATA.skillNodes;
    const catColors = {
      llm: new THREE.Color(0xe838ff),
      obs: new THREE.Color(0x38bdf8),
      ml: new THREE.Color(0xa78bfa),
      mlops: new THREE.Color(0x2dd4bf),
    };

    this.skillNodeObjects = [];
    const sphereR = 3.6;
    const nodeGeo = new THREE.SphereGeometry(0.19, 18, 18);

    skills.forEach((sk, i) => {
      const phi = Math.acos(1 - (2 * (i + 0.5)) / skills.length);
      const theta = Math.PI * (1 + Math.sqrt(5)) * i;
      const v = new THREE.Vector3(
        Math.cos(theta) * Math.sin(phi) * sphereR,
        Math.sin(theta) * Math.sin(phi) * sphereR,
        Math.cos(phi) * sphereR
      );
      const mat = new THREE.MeshStandardMaterial({
        color: catColors[sk.cat] || 0xffffff,
        emissive: catColors[sk.cat] || 0x38bdf8,
        emissiveIntensity: 1.35,
        roughness: 0.25,
      });
      const mesh = new THREE.Mesh(nodeGeo, mat);
      mesh.position.copy(v);
      this.skillGroup3D.add(mesh);
      this.skillNodeObjects.push({ mesh, mat, cat: sk.cat, label: sk.label, localPos: v });
    });

    // Synaptic connections between nearby nodes
    const linePts = [];
    for (let i = 0; i < this.skillNodeObjects.length; i++) {
      for (let j = i + 1; j < this.skillNodeObjects.length; j++) {
        const a = this.skillNodeObjects[i].localPos;
        const b = this.skillNodeObjects[j].localPos;
        if (a.distanceTo(b) < 2.95) {
          linePts.push(a.x, a.y, a.z, b.x, b.y, b.z);
        }
      }
    }
    const lineGeo = new THREE.BufferGeometry();
    lineGeo.setAttribute('position', new THREE.Float32BufferAttribute(linePts, 3));
    const lineMat = new THREE.LineBasicMaterial({
      color: 0x60a5fa,
      transparent: true,
      opacity: 0.35,
    });
    this.skillGroup3D.add(new THREE.LineSegments(lineGeo, lineMat));
    this.scene.add(this.skillGroup3D);

    // === ZONE 6: Credentials Portal Arches (z = -161) ===
    this.portalGroup = new THREE.Group();
    this.portalGroup.position.set(0, 0.2, -161);
    this.portalRings = [];
    for (let i = 0; i < 4; i++) {
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(4.2 - i * 0.55, 0.05, 16, 96),
        i % 2 === 0 ? this.cyanGlowMat : this.magGlowMat
      );
      ring.position.z = i * 2.2 - 3.3;
      this.portalGroup.add(ring);
      this.portalRings.push(ring);
    }
    this.scene.add(this.portalGroup);

    // === ZONE 7: Contact Singularity Core (z = -182) ===
    this.contactGroup = new THREE.Group();
    this.contactGroup.position.set(0, 0.15, -182);
    this.contactCore = new THREE.Mesh(new THREE.SphereGeometry(2.1, 48, 48), this.liquidMat);
    this.contactHalo = new THREE.Mesh(new THREE.TorusGeometry(3.4, 0.045, 16, 100), this.magGlowMat);
    this.contactHalo.rotation.x = 1.1;
    this.contactGroup.add(this.contactCore, this.contactHalo);
    this.scene.add(this.contactGroup);
  }

  bindEvents() {
    window.addEventListener('resize', () => this.onResize(), { passive: true });
    window.addEventListener(
      'pointermove',
      (e) => {
        this.pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
        this.pointer.y = -(e.clientY / window.innerHeight) * 2 + 1;
      },
      { passive: true }
    );
  }

  onResize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.composer.setSize(w, h);
    this.bloomPass.resolution.set(w, h);
  }

  setScrollProgress(progress, velocity = 0) {
    this.scrollTarget = Math.min(1, Math.max(0, progress));
    this.scrollVelocity = Math.min(1, Math.abs(velocity) * 0.025);
    if (this.isPaused) {
      this.scrollSmooth = this.scrollTarget;
      this.updateCamera(0);
      this.composer.render();
    }
  }

  setSkillFilter(cat) {
    this.skillFilter = cat || 'all';
    this.skillNodeObjects.forEach((node) => {
      const active = this.skillFilter === 'all' || node.cat === this.skillFilter;
      node.mat.emissiveIntensity = active ? 1.55 : 0.18;
      node.mesh.scale.setScalar(active ? 1.18 : 0.65);
    });
    if (this.isPaused) {
      this.composer.render();
    }
  }

  focusProject(idx) {
    this.projectSculptures.forEach((item, i) => {
      const targetScale = idx === i ? 1.24 : 1.0;
      item.pod.scale.setScalar(targetScale);
    });
    if (this.isPaused) {
      this.composer.render();
    }
  }

  focusApp(idx) {
    this.appStations.forEach((item, i) => {
      const targetScale = idx === i ? 1.18 : 1.0;
      item.station.scale.setScalar(targetScale);
    });
    if (this.isPaused) {
      this.composer.render();
    }
  }

  getSkillScreenLabels() {
    const width = window.innerWidth;
    const height = window.innerHeight;
    const temp = new THREE.Vector3();
    return this.skillNodeObjects.map((node) => {
      node.mesh.getWorldPosition(temp);
      temp.project(this.camera);
      const visible = temp.z > -1 && temp.z < 1;
      return {
        label: node.label,
        cat: node.cat,
        x: (temp.x * 0.5 + 0.5) * width,
        y: (-temp.y * 0.5 + 0.5) * height,
        depth: temp.z,
        visible,
      };
    });
  }

  setAIThinking(active) {
    this.aiThinking = Boolean(active);
  }

  setPaused(paused) {
    this.isPaused = Boolean(paused);
    if (this.isPaused && this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = 0;
    } else if (!this.isPaused && !this.rafId) {
      this.clock.getDelta();
      this.start();
    }
  }

  updateHeroBlob(t) {
    const pos = this.heroBlob.geometry.attributes.position;
    const base = this.heroBasePositions;
    const px = this.pointerSmooth.x * 0.6;
    const py = this.pointerSmooth.y * 0.6;

    for (let i = 0; i < pos.count; i++) {
      const bx = base[i * 3];
      const by = base[i * 3 + 1];
      const bz = base[i * 3 + 2];
      const wave =
        Math.sin(bx * 1.45 + t * 1.15 + px) * 0.24 +
        Math.cos(by * 1.65 - t * 0.95 + py) * 0.22 +
        Math.sin(bz * 1.85 + t * 0.75) * 0.16;
      const scale = 1 + wave * 0.18;
      pos.setXYZ(i, bx * scale, by * scale, bz * scale);
    }
    pos.needsUpdate = true;
    this.heroBlob.geometry.computeVertexNormals();
  }

  updateCamera(dt) {
    this.scrollSmooth += (this.scrollTarget - this.scrollSmooth) * (dt > 0 ? 0.085 : 1);
    this.pointerSmooth.lerp(this.pointer, dt > 0 ? 0.06 : 1);

    const camPos = this.camCurve.getPointAt(this.scrollSmooth);
    const lookPos = this.lookCurve.getPointAt(this.scrollSmooth);

    // Add interactive pointer offset around camera
    camPos.x += this.pointerSmooth.x * 1.15;
    camPos.y += this.pointerSmooth.y * 0.75;

    this.camera.position.copy(camPos);
    this.camera.lookAt(lookPos);

    // Subtle flight banking & velocity FOV warp
    const tangent = this.camCurve.getTangentAt(this.scrollSmooth);
    this.camera.rotation.z += -tangent.x * 0.12 - this.pointerSmooth.x * 0.03;

    const targetFov = 52 + this.scrollVelocity * 6.5;
    this.camera.fov += (targetFov - this.camera.fov) * 0.1;
    this.camera.updateProjectionMatrix();

    // Move camera lights along flight path
    this.camLight.position.set(camPos.x - 3, camPos.y + 3, camPos.z - 6);
    this.accentLight.position.set(camPos.x + 4, camPos.y - 3, camPos.z - 10);
  }

  animateEntities(t) {
    this.updateHeroBlob(t);
    this.heroGroup.rotation.y = t * 0.12;
    this.heroRingA.rotation.z = t * 0.32;
    this.heroRingB.rotation.z = -t * 0.24;

    this.heroSatellites.forEach((s) => {
      const a = t * s.speed + s.phase;
      s.mesh.position.set(
        Math.cos(a) * s.orbit,
        s.yOff + Math.sin(t * 0.9 + s.phase) * 0.45,
        Math.sin(a) * s.orbit
      );
    });

    this.portraitGroup.position.y = 0.35 + Math.sin(t * 1.4) * 0.14;
    this.portraitGroup.rotation.y = 0.22 + this.pointerSmooth.x * 0.18;
    this.portraitGroup.rotation.x = -this.pointerSmooth.y * 0.08;
    this.portraitRingA.rotation.z = t * 0.35;
    this.portraitRingB.rotation.z = -t * 0.28;
    this.portraitBaseRing.rotation.z = t * 0.55;

    this.telemetryKnot.rotation.x = t * 0.28;
    this.telemetryKnot.rotation.y = t * 0.36;
    this.telemetryRing.rotation.z = t * 0.4;

    this.helixPulses.forEach((p) => {
      const u = (p.offset + t * 0.14) % 1;
      const curve = p.strand === 0 ? this.helixCurveA : this.helixCurveB;
      p.mesh.position.copy(curve.getPointAt(u));
    });

    this.projectSculptures.forEach((item, idx) => {
      item.frame.rotation.z = t * (0.28 + idx * 0.08);
      item.shell.rotation.y = -t * 0.22;
      item.innerCore.rotation.y = t * 0.48;
      item.innerCore.rotation.x = t * 0.25;
    });

    this.appStations.forEach((item, idx) => {
      item.station.position.y = item.baseY + Math.sin(t * 1.3 + idx * 1.4) * 0.16;
      item.station.rotation.y = item.baseRotY + this.pointerSmooth.x * 0.14;
      item.ringOuter.rotation.z = t * (idx % 2 === 0 ? 0.36 : -0.36);
      item.ringInner.rotation.z = t * (idx % 2 === 0 ? -0.28 : 0.28);
    });

    this.skillGroup3D.rotation.y = t * 0.18 + this.pointerSmooth.x * 0.55;
    this.skillGroup3D.rotation.x = Math.sin(t * 0.25) * 0.16 + this.pointerSmooth.y * 0.35;

    this.portalRings.forEach((r, idx) => {
      r.rotation.z = t * (idx % 2 === 0 ? 0.35 : -0.35);
    });

    this.contactCore.rotation.y = t * 0.25;
    this.contactHalo.rotation.z = t * 0.42;

    this.starfield.rotation.z = t * 0.018;
  }

  renderOnce() {
    this.updateCamera(0);
    this.animateEntities(this.elapsed);
    this.composer.render();
  }

  start() {
    const tick = () => {
      const dt = Math.min(0.05, this.clock.getDelta());
      this.aiEnergy += ((this.aiThinking ? 1 : 0) - this.aiEnergy) * 0.08;
      this.elapsed += dt * (1 + this.aiEnergy * 1.45);
      this.scrollVelocity *= 0.92;
      this.bloomPass.strength = 0.52 + this.aiEnergy * 0.42;

      this.updateCamera(dt);
      this.animateEntities(this.elapsed);
      this.composer.render();

      if (this.onFrame) {
        this.onFrame(this.scrollSmooth);
      }

      if (!this.isPaused) {
        this.rafId = requestAnimationFrame(tick);
      }
    };
    this.rafId = requestAnimationFrame(tick);
  }
}
