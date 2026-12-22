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
    background: '#DCE8F5',
    fogColor: '#DCE8F5',
    islandBase: '#CBD5E1',
    islandRim: '#94A3B8',
    roadColor: '#475569',
    roadMarking: '#F8FAFC',
    waterColor: '#0EA5E9',
    emptyPlotColor: '#BAE6FD',
    emptyMarkerColor: '#0284C7',
    treeTrunk: '#6B4423',
    treeFoliage: ['#16A34A', '#15803D', '#22C55E'],
    streetLightPole: '#334155',
    streetLightBulb: '#EF3340',
    streetLightIntensity: 0.4,
    ambientColor: '#FFFFFF',
    ambientIntensity: 1.15,
    sunColor: '#FFFBEB',
    sunIntensity: 1.55,
    hemiSky: '#E0F2FE',
    hemiGround: '#94A3B8',
    levelColors: {
      0: '#CBD5E1',
      1: '#475569',
      2: '#5B21B6',
      3: '#B91C1C',
      4: '#EF3340',
    },
    windowGlow: {
      0: { color: '#94A3B8', intensity: 0 },
      1: { color: '#00E5FF', intensity: 0.35 },
      2: { color: '#8B5CF6', intensity: 0.45 },
      3: { color: '#EF3340', intensity: 0.65 },
      4: { color: '#FDE047', intensity: 0.85 },
    },
  },
  night: {
    mode: 'night',
    background: '#0B101B',
    fogColor: '#0B101B',
    islandBase: '#283040',
    islandRim: '#3B465C',
    roadColor: '#1E232E',
    roadMarking: '#CBD5E1',
    waterColor: '#092236',
    emptyPlotColor: '#232B3A',
    emptyMarkerColor: '#38BDF8',
    treeTrunk: '#4E3629',
    treeFoliage: ['#1E4620', '#235327', '#1B4332'],
    streetLightPole: '#475569',
    streetLightBulb: '#FDE68A',
    streetLightIntensity: 1.6,
    ambientColor: '#5B6785',
    ambientIntensity: 1.3,
    sunColor: '#CBD5E1',
    sunIntensity: 1.35,
    hemiSky: '#64748B',
    hemiGround: '#1E293B',
    levelColors: {
      0: '#272D3D',
      1: '#2A344D',
      2: '#3B2D66',
      3: '#6B1D29',
      4: '#991B2B',
    },
    windowGlow: {
      0: { color: '#1E2433', intensity: 0 },
      1: { color: '#00E5FF', intensity: 0.95 },
      2: { color: '#8B5CF6', intensity: 1.25 },
      3: { color: '#EF3340', intensity: 1.65 },
      4: { color: '#FF4D5A', intensity: 2.15 },
    },
  },
};
