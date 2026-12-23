import * as THREE from 'three';
import type { ProceduralTextureSet } from '../city/textures.ts';

interface EffectParticle {
  mesh: THREE.Mesh | THREE.Sprite;
  vx: number;
  vy: number;
  vz: number;
  age: number;
  maxAge: number;
  kind: 'smoke' | 'spark' | 'shard';
}

const MAX_PARTICLES = 120;
const MAX_SCORCH = 16;

export class PursuitEffectsSystem {
  public readonly group = new THREE.Group();
  private particles: EffectParticle[] = [];
  private scorchDecals: THREE.Mesh[] = [];

  private sparkGeo = new THREE.BoxGeometry(0.12, 0.12, 0.12);
  private shardGeo = new THREE.ConeGeometry(0.14, 0.24, 3);
  private scorchGeo = new THREE.CircleGeometry(0.75, 16);

  private sparkMat = new THREE.MeshBasicMaterial({ color: '#FDE047' });
  private shardMat = new THREE.MeshPhysicalMaterial({
    color: '#BAE6FD',
    roughness: 0.08,
    metalness: 0.2,
    clearcoat: 1.0,
    transparent: true,
    opacity: 0.85,
  });
  private scorchMat = new THREE.MeshBasicMaterial({
    color: '#09090B',
    transparent: true,
    opacity: 0.65,
    depthWrite: false,
  });

  public spawnRoadImpact(
    x: number,
    z: number,
    textures: ProceduralTextureSet | null
  ): void {
    // Scorch decal on road (capped pool)
    if (this.scorchDecals.length >= MAX_SCORCH) {
      const oldest = this.scorchDecals.shift()!;
      this.group.remove(oldest);
    }
    const scorch = new THREE.Mesh(this.scorchGeo, this.scorchMat);
    scorch.rotation.x = -Math.PI / 2;
    scorch.position.set(x, 0.055, z);
    this.group.add(scorch);
    this.scorchDecals.push(scorch);

    // Sparks + debris
    for (let i = 0; i < 6; i++) {
      if (this.particles.length >= MAX_PARTICLES) break;
      const angle = (i / 6) * Math.PI * 2;
      const mesh = new THREE.Mesh(this.sparkGeo, this.sparkMat);
      mesh.position.set(x, 0.15, z);
      this.group.add(mesh);
      this.particles.push({
        mesh,
        vx: Math.cos(angle) * 2.4,
        vy: 2.2 + (i % 3) * 0.6,
        vz: Math.sin(angle) * 2.4,
        age: 0,
        maxAge: 0.55,
        kind: 'spark',
      });
    }

    // Broken glass shards (from nearby scenery shelters/vehicles)
    for (let i = 0; i < 4; i++) {
      if (this.particles.length >= MAX_PARTICLES) break;
      const angle = (i / 4) * Math.PI * 2 + 0.4;
      const shard = new THREE.Mesh(this.shardGeo, this.shardMat);
      shard.position.set(x, 0.5, z);
      this.group.add(shard);
      this.particles.push({
        mesh: shard,
        vx: Math.cos(angle) * 1.6,
        vy: 1.8 + (i % 2) * 0.7,
        vz: Math.sin(angle) * 1.6,
        age: 0,
        maxAge: 0.9,
        kind: 'shard',
      });
    }

    // Rising smoke plume sprite
    if (this.particles.length < MAX_PARTICLES) {
      const mat = new THREE.SpriteMaterial({
        map: textures?.smokeMap ?? null,
        color: '#94A3B8',
        transparent: true,
        opacity: 0.55,
        depthWrite: false,
      });
      const smoke = new THREE.Sprite(mat);
      smoke.position.set(x, 0.45, z);
      smoke.scale.set(1.2, 1.2, 1);
      this.group.add(smoke);
      this.particles.push({
        mesh: smoke,
        vx: 0.35,
        vy: 1.35,
        vz: -0.25,
        age: 0,
        maxAge: 2.1,
        kind: 'smoke',
      });
    }
  }

  public update(dt: number): void {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.age += dt;
      if (p.age >= p.maxAge) {
        this.group.remove(p.mesh);
        if (p.mesh instanceof THREE.Sprite) {
          p.mesh.material.dispose();
        }
        this.particles.splice(i, 1);
        continue;
      }

      if (p.kind === 'spark' || p.kind === 'shard') {
        p.vy -= 7.5 * dt;
        p.mesh.rotation.x += 6 * dt;
        p.mesh.rotation.y += 4 * dt;
      } else if (p.kind === 'smoke') {
        const s = 1.2 + (p.age / p.maxAge) * 2.4;
        p.mesh.scale.set(s, s, 1);
        if (p.mesh instanceof THREE.Sprite) {
          p.mesh.material.opacity = (1 - p.age / p.maxAge) * 0.5;
        }
      }

      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y = Math.max(0.05, p.mesh.position.y + p.vy * dt);
      p.mesh.position.z += p.vz * dt;
    }
  }

  public restoreAll(): void {
    for (const d of this.scorchDecals) {
      this.group.remove(d);
    }
    this.scorchDecals = [];

    for (const p of this.particles) {
      this.group.remove(p.mesh);
      if (p.mesh instanceof THREE.Sprite) {
        p.mesh.material.dispose();
      }
    }
    this.particles = [];
  }

  public getParticleCount(): number {
    return this.particles.length + this.scorchDecals.length;
  }

  public getSmokeCount(): number {
    return this.particles.filter((p) => p.kind === 'smoke').length;
  }

  public clearWhenIdle(isPursuitActive: boolean): void {
    if (!isPursuitActive && this.particles.length > 0) {
      this.restoreAll();
    }
  }

  public dispose(): void {
    this.restoreAll();
    this.sparkGeo.dispose();
    this.shardGeo.dispose();
    this.scorchGeo.dispose();
    this.sparkMat.dispose();
    this.shardMat.dispose();
    this.scorchMat.dispose();
  }
}
