import fs from 'node:fs/promises';
import path from 'node:path';

interface GlbStats {
  file: string;
  sizeBytes: number;
  triangles: number;
  meshes: number;
  nodes: number;
  animations: string[];
  maxTextureSize: number | null;
}

async function inspectGlb(filePath: string): Promise<GlbStats> {
  const buf = await fs.readFile(filePath);
  const magic = buf.toString('ascii', 0, 4);
  if (magic !== 'glTF') {
    throw new Error(`${filePath} is not a valid GLB (magic=${magic})`);
  }
  let offset = 12;
  let jsonChunk: any = null;
  while (offset < buf.length) {
    const chunkLen = buf.readUInt32LE(offset);
    const chunkType = buf.readUInt32LE(offset + 4);
    if (chunkType === 0x4e4f534a) {
      const jsonStr = buf.toString('utf8', offset + 8, offset + 8 + chunkLen);
      jsonChunk = JSON.parse(jsonStr);
      break;
    }
    offset += 8 + chunkLen;
  }

  if (!jsonChunk) {
    throw new Error(`No JSON chunk in ${filePath}`);
  }

  const accessors = jsonChunk.accessors || [];
  const meshes = jsonChunk.meshes || [];
  let triangles = 0;

  for (const mesh of meshes) {
    for (const prim of mesh.primitives || []) {
      if (prim.indices !== undefined && accessors[prim.indices]) {
        triangles += Math.floor((accessors[prim.indices].count || 0) / 3);
      } else if (prim.attributes?.POSITION !== undefined && accessors[prim.attributes.POSITION]) {
        triangles += Math.floor((accessors[prim.attributes.POSITION].count || 0) / 3);
      }
    }
  }

  const animations = (jsonChunk.animations || []).map((a: any, i: number) => a.name || `anim_${i}`);
  return {
    file: path.basename(filePath),
    sizeBytes: buf.length,
    triangles,
    meshes: meshes.length,
    nodes: (jsonChunk.nodes || []).length,
    animations,
    maxTextureSize: null,
  };
}

async function main() {
  const modelsDir = path.resolve('public/assets/models');
  const entries = await fs.readdir(modelsDir);
  const glbs = entries.filter((e) => e.endsWith('.glb')).sort();
  const results: GlbStats[] = [];
  for (const g of glbs) {
    results.push(await inspectGlb(path.join(modelsDir, g)));
  }
  console.log(JSON.stringify(results, null, 2));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
