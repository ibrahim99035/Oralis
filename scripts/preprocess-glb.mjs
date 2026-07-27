import { Document, NodeIO } from '@gltf-transform/core';
import fs from 'fs';

const io = new NodeIO();
const doc = await io.read('glb/dental_arches.glb');
const root = doc.getRoot();
const srcMat = root.listMaterials()[0];

// ---- Split gingiva vs tooth ----
let gingLow = null, gingUp = null;
const toothMeshes = [];
for (const m of root.listMeshes()) {
  const n = m.getName();
  if (n === 'Object_3') gingLow = m;
  else if (n === 'Object_4') gingUp = m;
  else toothMeshes.push(m);
}

// ---- Compute arch center ----
let cx = 0, cz = 0, vc = 0;
for (const m of toothMeshes) {
  for (const p of m.listPrimitives()) {
    const arr = p.getAttribute('POSITION').getArray();
    for (let i = 0; i < arr.length; i += 3) { cx += arr[i]; cz += arr[i+2]; vc++; }
  }
}
cx /= vc; cz /= vc;

// ---- FDI sequences ----
const UP = ['18','17','16','15','14','13','12','11','21','22','23','24','25','26','27','28'];
const LOW = ['48','47','46','45','44','43','42','41','31','32','33','34','35','36','37','38'];
const ALL = [...UP, ...LOW];

// Classify each vertex by angle
function classVerts(meshes, arch, fdiList) {
  const threshold = 0.15;
  const sign = arch === 'upper' ? 1 : -1;
  const angles = [];
  const perMesh = [];
  
  for (const mesh of meshes) {
    for (const prim of mesh.listPrimitives()) {
      const pos = prim.getAttribute('POSITION').getArray();
      const n = prim.getAttribute('POSITION').getCount();
      const fdiOfVert = new Array(n);
      let hasAny = false;
      
      for (let vi = 0; vi < n; vi++) {
        const x = pos[vi*3], y = pos[vi*3+1], z = pos[vi*3+2];
        if (y * sign > threshold) {
          const a = Math.atan2(z - cz, x - cx);
          fdiOfVert[vi] = a;
          angles.push(a);
          hasAny = true;
        } else {
          fdiOfVert[vi] = null;
        }
      }
      if (hasAny) perMesh.push({ mesh, prim, pos, n, fdiOfVert });
    }
  }
  
  // Determine angle range and FDI mapping
  angles.sort((a, b) => a - b);
  const minA = angles[0], maxA = angles[angles.length-1], range = maxA - minA;
  
  const angleToFDI = (a) => {
    const norm = (a - minA) / range;
    const idx = Math.min(Math.floor(norm * fdiList.length), fdiList.length - 1);
    return fdiList[idx];
  };
  
  // Convert angle values to FDI strings
  for (const pm of perMesh) {
    for (let vi = 0; vi < pm.n; vi++) {
      if (pm.fdiOfVert[vi] !== null) {
        pm.fdiOfVert[vi] = angleToFDI(pm.fdiOfVert[vi]);
      }
    }
  }
  
  return { perMesh, minA, maxA, range, angleToFDI };
}

const upClass = classVerts(toothMeshes, 'upper', UP);
const lowClass = classVerts(toothMeshes, 'lower', LOW);

console.log(`Upper: ${upClass.perMesh.length} prim groups, angle range ${(upClass.minA*180/Math.PI).toFixed(1)}° to ${(upClass.maxA*180/Math.PI).toFixed(1)}°`);
console.log(`Lower: ${lowClass.perMesh.length} prim groups, angle range ${(lowClass.minA*180/Math.PI).toFixed(1)}° to ${(lowClass.maxA*180/Math.PI).toFixed(1)}°`);

// ---- Build per-FDI vertex set ----
// For each FDI, collect {sourceMeshIdx, localVertIdx} tuples
const fdiVerts = {};
for (const fdi of ALL) fdiVerts[fdi] = [];

for (const [classData, fdiList] of [[upClass, UP], [lowClass, LOW]]) {
  for (const pm of classData.perMesh) {
    for (let vi = 0; vi < pm.n; vi++) {
      const fdi = pm.fdiOfVert[vi];
      if (fdi && fdiList.includes(fdi)) {
        fdiVerts[fdi].push({ posArr: pm.pos, vi });
      }
    }
  }
}

// ---- Extract triangles per FDI ----
// For each source primitive, process each triangle
// Assign triangle to FDI based on majority vertex FDI

const fdiTris = {};
for (const fdi of ALL) fdiTris[fdi] = [];

for (const mesh of toothMeshes) {
  for (const prim of mesh.listPrimitives()) {
    const pos = prim.getAttribute('POSITION').getArray();
    const idx = prim.getIndices().getArray();
    const norm = prim.getAttribute('NORMAL')?.getArray();
    const triCount = prim.getIndices().getCount() / 3;
    
    // Precompute FDI for each vertex in this prim
    const nVerts = prim.getAttribute('POSITION').getCount();
    const vertFDI = new Array(nVerts).fill(null);
    
    for (const [classData, fdiList] of [[upClass, UP], [lowClass, LOW]]) {
      for (const pm of classData.perMesh) {
        if (pm.prim === prim) {
          for (let vi = 0; vi < nVerts; vi++) {
            if (pm.fdiOfVert[vi] && fdiList.includes(pm.fdiOfVert[vi])) {
              vertFDI[vi] = pm.fdiOfVert[vi];
            }
          }
        }
      }
    }
    
    for (let t = 0; t < triCount; t++) {
      const t3 = t * 3;
      const i0 = idx[t3], i1 = idx[t3+1], i2 = idx[t3+2];
      
      // Sky near-Y=0 triangles (they're part of gingiva)
      const y0 = pos[i0*3+1], y1 = pos[i1*3+1], y2 = pos[i2*3+1];
      if (Math.abs(y0) < 0.15 && Math.abs(y1) < 0.15 && Math.abs(y2) < 0.15) continue;
      
      const f0 = vertFDI[i0], f1 = vertFDI[i1], f2 = vertFDI[i2];
      
      // FDI by majority vote
      const counts = {};
      for (const f of [f0, f1, f2]) { if (f) counts[f] = (counts[f] || 0) + 1; }
      let bestF = null, bestC = 0;
      for (const [f, c] of Object.entries(counts)) { if (c > bestC) { bestC = c; bestF = f; } }
      
      // For ties or no match, use centroid
      if (!bestF || bestC < 2) {
        const cx_ = (pos[i0*3] + pos[i1*3] + pos[i2*3]) / 3;
        const cy_ = (pos[i0*3+1] + pos[i1*3+1] + pos[i2*3+1]) / 3;
        const cz_ = (pos[i0*3+2] + pos[i1*3+2] + pos[i2*3+2]) / 3;
        const classData = cy_ > 0 ? upClass : lowClass;
        bestF = classData.angleToFDI(Math.atan2(cz_ - cz, cx_ - cx));
      }
      
      if (bestF && ALL.includes(bestF)) {
        fdiTris[bestF].push({ pos, norm, i0, i1, i2 });
      }
    }
  }
}

// ---- Build output meshes ----
const outDoc = new Document();
const outBuf = outDoc.createBuffer();
const outMat = outDoc.createMaterial();
outMat.setName('dental_material');
const sc = srcMat.getBaseColorFactor();
if (sc) outMat.setBaseColorFactor(sc);
const scene = outDoc.createScene();
scene.setName('Scene');

let totalVerts = 0, totalTris = 0;

for (const fdi of ALL) {
  const tris = fdiTris[fdi];
  if (tris.length === 0) { console.log(`  tooth_${fdi}: EMPTY`); continue; }
  
  // Build unshared vertex buffer
  const posArr = new Float32Array(tris.length * 9);
  const normArr = tris[0].norm ? new Float32Array(tris.length * 9) : null;
  const idxArr = new Uint32Array(tris.length * 3);
  
  for (let ti = 0; ti < tris.length; ti++) {
    const t = tris[ti];
    const base = ti * 9;
    const ibase = ti * 3;
    
    for (let k = 0; k < 3; k++) {
      const ik = k === 0 ? t.i0 : (k === 1 ? t.i1 : t.i2);
      posArr[base + k*3] = t.pos[ik*3];
      posArr[base + k*3 + 1] = t.pos[ik*3 + 1];
      posArr[base + k*3 + 2] = t.pos[ik*3 + 2];
      if (normArr && t.norm) {
        normArr[base + k*3] = t.norm[ik*3];
        normArr[base + k*3 + 1] = t.norm[ik*3 + 1];
        normArr[base + k*3 + 2] = t.norm[ik*3 + 2];
      }
    }
    idxArr[ibase] = ti * 3;
    idxArr[ibase + 1] = ti * 3 + 1;
    idxArr[ibase + 2] = ti * 3 + 2;
  }
  
  // Fast dedup: sort indices by position
  // Create an index array sorted by position
  const vertCount = tris.length * 3;
  const sorted = new Uint32Array(vertCount);
  for (let i = 0; i < vertCount; i++) sorted[i] = i;
  
  // Sort by position using 5-decimal-place key
  sorted.sort((a, b) => {
    const ax = posArr[a*3], ay = posArr[a*3+1], az = posArr[a*3+2];
    const bx = posArr[b*3], by = posArr[b*3+1], bz = posArr[b*3+2];
    const keyA = (ax * 100000 | 0) * 1000000000000 + (ay * 100000 | 0) * 1000000 + (az * 100000 | 0);
    const keyB = (bx * 100000 | 0) * 1000000000000 + (by * 100000 | 0) * 1000000 + (bz * 100000 | 0);
    return keyA - keyB;
  });
  
  // Build remap: oldIdx -> newIdx
  const remap = new Uint32Array(vertCount);
  let newVerts = 0;
  const newPos = [];
  const newNorm = normArr ? [] : null;
  
  for (let si = 0; si < vertCount; si++) {
    const oldIdx = sorted[si];
    // Check if this vertex is a duplicate of the previous one
    let isDup = false;
    if (si > 0) {
      const prevIdx = sorted[si - 1];
      if (Math.abs(posArr[oldIdx*3] - posArr[prevIdx*3]) < 0.00001 &&
          Math.abs(posArr[oldIdx*3+1] - posArr[prevIdx*3+1]) < 0.00001 &&
          Math.abs(posArr[oldIdx*3+2] - posArr[prevIdx*3+2]) < 0.00001) {
        remap[oldIdx] = remap[prevIdx];
        isDup = true;
      }
    }
    if (!isDup) {
      remap[oldIdx] = newVerts;
      newPos.push(posArr[oldIdx*3], posArr[oldIdx*3+1], posArr[oldIdx*3+2]);
      if (newNorm) newNorm.push(normArr[oldIdx*3], normArr[oldIdx*3+1], normArr[oldIdx*3+2]);
      newVerts++;
    }
  }
  
  // Remap indices
  for (let i = 0; i < idxArr.length; i++) {
    idxArr[i] = remap[idxArr[i]];
  }
  
  // Create mesh
  const mesh = outDoc.createMesh();
  mesh.setName(`tooth_${fdi}`);
  const prim = outDoc.createPrimitive();
  
  const pAcc = outDoc.createAccessor();
  pAcc.setArray(new Float32Array(newPos));
  pAcc.setType('VEC3');
  pAcc.setBuffer(outBuf);
  prim.setAttribute('POSITION', pAcc);
  
  if (newNorm) {
    const nAcc = outDoc.createAccessor();
    nAcc.setArray(new Float32Array(newNorm));
    nAcc.setType('VEC3');
    nAcc.setBuffer(outBuf);
    prim.setAttribute('NORMAL', nAcc);
  }
  
  const iAcc = outDoc.createAccessor();
  iAcc.setArray(new Uint32Array(idxArr));
  iAcc.setType('SCALAR');
  iAcc.setBuffer(outBuf);
  prim.setIndices(iAcc);
  prim.setMaterial(outMat);
  mesh.addPrimitive(prim);
  
  const node = outDoc.createNode();
  node.setMesh(mesh);
  node.setName(`tooth_${fdi}`);
  scene.addChild(node);
  
  totalVerts += newVerts;
  totalTris += tris.length;
  console.log(`  tooth_${fdi}: ${newVerts} verts, ${tris.length} tris`);
}

// ---- Gingiva ----
function copyGingiva(src, name) {
  const m = outDoc.createMesh(); m.setName(name);
  for (const p of src.listPrimitives()) {
    const pos = new Float32Array(p.getAttribute('POSITION').getArray());
    const idx = new Uint32Array(p.getIndices().getArray());
    const norm = p.getAttribute('NORMAL') ? new Float32Array(p.getAttribute('NORMAL').getArray()) : null;
    const pr = outDoc.createPrimitive();
    const pa = outDoc.createAccessor(); pa.setArray(pos); pa.setType('VEC3'); pa.setBuffer(outBuf); pr.setAttribute('POSITION', pa);
    if (norm) { const na = outDoc.createAccessor(); na.setArray(norm); na.setType('VEC3'); na.setBuffer(outBuf); pr.setAttribute('NORMAL', na); }
    const ia = outDoc.createAccessor(); ia.setArray(idx); ia.setType('SCALAR'); ia.setBuffer(outBuf); pr.setIndices(ia);
    pr.setMaterial(outMat); m.addPrimitive(pr);
  }
  const n = outDoc.createNode(); n.setMesh(m); n.setName(name); scene.addChild(n);
  console.log(`  ${name}: ${m.listPrimitives()[0].getAttribute('POSITION').getCount()} verts`);
}
if (gingLow) copyGingiva(gingLow, 'gingiva_lower');
if (gingUp) copyGingiva(gingUp, 'gingiva_upper');

// ---- Write ----
await io.write('glb/dental_arches_processed.glb', outDoc);
const fsize = fs.statSync('glb/dental_arches_processed.glb').size;
console.log(`\nWritten: ${(fsize/1024/1024).toFixed(1)} MB`);
console.log(`Total: ${totalVerts} verts, ${totalTris} tris`);

// Verify
const v = await io.read('glb/dental_arches_processed.glb');
const found = new Set(v.getRoot().listMeshes().map(m => m.getName()));
const expected = [...ALL.map(f => `tooth_${f}`), 'gingiva_upper', 'gingiva_lower'];
const missing = expected.filter(n => !found.has(n));
if (missing.length > 0) console.log(`Missing: ${missing.join(', ')}`);
else console.log('All meshes present ✓');
