import * as THREE from 'three';
const _dummy = new THREE.Object3D();
export class RaceEffectsManager {
    scene;
    particles = [];
    particleMesh;
    maxParticles = 240;
    skidPool = [];
    skidGeo;
    skidMat;
    maxSkids = 120;
    skidCursor = 0;
    empRings = [];
    empGeo;
    missileGeoFuselage;
    missileGeoTip;
    missileGeoCollar;
    missileGeoNozzle;
    missileGeoTailFin;
    missileGeoCanard;
    missileGeoFlameOuter;
    missileGeoFlameCore;
    missileMatBody;
    missileMatDark;
    missileMatTip;
    missileMatGlowOuter;
    missileMatGlowCore;
    cryoGeoCore;
    cryoGeoRing;
    cryoMatCore;
    cryoMatRing;
    ionBeamGeo;
    ionRingGeo;
    ionBeamMat;
    ionRingMat;
    festivePool = [];
    maxFestiveProps = 56;
    festiveCursor = 0;
    festiveGeos = [];
    festiveMats = [];
    constructor(scene) {
        this.scene = scene;
        // 1. Pooled Particle InstancedMesh
        const pGeo = new THREE.BoxGeometry(0.32, 0.32, 0.32);
        const pMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
        this.particleMesh = new THREE.InstancedMesh(pGeo, pMat, this.maxParticles);
        this.particleMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        this.particleMesh.frustumCulled = false;
        for (let i = 0; i < this.maxParticles; i++) {
            this.particles.push({
                active: false,
                pos: new THREE.Vector3(),
                vel: new THREE.Vector3(),
                life: 0,
                maxLife: 1,
                scale: 0,
                color: new THREE.Color(0xffffff),
            });
            _dummy.scale.set(0, 0, 0);
            _dummy.updateMatrix();
            this.particleMesh.setMatrixAt(i, _dummy.matrix);
            this.particleMesh.setColorAt(i, new THREE.Color(0xffffff));
        }
        this.particleMesh.instanceMatrix.needsUpdate = true;
        if (this.particleMesh.instanceColor)
            this.particleMesh.instanceColor.needsUpdate = true;
        this.scene.add(this.particleMesh);
        // 2. Pooled Tire Skid Marks
        this.skidGeo = new THREE.PlaneGeometry(0.42, 1.35);
        this.skidMat = new THREE.MeshBasicMaterial({
            color: 0x090b10,
            transparent: true,
            opacity: 0.55,
            depthWrite: false,
            polygonOffset: true,
            polygonOffsetFactor: -3,
            polygonOffsetUnits: -3,
        });
        for (let i = 0; i < this.maxSkids; i++) {
            const m = new THREE.Mesh(this.skidGeo, this.skidMat);
            m.visible = false;
            this.scene.add(m);
            this.skidPool.push({ mesh: m, life: 0 });
        }
        // 3. EMP Ring geometry
        this.empGeo = new THREE.RingGeometry(0.8, 1.35, 32);
        this.empGeo.rotateX(-Math.PI / 2);
        // 4. Shared AGM Tactical Missile geometries/materials (nose-first along +Z)
        // LatheGeometry revolves around +Y, so rotateX(Math.PI / 2) maps +Y -> +Z
        const fuselagePts = [
            new THREE.Vector2(0.145, -0.68),
            new THREE.Vector2(0.195, -0.52),
            new THREE.Vector2(0.205, 0.46),
            new THREE.Vector2(0.205, 0.48),
        ];
        this.missileGeoFuselage = new THREE.LatheGeometry(fuselagePts, 16);
        this.missileGeoFuselage.rotateX(Math.PI / 2);
        const tipPts = [
            new THREE.Vector2(0.205, 0.62),
            new THREE.Vector2(0.195, 0.74),
            new THREE.Vector2(0.155, 0.89),
            new THREE.Vector2(0.095, 1.03),
            new THREE.Vector2(0.032, 1.13),
            new THREE.Vector2(0.0, 1.17),
        ];
        this.missileGeoTip = new THREE.LatheGeometry(tipPts, 16);
        this.missileGeoTip.rotateX(Math.PI / 2);
        this.missileGeoCollar = new THREE.CylinderGeometry(0.212, 0.212, 0.14, 16);
        this.missileGeoCollar.rotateX(Math.PI / 2);
        const nozzlePts = [
            new THREE.Vector2(0.145, -0.68),
            new THREE.Vector2(0.125, -0.74),
            new THREE.Vector2(0.175, -0.84),
            new THREE.Vector2(0.135, -0.84),
        ];
        this.missileGeoNozzle = new THREE.LatheGeometry(nozzlePts, 14);
        this.missileGeoNozzle.rotateX(Math.PI / 2);
        // Swept tail stabilizer fin in XY plane -> rotated onto +Z axis
        const finShape = new THREE.Shape();
        finShape.moveTo(-0.66, 0.17);
        finShape.lineTo(-0.26, 0.19);
        finShape.lineTo(-0.46, 0.48);
        finShape.lineTo(-0.68, 0.46);
        finShape.closePath();
        this.missileGeoTailFin = new THREE.ExtrudeGeometry(finShape, {
            depth: 0.032,
            bevelEnabled: true,
            bevelThickness: 0.008,
            bevelSize: 0.008,
            bevelSegments: 1,
        });
        this.missileGeoTailFin.translate(0, 0, -0.016);
        this.missileGeoTailFin.rotateY(-Math.PI / 2);
        // Forward guidance canard
        const canardShape = new THREE.Shape();
        canardShape.moveTo(0.28, 0.19);
        canardShape.lineTo(0.47, 0.19);
        canardShape.lineTo(0.35, 0.34);
        canardShape.lineTo(0.24, 0.34);
        canardShape.closePath();
        this.missileGeoCanard = new THREE.ExtrudeGeometry(canardShape, {
            depth: 0.024,
            bevelEnabled: true,
            bevelThickness: 0.006,
            bevelSize: 0.006,
            bevelSegments: 1,
        });
        this.missileGeoCanard.translate(0, 0, -0.012);
        this.missileGeoCanard.rotateY(-Math.PI / 2);
        this.missileGeoFlameOuter = new THREE.ConeGeometry(0.19, 0.92, 12);
        this.missileGeoFlameOuter.rotateX(-Math.PI / 2);
        this.missileGeoFlameOuter.translate(0, 0, -1.26);
        this.missileGeoFlameCore = new THREE.ConeGeometry(0.105, 0.56, 10);
        this.missileGeoFlameCore.rotateX(-Math.PI / 2);
        this.missileGeoFlameCore.translate(0, 0, -1.08);
        this.missileMatBody = new THREE.MeshStandardMaterial({
            color: 0xe2e8f0,
            metalness: 0.78,
            roughness: 0.24,
        });
        this.missileMatDark = new THREE.MeshStandardMaterial({
            color: 0x1e293b,
            metalness: 0.65,
            roughness: 0.42,
        });
        this.missileMatTip = new THREE.MeshStandardMaterial({
            color: 0xff2e55,
            emissive: 0x99112e,
            emissiveIntensity: 0.85,
            metalness: 0.35,
            roughness: 0.22,
        });
        this.missileMatGlowOuter = new THREE.MeshBasicMaterial({
            color: 0xff7b00,
            transparent: true,
            opacity: 0.88,
        });
        this.missileMatGlowCore = new THREE.MeshBasicMaterial({
            color: 0xe0f7ff,
        });
        // 5. Cryo Spike Mine + Ion Sky-Strike shared assets
        this.cryoGeoCore = new THREE.OctahedronGeometry(0.68, 0);
        this.cryoGeoRing = new THREE.TorusGeometry(1.15, 0.07, 8, 20);
        this.cryoGeoRing.rotateX(Math.PI / 2);
        this.cryoMatCore = new THREE.MeshStandardMaterial({
            color: 0x7dd3fc,
            emissive: 0x0284c7,
            emissiveIntensity: 1.35,
            roughness: 0.16,
            metalness: 0.35,
        });
        this.cryoMatRing = new THREE.MeshBasicMaterial({
            color: 0x38bdf8,
            transparent: true,
            opacity: 0.82,
        });
        this.ionBeamGeo = new THREE.CylinderGeometry(0.95, 1.45, 42, 16, 1, true);
        this.ionBeamGeo.translate(0, 21, 0);
        this.ionRingGeo = new THREE.RingGeometry(2.6, 3.2, 28);
        this.ionRingGeo.rotateX(-Math.PI / 2);
        this.ionBeamMat = new THREE.MeshBasicMaterial({
            color: 0xc084fc,
            transparent: true,
            opacity: 0.45,
            side: THREE.DoubleSide,
            depthWrite: false,
        });
        this.ionRingMat = new THREE.MeshBasicMaterial({
            color: 0xe879f9,
            transparent: true,
            opacity: 0.85,
            side: THREE.DoubleSide,
            depthWrite: false,
        });
        // 6. Pooled Festive Holiday Tire Trail Props (presents, mini Christmas trees, ornaments)
        this.initFestiveTrailPool();
    }
    initFestiveTrailPool() {
        const presentBoxGeo = new THREE.BoxGeometry(0.46, 0.42, 0.46);
        const ribbonAGeo = new THREE.BoxGeometry(0.49, 0.44, 0.1);
        const ribbonBGeo = new THREE.BoxGeometry(0.1, 0.44, 0.49);
        const bowGeo = new THREE.OctahedronGeometry(0.11, 0);
        const trunkGeo = new THREE.CylinderGeometry(0.06, 0.08, 0.2, 6);
        const treeConeBotGeo = new THREE.ConeGeometry(0.32, 0.42, 7);
        const treeConeMidGeo = new THREE.ConeGeometry(0.24, 0.36, 7);
        const treeConeTopGeo = new THREE.ConeGeometry(0.16, 0.28, 7);
        const starGeo = new THREE.OctahedronGeometry(0.09, 0);
        const baubleGeo = new THREE.SphereGeometry(0.21, 10, 10);
        const capGeo = new THREE.CylinderGeometry(0.06, 0.06, 0.08, 8);
        this.festiveGeos = [
            presentBoxGeo, ribbonAGeo, ribbonBGeo, bowGeo,
            trunkGeo, treeConeBotGeo, treeConeMidGeo, treeConeTopGeo, starGeo,
            baubleGeo, capGeo,
        ];
        const presentColors = [0xe11d48, 0x10b981, 0x2563eb, 0x9333ea];
        const presentMats = presentColors.map((hex) => new THREE.MeshStandardMaterial({
            color: hex, emissive: hex, emissiveIntensity: 0.22, roughness: 0.32, metalness: 0.2,
        }));
        const goldRibbonMat = new THREE.MeshStandardMaterial({
            color: 0xfbbf24, emissive: 0xd97706, emissiveIntensity: 0.45, roughness: 0.22, metalness: 0.72,
        });
        const whiteRibbonMat = new THREE.MeshStandardMaterial({
            color: 0xf8fafc, emissive: 0x94a3b8, emissiveIntensity: 0.25, roughness: 0.28, metalness: 0.2,
        });
        const pineMat = new THREE.MeshStandardMaterial({
            color: 0x15803d, emissive: 0x052e16, emissiveIntensity: 0.35, roughness: 0.65, metalness: 0.08,
        });
        const trunkMat = new THREE.MeshStandardMaterial({
            color: 0x78350f, roughness: 0.85,
        });
        const starMat = new THREE.MeshStandardMaterial({
            color: 0xfef08a, emissive: 0xfbbf24, emissiveIntensity: 1.5, roughness: 0.15,
        });
        const baubleRedMat = new THREE.MeshStandardMaterial({
            color: 0xff2e55, emissive: 0xbe123c, emissiveIntensity: 0.55, roughness: 0.12, metalness: 0.82,
        });
        const baubleCyanMat = new THREE.MeshStandardMaterial({
            color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.55, roughness: 0.12, metalness: 0.82,
        });
        this.festiveMats = [
            ...presentMats, goldRibbonMat, whiteRibbonMat, pineMat, trunkMat, starMat, baubleRedMat, baubleCyanMat,
        ];
        for (let i = 0; i < this.maxFestiveProps; i++) {
            const g = new THREE.Group();
            const kind = i % 3; // 0 = present, 1 = Christmas tree, 2 = ornament
            if (kind === 0) {
                const box = new THREE.Mesh(presentBoxGeo, presentMats[i % presentMats.length]);
                box.position.y = 0.21;
                const ribMat = i % 2 === 0 ? goldRibbonMat : whiteRibbonMat;
                const rA = new THREE.Mesh(ribbonAGeo, ribMat);
                rA.position.y = 0.21;
                const rB = new THREE.Mesh(ribbonBGeo, ribMat);
                rB.position.y = 0.21;
                const bow = new THREE.Mesh(bowGeo, ribMat);
                bow.position.y = 0.46;
                g.add(box, rA, rB, bow);
            }
            else if (kind === 1) {
                const trunk = new THREE.Mesh(trunkGeo, trunkMat);
                trunk.position.y = 0.1;
                const bot = new THREE.Mesh(treeConeBotGeo, pineMat);
                bot.position.y = 0.36;
                const mid = new THREE.Mesh(treeConeMidGeo, pineMat);
                mid.position.y = 0.58;
                const top = new THREE.Mesh(treeConeTopGeo, pineMat);
                top.position.y = 0.78;
                const star = new THREE.Mesh(starGeo, starMat);
                star.position.y = 0.96;
                g.add(trunk, bot, mid, top, star);
            }
            else {
                const ball = new THREE.Mesh(baubleGeo, i % 2 === 0 ? baubleRedMat : baubleCyanMat);
                ball.position.y = 0.22;
                const cap = new THREE.Mesh(capGeo, goldRibbonMat);
                cap.position.y = 0.43;
                g.add(ball, cap);
            }
            g.visible = false;
            this.scene.add(g);
            this.festivePool.push({
                group: g,
                vel: new THREE.Vector3(),
                spinY: 0,
                life: 0,
                maxLife: 1.35,
                baseScale: 1,
            });
        }
    }
    spawnFestiveTrail(pos, quat) {
        const item = this.festivePool[this.festiveCursor];
        this.festiveCursor = (this.festiveCursor + 1) % this.maxFestiveProps;
        item.group.position.copy(pos);
        item.group.position.y += 0.12;
        item.group.quaternion.copy(quat);
        item.vel.set((Math.random() - 0.5) * 2.2, 2.1 + Math.random() * 1.4, (Math.random() - 0.5) * 2.2);
        item.spinY = (Math.random() > 0.5 ? 1 : -1) * (2.6 + Math.random() * 2.8);
        item.maxLife = 1.25 + Math.random() * 0.45;
        item.life = item.maxLife;
        item.baseScale = 0.85 + Math.random() * 0.35;
        item.group.scale.setScalar(item.baseScale);
        item.group.visible = true;
        const sparklePalette = [0xfbbf24, 0xff2e55, 0x22c55e, 0xf8fafc];
        const sparkleHex = sparklePalette[this.festiveCursor % sparklePalette.length];
        this.spawnBurst(pos, 2, sparkleHex, 3.8, 0.38, 0.65);
    }
    spawnBurst(origin, count, colorHex, speed, life, scale = 1) {
        let spawned = 0;
        for (let i = 0; i < this.maxParticles && spawned < count; i++) {
            const p = this.particles[i];
            if (!p.active) {
                p.active = true;
                p.pos.copy(origin);
                p.vel.set((Math.random() - 0.5) * speed * 2, Math.random() * speed * 1.4 + 1.5, (Math.random() - 0.5) * speed * 2);
                p.life = life * (0.7 + Math.random() * 0.5);
                p.maxLife = p.life;
                p.scale = scale * (0.7 + Math.random() * 0.6);
                p.color.setHex(colorHex);
                spawned++;
            }
        }
    }
    spawnSkid(pos, quat) {
        const item = this.skidPool[this.skidCursor];
        this.skidCursor = (this.skidCursor + 1) % this.maxSkids;
        item.mesh.position.copy(pos);
        item.mesh.quaternion.copy(quat);
        item.mesh.rotateX(-Math.PI / 2);
        item.mesh.position.y += 0.04;
        item.mesh.visible = true;
        item.life = 4.5;
    }
    spawnEmpRing(origin) {
        const mat = new THREE.MeshBasicMaterial({
            color: 0x00f0ff,
            transparent: true,
            opacity: 0.9,
            side: THREE.DoubleSide,
            depthWrite: false,
        });
        const mesh = new THREE.Mesh(this.empGeo, mat);
        mesh.position.copy(origin);
        mesh.position.y += 0.35;
        this.scene.add(mesh);
        this.empRings.push({ mesh, life: 0.65, maxLife: 0.65 });
    }
    createMissileMesh() {
        const g = new THREE.Group();
        const fuselage = new THREE.Mesh(this.missileGeoFuselage, this.missileMatBody);
        const tip = new THREE.Mesh(this.missileGeoTip, this.missileMatTip);
        const collar = new THREE.Mesh(this.missileGeoCollar, this.missileMatDark);
        collar.position.z = 0.55;
        const nozzle = new THREE.Mesh(this.missileGeoNozzle, this.missileMatDark);
        const flameOuter = new THREE.Mesh(this.missileGeoFlameOuter, this.missileMatGlowOuter);
        const flameCore = new THREE.Mesh(this.missileGeoFlameCore, this.missileMatGlowCore);
        g.add(fuselage, tip, collar, nozzle, flameOuter, flameCore);
        for (let i = 0; i < 4; i++) {
            const angle = Math.PI / 4 + (i * Math.PI) / 2;
            const fin = new THREE.Mesh(this.missileGeoTailFin, this.missileMatDark);
            fin.rotation.z = angle;
            const canard = new THREE.Mesh(this.missileGeoCanard, this.missileMatTip);
            canard.rotation.z = angle;
            g.add(fin, canard);
        }
        this.scene.add(g);
        return g;
    }
    removeMissileMesh(mesh) {
        this.scene.remove(mesh);
    }
    createCryoMineMesh() {
        const g = new THREE.Group();
        const core = new THREE.Mesh(this.cryoGeoCore, this.cryoMatCore);
        core.position.y = 0.65;
        const ring = new THREE.Mesh(this.cryoGeoRing, this.cryoMatRing);
        ring.position.y = 0.14;
        g.add(core, ring);
        this.scene.add(g);
        return g;
    }
    createIonBeamMesh() {
        const g = new THREE.Group();
        const beam = new THREE.Mesh(this.ionBeamGeo, this.ionBeamMat);
        const ring = new THREE.Mesh(this.ionRingGeo, this.ionRingMat);
        ring.position.y = 0.18;
        g.add(beam, ring);
        this.scene.add(g);
        return g;
    }
    removeActorMesh(mesh) {
        this.scene.remove(mesh);
    }
    update(dt) {
        let anyChanged = false;
        for (let i = 0; i < this.maxParticles; i++) {
            const p = this.particles[i];
            if (!p.active)
                continue;
            anyChanged = true;
            p.life -= dt;
            if (p.life <= 0) {
                p.active = false;
                _dummy.scale.set(0, 0, 0);
                _dummy.updateMatrix();
                this.particleMesh.setMatrixAt(i, _dummy.matrix);
                continue;
            }
            p.vel.y -= 16 * dt;
            p.pos.addScaledVector(p.vel, dt);
            const t = p.life / p.maxLife;
            const s = p.scale * t;
            _dummy.position.copy(p.pos);
            _dummy.rotation.set(p.life * 6, p.life * 4, 0);
            _dummy.scale.set(s, s, s);
            _dummy.updateMatrix();
            this.particleMesh.setMatrixAt(i, _dummy.matrix);
            this.particleMesh.setColorAt(i, p.color);
        }
        if (anyChanged) {
            this.particleMesh.instanceMatrix.needsUpdate = true;
            if (this.particleMesh.instanceColor)
                this.particleMesh.instanceColor.needsUpdate = true;
        }
        for (const skid of this.skidPool) {
            if (!skid.mesh.visible)
                continue;
            skid.life -= dt;
            if (skid.life <= 0) {
                skid.mesh.visible = false;
            }
        }
        for (const fp of this.festivePool) {
            if (!fp.group.visible)
                continue;
            fp.life -= dt;
            if (fp.life <= 0) {
                fp.group.visible = false;
                continue;
            }
            fp.vel.y -= 9.5 * dt;
            fp.group.position.addScaledVector(fp.vel, dt);
            if (fp.group.position.y < 0.05) {
                fp.group.position.y = 0.05;
                fp.vel.y = Math.abs(fp.vel.y) * 0.28;
                fp.vel.x *= 0.82;
                fp.vel.z *= 0.82;
            }
            fp.group.rotation.y += fp.spinY * dt;
            const t = fp.life / fp.maxLife;
            const scaleFactor = t < 0.25 ? t / 0.25 : 1;
            fp.group.scale.setScalar(fp.baseScale * scaleFactor);
        }
        for (let i = this.empRings.length - 1; i >= 0; i--) {
            const ring = this.empRings[i];
            ring.life -= dt;
            if (ring.life <= 0) {
                this.scene.remove(ring.mesh);
                ring.mesh.material.dispose();
                this.empRings.splice(i, 1);
            }
            else {
                const progress = 1 - ring.life / ring.maxLife;
                const scale = 1 + progress * 14.5;
                ring.mesh.scale.set(scale, 1, scale);
                ring.mesh.material.opacity = (1 - progress) * 0.85;
            }
        }
    }
    dispose() {
        this.scene.remove(this.particleMesh);
        this.particleMesh.geometry.dispose();
        this.particleMesh.material.dispose();
        this.skidPool.forEach((s) => this.scene.remove(s.mesh));
        this.skidGeo.dispose();
        this.skidMat.dispose();
        this.empRings.forEach((r) => {
            this.scene.remove(r.mesh);
            r.mesh.material.dispose();
        });
        this.empGeo.dispose();
        this.missileGeoFuselage.dispose();
        this.missileGeoTip.dispose();
        this.missileGeoCollar.dispose();
        this.missileGeoNozzle.dispose();
        this.missileGeoTailFin.dispose();
        this.missileGeoCanard.dispose();
        this.missileGeoFlameOuter.dispose();
        this.missileGeoFlameCore.dispose();
        this.missileMatBody.dispose();
        this.missileMatDark.dispose();
        this.missileMatTip.dispose();
        this.missileMatGlowOuter.dispose();
        this.missileMatGlowCore.dispose();
        this.cryoGeoCore.dispose();
        this.cryoGeoRing.dispose();
        this.cryoMatCore.dispose();
        this.cryoMatRing.dispose();
        this.ionBeamGeo.dispose();
        this.ionRingGeo.dispose();
        this.ionBeamMat.dispose();
        this.ionRingMat.dispose();
        this.festivePool.forEach((fp) => this.scene.remove(fp.group));
        this.festiveGeos.forEach((g) => g.dispose());
        this.festiveMats.forEach((m) => m.dispose());
    }
}
