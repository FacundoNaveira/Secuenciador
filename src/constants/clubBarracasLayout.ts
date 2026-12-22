export interface VenueDimensions {
  readonly courtLengthZ: number; // 25.0 (eje Z: -12.5 a +12.5)
  readonly courtWidthX: number; // 11.6 (eje X: -5.8 a +5.8)
  readonly hallLengthZ: number; // 30.6 (incluye margen telón -Z y sillas público +Z)
  readonly hallWidthX: number; // 21.2 (incluye perímetro azul + laterales)
  readonly wallHeightY: number; // 8.8
  readonly roofPeakHeightY: number; // 12.0
  readonly curtainZ: number; // -11.3 (cabecera del telón negro)
  readonly curtainWidthX: number; // 13.6
  readonly curtainHeightY: number; // 4.8
  readonly ledScreenWidthX: number; // 4.4
  readonly ledScreenHeightY: number; // 2.7
  readonly rightBalconyY: number; // 3.3 (altura del balcón derecho en voladizo)
  readonly leftTierStepHeight: number; // 0.55 (2 escalones altos en lateral izquierdo)
  readonly operatorTableZ: number; // -9.1 (mesa de control cerca del telón)
}

export interface ClubPalette {
  readonly parquetWood: string;
  readonly perimeterBlue: string;
  readonly deepClubBlue: string;
  readonly clubWhite: string;
  readonly brickUpper: string;
  readonly darkSheetRoof: string;
  readonly courtLineWhite: string;
  readonly courtLineRed: string;
  readonly blackCurtain: string;
  readonly ledPortalGlow: string;
  readonly skylightCyan: string;
}

export interface OverheadFloronLingaSpec {
  readonly id: 'stage-linga' | 'front-linga';
  readonly z: number; // -9.2 (telón) y +10.45 (cerca del aro delantero)
  readonly y: number; // 4.55 y 4.35
  readonly spanWidthX: number; // 20.9 (de pared a pared)
  readonly intensityWeight: number; // 1.42 (telón) y 1.18 (frente)
  readonly fixtureXs: readonly [number, number, number, number, number];
}

export const OVERHEAD_FLORON_LINGAS: readonly [
  OverheadFloronLingaSpec,
  OverheadFloronLingaSpec,
] = [
  {
    id: 'stage-linga',
    z: -9.2,
    y: 4.55,
    spanWidthX: 20.9,
    intensityWeight: 1.42,
    fixtureXs: [-4.4, -2.2, 0, 2.2, 4.4],
  },
  {
    id: 'front-linga',
    z: 10.45,
    y: 4.35,
    spanWidthX: 20.9,
    intensityWeight: 1.18,
    fixtureXs: [-4.4, -2.2, 0, 2.2, 4.4],
  },
];

export const VENUE_DIMENSIONS: VenueDimensions = {
  courtLengthZ: 25.0,
  courtWidthX: 11.6,
  hallLengthZ: 30.6,
  hallWidthX: 21.2,
  wallHeightY: 8.8,
  roofPeakHeightY: 12.0,
  curtainZ: -11.3,
  curtainWidthX: 13.6,
  curtainHeightY: 4.8,
  ledScreenWidthX: 4.4,
  ledScreenHeightY: 2.7,
  rightBalconyY: 3.3,
  leftTierStepHeight: 0.55,
  operatorTableZ: -9.1,
};

export const CLUB_PALETTE: ClubPalette = {
  parquetWood: '#c88b4b',
  perimeterBlue: '#1355b8',
  deepClubBlue: '#0e2f5a',
  clubWhite: '#f1f5f9',
  brickUpper: '#6b4c43',
  darkSheetRoof: '#1e242b',
  courtLineWhite: '#f8fafc',
  courtLineRed: '#dc2626',
  blackCurtain: '#111318',
  ledPortalGlow: '#38bdf8',
  skylightCyan: '#0ea5e9',
};
