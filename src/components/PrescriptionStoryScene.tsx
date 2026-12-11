import { useEffect, useRef } from 'react';
import type { MotionValue } from 'motion/react';
import * as THREE from 'three';

interface PrescriptionStorySceneProps {
  progress: MotionValue<number>;
}

const PARTICLE_COUNT = 3800;
const NODE_COUNT = 18;
const ELECTRIC = 0x22c3ff;

function randomFor(seed: number): number {
  let value = (seed * 1664525 + 1013904223) >>> 0;
  value ^= value << 13;
  value ^= value >>> 17;
  value ^= value << 5;
  return (value >>> 0) / 4294967296;
}

function capsulePoint(index: number): [number, number, number] {
  const radius = 0.45;
  const halfCylinder = 0.72;
  const sideRatio = halfCylinder / (halfCylinder + radius);
  const a = randomFor(index * 3 + 1);
  const b = randomFor(index * 3 + 2);
  const c = randomFor(index * 3 + 3);
  const angle = a * Math.PI * 2;

  if (b < sideRatio) {
    return [Math.cos(angle) * radius, (c * 2 - 1) * halfCylinder, Math.sin(angle) * radius];
  }

  const end = c < 0.5 ? -1 : 1;
  const capY = randomFor(index * 5 + 4) * radius;
  const ring = Math.sqrt(Math.max(0, radius * radius - capY * capY));
  return [Math.cos(angle) * ring, end * (halfCylinder + capY), Math.sin(angle) * ring];
}

function buildNetworkNodes(): THREE.Vector3[] {
  return Array.from({ length: NODE_COUNT }, (_, index) => {
    const angle = (index / NODE_COUNT) * Math.PI * 2;
    const radius = 1.28 + (index % 3) * 0.12;
    const y = ((index % 6) - 2.5) * 0.31;
    return new THREE.Vector3(Math.cos(angle) * radius, y, Math.sin(angle) * radius);
  });
}

export function PrescriptionStoryScene({ progress }: PrescriptionStorySceneProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        alpha: true,
        antialias: window.devicePixelRatio <= 1.5,
        powerPreference: 'high-performance',
      });
    } catch {
      mount.dataset.sceneUnavailable = 'true';
      return;
    }

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 100);
    camera.position.set(0, 0.08, 5.3);

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
    const initialWidth = Math.max(mount.clientWidth, 1);
    const initialHeight = Math.max(mount.clientHeight, 1);
    camera.aspect = initialWidth / initialHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(initialWidth, initialHeight);
    renderer.domElement.setAttribute('aria-hidden', 'true');
    renderer.domElement.style.cssText = 'display:block;width:100%;height:100%;';
    mount.appendChild(renderer.domElement);

    const particleGroup = new THREE.Group();
    scene.add(particleGroup);

    const capsulePositions = new Float32Array(PARTICLE_COUNT * 3);
    const networkPositions = new Float32Array(PARTICLE_COUNT * 3);
    const scales = new Float32Array(PARTICLE_COUNT);
    const pointsGeometry = new THREE.SphereGeometry(0.0135, 5, 4);
    const pointsMaterial = new THREE.MeshBasicMaterial({ color: 0xe9f2f3, vertexColors: true });
    const particles = new THREE.InstancedMesh(pointsGeometry, pointsMaterial, PARTICLE_COUNT);
    particles.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    particles.frustumCulled = false;

    const instanceColor = new THREE.Color();
    for (let index = 0; index < PARTICLE_COUNT; index += 1) {
      const start = capsulePoint(index);
      const node = index % NODE_COUNT;
      const nodeCenter = buildNodeCache[node];
      const jitterX = (randomFor(index * 7 + 1) - 0.5) * 0.16;
      const jitterY = (randomFor(index * 7 + 2) - 0.5) * 0.16;
      const jitterZ = (randomFor(index * 7 + 3) - 0.5) * 0.16;
      const offset = index * 3;
      capsulePositions[offset] = start[0];
      capsulePositions[offset + 1] = start[1];
      capsulePositions[offset + 2] = start[2];
      networkPositions[offset] = nodeCenter.x + jitterX;
      networkPositions[offset + 1] = nodeCenter.y + jitterY;
      networkPositions[offset + 2] = nodeCenter.z + jitterZ;
      scales[index] = 0.52 + randomFor(index * 11 + 9) * 0.8;
      instanceColor.setHex(index % 19 === 0 ? ELECTRIC : 0xd7e1e2);
      particles.setColorAt(index, instanceColor);
    }
    particleGroup.add(particles);

    const nodeCenters = buildNodeCache;
    const edgePoints: number[] = [];
    for (let index = 0; index < NODE_COUNT; index += 1) {
      const next = nodeCenters[(index + 1) % NODE_COUNT];
      const cross = nodeCenters[(index + 5) % NODE_COUNT];
      const node = nodeCenters[index];
      edgePoints.push(node.x, node.y, node.z, next.x, next.y, next.z);
      if (index % 2 === 0) edgePoints.push(node.x, node.y, node.z, cross.x, cross.y, cross.z);
    }
    const linesGeometry = new THREE.BufferGeometry();
    linesGeometry.setAttribute('position', new THREE.Float32BufferAttribute(edgePoints, 3));
    const linesMaterial = new THREE.LineBasicMaterial({
      color: ELECTRIC,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    const connectors = new THREE.LineSegments(linesGeometry, linesMaterial);
    particleGroup.add(connectors);

    const nodesGeometry = new THREE.IcosahedronGeometry(0.052, 1);
    const nodesMaterial = new THREE.MeshBasicMaterial({
      color: 0xa7eaff,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    const nodes = new THREE.InstancedMesh(nodesGeometry, nodesMaterial, NODE_COUNT);
    nodes.instanceMatrix.setUsage(THREE.StaticDrawUsage);
    const nodeTransform = new THREE.Object3D();
    for (let index = 0; index < NODE_COUNT; index += 1) {
      nodeTransform.position.copy(nodeCenters[index]);
      nodeTransform.scale.setScalar(index === 0 ? 1.65 : 1);
      nodeTransform.updateMatrix();
      nodes.setMatrixAt(index, nodeTransform.matrix);
    }
    nodes.instanceMatrix.needsUpdate = true;
    particleGroup.add(nodes);

    let targetProgress = progress.get();
    let currentProgress = targetProgress;
    let rafId = 0;
    let visible = false;
    let disposed = false;
    let lastTime = performance.now();
    let pointerX = 0;
    let pointerY = 0;
    let lastPointerX = 0;
    let lastPointerY = 0;
    let dragRotationX = 0;
    let dragRotationY = 0;
    let dragging = false;
    const instance = new THREE.Object3D();

    const draw = (now: number) => {
      rafId = 0;
      if (disposed || !visible || document.hidden) return;

      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;
      currentProgress = THREE.MathUtils.damp(currentProgress, targetProgress, 4.2, dt);
      const blend = THREE.MathUtils.smoothstep(currentProgress, 0.03, 0.94);
      const ease = blend * blend * (3 - 2 * blend);
      const inverse = 1 - ease;

      particleGroup.rotation.y = now * 0.000035 + pointerX * 0.075 + dragRotationY;
      particleGroup.rotation.x = Math.sin(now * 0.00018) * 0.025 + pointerY * 0.045 + dragRotationX;
      linesMaterial.opacity = ease * 0.36;
      nodesMaterial.opacity = ease * 0.92;

      for (let index = 0; index < PARTICLE_COUNT; index += 1) {
        const offset = index * 3;
        instance.position.set(
          capsulePositions[offset] * inverse + networkPositions[offset] * ease,
          capsulePositions[offset + 1] * inverse + networkPositions[offset + 1] * ease,
          capsulePositions[offset + 2] * inverse + networkPositions[offset + 2] * ease,
        );
        instance.scale.setScalar(scales[index] * (1 - ease * 0.12));
        instance.updateMatrix();
        particles.setMatrixAt(index, instance.matrix);
      }
      particles.instanceMatrix.needsUpdate = true;
      renderer.render(scene, camera);

      if (Math.abs(targetProgress - currentProgress) > 0.001 || visible) {
        rafId = window.requestAnimationFrame(draw);
      }
    };

    const schedule = () => {
      if (!disposed && visible && !document.hidden && rafId === 0) {
        lastTime = performance.now();
        rafId = window.requestAnimationFrame(draw);
      }
    };

    const resizeObserver = new ResizeObserver(() => {
      const width = Math.max(mount.clientWidth, 1);
      const height = Math.max(mount.clientHeight, 1);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      renderer.setSize(width, height);
      schedule();
    });
    resizeObserver.observe(mount);

    const intersectionObserver = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible) schedule();
      else if (rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
    }, { rootMargin: '120px 0px', threshold: 0.01 });
    intersectionObserver.observe(mount);

    const unsubscribe = progress.on('change', (value) => {
      targetProgress = value;
      schedule();
    });
    const onPointerMove = (event: PointerEvent) => {
      const bounds = mount.getBoundingClientRect();
      pointerX = ((event.clientX - bounds.left) / Math.max(bounds.width, 1) - 0.5) * 2;
      pointerY = ((event.clientY - bounds.top) / Math.max(bounds.height, 1) - 0.5) * 2;
      if (dragging) {
        dragRotationY += (event.clientX - lastPointerX) * 0.006;
        dragRotationX = THREE.MathUtils.clamp(dragRotationX + (event.clientY - lastPointerY) * 0.004, -0.7, 0.7);
        lastPointerX = event.clientX;
        lastPointerY = event.clientY;
      }
      schedule();
    };
    const onPointerDown = (event: PointerEvent) => {
      if (event.pointerType === 'touch') return;
      dragging = true;
      lastPointerX = event.clientX;
      lastPointerY = event.clientY;
      mount.setPointerCapture(event.pointerId);
    };
    const onPointerUp = (event: PointerEvent) => {
      dragging = false;
      if (mount.hasPointerCapture(event.pointerId)) mount.releasePointerCapture(event.pointerId);
      schedule();
    };
    const onPointerLeave = () => {
      pointerX = 0;
      pointerY = 0;
      schedule();
    };
    const onVisibilityChange = () => {
      if (document.hidden && rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      } else {
        schedule();
      }
    };
    mount.addEventListener('pointermove', onPointerMove, { passive: true });
    mount.addEventListener('pointerdown', onPointerDown);
    mount.addEventListener('pointerup', onPointerUp);
    mount.addEventListener('pointercancel', onPointerUp);
    mount.addEventListener('pointerleave', onPointerLeave, { passive: true });
    document.addEventListener('visibilitychange', onVisibilityChange);
    schedule();

    return () => {
      disposed = true;
      unsubscribe();
      resizeObserver.disconnect();
      intersectionObserver.disconnect();
      mount.removeEventListener('pointermove', onPointerMove);
      mount.removeEventListener('pointerdown', onPointerDown);
      mount.removeEventListener('pointerup', onPointerUp);
      mount.removeEventListener('pointercancel', onPointerUp);
      mount.removeEventListener('pointerleave', onPointerLeave);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      if (rafId) window.cancelAnimationFrame(rafId);
      pointsGeometry.dispose();
      pointsMaterial.dispose();
      linesGeometry.dispose();
      linesMaterial.dispose();
      nodesGeometry.dispose();
      nodesMaterial.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, [progress]);

  return <div ref={mountRef} className="story-scene-canvas" aria-hidden="true" />;
}

const buildNodeCache = buildNetworkNodes();
