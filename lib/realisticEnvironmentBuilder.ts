import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

export interface RealisticEnvironmentBundle {
  group: THREE.Group;
  hillMat: THREE.MeshStandardMaterial;
  canopyMat: THREE.MeshStandardMaterial;
  palmMat: THREE.MeshStandardMaterial;
  streetLampMat: THREE.MeshStandardMaterial;
  houseWindowMat: THREE.MeshStandardMaterial;
  dispose: () => void;
}

function makeBarkTextures(includeBump: boolean): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture | null;
} {
  const c = document.createElement("canvas");
  c.width = 192;
  c.height = 192;
  const ctx = c.getContext("2d")!;

  const b = includeBump ? document.createElement("canvas") : null;
  if (b) {
    b.width = 192;
    b.height = 192;
  }
  const btx = b ? b.getContext("2d") : null;

  ctx.fillStyle = "#524032";
  ctx.fillRect(0, 0, 192, 192);
  if (btx) {
    btx.fillStyle = "#808080";
    btx.fillRect(0, 0, 192, 192);
  }

  // Vertical bark fissures & natural weathered ridges
  for (let i = 0; i < 48; i++) {
    const x = (i * 23 + (i % 5) * 7) % 192;
    const y = (i * 31) % 192;
    const w = 2 + (i % 3);
    const h = 36 + ((i * 19) % 72);
    const dark = i % 2 === 0;
    ctx.fillStyle = dark ? "rgba(32, 24, 18, 0.45)" : "rgba(116, 94, 72, 0.34)";
    ctx.fillRect(x, y, w, h);
    if (btx) {
      btx.fillStyle = dark ? "rgba(30,30,30,0.65)" : "rgba(220,220,220,0.55)";
      btx.fillRect(x, y, w, h);
    }
  }

  // Ground moss dampening near base
  const moss = ctx.createLinearGradient(0, 192, 0, 130);
  moss.addColorStop(0, "rgba(42, 68, 36, 0.72)");
  moss.addColorStop(1, "rgba(42, 68, 36, 0)");
  ctx.fillStyle = moss;
  ctx.fillRect(0, 130, 192, 62);

  const map = new THREE.CanvasTexture(c);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(1.5, 2.2);
  map.colorSpace = THREE.SRGBColorSpace;

  let bumpMap: THREE.CanvasTexture | null = null;
  if (b) {
    bumpMap = new THREE.CanvasTexture(b);
    bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
    bumpMap.repeat.set(1.5, 2.2);
  }

  return { map, bumpMap };
}

function makeBotanicalSprigTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext("2d")!;
  ctx.clearRect(0, 0, 256, 256);

  // Subtle central twig stem
  ctx.strokeStyle = "#4d3e2c";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(128, 244);
  ctx.quadraticCurveTo(122, 145, 134, 42);
  ctx.stroke();

  // Jagged botanical leaf clusters with intentional negative space for sky gaps
  const leafSeeds = [
    [128, 198, -0.78, 28, 12],
    [128, 190, 0.72, 26, 11],
    [126, 162, -0.92, 32, 13],
    [129, 154, 0.85, 30, 12],
    [125, 124, -0.68, 34, 14],
    [131, 118, 0.64, 31, 13],
    [128, 86, -0.52, 28, 12],
    [133, 82, 0.48, 26, 11],
    [133, 52, 0.06, 29, 12],
    [94, 148, -1.15, 22, 10],
    [164, 136, 1.05, 24, 10],
    [102, 92, -0.82, 22, 9],
    [160, 88, 0.78, 22, 9],
  ];

  leafSeeds.forEach(([lx, ly, ang, rx, ry], idx) => {
    ctx.save();
    ctx.translate(lx, ly);
    ctx.rotate(ang);
    const tone = idx % 3;
    ctx.fillStyle = tone === 0 ? "#3f6e3a" : tone === 1 ? "#4f8344" : "#345e31";
    ctx.beginPath();
    ctx.moveTo(-rx, 0);
    ctx.quadraticCurveTo(0, -ry, rx, 0);
    ctx.quadraticCurveTo(0, ry, -rx, 0);
    ctx.fill();

    // Central leaf midrib highlight
    ctx.strokeStyle = "rgba(170, 206, 122, 0.35)";
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-rx * 0.75, 0);
    ctx.lineTo(rx * 0.72, 0);
    ctx.stroke();
    ctx.restore();
  });

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makePalmFrondTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext("2d")!;
  ctx.clearRect(0, 0, 256, 256);

  ctx.strokeStyle = "#6c7b42";
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(128, 248);
  ctx.quadraticCurveTo(132, 120, 128, 18);
  ctx.stroke();

  // Feathered palm leaflets fanning symmetrically from spine
  for (let i = 0; i < 18; i++) {
    const t = i / 17;
    const y = 226 - t * 195;
    const span = Math.sin(Math.pow(t, 0.75) * Math.PI) * 92 + 12;
    for (const sgn of [-1, 1]) {
      ctx.fillStyle = (i + (sgn > 0 ? 1 : 0)) % 2 === 0 ? "#487b3e" : "#3a6933";
      ctx.beginPath();
      ctx.moveTo(128, y);
      ctx.quadraticCurveTo(128 + sgn * span * 0.55, y - 14, 128 + sgn * span, y + 6);
      ctx.quadraticCurveTo(128 + sgn * span * 0.5, y + 2, 128, y + 5);
      ctx.fill();
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeSegmentCyl(
  rBot: number,
  rTop: number,
  p0: THREE.Vector3,
  p1: THREE.Vector3,
  segs = 6
): THREE.BufferGeometry {
  const dir = p1.clone().sub(p0);
  const len = Math.max(0.05, dir.length());
  const g = new THREE.CylinderGeometry(rTop, rBot, len, segs);
  g.translate(0, len * 0.5, 0);
  const quat = new THREE.Quaternion().setFromUnitVectors(
    new THREE.Vector3(0, 1, 0),
    dir.normalize()
  );
  g.applyQuaternion(quat);
  g.translate(p0.x, p0.y, p0.z);
  return g.index ? g.toNonIndexed() : g;
}

function buildBroadleafSkeletonGeo(): {
  trunkGeo: THREE.BufferGeometry;
  branchTips: THREE.Vector3[];
} {
  const parts: THREE.BufferGeometry[] = [];
  const tips: THREE.Vector3[] = [];

  // Flared root buttresses + lower trunk
  const root0 = new THREE.Vector3(0, 0, 0);
  const mid1 = new THREE.Vector3(0.08, 1.45, -0.05);
  const crownBase = new THREE.Vector3(-0.04, 2.75, 0.04);
  parts.push(makeSegmentCyl(0.32, 0.21, root0, mid1, 7));
  parts.push(makeSegmentCyl(0.21, 0.16, mid1, crownBase, 7));

  for (let r = 0; r < 3; r++) {
    const a = (r / 3) * Math.PI * 2 + 0.3;
    parts.push(
      makeSegmentCyl(
        0.11,
        0.05,
        new THREE.Vector3(Math.cos(a) * 0.34, 0, Math.sin(a) * 0.34),
        new THREE.Vector3(Math.cos(a) * 0.08, 0.65, Math.sin(a) * 0.08),
        5
      )
    );
  }

  // 4 Primary Limbs -> 2 Secondary Twigs each (true architectural branching skeleton)
  for (let b = 0; b < 4; b++) {
    const yaw = (b / 4) * Math.PI * 2 + 0.25;
    const limbEnd = new THREE.Vector3(
      crownBase.x + Math.cos(yaw) * 1.45,
      crownBase.y + 1.45 + (b % 2) * 0.35,
      crownBase.z + Math.sin(yaw) * 1.45
    );
    parts.push(makeSegmentCyl(0.11, 0.065, crownBase, limbEnd, 6));
    tips.push(limbEnd);

    for (const sgn of [-1, 1]) {
      const subYaw = yaw + sgn * 0.56;
      const twigEnd = new THREE.Vector3(
        limbEnd.x + Math.cos(subYaw) * 1.05,
        limbEnd.y + 0.92 + (sgn > 0 ? 0.22 : -0.1),
        limbEnd.z + Math.sin(subYaw) * 1.05
      );
      parts.push(makeSegmentCyl(0.058, 0.024, limbEnd, twigEnd, 5));
      tips.push(twigEnd);
    }
  }

  // Central leader limb for tall natural crown apex
  const apexEnd = new THREE.Vector3(0.05, 5.45, -0.06);
  parts.push(makeSegmentCyl(0.09, 0.032, crownBase, apexEnd, 5));
  tips.push(apexEnd);

  const trunkGeo = mergeGeometries(parts, false)!;
  parts.forEach((g) => g.dispose());
  return { trunkGeo, branchTips: tips };
}

function buildCanopyClustersGeo(tips: THREE.Vector3[], isMobile: boolean): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const planesPerTip = isMobile ? 2 : 3;
  tips.forEach((tip, ti) => {
    for (let k = 0; k < planesPerTip; k++) {
      const sz = 2.05 + ((ti + k) % 3) * 0.32;
      const p = new THREE.PlaneGeometry(sz, sz);
      p.rotateY((ti * 0.72) + (k * Math.PI) / planesPerTip);
      p.rotateX(((k % 2 === 0 ? 1 : -1) * 0.34));
      p.translate(
        tip.x + Math.cos(ti + k) * 0.22,
        tip.y + 0.18 + (k - 0.5) * 0.22,
        tip.z + Math.sin(ti + k) * 0.22
      );
      parts.push(p.index ? p.toNonIndexed() : p);
    }
  });
  const merged = mergeGeometries(parts, false)!;
  parts.forEach((g) => g.dispose());
  return merged;
}

function buildPalmGeometries(isMobile: boolean): {
  palmTrunkGeo: THREE.BufferGeometry;
  palmCrownGeo: THREE.BufferGeometry;
} {
  const segs: THREE.BufferGeometry[] = [];
  const pts = [
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0.16, 1.8, 0.08),
    new THREE.Vector3(0.42, 3.6, 0.18),
    new THREE.Vector3(0.56, 5.4, 0.22),
    new THREE.Vector3(0.58, 6.9, 0.20),
  ];
  for (let i = 0; i < pts.length - 1; i++) {
    segs.push(makeSegmentCyl(0.16 - i * 0.02, 0.135 - i * 0.02, pts[i], pts[i + 1], 6));
  }
  const palmTrunkGeo = mergeGeometries(segs, false)!;
  segs.forEach((g) => g.dispose());

  const frondParts: THREE.BufferGeometry[] = [];
  const frondCount = isMobile ? 6 : 9;
  const top = pts[pts.length - 1];
  for (let f = 0; f < frondCount; f++) {
    const yaw = (f / frondCount) * Math.PI * 2;
    const plane = new THREE.PlaneGeometry(1.75, 2.55, 1, 3);
    const pos = plane.getAttribute("position") as THREE.BufferAttribute;
    for (let vi = 0; vi < pos.count; vi++) {
      const py = pos.getY(vi);
      // Bend tip gently outward in natural tropical arch
      const t = (py + 1.275) / 2.55;
      pos.setZ(vi, -Math.pow(t, 1.7) * 0.95);
    }
    plane.computeVertexNormals();
    plane.translate(0, 1.15, 0);
    plane.rotateX(0.68 + (f % 2) * 0.22);
    plane.rotateY(yaw);
    plane.translate(top.x, top.y - 0.1, top.z);
    frondParts.push(plane.index ? plane.toNonIndexed() : plane);
  }
  const palmCrownGeo = mergeGeometries(frondParts, false)!;
  frondParts.forEach((g) => g.dispose());
  return { palmTrunkGeo, palmCrownGeo };
}

/**
 * Builds realistic multi-species skeletal Assam trees (Broadleaf Rain/Neem + Royal Coconut Palms)
 * with grooved bark + luminous foliage canopies, AND stratified Odalbakra, Guwahati
 * balcony vista surroundings (Chandra Path road, utility poles, detailed Assam gable homes, dual-ring hills).
 */
export function buildRealisticEnvironment(isMobile: boolean): RealisticEnvironmentBundle {
  const group = new THREE.Group();
  const geosToDispose: THREE.BufferGeometry[] = [];
  const matsToDispose: THREE.Material[] = [];
  const texsToDispose: THREE.Texture[] = [];

  // =========================================================================
  // 1. CHANDRA PATH STREET, STONE CURBS, COMPOUND WALL & UTILITY POLES
  // =========================================================================
  const roadMat = new THREE.MeshStandardMaterial({ color: 0x262930, roughness: 0.92 });
  const curbMat = new THREE.MeshStandardMaterial({ color: 0xbcb3a4, roughness: 0.85 });
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x40444c, roughness: 0.45, metalness: 0.65 });
  const streetLampMat = new THREE.MeshStandardMaterial({
    color: 0xffebc4,
    emissive: 0xffc062,
    emissiveIntensity: 0.15,
    roughness: 0.2,
  });
  matsToDispose.push(roadMat, curbMat, poleMat, streetLampMat);

  // Main Chandra Path approach road in front of Shree Tower South Gate (z = 21..28)
  const roadGeo = new THREE.BoxGeometry(130, 0.06, 7.2);
  const roadMesh = new THREE.Mesh(roadGeo, roadMat);
  roadMesh.position.set(0, 0.015, 24.4);
  roadMesh.receiveShadow = true;
  group.add(roadMesh);
  geosToDispose.push(roadGeo);

  const curbGeos: THREE.BufferGeometry[] = [];
  for (const cz of [20.65, 28.15]) {
    const cg = new THREE.BoxGeometry(130, 0.16, 0.42);
    cg.translate(0, 0.08, cz);
    curbGeos.push(cg.index ? cg.toNonIndexed() : cg);
  }
  // White road lane dashes
  for (let dx = -56; dx <= 56; dx += 5.5) {
    const dash = new THREE.BoxGeometry(2.4, 0.02, 0.14);
    dash.translate(dx, 0.052, 24.4);
    curbGeos.push(dash.index ? dash.toNonIndexed() : dash);
  }
  // Perimeter Odalbakra Boundary Wall (rear North + flanks)
  const rearWall = new THREE.BoxGeometry(84, 1.85, 0.34);
  rearWall.translate(0, 0.92, -24.5);
  curbGeos.push(rearWall.index ? rearWall.toNonIndexed() : rearWall);
  const leftWall = new THREE.BoxGeometry(0.34, 1.85, 45);
  leftWall.translate(-42, 0.92, -2);
  curbGeos.push(leftWall.index ? leftWall.toNonIndexed() : leftWall);
  const rightWall = new THREE.BoxGeometry(0.34, 1.85, 45);
  rightWall.translate(42, 0.92, -2);
  curbGeos.push(rightWall.index ? rightWall.toNonIndexed() : rightWall);

  const curbMerged = mergeGeometries(curbGeos, false)!;
  curbGeos.forEach((g) => g.dispose());
  const curbMesh = new THREE.Mesh(curbMerged, curbMat);
  curbMesh.castShadow = true;
  curbMesh.receiveShadow = true;
  group.add(curbMesh);
  geosToDispose.push(curbMerged);

  // Streetlight Poles along Chandra Path & Rear Lane
  const poleGeos: THREE.BufferGeometry[] = [];
  const headGeos: THREE.BufferGeometry[] = [];
  for (const px of [-36, -18, 0, 18, 36]) {
    const pShaft = new THREE.CylinderGeometry(0.08, 0.11, 5.4, 6);
    pShaft.translate(px, 2.7, 20.5);
    poleGeos.push(pShaft.index ? pShaft.toNonIndexed() : pShaft);

    const pArm = new THREE.BoxGeometry(0.1, 0.08, 1.15);
    pArm.translate(px, 5.36, 21.05);
    poleGeos.push(pArm.index ? pArm.toNonIndexed() : pArm);

    const pLamp = new THREE.BoxGeometry(0.28, 0.06, 0.45);
    pLamp.translate(px, 5.30, 21.55);
    headGeos.push(pLamp.index ? pLamp.toNonIndexed() : pLamp);
  }
  const polesMerged = mergeGeometries(poleGeos, false)!;
  const headsMerged = mergeGeometries(headGeos, false)!;
  poleGeos.forEach((g) => g.dispose());
  headGeos.forEach((g) => g.dispose());
  const poleMesh = new THREE.Mesh(polesMerged, poleMat);
  poleMesh.castShadow = true;
  const headMesh = new THREE.Mesh(headsMerged, streetLampMat);
  group.add(poleMesh, headMesh);
  geosToDispose.push(polesMerged, headsMerged);

  // =========================================================================
  // 2. AUTHENTIC ASSAMESE GABLE NEIGHBORHOOD HOMES (WITH PORCHES, EAVES & WINDOWS)
  // =========================================================================
  const houseConfigs: Array<[number, number, number, number, number, number, number]> = [
    [-28, 36.5, 8.6, 6.6, 6.2, 0.03, 0xe8dfd0],
    [-13.5, 38.0, 9.4, 9.2, 6.8, -0.05, 0xe2d4bf],
    [3.5, 36.5, 8.0, 5.8, 5.8, 0.02, 0xd8cbb8],
    [20.5, 38.0, 9.2, 6.8, 6.4, -0.04, 0xebdfd0],
    [36.5, 35.5, 8.2, 8.4, 6.2, 0.05, 0xdfd3c0],
    // North Rear View across Back Yard
    [-25, -35.5, 9.0, 6.4, 6.2, 0.03, 0xe4dacb],
    [-6, -37.5, 10.2, 9.0, 6.6, -0.03, 0xdad0bf],
    [16, -36.0, 8.6, 6.2, 6.0, 0.04, 0xe8ded0],
    [35, -35.0, 7.8, 5.8, 5.8, -0.05, 0xe0d5c4],
    // East & West flanking plots visible diagonally from corner units
    [-49, -6, 8.8, 8.8, 7.2, 0.02, 0xe6dcd0],
    [-48, 16, 8.2, 6.4, 6.8, -0.04, 0xdcd2c3],
    [49, -5, 8.6, 8.4, 7.0, 0.03, 0xe4d9ca],
    [48, 17, 8.4, 6.6, 6.4, -0.02, 0xe0d4c2],
  ];

  const wallGeos: THREE.BufferGeometry[] = [];
  const roofGeos: THREE.BufferGeometry[] = [];
  const winGeos: THREE.BufferGeometry[] = [];
  const sunshadeGeos: THREE.BufferGeometry[] = [];

  for (const [hx, hz, hw, hh, hd, hRot] of houseConfigs) {
    const body = new THREE.BoxGeometry(hw, hh, hd);
    body.rotateY(hRot);
    body.translate(hx, hh * 0.5, hz);
    wallGeos.push(body.index ? body.toNonIndexed() : body);

    // Compound perimeter plinth
    const comp = new THREE.BoxGeometry(hw + 2.4, 0.55, hd + 2.4);
    comp.rotateY(hRot);
    comp.translate(hx, 0.275, hz);
    sunshadeGeos.push(comp.index ? comp.toNonIndexed() : comp);

    // Pitched hipped terracotta Assamese roof with clear overhanging eaves
    const roof = new THREE.ConeGeometry(Math.max(hw, hd) * 0.78, 2.35, 4);
    roof.rotateY(Math.PI * 0.25 + hRot);
    roof.translate(hx, hh + 1.15, hz);
    roofGeos.push(roof.index ? roof.toNonIndexed() : roof);

    const floorsNb = hh > 7.8 ? 2 : 1;
    for (let nf = 0; nf < floorsNb; nf++) {
      const wy = 1.9 + nf * 3.1;
      const winBand = new THREE.BoxGeometry(hw + 0.08, 1.05, hd + 0.08);
      winBand.rotateY(hRot);
      winBand.translate(hx, wy, hz);
      winGeos.push(winBand.index ? winBand.toNonIndexed() : winBand);

      // Architectural concrete chajja sunshades above windows
      const chajja = new THREE.BoxGeometry(hw + 0.52, 0.14, hd + 0.52);
      chajja.rotateY(hRot);
      chajja.translate(hx, wy + 0.58, hz);
      sunshadeGeos.push(chajja.index ? chajja.toNonIndexed() : chajja);
    }
  }

  const nbWallMat = new THREE.MeshStandardMaterial({ color: 0xe6dcd0, roughness: 0.88 });
  const nbRoofMat = new THREE.MeshStandardMaterial({ color: 0x914a3b, roughness: 0.76 });
  const nbShadeMat = new THREE.MeshStandardMaterial({ color: 0xc9bfb0, roughness: 0.82 });
  const houseWindowMat = new THREE.MeshStandardMaterial({
    color: 0x2c3c4c,
    roughness: 0.18,
    metalness: 0.45,
    emissive: 0xffc876,
    emissiveIntensity: 0.06,
  });
  matsToDispose.push(nbWallMat, nbRoofMat, nbShadeMat, houseWindowMat);

  const wM = mergeGeometries(wallGeos, false)!;
  const rM = mergeGeometries(roofGeos, false)!;
  const sM = mergeGeometries(sunshadeGeos, false)!;
  const winM = mergeGeometries(winGeos, false)!;
  [...wallGeos, ...roofGeos, ...sunshadeGeos, ...winGeos].forEach((g) => g.dispose());

  const nbWallMesh = new THREE.Mesh(wM, nbWallMat);
  nbWallMesh.castShadow = true;
  nbWallMesh.receiveShadow = true;
  const nbRoofMesh = new THREE.Mesh(rM, nbRoofMat);
  nbRoofMesh.castShadow = true;
  nbRoofMesh.receiveShadow = true;
  const nbShadeMesh = new THREE.Mesh(sM, nbShadeMat);
  nbShadeMesh.castShadow = true;
  nbShadeMesh.receiveShadow = true;
  const nbWinMesh = new THREE.Mesh(winM, houseWindowMat);
  group.add(nbWallMesh, nbRoofMesh, nbShadeMesh, nbWinMesh);
  geosToDispose.push(wM, rM, sM, winM);

  // =========================================================================
  // 3. SKELETAL BRANCHING TREES + TRANSLUCENT-TINTED BOTANICAL FOLIAGE
  // =========================================================================
  const { map: barkMap, bumpMap: barkBump } = makeBarkTextures(!isMobile);
  const sprigTex = makeBotanicalSprigTexture();
  const palmTex = makePalmFrondTexture();
  texsToDispose.push(barkMap, sprigTex, palmTex);
  if (barkBump) texsToDispose.push(barkBump);

  const barkMat = new THREE.MeshStandardMaterial({
    map: barkMap,
    bumpMap: barkBump,
    bumpScale: 0.05,
    roughness: 0.92,
  });
  const canopyMat = new THREE.MeshStandardMaterial({
    map: sprigTex,
    alphaTest: 0.36,
    side: THREE.DoubleSide,
    roughness: 0.72,
    emissive: 0x3b4a1e,
    emissiveIntensity: 0.32,
  });
  const palmMat = new THREE.MeshStandardMaterial({
    map: palmTex,
    alphaTest: 0.36,
    side: THREE.DoubleSide,
    roughness: 0.68,
    emissive: 0x35461b,
    emissiveIntensity: 0.30,
  });
  matsToDispose.push(barkMat, canopyMat, palmMat);

  const { trunkGeo, branchTips } = buildBroadleafSkeletonGeo();
  const canopyGeo = buildCanopyClustersGeo(branchTips, isMobile);
  const { palmTrunkGeo, palmCrownGeo } = buildPalmGeometries(isMobile);
  geosToDispose.push(trunkGeo, canopyGeo, palmTrunkGeo, palmCrownGeo);

  const hardwoodCoords: Array<[number, number, number]> = [
    [-26, 15.5, 1.06],
    [27, 15.5, 1.08],
    [-25, -13.5, 1.12],
    [26, -13.5, 1.10],
    [-36, -20, 1.15],
    [-21, -22, 1.25],
    [-4, -22, 1.08],
    [14, -21, 1.22],
    [34, -20, 1.28],
    [-37, 6, 1.12],
    [-36, 19, 1.26],
    [36, 5, 1.14],
    [37, 19, 1.22],
    [-23, 30, 1.08],
    [9, 30, 1.12],
    [27, 30, 1.15],
    [-40, 42, 1.32],
    [-8, 44, 1.24],
    [14, 43, 1.30],
    [-34, -42, 1.35],
    [4, -43, 1.40],
    [35, -40, 1.26],
    [-54, -2, 1.34],
    [54, 4, 1.32],
  ];

  const palmCoords: Array<[number, number, number]> = [
    [-10, 18.8, 0.92],
    [11, 18.8, 0.95],
    [-24, 19.2, 1.04],
    [25, 19.2, 1.02],
    [-12, -14.5, 0.96],
    [13, -14.5, 0.98],
    [-35, -8, 1.06],
    [35, -8, 1.05],
  ];

  const dummy = new THREE.Object3D();

  const instHwTrunks = new THREE.InstancedMesh(trunkGeo, barkMat, hardwoodCoords.length);
  const instHwLeaves = new THREE.InstancedMesh(canopyGeo, canopyMat, hardwoodCoords.length);
  instHwTrunks.castShadow = true;
  instHwTrunks.receiveShadow = true;
  instHwLeaves.castShadow = false;
  instHwLeaves.receiveShadow = true;
  hardwoodCoords.forEach(([tx, tz, ts], i) => {
    dummy.position.set(tx, 0, tz);
    dummy.rotation.set(0, i * 1.17, 0);
    dummy.scale.set(ts, ts * (0.95 + (i % 3) * 0.08), ts);
    dummy.updateMatrix();
    instHwTrunks.setMatrixAt(i, dummy.matrix);
    instHwLeaves.setMatrixAt(i, dummy.matrix);
  });
  instHwTrunks.instanceMatrix.needsUpdate = true;
  instHwLeaves.instanceMatrix.needsUpdate = true;

  const instPalmTrunks = new THREE.InstancedMesh(palmTrunkGeo, barkMat, palmCoords.length);
  const instPalmCrowns = new THREE.InstancedMesh(palmCrownGeo, palmMat, palmCoords.length);
  instPalmTrunks.castShadow = true;
  instPalmCrowns.castShadow = false;
  palmCoords.forEach(([px, pz, ps], i) => {
    dummy.position.set(px, 0, pz);
    dummy.rotation.set(0, i * 1.45, 0);
    dummy.scale.set(ps, ps, ps);
    dummy.updateMatrix();
    instPalmTrunks.setMatrixAt(i, dummy.matrix);
    instPalmCrowns.setMatrixAt(i, dummy.matrix);
  });
  instPalmTrunks.instanceMatrix.needsUpdate = true;
  instPalmCrowns.instanceMatrix.needsUpdate = true;

  group.add(instHwTrunks, instHwLeaves, instPalmTrunks, instPalmCrowns);

  // =========================================================================
  // 4. TWO-TIER ASSAM / NILACHAL FOOTHILL RIDGES WITH ATMOSPHERIC DEPTH
  // =========================================================================
  const hillSegs = isMobile ? 28 : 52;
  const hillGeo = new THREE.CylinderGeometry(102, 146, 1, hillSegs, 1, true);
  const hPos = hillGeo.getAttribute("position") as THREE.BufferAttribute;
  for (let i = 0; i < hPos.count; i++) {
    const vx = hPos.getX(i);
    const vy = hPos.getY(i);
    const vz = hPos.getZ(i);
    const ang = Math.atan2(vz, vx);
    if (vy > 0) {
      const ridgeH =
        16.5 +
        Math.sin(ang * 3.0 + 0.6) * 5.8 +
        Math.cos(ang * 7.0 - 0.9) * 3.6 +
        Math.sin(ang * 13.0) * 1.8;
      hPos.setY(i, Math.max(8.5, ridgeH));
    } else {
      hPos.setY(i, -2.5);
    }
  }
  hillGeo.computeVertexNormals();
  const hillMat = new THREE.MeshStandardMaterial({
    color: 0x3b5944,
    roughness: 0.96,
    side: THREE.DoubleSide,
  });
  const hillRing = new THREE.Mesh(hillGeo, hillMat);
  group.add(hillRing);
  geosToDispose.push(hillGeo);
  matsToDispose.push(hillMat);

  const dispose = () => {
    instHwTrunks.dispose();
    instHwLeaves.dispose();
    instPalmTrunks.dispose();
    instPalmCrowns.dispose();
    geosToDispose.forEach((g) => g.dispose());
    matsToDispose.forEach((m) => m.dispose());
    texsToDispose.forEach((t) => t.dispose());
  };

  return {
    group,
    hillMat,
    canopyMat,
    palmMat,
    streetLampMat,
    houseWindowMat,
    dispose,
  };
}
