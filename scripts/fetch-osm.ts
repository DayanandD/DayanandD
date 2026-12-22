import fs from 'node:fs/promises';
import path from 'node:path';

interface MapConfig {
  name: string;
  slug: string;
  center: [number, number];
  radiusMeters: number;
  contextRadiusMeters: number;
}

const ENDPOINTS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
  'https://maps.mail.ru/osm/tools/overpass/api/interpreter',
];

function buildQuery(lat: number, lon: number, coreR: number, contextR: number): string {
  return `[out:json][timeout:45];
(
  way["highway"](around:${coreR},${lat},${lon});
  way["building"](around:${coreR},${lat},${lon});
  relation["building"](around:${coreR},${lat},${lon});
  way["waterway"](around:${contextR},${lat},${lon});
  way["natural"="water"](around:${contextR},${lat},${lon});
  relation["natural"="water"](around:${contextR},${lat},${lon});
  way["leisure"="park"](around:${coreR},${lat},${lon});
  way["landuse"~"grass|recreation_ground|park|forest|meadow"](around:${coreR},${lat},${lon});
  node["natural"="tree"](around:${coreR},${lat},${lon});
  node["highway"~"traffic_signals|crossing|bus_stop"](around:${coreR},${lat},${lon});
  way["bridge"="yes"](around:${coreR},${lat},${lon});
  way["railway"](around:${coreR},${lat},${lon});
  way["building"](around:${contextR},${lat},${lon});
);
out body;
>;
out skel qt;`;
}

async function fetchWithTimeout(url: string, query: string, timeoutMs = 25000): Promise<any> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8',
        'User-Agent': 'GitHub-Living-Profile/1.0',
      },
      body: `data=${encodeURIComponent(query)}`,
      signal: controller.signal,
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status} ${res.statusText}`);
    }
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

async function main() {
  const configRaw = await fs.readFile(path.resolve('map.config.json'), 'utf8');
  const config = JSON.parse(configRaw) as MapConfig;
  const [lat, lon] = config.center;
  const coreR = Math.max(config.radiusMeters || 850, 850);
  const contextR = Math.min(config.contextRadiusMeters || 2000, 2000);
  const query = buildQuery(lat, lon, coreR, contextR);

  let data: any = null;
  let lastError: unknown = null;

  for (const endpoint of ENDPOINTS) {
    console.log(`Querying Overpass endpoint: ${endpoint} (core=${coreR}m, context=${contextR}m)...`);
    try {
      data = await fetchWithTimeout(endpoint, query, 30000);
      if (data && Array.isArray(data.elements) && data.elements.length > 0) {
        console.log(`Received ${data.elements.length} elements from ${endpoint}`);
        break;
      }
    } catch (err) {
      lastError = err;
      console.warn(`Failed on ${endpoint}:`, err instanceof Error ? err.message : String(err));
    }
  }

  if (!data || !Array.isArray(data.elements)) {
    throw new Error(`All Overpass endpoints failed. Last error: ${String(lastError)}`);
  }

  const outDir = path.resolve('data/map');
  await fs.mkdir(outDir, { recursive: true });
  const outPath = path.join(outDir, 'sabarmati-ahmedabad.osm.json');

  const payload = {
    meta: {
      source: 'OpenStreetMap Overpass API',
      license: 'ODbL (© OpenStreetMap contributors)',
      fetchedAt: new Date().toISOString(),
      area: config.name,
      center: config.center,
      coreRadiusMeters: coreR,
      contextRadiusMeters: contextR,
    },
    elements: data.elements,
  };

  await fs.writeFile(outPath, JSON.stringify(payload), 'utf8');
  const stat = await fs.stat(outPath);
  console.log(`Saved ${outPath} (${(stat.size / 1024 / 1024).toFixed(2)} MB, ${data.elements.length} elements)`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
