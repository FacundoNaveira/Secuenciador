export interface VenueDimensions {
  readonly courtLengthZ: number; // 28 (eje Z: -14 a +14)
  readonly courtWidthX: number; // 15 (eje X: -7.5 a +7.5)
  readonly hallLengthZ: number; // 34 (incluye margen telón -Z y sillas público +Z)
  readonly hallWidthX: number; // 21 (incluye perímetro azul + laterales)
  readonly wallHeightY: number; // 7.2
  readonly roofPeakHeightY: number; // 9.4
  readonly curtainZ: number; // -14.2 (cabecera del telón negro)
  readonly curtainWidthX: number; // 16.5
  readonly curtainHeightY: number; // 4.6
  readonly ledScreenWidthX: number; // 4.8
  readonly ledScreenHeightY: number; // 2.8
  readonly rightBalconyY: number; // 3.1 (altura del balcón derecho en voladizo)
  readonly leftTierStepHeight: number; // 0.55 (2 escalones altos en lateral izquierdo)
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
  readonly z: number; // -9.8 y +10.2
  readonly y: number; // 5.5
  readonly spanWidthX: number; // 17.6
  readonly fixtureXs: readonly [number, number, number, number, number];
}

export const OVERHEAD_FLORON_LINGAS: readonly [
  OverheadFloronLingaSpec,
  OverheadFloronLingaSpec,
] = [
  {
    id: 'stage-linga',
    z: -9.8,
    y: 5.5,
    spanWidthX: 17.6,
    fixtureXs: [-5.6, -2.8, 0, 2.8, 5.6],
  },
  {
    id: 'front-linga',
    z: 10.2,
    y: 5.5,
    spanWidthX: 17.6,
    fixtureXs: [-5.6, -2.8, 0, 2.8, 5.6],
  },
];

export const VENUE_DIMENSIONS: VenueDimensions = {
  courtLengthZ: 28,
  courtWidthX: 15,
  hallLengthZ: 34,
  hallWidthX: 24.6,
  wallHeightY: 7.2,
  roofPeakHeightY: 9.4,
  curtainZ: -12.6,
  curtainWidthX: 16.5,
  curtainHeightY: 4.6,
  ledScreenWidthX: 4.8,
  ledScreenHeightY: 2.8,
  rightBalconyY: 3.1,
  leftTierStepHeight: 0.55,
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
