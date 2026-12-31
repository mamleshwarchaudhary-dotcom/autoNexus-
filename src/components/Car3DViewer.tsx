import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { Maximize2, Minimize2, ChevronDown, ChevronUp, RotateCcw } from 'lucide-react';
import type { VehicleColor } from '../types.ts';

interface Car3DViewerProps {
  bodyStyle: 'sedan' | 'suv' | 'hatchback' | 'ev';
  colors: VehicleColor[];
  selectedColorHex: string;
  onSelectColor: (hex: string, name: string) => void;
  title: string;
}

type ViewPreset = 'hero' | 'front' | 'side' | 'rear' | 'interior';

const VIEW_TARGETS: Record<ViewPreset, { pos: [number, number, number]; target: [number, number, number]; label: string }> = {
  hero: { pos: [4.6, 1.85, 4.4], target: [0, 0.72, 0], label: '3/4 View' },
  front: { pos: [0, 1.25, 5.6], target: [0, 0.75, 0], label: 'Front' },
  side: { pos: [5.8, 1.25, 0], target: [0, 0.72, 0], label: 'Side' },
  rear: { pos: [-3.8, 1.65, -4.4], target: [0, 0.72, 0], label: 'Rear' },
  interior: { pos: [-0.45, 1.15, 0.25], target: [0.25, 0.88, 1.25], label: 'Interior' },
};

const _targetPos = new THREE.Vector3();
const _targetLook = new THREE.Vector3();

function detectSoftwareGl(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function buildCompositeVehicle(
  bodyStyle: 'sedan' | 'suv' | 'hatchback' | 'ev',
  paintColor: string,
  isSoftwareGl: boolean,
): { group: THREE.Group; paintMaterials: THREE.MeshPhysicalMaterial[] } {
  const group = new THREE.Group();
  const isSuv = bodyStyle === 'suv';
  const isHatch = bodyStyle === 'hatchback';
  const isEv = bodyStyle === 'ev';

  const length = isSuv ? 4.45 : isHatch ? 4.05 : isEv ? 4.35 : 4.72;
  const halfL = length / 2;
  const width = isSuv ? 1.88 : isEv ? 1.86 : 1.82;
  const wheelRadius = isSuv ? 0.39 : 0.34;
  const groundClearance = isSuv ? 0.28 : isEv ? 0.22 : 0.19;
  const beltY = isSuv ? 1.06 : isEv ? 0.96 : 0.86;
  const roofY = isSuv ? 1.66 : isHatch ? 1.52 : isEv ? 1.52 : 1.42;

  const paintMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(paintColor),
    metalness: 0.72,
    roughness: 0.22,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
  });

  const trimMat = new THREE.MeshStandardMaterial({
    color: 0x161b22,
    metalness: 0.18,
    roughness: 0.78,
  });

  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xd9e0e8,
    metalness: 0.95,
    roughness: 0.16,
  });

  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x182534,
    metalness: 0.08,
    roughness: 0.08,
    transparent: true,
    opacity: isSoftwareGl ? 0.42 : 0.38,
    transmission: isSoftwareGl ? 0 : 0.55,
    ior: 1.52,
    depthWrite: false,
  });

  const headlightMat = new THREE.MeshStandardMaterial({
    color: 0xf5f9ff,
    emissive: 0xdbeafe,
    emissiveIntensity: 1.5,
    roughness: 0.15,
  });

  const tailLightMat = new THREE.MeshStandardMaterial({
    color: 0x7f1d1d,
    emissive: 0xdc2626,
    emissiveIntensity: 1.4,
    roughness: 0.2,
  });

  const tireMat = new THREE.MeshStandardMaterial({
    color: 0x16181c,
    roughness: 0.88,
    metalness: 0.04,
  });

  const rimMat = new THREE.MeshStandardMaterial({
    color: 0xcbd2db,
    metalness: 0.92,
    roughness: 0.24,
  });

  const caliperMat = new THREE.MeshStandardMaterial({
    color: 0xd95f23,
    metalness: 0.45,
    roughness: 0.35,
  });

  const interiorLeather = new THREE.MeshStandardMaterial({
    color: 0x262930,
    roughness: 0.82,
    metalness: 0.05,
  });

  // 1. Extruded lower sculpted body silhouette along Z (rotated to face +Z)
  const sideShape = new THREE.Shape();
  sideShape.moveTo(-halfL + 0.18, groundClearance);
  sideShape.lineTo(halfL - 0.16, groundClearance);
  sideShape.quadraticCurveTo(halfL + 0.04, groundClearance + 0.12, halfL, beltY - 0.18);
  sideShape.lineTo(halfL - 0.14, beltY - 0.04);
  sideShape.lineTo(halfL * 0.45, beltY + 0.02);
  sideShape.lineTo(-halfL * 0.72, beltY + 0.04);
  sideShape.lineTo(-halfL + 0.05, beltY - 0.02);
  sideShape.quadraticCurveTo(-halfL - 0.05, groundClearance + 0.35, -halfL + 0.18, groundClearance);

  const bodyGeo = new THREE.ExtrudeGeometry(sideShape, {
    depth: width - 0.14,
    bevelEnabled: true,
    bevelThickness: 0.08,
    bevelSize: 0.06,
    bevelSegments: 3,
  });
  bodyGeo.center();
  bodyGeo.rotateY(-Math.PI / 2);
  const bodyMesh = new THREE.Mesh(bodyGeo, paintMat);
  bodyMesh.position.y = (beltY + groundClearance) / 2;
  bodyMesh.castShadow = true;
  bodyMesh.receiveShadow = true;
  group.add(bodyMesh);

  // 2. Side lower rocker cladding
  const skirt = new THREE.Mesh(new THREE.BoxGeometry(width + 0.02, 0.11, length * 0.56), trimMat);
  skirt.position.set(0, groundClearance + 0.04, 0);
  skirt.castShadow = true;
  group.add(skirt);

  // 3. Upper greenhouse cabin frame + glass
  const cabinShape = new THREE.Shape();
  const frontWindBase = isSuv ? halfL * 0.36 : isEv ? halfL * 0.42 : halfL * 0.3;
  const frontRoof = isSuv ? halfL * 0.08 : isEv ? halfL * 0.05 : -halfL * 0.04;
  const rearRoof = isSuv ? -halfL * 0.72 : isHatch ? -halfL * 0.7 : isEv ? -halfL * 0.56 : -halfL * 0.44;
  const rearBase = isSuv ? -halfL * 0.88 : isHatch ? -halfL * 0.88 : -halfL * 0.76;

  cabinShape.moveTo(rearBase, beltY - 0.02);
  cabinShape.lineTo(frontWindBase, beltY - 0.02);
  cabinShape.lineTo(frontRoof, roofY);
  cabinShape.lineTo(rearRoof, roofY);
  cabinShape.closePath();

  const cabinGeo = new THREE.ExtrudeGeometry(cabinShape, {
    depth: width - 0.38,
    bevelEnabled: true,
    bevelThickness: 0.07,
    bevelSize: 0.05,
    bevelSegments: 3,
  });
  cabinGeo.center();
  cabinGeo.rotateY(-Math.PI / 2);
  const cabinGlass = new THREE.Mesh(cabinGeo, glassMat);
  cabinGlass.position.y = (beltY + roofY) / 2;
  cabinGlass.renderOrder = 2;
  group.add(cabinGlass);

  // Roof cap panel in body paint
  const roofCapLen = Math.abs(frontRoof - rearRoof) + 0.08;
  const roofCap = new THREE.Mesh(new THREE.BoxGeometry(width - 0.36, 0.06, roofCapLen), paintMat);
  roofCap.position.set(0, roofY + 0.01, (frontRoof + rearRoof) / 2);
  roofCap.castShadow = true;
  group.add(roofCap);

  // Interior cabin detail (visible in Interior camera preset & through glass)
  const floorPan = new THREE.Mesh(new THREE.BoxGeometry(width - 0.46, 0.08, length * 0.52), trimMat);
  floorPan.position.set(0, beltY - 0.36, -0.05);
  group.add(floorPan);

  const dash = new THREE.Mesh(new THREE.BoxGeometry(width - 0.48, 0.28, 0.42), trimMat);
  dash.position.set(0, beltY - 0.06, frontWindBase - 0.25);
  group.add(dash);

  const screen = new THREE.Mesh(
    new THREE.BoxGeometry(0.42, 0.14, 0.03),
    new THREE.MeshStandardMaterial({ color: 0x0f172a, emissive: 0x1e5eff, emissiveIntensity: 0.45, roughness: 0.2 }),
  );
  screen.position.set(0, beltY + 0.08, frontWindBase - 0.44);
  group.add(screen);

  const steeringWheel = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.02, 10, 24), trimMat);
  steeringWheel.position.set(-0.38, beltY + 0.03, frontWindBase - 0.48);
  steeringWheel.rotation.x = -0.35;
  group.add(steeringWheel);

  // Front & rear seats
  [-0.38, 0.38].forEach((x) => {
    const seatBase = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.14, 0.46), interiorLeather);
    seatBase.position.set(x, beltY - 0.24, 0.06);
    group.add(seatBase);
    const seatBack = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.48, 0.1), interiorLeather);
    seatBack.position.set(x, beltY + 0.04, -0.14);
    seatBack.rotation.x = -0.15;
    group.add(seatBack);
  });
  const rearBench = new THREE.Mesh(new THREE.BoxGeometry(width - 0.56, 0.42, 0.14), interiorLeather);
  rearBench.position.set(0, beltY - 0.02, -0.82);
  group.add(rearBench);

  // Roof rails for SUV
  if (isSuv) {
    [-0.58, 0.58].forEach((x) => {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.045, roofCapLen * 0.85), chromeMat);
      rail.position.set(x, roofY + 0.06, (frontRoof + rearRoof) / 2);
      group.add(rail);
    });
  }

  // Side mirrors
  [-width / 2 - 0.08, width / 2 + 0.08].forEach((x) => {
    const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.09, 0.13), paintMat);
    mirror.position.set(x, beltY + 0.04, frontWindBase - 0.16);
    mirror.castShadow = true;
    group.add(mirror);
  });

  // Door handles
  [-width / 2 - 0.015, width / 2 + 0.015].forEach((x) => {
    [0.24, -0.68].forEach((z) => {
      const handle = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.032, 0.16), chromeMat);
      handle.position.set(x, beltY - 0.14, z);
      group.add(handle);
    });
  });

  // Front grille & LED headlamps
  const grille = new THREE.Mesh(
    new THREE.BoxGeometry(isEv ? width * 0.48 : width * 0.56, isEv ? 0.1 : 0.24, 0.08),
    isEv ? chromeMat : trimMat,
  );
  grille.position.set(0, groundClearance + (isSuv ? 0.42 : 0.3), halfL - 0.01);
  group.add(grille);

  [-width * 0.36, width * 0.36].forEach((x) => {
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.08, 0.1), headlightMat);
    lamp.position.set(x, beltY - 0.16, halfL - 0.05);
    group.add(lamp);
  });

  // Rear connected LED light bar
  const tailBar = new THREE.Mesh(new THREE.BoxGeometry(width * 0.84, 0.065, 0.08), tailLightMat);
  tailBar.position.set(0, beltY - 0.1, -halfL + 0.04);
  group.add(tailBar);

  // Rear diffuser
  const diffuser = new THREE.Mesh(new THREE.BoxGeometry(width * 0.72, 0.12, 0.09), trimMat);
  diffuser.position.set(0, groundClearance + 0.08, -halfL + 0.03);
  group.add(diffuser);

  // 4. Composite spoked wheels + brake calipers
  const wheelZFront = halfL * 0.62;
  const wheelZRear = -halfL * 0.62;
  const wheelX = width / 2 - 0.05;

  const wheelPositions: Array<[number, number]> = [
    [-wheelX, wheelZFront],
    [wheelX, wheelZFront],
    [-wheelX, wheelZRear],
    [wheelX, wheelZRear],
  ];

  wheelPositions.forEach(([wx, wz]) => {
    const wheelGroup = new THREE.Group();
    wheelGroup.position.set(wx, wheelRadius, wz);

    const tire = new THREE.Mesh(
      new THREE.CylinderGeometry(wheelRadius, wheelRadius, 0.24, 28),
      tireMat,
    );
    tire.rotation.z = Math.PI / 2;
    tire.castShadow = true;
    wheelGroup.add(tire);

    const rim = new THREE.Mesh(
      new THREE.CylinderGeometry(wheelRadius * 0.68, wheelRadius * 0.68, 0.255, 20),
      rimMat,
    );
    rim.rotation.z = Math.PI / 2;
    wheelGroup.add(rim);

    // Hubcap + 5 spokes
    for (let s = 0; s < 5; s++) {
      const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.265, wheelRadius * 1.28, 0.038), rimMat);
      spoke.rotation.x = (s * Math.PI) / 5;
      wheelGroup.add(spoke);
    }

    const caliper = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.16, 0.11), caliperMat);
    caliper.position.set(wx > 0 ? -0.02 : 0.02, 0.05, -0.14);
    wheelGroup.add(caliper);

    group.add(wheelGroup);
  });

  // Ground shadow plane directly beneath chassis
  const contactCanvas = document.createElement('canvas');
  contactCanvas.width = 256;
  contactCanvas.height = 256;
  const ctx = contactCanvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(128, 128, 22, 128, 128, 118);
    grad.addColorStop(0, 'rgba(13, 21, 32, 0.52)');
    grad.addColorStop(0.65, 'rgba(13, 21, 32, 0.18)');
    grad.addColorStop(1, 'rgba(13, 21, 32, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);
  }
  const shadowTex = new THREE.CanvasTexture(contactCanvas);
  shadowTex.colorSpace = THREE.SRGBColorSpace;
  const contactShadow = new THREE.Mesh(
    new THREE.PlaneGeometry(width * 1.65, length * 1.28),
    new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false }),
  );
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.y = 0.01;
  group.add(contactShadow);

  return { group, paintMaterials: [paintMat] };
}

export const Car3DViewer: React.FC<Car3DViewerProps> = ({
  bodyStyle,
  colors,
  selectedColorHex,
  onSelectColor,
  title,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const paintMatsRef = useRef<THREE.MeshPhysicalMaterial[]>([]);
  const requestRenderRef = useRef<() => void>(() => {});
  const setPresetRef = useRef<(preset: ViewPreset) => void>(() => {});
  const [activePreset, setActivePreset] = useState<ViewPreset>('hero');
  const [dockOpen, setDockOpen] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);

  useEffect(() => {
    const mount = containerRef.current;
    if (!mount) return;

    const isSoftwareGl = detectSoftwareGl();
    const width = mount.clientWidth || 720;
    const height = mount.clientHeight || 420;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xeef1f5);
    scene.fog = new THREE.Fog(0xeef1f5, 11, 24);

    const camera = new THREE.PerspectiveCamera(38, width / height, 0.1, 60);
    camera.position.set(...VIEW_TARGETS.hero.pos);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.setSize(width, height);
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    mount.innerHTML = '';
    mount.appendChild(renderer.domElement);

    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    // Balanced studio lighting rig
    const hemi = new THREE.HemisphereLight(0xf1f5ff, 0x8b95a5, 1.1);
    scene.add(hemi);

    const key = new THREE.DirectionalLight(0xfff4e6, 2.2);
    key.position.set(5.5, 8.5, 6);
    key.castShadow = !isSoftwareGl;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.camera.left = -5;
    key.shadow.camera.right = 5;
    key.shadow.camera.top = 5;
    key.shadow.camera.bottom = -5;
    key.shadow.bias = -0.0005;
    key.shadow.normalBias = 0.02;
    scene.add(key);

    const rim = new THREE.DirectionalLight(0xdbeafe, 1.1);
    rim.position.set(-5, 4.5, -5.5);
    scene.add(rim);

    // Showroom circular plinth floor
    const floor = new THREE.Mesh(
      new THREE.CylinderGeometry(11, 11, 0.08, 64),
      new THREE.MeshStandardMaterial({ color: 0xe6eaf0, roughness: 0.58, metalness: 0.08 }),
    );
    floor.position.y = -0.04;
    floor.receiveShadow = true;
    scene.add(floor);

    const ring = new THREE.Mesh(
      new THREE.RingGeometry(3.25, 3.31, 64),
      new THREE.MeshBasicMaterial({ color: 0xc5cdd8, side: THREE.DoubleSide }),
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.005;
    scene.add(ring);

    const { group: vehicle, paintMaterials } = buildCompositeVehicle(bodyStyle, selectedColorHex, isSoftwareGl);
    paintMatsRef.current = paintMaterials;
    scene.add(vehicle);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.08;
    controls.maxPolarAngle = Math.PI / 2 - 0.04;
    controls.minDistance = 0.4;
    controls.maxDistance = 10.5;
    controls.target.set(...VIEW_TARGETS.hero.target);
    controls.update();

    let transitionActive = false;
    let frameId = 0;
    let renderBusy = false;
    let renderDirty = false;
    const clock = new THREE.Clock();

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 6);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 60);
        }
      };
      frameId = window.setTimeout(poll, 6);
    }

    function requestRender() {
      if (renderBusy) {
        renderDirty = true;
        return;
      }
      renderBusy = true;
      frameId = requestAnimationFrame(() => {
        renderDirty = false;
        const dt = Math.min(clock.getDelta(), 0.05);
        if (transitionActive) {
          camera.position.x = THREE.MathUtils.damp(camera.position.x, _targetPos.x, 7, dt);
          camera.position.y = THREE.MathUtils.damp(camera.position.y, _targetPos.y, 7, dt);
          camera.position.z = THREE.MathUtils.damp(camera.position.z, _targetPos.z, 7, dt);
          controls.target.x = THREE.MathUtils.damp(controls.target.x, _targetLook.x, 7, dt);
          controls.target.y = THREE.MathUtils.damp(controls.target.y, _targetLook.y, 7, dt);
          controls.target.z = THREE.MathUtils.damp(controls.target.z, _targetLook.z, 7, dt);
          if (
            camera.position.distanceTo(_targetPos) < 0.03 &&
            controls.target.distanceTo(_targetLook) < 0.03
          ) {
            transitionActive = false;
          } else {
            renderDirty = true;
          }
        }
        controls.update();
        renderer.render(scene, camera);
        const done = () => {
          renderBusy = false;
          if (renderDirty) requestRender();
        };
        if (isSoftwareGl) afterDraw(done);
        else done();
      });
    }

    requestRenderRef.current = requestRender;
    setPresetRef.current = (preset: ViewPreset) => {
      const cfg = VIEW_TARGETS[preset];
      _targetPos.set(...cfg.pos);
      _targetLook.set(...cfg.target);
      transitionActive = true;
      setActivePreset(preset);
      requestRender();
    };

    controls.addEventListener('change', requestRender);
    controls.addEventListener('start', () => {
      transitionActive = false;
    });

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }
    requestRender();

    const ro = new ResizeObserver(() => {
      if (!mount) return;
      const w = mount.clientWidth || 640;
      const h = mount.clientHeight || 420;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      requestRender();
    });
    ro.observe(mount);

    return () => {
      ro.disconnect();
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      controls.dispose();
      renderer.dispose();
      scene.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const m = obj as THREE.Mesh;
          m.geometry.dispose();
          if (Array.isArray(m.material)) m.material.forEach((mt) => mt.dispose());
          else m.material.dispose();
        }
      });
    };
  }, [bodyStyle]);

  useEffect(() => {
    paintMatsRef.current.forEach((mat) => mat.color.set(selectedColorHex));
    requestRenderRef.current();
  }, [selectedColorHex]);

  const toggleFullscreen = () => {
    const el = wrapRef.current;
    if (!el) return;
    if (!document.fullscreenElement) {
      el.requestFullscreen?.().then(() => setIsFullscreen(true)).catch(() => {});
    } else {
      document.exitFullscreen?.().then(() => setIsFullscreen(false)).catch(() => {});
    }
  };

  return (
    <div
      ref={wrapRef}
      className="relative w-full h-[420px] md:h-[480px] rounded-xl overflow-hidden border border-[#e2e6ec] bg-[#eef1f5]"
    >
      <div ref={containerRef} className="w-full h-full cursor-grab active:cursor-grabbing" />

      {/* Minimal top bar title (no side card clutter) */}
      <div className="pointer-events-none absolute top-4 left-4 right-4 flex items-center justify-between gap-4">
        <div className="bg-white/95 border border-[#e2e6ec] px-3 py-1.5 rounded-lg text-xs text-[#0d1520] font-medium">
          Interactive 3D Showroom · {title}
        </div>
        <div className="pointer-events-auto flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setPresetRef.current('hero')}
            aria-label="Reset camera view"
            className="bg-white border border-[#e2e6ec] p-2 rounded-lg text-[#0d1520] hover:bg-[#f7f8fa] transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={toggleFullscreen}
            aria-label="Toggle fullscreen"
            className="bg-white border border-[#e2e6ec] p-2 rounded-lg text-[#0d1520] hover:bg-[#f7f8fa] transition-colors"
          >
            {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>

      {/* Collapsible unified bottom control dock */}
      <div className="absolute bottom-3 left-1/2 -translate-x-1/2 w-[calc(100%-24px)] max-w-[780px] flex flex-col items-center">
        <button
          type="button"
          onClick={() => setDockOpen((v) => !v)}
          className="mb-1 inline-flex items-center gap-1 bg-white border border-[#e2e6ec] px-3 py-1 rounded-t-lg text-[11px] font-medium text-[#526072] hover:text-[#0d1520]"
        >
          {dockOpen ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronUp className="w-3.5 h-3.5" />}
          {dockOpen ? 'Hide Controls' : 'Show Controls'}
        </button>

        {dockOpen && (
          <div className="w-full bg-white border border-[#e2e6ec] rounded-xl px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 shadow-sm">
            <div className="flex items-center gap-1 overflow-x-auto">
              {(Object.keys(VIEW_TARGETS) as ViewPreset[]).map((key) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setPresetRef.current(key)}
                  className={`px-2.5 py-1.5 text-xs font-medium rounded-md whitespace-nowrap shrink-0 transition-colors ${
                    activePreset === key
                      ? 'bg-[#0d1520] text-white'
                      : 'text-[#526072] hover:bg-[#f1f3f6] hover:text-[#0d1520]'
                  }`}
                >
                  {VIEW_TARGETS[key].label}
                </button>
              ))}
            </div>

            {colors.length > 0 && (
              <div className="flex items-center gap-2 shrink-0">
                <span className="text-[11px] text-[#526072] whitespace-nowrap">Finish</span>
                <div className="flex items-center gap-1.5">
                  {colors.map((c) => (
                    <button
                      key={c.hex}
                      type="button"
                      title={c.name}
                      aria-label={`Select color ${c.name}`}
                      onClick={() => onSelectColor(c.hex, c.name)}
                      style={{ backgroundColor: c.hex }}
                      className={`w-5 h-5 rounded-full border transition-transform ${
                        selectedColorHex.toLowerCase() === c.hex.toLowerCase()
                          ? 'ring-2 ring-[#1e5eff] ring-offset-2 border-white scale-105'
                          : 'border-[#cbd2dc] hover:scale-105'
                      }`}
                    />
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
