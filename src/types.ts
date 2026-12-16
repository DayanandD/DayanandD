export type ContributionIntensity = 0 | 1 | 2 | 3 | 4;

export type ThemeMode = 'day' | 'night';

export type HeaderStyle = 'pixel' | 'professional';

export type BuildingStyle = 'tower' | 'spire' | 'terraced' | 'courtyard';

export interface ContributionDay {
  readonly date: string;
  readonly count: number;
  readonly level: ContributionIntensity;
  readonly weekday: number; // 0 = Sunday .. 6 = Saturday
  readonly weekIndex: number; // 0 .. totalWeeks - 1
}

export interface ContributionCalendarData {
  readonly username: string;
  readonly actualContributionCount: number;
  readonly currentStreak: number;
  readonly longestStreak: number;
  readonly activeDays: number;
  readonly emptyContributionDaysCount: number;
  readonly maxDailyCount: number;
  readonly totalWeeks: number;
  readonly lastContributionDate: string;
  readonly source: 'github-graphql' | 'sample-data';
  readonly days: readonly ContributionDay[];
}

export interface RepoLanguageStat {
  readonly name: string;
  readonly count: number;
  readonly percentage: number;
  readonly color: string;
}

export interface RepoTelemetrySummary {
  readonly username: string;
  readonly publicRepoCount: number;
  readonly languages: readonly RepoLanguageStat[];
  readonly source: 'github-rest' | 'cached';
}

export interface CityPlotModel {
  readonly day: ContributionDay;
  readonly district: 0 | 1 | 2 | 3;
  readonly worldX: number;
  readonly worldZ: number;
  readonly buildingHeight: number;
  readonly style: BuildingStyle | null;
  readonly isEmpty: boolean;
  readonly isoDepth: number;
}

export interface CityBridgeModel {
  readonly id: string;
  readonly x: number;
  readonly z: number;
  readonly orientation: 'x' | 'z';
  readonly length: number;
  readonly width: number;
}

export interface CityRoadLoop {
  readonly points: readonly { readonly x: number; readonly z: number }[];
}

export interface CitySceneModel {
  readonly sourceData: ContributionCalendarData;
  readonly totalWeeks: number;
  readonly plots: readonly CityPlotModel[];
  readonly emptyContributionDays: readonly CityPlotModel[];
  readonly weeklyTotals: readonly number[];
  readonly bridges: readonly CityBridgeModel[];
  readonly pursuitLoop: CityRoadLoop;
  readonly helicopterLoop: CityRoadLoop;
  readonly bounds: {
    readonly minX: number;
    readonly maxX: number;
    readonly minZ: number;
    readonly maxZ: number;
    readonly cityWidth: number;
    readonly cityDepth: number;
  };
}
