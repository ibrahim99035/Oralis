import * as THREE from "three";
import { UPPER_ARCH, LOWER_ARCH_LR, toothType, meshName, archOf } from "./fdi";

function getToothWidth(fdi: string): number {
  const pos = parseInt(fdi[1], 10);
  switch (pos) {
    case 1: return 3.2;
    case 2: return 2.8;
    case 3: return 3.6;
    case 4: return 3.8;
    case 5: return 3.8;
    case 6: return 5.4;
    case 7: return 5.0;
    case 8: return 4.6;
    default: return 3.5;
  }
}

export function buildArchGroup(arch: "upper" | "lower"): THREE.Group {
  const group = new THREE.Group();
  group.name = `arch_${arch}`;
  const teeth = arch === "upper" ? UPPER_ARCH : LOWER_ARCH_LR;

  const radiusX = 16;
  const radiusZ = 20;
  const archY = arch === "upper" ? 8 : -8;

  const widths = teeth.map((fdi) => getToothWidth(fdi));
  const totalWidth = widths.reduce((sum, w) => sum + w, 0);

  const totalArcAngle = (200 * Math.PI) / 180;
  const startAngle = (180 * Math.PI) / 180 - (180 * Math.PI - totalArcAngle) / 2;

  group.add(createHorseshoeGingiva(arch, radiusX, radiusZ, archY, startAngle, totalArcAngle));

  let accumWidth = 0;
  teeth.forEach((fdi, i) => {
    const halfW = widths[i] / 2;
    accumWidth += halfW;
    const normPos = accumWidth / totalWidth;
    accumWidth += halfW;
    const angle = startAngle - normPos * totalArcAngle;

    const x = Math.cos(angle) * radiusX;
    const z = Math.sin(angle) * radiusZ - 8;

    const toothMesh = makeAnatomicalToothMesh(fdi, arch);
    const embedDepth = 3.0;
    toothMesh.position.set(x, archY - (arch === "upper" ? embedDepth : -embedDepth), z);

    const tangentX = -Math.sin(angle) * radiusX;
    const tangentZ = Math.cos(angle) * radiusZ;
    const normalAngle = Math.atan2(tangentX, tangentZ);
    toothMesh.rotation.y = normalAngle + Math.PI / 2;

    group.add(toothMesh);
  });

  return group;
}

function createHorseshoeGingiva(
  arch: "upper" | "lower",
  radiusX: number,
  radiusZ: number,
  archY: number,
  startAngle: number,
  totalArcAngle: number
): THREE.Mesh {
  const curveSegs = 64;
  const crossSegs = 12;

  const arcCenter = new THREE.Vector3(0, 0, -8);

  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];

  const shape: { x: number; y: number }[] = [
    { x: -3.2, y: -4.0 },
    { x: -3.2, y: 7.0 },
    { x: -2.5, y: 8.0 },
    { x: -1.2, y: 8.5 },
    { x: 0, y: 8.5 },
    { x: 1.2, y: 8.5 },
    { x: 2.5, y: 8.0 },
    { x: 3.2, y: 7.0 },
    { x: 3.2, y: -4.0 },
  ];

  for (let i = 0; i <= curveSegs; i++) {
    const t = i / curveSegs;
    const angle = startAngle - t * totalArcAngle;
    const x = Math.cos(angle) * (radiusX + 0.5);
    const z = Math.sin(angle) * (radiusZ + 0.5) - 8;
    const curvePt = new THREE.Vector3(x, 0, z);

    const inward = new THREE.Vector3().subVectors(arcCenter, curvePt);
    inward.y = 0;
    inward.normalize();

    const up = new THREE.Vector3(0, 1, 0);

    for (let j = 0; j < crossSegs; j++) {
      const sj = j / (crossSegs - 1);

      const idx = Math.round(sj * (shape.length - 1));
      const sx = shape[idx].x;
      const sy = shape[idx].y * (arch === "lower" ? -1 : 1);

      const v = new THREE.Vector3()
        .copy(curvePt)
        .addScaledVector(inward, sx)
        .addScaledVector(up, sy);

      positions.push(v.x, v.y, v.z);
      uvs.push(t, sj);
    }
  }

  const indices: number[] = [];
  for (let i = 0; i < curveSegs; i++) {
    for (let j = 0; j < crossSegs - 1; j++) {
      const a = i * crossSegs + j;
      const b = a + 1;
      const c = a + crossSegs;
      const d = c + 1;
      indices.push(a, c, b);
      indices.push(b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();

  const material = new THREE.MeshStandardMaterial({
    color: "#d47583",
    roughness: 0.6,
    metalness: 0.02,
  });

  const mesh = new THREE.Mesh(geo, material);
  mesh.name = `gingiva_${arch}`;
  mesh.position.y = archY;
  return mesh;
}

function makeAnatomicalToothMesh(fdi: string, arch: "upper" | "lower"): THREE.Mesh {
  const kind = toothType(fdi);
  let geo: THREE.BufferGeometry;

  switch (kind) {
    case "incisor":
      geo = createAnatomicalIncisorGeometry();
      break;
    case "canine":
      geo = createAnatomicalCanineGeometry();
      break;
    case "premolar":
      geo = createAnatomicalPremolarGeometry();
      break;
    case "molar":
      geo = createAnatomicalMolarGeometry();
      break;
  }

  if (arch === "lower") {
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) pos.setY(i, -pos.getY(i));
    pos.needsUpdate = true;
    geo.computeVertexNormals();
  }

  const toothColor = arch === "upper" ? "#f4f0e6" : "#f0f4e6";
  const mat = new THREE.MeshStandardMaterial({
    color: toothColor,
    roughness: 0.25,
    metalness: 0.03,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = meshName(fdi);
  mesh.userData.fdi = fdi;
  mesh.userData.arch = archOf(fdi);
  return mesh;
}

function buildToothVertices(
  radialSeg: number,
  heightSeg: number,
  crownHeight: number,
  rootLength: number,
  crownRadius: (h: number, angle: number) => number,
  rootRadius: (h: number, angle: number) => number
): Float32Array {
  const vertCount = (radialSeg + 1) * (heightSeg + 1);
  const positions = new Float32Array(vertCount * 3);

  let idx = 0;
  for (let j = 0; j <= heightSeg; j++) {
    const t = j / heightSeg;
    const y = t * (crownHeight + rootLength) - crownHeight;

    for (let i = 0; i <= radialSeg; i++) {
      const angle = (i / radialSeg) * Math.PI * 2;
      let r: number;
      if (y < 0) {
        r = crownRadius(-y / crownHeight, angle);
      } else {
        r = rootRadius(y / rootLength, angle);
      }
      positions[idx++] = r * Math.cos(angle);
      positions[idx++] = y;
      positions[idx++] = r * Math.sin(angle);
    }
  }
  return positions;
}

function buildToothGeometry(
  crownHeight: number,
  rootLength: number,
  crownRadius: (h: number, angle: number) => number,
  rootRadius: (h: number, angle: number) => number
): THREE.BufferGeometry {
  const radialSeg = 32;
  const heightSeg = 20;
  const positions = buildToothVertices(radialSeg, heightSeg, crownHeight, rootLength, crownRadius, rootRadius);

  const index: number[] = [];
  for (let j = 0; j < heightSeg; j++) {
    for (let i = 0; i < radialSeg; i++) {
      const a = j * (radialSeg + 1) + i;
      const b = a + radialSeg + 1;
      index.push(a, b, a + 1);
      index.push(b, b + 1, a + 1);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geo.setIndex(index);
  geo.computeVertexNormals();
  return geo;
}

function createAnatomicalIncisorGeometry(): THREE.BufferGeometry {
  return buildToothGeometry(4.5, 7, (h, angle) => {
    const base = 1.4 + (1 - h) * 0.3;
    const flat = 1.0 - h * 0.55;
    const labial = Math.cos(angle) > 0 ? 1.0 + h * 0.15 : 1.0;
    const cingulum = h > 0.6 && Math.cos(angle) < 0 ? 1.0 + (h - 0.6) * 0.8 : 1.0;
    return base * flat * labial * cingulum;
  }, (h, angle) => {
    return (1.7 - h * 1.4) * (0.8 + Math.abs(Math.cos(angle)) * 0.2);
  });
}

function createAnatomicalCanineGeometry(): THREE.BufferGeometry {
  return buildToothGeometry(5, 8, (h, angle) => {
    const base = 1.6 + (1 - h) * 0.15;
    const tip = 1.0 - h * 0.7;
    const ridge = Math.cos(angle) > 0.5 ? 1.0 + h * 0.2 * (1 - h) : 1.0;
    return base * tip * ridge;
  }, (h, angle) => {
    return (1.8 - h * 1.5) * (0.85 + Math.abs(Math.cos(angle)) * 0.15);
  });
}

function createAnatomicalPremolarGeometry(): THREE.BufferGeometry {
  return buildToothGeometry(4.5, 7, (h, angle) => {
    const base = 1.7 + (1 - h) * 0.2;
    const taper = 1.0 - h * 0.45;
    const buccal = Math.cos(angle) > 0 ? 1.0 + h * 0.3 : 1.0;
    const groove = h > 0.6 ? 1.0 - Math.abs(Math.sin(angle)) * 0.15 * ((h - 0.6) / 0.4) : 1.0;
    return base * taper * buccal * groove;
  }, (h, angle) => {
    return (1.9 - h * 1.6) * (0.85 + Math.abs(Math.cos(angle)) * 0.15);
  });
}

function createAnatomicalMolarGeometry(): THREE.BufferGeometry {
  return buildToothGeometry(4, 6, (h, angle) => {
    const base = 2.0 + (1 - h) * 0.2;
    const taper = 1.0 - h * 0.3;
    const cusp = h > 0.65 ? 1.0 + 0.25 * Math.abs(Math.cos(angle)) * Math.abs(Math.sin(angle)) * ((h - 0.65) / 0.35) : 1.0;
    const fossa = h > 0.7 && Math.abs(Math.cos(angle)) < 0.4 && Math.abs(Math.sin(angle)) < 0.4
      ? 1.0 - 0.2 * ((h - 0.7) / 0.3)
      : 1.0;
    return base * taper * cusp * fossa;
  }, (h, angle) => {
    return (2.2 - h * 1.8) * (0.85 + Math.abs(Math.cos(angle)) * 0.15);
  });
}
