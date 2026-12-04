import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { createConfiguredRenderer, scheduleSoftwareFrame } from '../game/glUtils';
import { getGiftWrapTheme, type GiftWrapStyle } from '@/lib/gifting-rules';

export type GiftAnimPhase = 'idle' | 'shaking' | 'opening' | 'revealed';

interface GiftOpening3DStageProps {
  wrapStyle: GiftWrapStyle;
  phase: GiftAnimPhase;
}

interface BurstParticle {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  rotSpeed: THREE.Vector3;
  orbitAngle: number;
  orbitRadius: number;
  orbitHeight: number;
  isCoin: boolean;
}

export const GiftOpening3DStage: React.FC<GiftOpening3DStageProps> = ({ wrapStyle, phase }) => {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const phaseRef = useRef<GiftAnimPhase>(phase);
  const phaseTimeRef = useRef(0);

  useEffect(() => {
    phaseRef.current = phase;
    phaseTimeRef.current = 0;
  }, [phase]);

  useEffect(() => {
    const container = hostRef.current;
    if (!container) return;

    const theme = getGiftWrapTheme(wrapStyle);
    let glSetup: ReturnType<typeof createConfiguredRenderer>;
    try {
      glSetup = createConfiguredRenderer(container);
    } catch {
      return;
    }

    const { renderer, isSoftwareGl, cleanup } = glSetup;
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x070b16);

    let envTex: THREE.Texture | null = null;
    try {
      const pmrem = new THREE.PMREMGenerator(renderer);
      envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
      scene.environment = envTex;
      pmrem.dispose();
    } catch {
      envTex = null;
    }

    const w = Math.max(240, container.clientWidth || 460);
    const h = Math.max(200, container.clientHeight || 280);
    const camera = new THREE.PerspectiveCamera(36, w / h, 0.1, 60);
    camera.position.set(0, 2.35, 5.15);
    camera.lookAt(0, 0.65, 0);

    // Studio 3-point lighting + warm inner gift glow
    scene.add(new THREE.HemisphereLight(0xc7dcff, 0x161224, 0.8));
    const keyLight = new THREE.DirectionalLight(0xfff4e0, 2.2);
    keyLight.position.set(4.5, 7.5, 5.2);
    scene.add(keyLight);
    const rimLight = new THREE.DirectionalLight(new THREE.Color(theme.glowHex), 1.6);
    rimLight.position.set(-4.5, 4.0, -4.5);
    scene.add(rimLight);
    const innerLight = new THREE.PointLight(new THREE.Color(theme.glowHex), 0.2, 9);
    innerLight.position.set(0, 0.75, 0);
    scene.add(innerLight);

    const geometries: THREE.BufferGeometry[] = [];
    const materials: THREE.Material[] = [];
    const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
      geometries.push(g);
      return g;
    };
    const trackMat = <T extends THREE.Material>(m: T): T => {
      materials.push(m);
      return m;
    };

    // Dark lacquered showcase pedestal + golden halo ring
    const pedMat = trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 0x101728,
        metalness: 0.78,
        roughness: 0.2,
        clearcoat: 0.75,
        clearcoatRoughness: 0.12,
      }),
    );
    const pedestal = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(1.75, 1.95, 0.22, 48)), pedMat);
    pedestal.position.y = -0.11;
    scene.add(pedestal);

    const haloMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: new THREE.Color(theme.ribbonHex),
        emissive: new THREE.Color(theme.glowHex),
        emissiveIntensity: 0.9,
        metalness: 0.85,
        roughness: 0.2,
      }),
    );
    const haloRing = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(1.62, 0.032, 14, 64)), haloMat);
    haloRing.rotation.x = Math.PI / 2;
    haloRing.position.y = 0.015;
    scene.add(haloRing);

    // Gift Root Group
    const giftGroup = new THREE.Group();
    scene.add(giftGroup);

    const boxMat = trackMat(
      new THREE.MeshPhysicalMaterial({
        color: new THREE.Color(theme.boxHex),
        metalness: 0.28,
        roughness: 0.24,
        clearcoat: 0.88,
        clearcoatRoughness: 0.08,
        envMapIntensity: 1.45,
      }),
    );
    const ribbonMat = trackMat(
      new THREE.MeshPhysicalMaterial({
        color: new THREE.Color(theme.ribbonHex),
        emissive: new THREE.Color(theme.ribbonHex),
        emissiveIntensity: 0.16,
        metalness: 0.88,
        roughness: 0.18,
        clearcoat: 0.6,
      }),
    );

    // Base box + satin cross ribbons
    const baseGroup = new THREE.Group();
    giftGroup.add(baseGroup);

    const baseMesh = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.42, 1.02, 1.42)), boxMat);
    baseMesh.position.y = 0.51;
    baseGroup.add(baseMesh);

    const ribV1 = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.24, 1.04, 1.45)), ribbonMat);
    ribV1.position.y = 0.51;
    baseGroup.add(ribV1);

    const ribV2 = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.45, 1.04, 0.24)), ribbonMat);
    ribV2.position.y = 0.51;
    baseGroup.add(ribV2);

    // Glowing gold core inside the box (revealed as lid opens)
    const coreMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(theme.glowHex),
        transparent: true,
        opacity: 0.0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    const lightBeam = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(1.25, 0.55, 2.8, 28, 1, true)), coreMat);
    lightBeam.position.y = 1.9;
    giftGroup.add(lightBeam);

    // Hinged Lid + Sculpted 4-loop Satin Bow
    const lidPivot = new THREE.Group();
    lidPivot.position.set(0, 1.04, -0.74);
    giftGroup.add(lidPivot);

    const lidOffset = new THREE.Group();
    lidOffset.position.set(0, 0, 0.74);
    lidPivot.add(lidOffset);

    const lidMesh = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.54, 0.28, 1.54)), boxMat);
    lidMesh.position.y = 0.14;
    lidOffset.add(lidMesh);

    const lidRib1 = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.26, 0.3, 1.57)), ribbonMat);
    lidRib1.position.y = 0.14;
    lidOffset.add(lidRib1);

    const lidRib2 = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.57, 0.3, 0.26)), ribbonMat);
    lidRib2.position.y = 0.14;
    lidOffset.add(lidRib2);

    const bowGroup = new THREE.Group();
    bowGroup.position.set(0, 0.32, 0);
    lidOffset.add(bowGroup);

    const loopGeo = trackGeo(new THREE.TorusGeometry(0.23, 0.062, 12, 28));
    for (let i = 0; i < 4; i++) {
      const angle = (i * Math.PI) / 2 + Math.PI / 4;
      const loop = new THREE.Mesh(loopGeo, ribbonMat);
      loop.position.set(Math.cos(angle) * 0.2, 0.1, Math.sin(angle) * 0.2);
      loop.rotation.y = -angle;
      loop.rotation.z = 0.48;
      bowGroup.add(loop);
    }
    const knot = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.11, 16, 16)), ribbonMat);
    knot.position.y = 0.08;
    bowGroup.add(knot);

    // 3D Gold Credit Coins & Star Sparkles that erupt on open
    const coinGeo = trackGeo(new THREE.CylinderGeometry(0.16, 0.16, 0.045, 22));
    coinGeo.rotateX(Math.PI / 2);
    const sparkGeo = trackGeo(new THREE.OctahedronGeometry(0.085, 0));

    const coinMat = trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 0xffd54a,
        emissive: 0xd97706,
        emissiveIntensity: 0.35,
        metalness: 0.95,
        roughness: 0.14,
        clearcoat: 0.8,
      }),
    );
    const sparkMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: new THREE.Color(theme.glowHex),
        emissive: new THREE.Color(theme.glowHex),
        emissiveIntensity: 1.2,
        metalness: 0.5,
        roughness: 0.2,
      }),
    );

    const particles: BurstParticle[] = [];
    const totalParticles = isSoftwareGl ? 16 : 28;
    for (let i = 0; i < totalParticles; i++) {
      const isCoin = i < Math.ceil(totalParticles * 0.65);
      const mesh = new THREE.Mesh(isCoin ? coinGeo : sparkGeo, isCoin ? coinMat : sparkMat);
      mesh.visible = false;
      scene.add(mesh);
      const angle = (i / totalParticles) * Math.PI * 2 + (i % 3) * 0.2;
      const speed = 1.4 + (i % 5) * 0.35;
      particles.push({
        mesh,
        vel: new THREE.Vector3(Math.cos(angle) * speed, 3.8 + (i % 4) * 0.65, Math.sin(angle) * speed),
        rotSpeed: new THREE.Vector3(3.2 + (i % 3), 5.5 + (i % 4), 2.1),
        orbitAngle: angle,
        orbitRadius: 1.15 + (i % 4) * 0.22,
        orbitHeight: 1.1 + (i % 5) * 0.26,
        isCoin,
      });
    }

    let burstLaunched = false;
    let disposed = false;
    let rafId = 0;
    let cancelSoft: (() => void) | null = null;
    const clock = new THREE.Clock();

    const onResize = () => {
      if (disposed || !container) return;
      const nw = Math.max(240, container.clientWidth);
      const nh = Math.max(200, container.clientHeight);
      camera.aspect = nw / nh;
      camera.updateProjectionMatrix();
      renderer.setSize(nw, nh);
    };
    window.addEventListener('resize', onResize);

    const tick = () => {
      if (disposed) return;
      const dt = Math.min(clock.getDelta(), 0.05);
      const elapsed = clock.elapsedTime;
      phaseTimeRef.current += dt;
      const curPhase = phaseRef.current;
      const pt = phaseTimeRef.current;

      if (curPhase === 'idle') {
        burstLaunched = false;
        giftGroup.position.set(0, 0.04 + Math.sin(elapsed * 2.4) * 0.05, 0);
        giftGroup.rotation.set(0, elapsed * 0.65, 0);
        lidPivot.rotation.x = 0;
        lidPivot.position.y = 1.04;
        coreMat.opacity = 0;
        innerLight.intensity = 0.25 + Math.sin(elapsed * 3.0) * 0.1;
        haloMat.emissiveIntensity = 0.8 + Math.sin(elapsed * 3.0) * 0.25;
        particles.forEach((p) => {
          p.mesh.visible = false;
        });
      } else if (curPhase === 'shaking') {
        const intensity = Math.min(1, pt / 0.65);
        giftGroup.position.set(
          Math.sin(elapsed * 42) * 0.07 * intensity,
          0.05 + Math.abs(Math.sin(elapsed * 24)) * 0.1 * intensity,
          0,
        );
        giftGroup.rotation.set(
          Math.sin(elapsed * 34) * 0.09 * intensity,
          elapsed * 1.4,
          Math.cos(elapsed * 38) * 0.11 * intensity,
        );
        lidPivot.position.y = 1.04 + intensity * 0.07;
        lidPivot.rotation.x = -intensity * 0.14;
        innerLight.intensity = 0.4 + intensity * 3.0;
        coreMat.opacity = intensity * 0.28;
        haloMat.emissiveIntensity = 1.1 + intensity * 1.5;
      } else if (curPhase === 'opening' || curPhase === 'revealed') {
        if (!burstLaunched) {
          burstLaunched = true;
          particles.forEach((p) => {
            p.mesh.visible = true;
            p.mesh.position.set(0, 0.95, 0);
          });
        }
        const openProgress = curPhase === 'revealed' ? 1 : Math.min(1, pt / 0.72);
        const eased = 1 - Math.pow(1 - openProgress, 3);
        giftGroup.position.set(0, 0.04 + Math.sin(elapsed * 2.0) * 0.03, 0);
        giftGroup.rotation.set(0, giftGroup.rotation.y + dt * 0.55, 0);
        lidPivot.position.y = 1.04 + eased * 0.12;
        lidPivot.rotation.x = -eased * 2.05;
        innerLight.intensity = curPhase === 'revealed' ? 2.6 + Math.sin(elapsed * 3.5) * 0.45 : 4.8 * eased;
        coreMat.opacity = curPhase === 'revealed' ? 0.26 + Math.sin(elapsed * 3.0) * 0.06 : 0.48 * eased;
        lightBeam.rotation.y += dt * 1.2;

        particles.forEach((p, idx) => {
          if (curPhase === 'opening' && pt < 0.78) {
            p.mesh.position.x += p.vel.x * dt;
            p.mesh.position.y += p.vel.y * dt;
            p.mesh.position.z += p.vel.z * dt;
            p.vel.y -= 5.8 * dt;
          } else {
            p.orbitAngle += dt * (p.isCoin ? 1.1 : 1.55);
            const targetX = Math.cos(p.orbitAngle) * p.orbitRadius;
            const targetY = p.orbitHeight + Math.sin(elapsed * 2.6 + idx) * 0.16;
            const targetZ = Math.sin(p.orbitAngle) * p.orbitRadius;
            p.mesh.position.x += (targetX - p.mesh.position.x) * Math.min(1, dt * 4.5);
            p.mesh.position.y += (targetY - p.mesh.position.y) * Math.min(1, dt * 4.5);
            p.mesh.position.z += (targetZ - p.mesh.position.z) * Math.min(1, dt * 4.5);
          }
          p.mesh.rotation.x += p.rotSpeed.x * dt;
          p.mesh.rotation.y += p.rotSpeed.y * dt;
          p.mesh.rotation.z += p.rotSpeed.z * dt;
        });
      }

      renderer.render(scene, camera);

      if (isSoftwareGl) {
        cancelSoft = scheduleSoftwareFrame(renderer, tick);
      } else {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    tick();

    return () => {
      disposed = true;
      window.removeEventListener('resize', onResize);
      if (rafId) window.cancelAnimationFrame(rafId);
      cancelSoft?.();
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      envTex?.dispose();
      cleanup();
    };
  }, [wrapStyle]);

  return (
    <div
      ref={hostRef}
      className="relative w-full max-w-xl h-[250px] sm:h-[290px] rounded-xl overflow-hidden border border-primary/25 bg-background"
      aria-label="3D gift box opening animation"
    />
  );
};