import type { ContributionIntensity, ThemeMode } from '../types.ts';

export type TimeOfDay = 'day' | 'golden' | 'dusk' | 'night';

export interface TimeOfDayAtmosphere {
  readonly id: TimeOfDay;
  readonly label: string;
  readonly fogColor: string;
  readonly fogDensity: number;
  readonly sunElevationDeg: number;
  readonly sunAzimuthDeg: number;
  readonly sunColor: string;
  readonly sunIntensity: number;
  readonly ambientColor: string;
  readonly ambientIntensity: number;
  readonly hemiSky: string;
  readonly hemiGround: string;
  readonly hemiIntensity: number;
  readonly exposure: number;
  readonly bloomThreshold: number;
  readonly bloomStrength: number;
  readonly usePhysicalSky: boolean;
  readonly skyTurbidity: number;
  readonly skyRayleigh: number;
}

export const TIME_OF_DAY_PRESETS: Record<TimeOfDay, TimeOfDayAtmosphere> = {
  day: {
    id: 'day',
    label: 'Daylight',
    fogColor: '#87BCE8',
    fogDensity: 0.00012,
    sunElevationDeg: 58,
    sunAzimuthDeg: 145,
    sunColor: '#FFF8EB',
    sunIntensity: 3.4,
    ambientColor: '#DCEEFF',
    ambientIntensity: 0.75,
    hemiSky: '#8AD0FF',
    hemiGround: '#525B68',
    hemiIntensity: 1.05,
    exposure: 1.14,
    bloomThreshold: 1.25,
    bloomStrength: 0.04,
    usePhysicalSky: true,
    skyTurbidity: 1.6,
    skyRayleigh: 0.9,
  },
  golden: {
    id: 'golden',
    label: 'Golden Hour',
    fogColor: '#D99B6C',
    fogDensity: 0.00018,
    sunElevationDeg: 10.5,
    sunAzimuthDeg: 245,
    sunColor: '#FFAA64',
    sunIntensity: 3.0,
    ambientColor: '#917A8E',
    ambientIntensity: 0.62,
    hemiSky: '#FDBA74',
    hemiGround: '#393440',
    hemiIntensity: 0.85,
    exposure: 1.08,
    bloomThreshold: 1.1,
    bloomStrength: 0.08,
    usePhysicalSky: true,
    skyTurbidity: 4.0,
    skyRayleigh: 1.7,
  },
  dusk: {
    id: 'dusk',
    label: 'Dusk',
    fogColor: '#2B3552',
    fogDensity: 0.00044,
    sunElevationDeg: 1.8,
    sunAzimuthDeg: 260,
    sunColor: '#FB7185',
    sunIntensity: 1.15,
    ambientColor: '#3B486B',
    ambientIntensity: 0.65,
    hemiSky: '#6366F1',
    hemiGround: '#181E2B',
    hemiIntensity: 0.85,
    exposure: 1.05,
    bloomThreshold: 0.92,
    bloomStrength: 0.14,
    usePhysicalSky: true,
    skyTurbidity: 8.0,
    skyRayleigh: 2.6,
  },
  night: {
    id: 'night',
    label: 'Night',
    fogColor: '#0B101B',
    fogDensity: 0.00048,
    sunElevationDeg: 42,
    sunAzimuthDeg: 38,
    sunColor: '#CBD5E1',
    sunIntensity: 1.35,
    ambientColor: '#5B6785',
    ambientIntensity: 0.95,
    hemiSky: '#64748B',
    hemiGround: '#1E293B',
    hemiIntensity: 0.95,
    exposure: 1.15,
    bloomThreshold: 0.88,
    bloomStrength: 0.18,
    usePhysicalSky: false,
    skyTurbidity: 2.0,
    skyRayleigh: 1.0,
  },
};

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
