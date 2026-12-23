import fs from 'node:fs/promises';
import path from 'node:path';

const PROP_IDS = [
  'tree_small_02',
  'fire_hydrant',
  'security_camera_01',
  'metal_trash_can',
  'CoffeeCart_01',
  'covered_car',
  'leipoldtia_schultzei',
  'namaqualand_boulder_02',
  'outdoor_table_chair_set_01',
  'round_wooden_table_01',
  'WetFloorSign_01',
  'wooden_picnic_table',
  'dutch_ship_large_02',
];

async function downloadFile(url: string, destPath: string): Promise<void> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 25000);
  try {
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
    const buf = Buffer.from(await res.arrayBuffer());
    await fs.mkdir(path.dirname(destPath), { recursive: true });
    await fs.writeFile(destPath, buf);
  } finally {
    clearTimeout(timer);
  }
}

async function fetchPropGltf(id: string, outBase: string): Promise<{ id: string; ok: boolean; gltfPath?: string; error?: string }> {
  try {
    const metaRes = await fetch(`https://api.polyhaven.com/files/${id}`);
    if (!metaRes.ok) return { id, ok: false, error: `API HTTP ${metaRes.status}` };
    const files = (await metaRes.json()) as any;
    const gltf1k = files?.gltf?.['1k']?.gltf;
    if (!gltf1k?.url) return { id, ok: false, error: 'No gltf.1k entry' };

    const propDir = path.join(outBase, id);
    const gltfFile = path.join(propDir, `${id}_1k.gltf`);
    await downloadFile(gltf1k.url, gltfFile);

    const includes = gltf1k.include || {};
    for (const [relPath, info] of Object.entries<any>(includes)) {
      if (info?.url) {
        await downloadFile(info.url, path.join(propDir, relPath));
      }
    }
    return { id, ok: true, gltfPath: `public/assets/models/props/${id}/${id}_1k.gltf` };
  } catch (err) {
    return { id, ok: false, error: err instanceof Error ? err.message : String(err) };
  }
}

async function main() {
  const outBase = path.resolve('public/assets/models/props');
  await fs.mkdir(outBase, { recursive: true });
  const results = [];
  for (const id of PROP_IDS) {
    console.log(`Fetching Poly Haven glTF 1k: ${id}...`);
    const r = await fetchPropGltf(id, outBase);
    console.log(r);
    results.push(r);
  }
  console.log('Done:', results.filter((r) => r.ok).length, '/', results.length);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
