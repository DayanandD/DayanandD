import * as THREE from 'three';

export interface FishRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  tailGroup: THREE.Group;
  jawGroup: THREE.Group;
  leftFin: THREE.Mesh;
  rightFin: THREE.Mesh;
  animate: (elapsedSec: number, speedFactor: number, chompAmount: number) => void;
}

/**
 * Robotic Crimson & Obsidian Koi/Piranha-inspired fish with Neon Cyan eyes and mechanical fins.
 */
export function createFishRig(): FishRig {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const armorMat = new THREE.MeshStandardMaterial({
    color: '#11131A',
    roughness: 0.25,
    metalness: 0.75,
  });

  const crimsonPlateMat = new THREE.MeshStandardMaterial({
    color: '#EF3340',
    roughness: 0.28,
    metalness: 0.45,
    emissive: '#EF3340',
    emissiveIntensity: 0.28,
  });

  const cyanGlowMat = new THREE.MeshStandardMaterial({
    color: '#00E5FF',
    emissive: '#00E5FF',
    emissiveIntensity: 1.3,
    roughness: 0.15,
    metalness: 0.3,
  });

  const violetFinMat = new THREE.MeshStandardMaterial({
    color: '#8B5CF6',
    emissive: '#8B5CF6',
    emissiveIntensity: 0.55,
    roughness: 0.25,
    transparent: true,
    opacity: 0.9,
  });

  // Obsidian chassis torso
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.48, 0.78), armorMat);
  torso.castShadow = true;
  bodyGroup.add(torso);

  // Crimson armor dorsal & side plates
  const dorsalPlate = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.14, 0.62), crimsonPlateMat);
  dorsalPlate.position.set(0, 0.22, -0.02);
  bodyGroup.add(dorsalPlate);

  const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.47, 0.08, 0.52), cyanGlowMat);
  stripe.position.set(0, 0.02, -0.04);
  bodyGroup.add(stripe);

  // Mechanical dorsal fin
  const dorsal = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.32, 4), violetFinMat);
  dorsal.rotation.x = -Math.PI / 4;
  dorsal.scale.set(0.35, 1, 1.4);
  dorsal.position.set(0, 0.36, -0.08);
  bodyGroup.add(dorsal);

  // Mechanical pectoral fins
  const finGeo = new THREE.BoxGeometry(0.28, 0.04, 0.18);
  const leftFin = new THREE.Mesh(finGeo, cyanGlowMat);
  leftFin.position.set(0.3, -0.08, 0.06);
  leftFin.rotation.z = -Math.PI / 7;
  bodyGroup.add(leftFin);

  const rightFin = new THREE.Mesh(finGeo, cyanGlowMat);
  rightFin.position.set(-0.3, -0.08, 0.06);
  rightFin.rotation.z = Math.PI / 7;
  bodyGroup.add(rightFin);

  // Neon Cyan glowing eyes (front is +Z)
  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.08), cyanGlowMat);
    eye.position.set(side * 0.21, 0.1, 0.31);
    bodyGroup.add(eye);
  }

  // Mechanical lower jaw for chomp animation
  const jawGroup = new THREE.Group();
  jawGroup.position.set(0, -0.1, 0.32);
  const jaw = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.09, 0.24), crimsonPlateMat);
  jaw.position.set(0, -0.02, 0.08);
  jawGroup.add(jaw);
  bodyGroup.add(jawGroup);

  // Articulated robotic tail fin (-Z)
  const tailGroup = new THREE.Group();
  tailGroup.position.set(0, 0, -0.4);

  const tailFin = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.36, 4), crimsonPlateMat);
  tailFin.rotation.x = Math.PI / 2;
  tailFin.scale.set(0.25, 1, 1.2);
  tailFin.position.set(0, 0, -0.16);
  tailGroup.add(tailFin);

  bodyGroup.add(tailGroup);

  const animate = (elapsedSec: number, speedFactor: number, chompAmount: number) => {
    const freq = 7.5 + speedFactor * 5;
    tailGroup.rotation.y = Math.sin(elapsedSec * freq) * 0.48;
    bodyGroup.rotation.y = Math.sin(elapsedSec * freq - 0.8) * 0.09;
    leftFin.rotation.y = Math.sin(elapsedSec * freq * 0.8) * 0.32;
    rightFin.rotation.y = -Math.sin(elapsedSec * freq * 0.8) * 0.32;
    jawGroup.rotation.x = Math.max(0, chompAmount) * 0.62;
  };

  return {
    root,
    bodyGroup,
    tailGroup,
    jawGroup,
    leftFin,
    rightFin,
    animate,
  };
}
