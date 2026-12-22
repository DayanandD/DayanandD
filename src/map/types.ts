export interface MapConfig {
  readonly name: string;
  readonly slug: string;
  readonly center: readonly [number, number];
  readonly radiusMeters: number;
  readonly contextRadiusMeters: number;
  readonly attribution?: string;
  readonly license?: string;
  readonly licenseUrl?: string;
}
