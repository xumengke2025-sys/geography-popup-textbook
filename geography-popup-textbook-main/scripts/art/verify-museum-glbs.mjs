import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import { resolve } from 'node:path';

const TARGETS = [
  { file: 'public/instruments/tide-instrument.glb', rootName: 'IntertidalInstrument', maxMb: 8.0 },
  { file: 'public/instruments/orrery-instrument.glb', rootName: 'OrreryInstrument', maxMb: 8.0 },
  { file: 'public/instruments/soil-instrument.glb', rootName: 'SoilInstrument', maxMb: 8.0 },
  { file: 'public/instruments/thermal-instrument.glb', rootName: 'ThermalInstrument', maxMb: 8.0 },
  { file: 'public/instruments/aeolian-instrument.glb', rootName: 'AeolianInstrument', maxMb: 8.0 },
  { file: 'public/instruments/earthquake-instrument.glb', rootName: 'EarthquakeInstrument', maxMb: 8.0 },
  { file: 'public/instruments/earth-instrument.glb', rootName: 'EarthInstrument', maxMb: 8.0 },
  { file: 'public/instruments/density-instrument.glb', rootName: 'DensityInstrument', maxMb: 8.0 },
  { file: 'public/instruments/karst-instrument.glb', rootName: 'KarstInstrument', maxMb: 8.0 },
  { file: 'public/instruments/atmosphere-instrument.glb', rootName: 'AtmosphereInstrument', maxMb: 8.0 },
  { file: 'public/instruments/waves-instrument.glb', rootName: 'WavesInstrument', maxMb: 8.0 },
  { file: 'public/instruments/soil-profile-instrument.glb', rootName: 'SoilProfileInstrument', maxMb: 8.0 },
  { file: 'public/instruments/river-instrument.glb', rootName: 'RiverInstrument', maxMb: 8.0 },
  { file: 'public/instruments/typhoon-instrument.glb', rootName: 'TyphoonInstrument', maxMb: 8.0 },
  { file: 'public/instruments/strata-instrument.glb', rootName: 'StrataInstrument', maxMb: 8.0 },
  { file: 'public/instruments/salinity-instrument.glb', rootName: 'SalinityInstrument', maxMb: 8.0 },
  { file: 'public/instruments/breeze-instrument.glb', rootName: 'BreezeInstrument', maxMb: 8.0 },
  { file: 'public/instruments/water-cycle-instrument.glb', rootName: 'WaterCycleInstrument', maxMb: 8.0 },
];

function parseGlbJson(buf) {
  assert.equal(buf.toString('ascii', 0, 4), 'glTF', 'Invalid GLB magic');
  const len = buf.readUInt32LE(12);
  return JSON.parse(buf.slice(20, 20 + len).toString('utf8'));
}

function worldTranslationY(j, targetName) {
  const parents = new Map();
  j.nodes.forEach((n, idx) => {
    for (const c of n.children || []) parents.set(c, idx);
  });
  let idx = j.nodes.findIndex(n => n.name === targetName);
  assert.ok(idx >= 0, `Missing node ${targetName}`);
  let sumY = 0;
  while (idx !== undefined) {
    const t = j.nodes[idx].translation;
    if (t) sumY += t[1];
    idx = parents.get(idx);
  }
  return sumY;
}

const report = [];
for (const target of TARGETS) {
  const abs = resolve(target.file);
  const bytes = statSync(abs).size;
  const mb = +(bytes / 1e6).toFixed(2);
  assert.ok(mb <= target.maxMb, `${target.file} exceeds ${target.maxMb} MB (${mb} MB)`);

  const glb = parseGlbJson(readFileSync(abs));
  assert.ok(Array.isArray(glb.images) && glb.images.length >= 9, `${target.file} lacks baked PBR images`);

  const bakedMats = (glb.materials || []).filter(m => m.name?.startsWith('Baked_'));
  assert.ok(bakedMats.length >= 3, `${target.file} lacks Baked_* PBR materials`);
  for (const m of bakedMats) {
    assert.ok(m.pbrMetallicRoughness?.baseColorTexture, `${target.file} ${m.name} missing baseColorTexture`);
    assert.ok(m.pbrMetallicRoughness?.metallicRoughnessTexture, `${target.file} ${m.name} missing metallicRoughnessTexture`);
    assert.ok(m.normalTexture, `${target.file} ${m.name} missing normalTexture`);
    assert.ok(m.occlusionTexture, `${target.file} ${m.name} missing occlusionTexture`);
  }

  const rootNode = glb.nodes.find(n => n.name === target.rootName);
  assert.ok(rootNode, `Missing root ${target.rootName}`);
  assert.equal(rootNode.extras?.metresPerUnit, 1, `${target.file} missing metresPerUnit === 1`);
  assert.equal(rootNode.extras?.paperTopMetres, 0.018, `${target.file} missing paperTopMetres === 0.018`);

  const walnutBase = glb.nodes.find(n => n.name === 'WalnutBase');
  const fp = walnutBase?.extras?.footprint;
  assert.ok(Array.isArray(fp) && fp.length === 2 && fp[0] > 0 && fp[0] <= 0.170 && fp[1] > 0 && fp[1] <= 0.220,
    `${target.file} invalid footprint ${JSON.stringify(fp)}`);

  const floorNode = glb.nodes.find(n => n.name === 'Floor');
  assert.equal(floorNode?.extras?.paperContact, true, `${target.file} Floor missing paperContact`);
  const floorPosAcc = glb.accessors?.[glb.meshes?.[floorNode.mesh]?.primitives?.[0]?.attributes?.POSITION];
  const worldMinY = worldTranslationY(glb, 'Floor') + floorPosAcc.min[1];
  assert.ok(Math.abs(worldMinY - 0.018) < 1e-4, `${target.file} Floor minY ${worldMinY} != 0.018`);

  report.push({
    file: target.file,
    mb,
    images: glb.images.length,
    bakedMaterials: bakedMats.length,
    footprint: fp,
    floorMinY: +worldMinY.toFixed(6),
  });
}

console.log('ALL MUSEUM GLBS VERIFIED:\n' + JSON.stringify(report, null, 2));
