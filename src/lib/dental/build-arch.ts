import * as THREE from "three";
import { UPPER_ARCH, LOWER_ARCH_LR, toothType, meshName, archOf } from "./fdi";

/**
 * Procedural placeholder arch generator.
 * Replace by loading public/models/upper-denture.glb and lower-denture.glb
 * with meshes named tooth_<FDI>, gingiva_upper, gingiva_lower, denture_base.
 */
export function buildArchGroup(arch: "upper" | "lower"): THREE.Group {
  const group = new THREE.Group();
  group.name = `arch_${arch}`;

  const teeth = arch === "upper" ? UPPER_ARCH : LOWER_ARCH_LR;

  // Arch curve params (millimetre-ish units).
  const radiusX = 28;
  const radiusZ = 34;
  const y = arch === "upper" ? 4 : -4;

  // Gingiva: a flattened torus segment.
  const gingivaGeo = new THREE.TorusGeometry(30, 3.5, 16, 64, Math.PI);
  const gingivaMat = new THREE.MeshStandardMaterial({ color: "#d97a85", roughness: 0.7 });
  const gingiva = new THREE.Mesh(gingivaGeo, gingivaMat);
  gingiva.name = `gingiva_${arch}`;
  gingiva.rotation.x = Math.PI / 2;
  gingiva.scale.set(radiusX / 30, 1, radiusZ / 30);
  gingiva.position.y = y + (arch === "upper" ? -1 : 1);
  gingiva.rotation.z = arch === "upper" ? 0 : Math.PI;
  group.add(gingiva);

  teeth.forEach((fdi, i) => {
    const t = i / (teeth.length - 1); // 0..1 across arch
    const angle = Math.PI * (1 - t); // from PI to 0 (right to left)
    const x = Math.cos(angle) * radiusX;
    const z = -Math.sin(angle) * radiusZ + 2;

    const tooth = makeToothMesh(fdi);
    tooth.position.set(x, y, z);
    // Orient tooth so its long axis points toward arch center.
    tooth.lookAt(0, y, 0);
    tooth.rotateX(Math.PI / 2);
    if (arch === "lower") tooth.rotation.z += Math.PI;
    group.add(tooth);
  });

  return group;
}

function makeToothMesh(fdi: string): THREE.Mesh {
  const kind = toothType(fdi);
  let geo: THREE.BufferGeometry;
  switch (kind) {
    case "incisor":
      geo = new THREE.BoxGeometry(2.2, 6, 1.4);
      break;
    case "canine":
      geo = new THREE.ConeGeometry(1.4, 7, 16);
      break;
    case "premolar":
      geo = new THREE.CylinderGeometry(1.6, 1.4, 5.5, 16);
      break;
    case "molar":
      geo = new THREE.BoxGeometry(3.4, 4.8, 3.2);
      break;
  }
  const mat = new THREE.MeshStandardMaterial({
    color: "#f4ecd8",
    roughness: 0.35,
    metalness: 0.05,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = meshName(fdi);
  mesh.userData.fdi = fdi;
  mesh.userData.arch = archOf(fdi);
  return mesh;
}
