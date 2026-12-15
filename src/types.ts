export type ContributionIntensity = 0 | 1 | 2 | 3 | 4;

export type ThemeMode = 'day' | 'night';

export type BuildingStyle = 'tower' | 'spire' | 'terraced' | 'courtyard';

export interface ContributionDay {
  readonly date: string;
  readonly count: number;
  readonly level: ContributionIntensity;
  readonly weekday: number; // 0 = Sunday .. 6 = Saturday
  readonly weekIndex: number; // 0 .. totalWeeks - 1 (supports 52 or 53+ weeks)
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

export interface CityPlotModel {
  readonly day: ContributionDay;
  readonly worldX: number;
  readonly worldZ: number;
  readonly buildingHeight: number;
  readonly style: BuildingStyle | null;
  readonly isEmpty: boolean;
  readonly isoDepth: number;
}

export interface CitySceneModel {
  readonly sourceData: ContributionCalendarData;
  readonly totalWeeks: number;
  readonly plots: readonly CityPlotModel[];
  readonly emptyContributionDays: readonly CityPlotModel[];
  readonly fishRoute: readonly CityPlotModel[];
  readonly weeklyTotals: readonly number[];
  readonly bounds: {
    readonly minX: number;
    readonly maxX: number;
    readonly cityWidth: number;
    readonly cityDepth: number;
  };
}
