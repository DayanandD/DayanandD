import * as THREE from 'three';

interface Particle {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  age: number;
  maxAge: number;
  kind: 'bubble' | 'splash';
}

export class WaterEffectsSystem {
  public readonly group = new THREE.Group();
  private particles: Particle[] = [];
  private bubbleGeo = new THREE.SphereGeometry(0.045, 8, 8);
  private splashGeo = new THREE.BoxGeometry(0.07, 0.07, 0.07);
  private bubbleMat = new THREE.MeshStandardMaterial({
    color: '#00E5FF',
    emissive: '#00E5FF',
    emissiveIntensity: 0.7,
    transparent: true,
    opacity: 0.82,
  });
  private splashMat = new THREE.MeshStandardMaterial({
    color: '#EF3340',
    emissive: '#EF3340',
    emissiveIntensity: 0.9,
    transparent: true,
    opacity: 0.92,
  });

  public spawnBubble(x: number, y: number, z: number): void {
    if (this.particles.length > 140) return;
    const mesh = new THREE.Mesh(this.bubbleGeo, this.bubbleMat.clone());
    mesh.position.set(
      x + (Math.random() - 0.5) * 0.18,
      y,
      z + (Math.random() - 0.5) * 0.18
    );
    const s = 0.6 + Math.random() * 0.9;
    mesh.scale.setScalar(s);
    this.group.add(mesh);

    this.particles.push({
      mesh,
      vx: (Math.random() - 0.5) * 0.25,
      vy: 0.65 + Math.random() * 0.6,
      vz: (Math.random() - 0.5) * 0.25,
      age: 0,
      maxAge: 0.9 + Math.random() * 0.6,
      kind: 'bubble',
    });
  }

  public spawnEatBurst(x: number, y: number, z: number): void {
    for (let i = 0; i < 12; i++) {
      const angle = (i / 12) * Math.PI * 2;
      const speed = 1.1 + Math.random() * 0.9;
      const isBubble = i % 2 === 0;
      const mesh = new THREE.Mesh(
        isBubble ? this.bubbleGeo : this.splashGeo,
        (isBubble ? this.bubbleMat : this.splashMat).clone()
      );
      mesh.position.set(x, y, z);
      this.group.add(mesh);

      this.particles.push({
        mesh,
        vx: Math.cos(angle) * speed,
        vy: 1.4 + Math.random() * 1.1,
        vz: Math.sin(angle) * speed,
        age: 0,
        maxAge: 0.65 + Math.random() * 0.35,
        kind: isBubble ? 'bubble' : 'splash',
      });
    }
  }

  public update(dt: number): void {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.age += dt;
      if (p.age >= p.maxAge) {
        this.group.remove(p.mesh);
        (p.mesh.material as THREE.Material).dispose();
        this.particles.splice(i, 1);
        continue;
      }

      if (p.kind === 'splash') {
        p.vy -= 4.2 * dt;
      }
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;

      const lifeRatio = 1 - p.age / p.maxAge;
      const mat = p.mesh.material as THREE.MeshStandardMaterial;
      mat.opacity = lifeRatio * 0.9;
      p.mesh.scale.setScalar(Math.max(0.1, lifeRatio));
    }
  }

  public clear(): void {
    for (const p of this.particles) {
      this.group.remove(p.mesh);
      (p.mesh.material as THREE.Material).dispose();
    }
    this.particles = [];
  }
}
