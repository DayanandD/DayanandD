import type { ContributionIntensity, ThemeMode } from '../types.ts';

export interface CityThemePalette {
  mode: ThemeMode;
  background: string;
  fogColor: string;
  islandBase: string;
  islandRim: string;
  roadColor: string;
  roadMarking: string;
  waterColor: string;
  emptyPlotColor: string;
  emptyMarkerColor: string;
  treeTrunk: string;
  treeFoliage: string[];
  streetLightPole: string;
  streetLightBulb: string;
  streetLightIntensity: number;
  ambientColor: string;
  ambientIntensity: number;
  sunColor: string;
  sunIntensity: number;
  hemiSky: string;
  hemiGround: string;
  levelColors: Record<ContributionIntensity, string>;
  windowGlow: Record<ContributionIntensity, { color: string; intensity: number }>;
}

export const CITY_THEMES: Record<ThemeMode, CityThemePalette> = {
  day: {
    mode: 'day',
    background: '#f1f5f9',
    fogColor: '#f1f5f9',
    islandBase: '#e2e8f0',
    islandRim: '#94a3b8',
    roadColor: '#475569',
    roadMarking: '#cbd5e1',
    waterColor: '#0ea5e9',
    emptyPlotColor: '#bae6fd',
    emptyMarkerColor: '#ef3340',
    treeTrunk: '#64748b',
    treeFoliage: ['#0ea5e9', '#8b5cf6', '#38bdf8'],
    streetLightPole: '#334155',
    streetLightBulb: '#ef3340',
    streetLightIntensity: 0.4,
    ambientColor: '#ffffff',
    ambientIntensity: 0.95,
    sunColor: '#fff1f2',
    sunIntensity: 1.45,
    hemiSky: '#e0f2fe',
    hemiGround: '#cbd5e1',
    levelColors: {
      0: '#cbd5e1',
      1: '#334155',
      2: '#475569',
      3: '#7f1d1d',
      4: '#ef3340',
    },
    windowGlow: {
      0: { color: '#94a3b8', intensity: 0 },
      1: { color: '#00e5ff', intensity: 0.25 },
      2: { color: '#8b5cf6', intensity: 0.35 },
      3: { color: '#ef3340', intensity: 0.55 },
      4: { color: '#ff4d5a', intensity: 0.75 },
    },
  },
  night: {
    mode: 'night',
    background: '#08090D',
    fogColor: '#08090D',
    islandBase: '#11131A',
    islandRim: '#1E2230',
    roadColor: '#161922',
    roadMarking: '#2E3446',
    waterColor: '#041C2C',
    emptyPlotColor: '#072438',
    emptyMarkerColor: '#00E5FF',
    treeTrunk: '#27272A',
    treeFoliage: ['#1E1B4B', '#312E81', '#083344'],
    streetLightPole: '#27272A',
    streetLightBulb: '#EF3340',
    streetLightIntensity: 1.6,
    ambientColor: '#18181B',
    ambientIntensity: 0.7,
    sunColor: '#8B5CF6',
    sunIntensity: 0.85,
    hemiSky: '#1E1B4B',
    hemiGround: '#08090D',
    levelColors: {
      0: '#18181B',
      1: '#181B26',
      2: '#23192D',
      3: '#3B1219',
      4: '#58111A',
    },
    windowGlow: {
      0: { color: '#11131A', intensity: 0 },
      1: { color: '#00E5FF', intensity: 0.75 },
      2: { color: '#8B5CF6', intensity: 1.05 },
      3: { color: '#EF3340', intensity: 1.45 },
      4: { color: '#FF3B4E', intensity: 1.95 },
    },
  },
};
