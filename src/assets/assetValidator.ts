export interface AssetRegistryEntry {
  readonly category: string;
  readonly status: 'VERIFIED' | 'BLOCKED' | 'REJECTED_LOW_POLY';
  readonly file: string | null;
  readonly triangles: number;
  readonly sizeBytes: number;
  readonly source: string | null;
  readonly author: string | null;
  readonly license: string | null;
  readonly commercialUse: boolean;
  readonly attribution: string;
}

export interface AssetRegistryManifest {
  readonly version: string;
  readonly generatedAt: string;
  readonly assets: readonly AssetRegistryEntry[];
}

export interface AssetValidationResult {
  readonly ok: boolean;
  readonly verifiedCount: number;
  readonly blockedCategories: readonly string[];
  readonly rejectedCategories: readonly string[];
  readonly errors: readonly string[];
}

export const MIN_HERO_TRIANGLES = 2000;

export function validateAssetRegistry(manifest: AssetRegistryManifest): AssetValidationResult {
  const errors: string[] = [];
  const blockedCategories: string[] = [];
  const rejectedCategories: string[] = [];
  let verifiedCount = 0;

  for (const entry of manifest.assets) {
    if (entry.status === 'BLOCKED') {
      blockedCategories.push(entry.category);
      continue;
    }
    if (entry.status === 'REJECTED_LOW_POLY') {
      rejectedCategories.push(entry.category);
      continue;
    }
    verifiedCount++;
    if (!entry.file) {
      errors.push(`VERIFIED asset ${entry.category} is missing file path`);
    }
    if (entry.file?.endsWith('.glb') && entry.triangles < MIN_HERO_TRIANGLES) {
      errors.push(
        `VERIFIED GLB ${entry.category} (${entry.file}) has ${entry.triangles} triangles (< ${MIN_HERO_TRIANGLES})`
      );
    }
    if (!entry.license) {
      errors.push(`VERIFIED asset ${entry.category} is missing license`);
    }
  }

  return {
    ok: errors.length === 0,
    verifiedCount,
    blockedCategories,
    rejectedCategories,
    errors,
  };
}
