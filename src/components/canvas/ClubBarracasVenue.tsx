import { useEffect, useMemo, useRef, type JSX } from 'react';
import '@react-three/fiber';
import * as THREE from 'three';
import {
  CLUB_PALETTE,
  OVERHEAD_FLORON_LINGAS,
  VENUE_DIMENSIONS,
} from '@/constants/clubBarracasLayout';

export interface ClubBarracasVenueProps {
  readonly showAmbientWorkLights?: boolean;
  readonly showLedScreenGlow?: boolean;
}

interface ChairTransform {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly rotY: number;
}

function createParquetTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') {
    return null;
  }
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return null;
  }

  ctx.fillStyle = CLUB_PALETTE.parquetWood;
  ctx.fillRect(0, 0, 512, 512);

  const plankCols = 8;
  const plankRows = 16;
  const colW = 512 / plankCols;
  const rowH = 512 / plankRows;

  for (let c = 0; c < plankCols; c += 1) {
    for (let r = 0; r < plankRows; r += 1) {
      const shade = ((c * 7 + r * 13) % 5) - 2;
      const lightness = shade * 4;
      const red = Math.min(255, Math.max(0, 200 + lightness));
      const green = Math.min(255, Math.max(0, 139 + Math.round(lightness * 0.8)));
      const blue = Math.min(255, Math.max(0, 75 + Math.round(lightness * 0.5)));
      ctx.fillStyle = `rgb(${red}, ${green}, ${blue})`;
      ctx.fillRect(c * colW + 1, r * rowH + 1, colW - 2, rowH - 2);
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(6, 11);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function buildFestivalChairTransforms(): readonly ChairTransform[] {
  const chairs: ChairTransform[] = [];
  // 3 filas prolijas en la cabecera del público (+Z), mirando hacia el telón (-Z)
  const frontRowsZ = [13.4, 14.05, 14.7];
  for (const z of frontRowsZ) {
    for (let x = -5.2; x <= 5.2; x += 0.72) {
      if (Math.abs(x) < 0.55) {
        continue; // pasillo central
      }
      chairs.push({ x, y: 0.24, z, rotY: Math.PI });
    }
  }

  // Hilera lateral baja derecha fuera de la cancha
  for (let z = -8.5; z <= 10.5; z += 1.4) {
    chairs.push({ x: 7.15, y: 0.24, z, rotY: -Math.PI / 2 });
  }

  // Hilera lateral baja izquierda contra la tribuna (margen azul de 2.30 m)
  for (let z = -8.5; z <= 10.5; z += 1.4) {
    chairs.push({ x: -7.55, y: 0.24, z, rotY: Math.PI / 2 });
  }

  return chairs;
}

export function ClubBarracasVenue({
  showAmbientWorkLights = false,
  showLedScreenGlow = true,
}: ClubBarracasVenueProps): JSX.Element {
  const chairsRef = useRef<THREE.InstancedMesh>(null);
  const parquetTexture = useMemo(() => createParquetTexture(), []);
  const chairTransforms = useMemo(() => buildFestivalChairTransforms(), []);

  useEffect(() => {
    return () => {
      parquetTexture?.dispose();
    };
  }, [parquetTexture]);

  useEffect(() => {
    const mesh = chairsRef.current;
    if (!mesh) {
      return;
    }
    const dummy = new THREE.Object3D();
    chairTransforms.forEach((chair, index) => {
      dummy.position.set(chair.x, chair.y, chair.z);
      dummy.rotation.set(0, chair.rotY, 0);
      dummy.updateMatrix();
      mesh.setMatrixAt(index, dummy.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
  }, [chairTransforms]);

  const {
    courtLengthZ,
    courtWidthX,
    hallLengthZ,
    hallWidthX,
    wallHeightY,
    roofPeakHeightY,
    curtainZ,
    curtainWidthX,
    curtainHeightY,
    ledScreenWidthX,
    ledScreenHeightY,
    rightBalconyY,
    leftTierStepHeight,
    operatorTableZ,
  } = VENUE_DIMENSIONS;

  const halfHallW = hallWidthX / 2;
  const halfHallL = hallLengthZ / 2;
  const halfCourtW = courtWidthX / 2;
  const halfCourtL = courtLengthZ / 2;
  const lineW = 0.06;

  const trussPositionsZ = [-12.5, -7.5, -2.5, 2.5, 7.5, 12.5];
  const rightColumnPositionsZ = [-11.5, -5.75, 0, 5.75, 11.5];

  // Constantes de cancha de club adaptadas (aro en ±10.925, triple adaptado a ±5.80 con pasillo de esquina de 0.50 m)
  const hoopCenterZ = halfCourtL - 1.575; // 10.925
  const threePointStraightX = 5.3;
  const threePointRadius = 5.45;
  const threePointAlpha = Math.acos(threePointStraightX / threePointRadius);
  const threePointTangentDeltaZ = Math.sqrt(
    threePointRadius * threePointRadius - threePointStraightX * threePointStraightX
  );
  const threePointStraightLen = 1.575 + threePointTangentDeltaZ;
  const threePointArcLength = Math.PI - 2 * threePointAlpha;

  return (
    <group name="club-fortin-barracas-venue">
      {/* Iluminación de sala controlada (penumbra de festival por defecto) */}
      <ambientLight
        intensity={showAmbientWorkLights ? 0.55 : 0.14}
        color="#cbd5e1"
      />
      <hemisphereLight
        intensity={showAmbientWorkLights ? 0.42 : 0.12}
        color="#93c5fd"
        groundColor="#1e1b18"
      />

      {/* Perímetro Azul Francia exterior (y = -0.01) */}
      <mesh position={[0, -0.01, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[hallWidthX, hallLengthZ]} />
        <meshStandardMaterial
          color={CLUB_PALETTE.perimeterBlue}
          roughness={0.35}
          metalness={0.05}
        />
      </mesh>

      {/* Cancha Parquet Barnizado Brillante (y = 0) */}
      <mesh position={[0, 0, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[courtWidthX, courtLengthZ]} />
        <meshStandardMaterial
          color={parquetTexture ? '#ffffff' : CLUB_PALETTE.parquetWood}
          map={parquetTexture ?? undefined}
          roughness={0.22}
          metalness={0.05}
        />
      </mesh>

      {/* Líneas Rojas Auxiliares Internas (9.0 m x 18.0 m, y = 0.005) */}
      <group position={[0, 0.005, 0]}>
        <mesh position={[0, 0, -9]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[9.0, 0.05]} />
          <meshStandardMaterial color={CLUB_PALETTE.courtLineRed} roughness={0.5} />
        </mesh>
        <mesh position={[0, 0, 9]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[9.0, 0.05]} />
          <meshStandardMaterial color={CLUB_PALETTE.courtLineRed} roughness={0.5} />
        </mesh>
        <mesh position={[-4.5, 0, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[0.05, 18]} />
          <meshStandardMaterial color={CLUB_PALETTE.courtLineRed} roughness={0.5} />
        </mesh>
        <mesh position={[4.5, 0, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[0.05, 18]} />
          <meshStandardMaterial color={CLUB_PALETTE.courtLineRed} roughness={0.5} />
        </mesh>
      </group>

      {/* Líneas Blancas Reglamentarias FIBA (y = 0.006) */}
      <group position={[0, 0.006, 0]}>
        {/* Bordes laterales */}
        <mesh position={[-halfCourtW, 0, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[lineW, courtLengthZ]} />
          <meshStandardMaterial color={CLUB_PALETTE.courtLineWhite} roughness={0.45} />
        </mesh>
        <mesh position={[halfCourtW, 0, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[lineW, courtLengthZ]} />
          <meshStandardMaterial color={CLUB_PALETTE.courtLineWhite} roughness={0.45} />
        </mesh>
        {/* Cabeceras y media cancha */}
        <mesh position={[0, 0, -halfCourtL]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[courtWidthX + lineW, lineW]} />
          <meshStandardMaterial color={CLUB_PALETTE.courtLineWhite} roughness={0.45} />
        </mesh>
        <mesh position={[0, 0, halfCourtL]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[courtWidthX + lineW, lineW]} />
          <meshStandardMaterial color={CLUB_PALETTE.courtLineWhite} roughness={0.45} />
        </mesh>
        <mesh position={[0, 0, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[courtWidthX, lineW]} />
          <meshStandardMaterial color={CLUB_PALETTE.courtLineWhite} roughness={0.45} />
        </mesh>
        {/* Círculo central */}
        <mesh position={[0, 0, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[1.75, 1.82, 48]} />
          <meshStandardMaterial color={CLUB_PALETTE.courtLineWhite} roughness={0.45} />
        </mesh>

        {/* Ambas cabeceras FIBA (-1 = fondo, +1 = frente) */}
        {([-1, 1] as const).map((endSign) => {
          const freeThrowZ = endSign * (halfCourtL - 5.8);
          const keyCenterZ = endSign * (halfCourtL - 2.9);
          const straightCenterZ = endSign * (halfCourtL - threePointStraightLen / 2);
          const arcCenterZ = endSign * hoopCenterZ;
          const freeThrowThetaStart = endSign === 1 ? 0 : Math.PI;
          const threePointThetaStart =
            endSign === 1 ? threePointAlpha : Math.PI + threePointAlpha;

          return (
            <group key={endSign}>
              {/* Llave rectangular 4.90m x 5.80m */}
              <mesh position={[-2.45, 0, keyCenterZ]} rotation={[-Math.PI / 2, 0, 0]}>
                <planeGeometry args={[lineW, 5.8]} />
                <meshStandardMaterial color={CLUB_PALETTE.courtLineWhite} roughness={0.45} />
              </mesh>
              <mesh position={[2.45, 0, keyCenterZ]} rotation={[-Math.PI / 2, 0, 0]}>
                <planeGeometry args={[lineW, 5.8]} />
                <meshStandardMaterial color={CLUB_PALETTE.courtLineWhite} roughness={0.45} />
              </mesh>
              <mesh position={[0, 0, freeThrowZ]} rotation={[-Math.PI / 2, 0, 0]}>
                <planeGeometry args={[4.9 + lineW, lineW]} />
                <meshStandardMaterial color={CLUB_PALETTE.courtLineWhite} roughness={0.45} />
              </mesh>
              {/* Semicírculo exterior de tiro libre */}
              <mesh position={[0, 0, freeThrowZ]} rotation={[-Math.PI / 2, 0, 0]}>
                <ringGeometry args={[1.74, 1.8, 36, 1, freeThrowThetaStart, Math.PI]} />
                <meshStandardMaterial color={CLUB_PALETTE.courtLineWhite} roughness={0.45} />
              </mesh>
              {/* Líneas rectas laterales de triple (6.60 m) */}
              <mesh
                position={[-threePointStraightX, 0, straightCenterZ]}
                rotation={[-Math.PI / 2, 0, 0]}
              >
                <planeGeometry args={[lineW, threePointStraightLen]} />
                <meshStandardMaterial color={CLUB_PALETTE.courtLineWhite} roughness={0.45} />
              </mesh>
              <mesh
                position={[threePointStraightX, 0, straightCenterZ]}
                rotation={[-Math.PI / 2, 0, 0]}
              >
                <planeGeometry args={[lineW, threePointStraightLen]} />
                <meshStandardMaterial color={CLUB_PALETTE.courtLineWhite} roughness={0.45} />
              </mesh>
              {/* Arco circular de triple FIBA (6.75 m) */}
              <mesh position={[0, 0, arcCenterZ]} rotation={[-Math.PI / 2, 0, 0]}>
                <ringGeometry
                  args={[
                    threePointRadius - lineW,
                    threePointRadius,
                    48,
                    1,
                    threePointThetaStart,
                    threePointArcLength,
                  ]}
                />
                <meshStandardMaterial color={CLUB_PALETTE.courtLineWhite} roughness={0.45} />
              </mesh>
            </group>
          );
        })}
      </group>

      {/* Paredes del Galpón (Zócalo Azul Oscuro + Franja Blanca + Ladrillo Superior) */}
      {/* Pared Izquierda (-X) */}
      <group position={[-halfHallW, 0, 0]}>
        <mesh position={[0, 0.9, 0]}>
          <boxGeometry args={[0.3, 1.8, hallLengthZ]} />
          <meshStandardMaterial color={CLUB_PALETTE.deepClubBlue} roughness={0.8} />
        </mesh>
        <mesh position={[0, 2.7, 0]}>
          <boxGeometry args={[0.3, 1.8, hallLengthZ]} />
          <meshStandardMaterial color={CLUB_PALETTE.clubWhite} roughness={0.8} />
        </mesh>
        <mesh position={[0, 5.4, 0]}>
          <boxGeometry args={[0.3, 3.6, hallLengthZ]} />
          <meshStandardMaterial color={CLUB_PALETTE.brickUpper} roughness={0.9} />
        </mesh>
      </group>

      {/* Pared Derecha (+X) */}
      <group position={[halfHallW, 0, 0]}>
        <mesh position={[0, 0.9, 0]}>
          <boxGeometry args={[0.3, 1.8, hallLengthZ]} />
          <meshStandardMaterial color={CLUB_PALETTE.deepClubBlue} roughness={0.8} />
        </mesh>
        <mesh position={[0, 2.7, 0]}>
          <boxGeometry args={[0.3, 1.8, hallLengthZ]} />
          <meshStandardMaterial color={CLUB_PALETTE.clubWhite} roughness={0.8} />
        </mesh>
        <mesh position={[0, 5.4, 0]}>
          <boxGeometry args={[0.3, 3.6, hallLengthZ]} />
          <meshStandardMaterial color={CLUB_PALETTE.brickUpper} roughness={0.9} />
        </mesh>
      </group>

      {/* Pared Cabecera Fondo (-Z) y Cabecera Público (+Z) */}
      {[-halfHallL, halfHallL].map((zPos) => (
        <group key={zPos} position={[0, 0, zPos]}>
          <mesh position={[0, 1.8, 0]}>
            <boxGeometry args={[hallWidthX, 3.6, 0.3]} />
            <meshStandardMaterial color={CLUB_PALETTE.deepClubBlue} roughness={0.85} />
          </mesh>
          <mesh position={[0, 5.4, 0]}>
            <boxGeometry args={[hallWidthX, 3.6, 0.3]} />
            <meshStandardMaterial color={CLUB_PALETTE.brickUpper} roughness={0.9} />
          </mesh>
          {/* Chapas translúcidas celestes tenues en el tímpano */}
          <mesh position={[0, 7.6, 0]}>
            <boxGeometry args={[hallWidthX * 0.72, 1.1, 0.15]} />
            <meshStandardMaterial
              color={CLUB_PALETTE.skylightCyan}
              emissive={CLUB_PALETTE.skylightCyan}
              emissiveIntensity={0.08}
              roughness={0.4}
            />
          </mesh>
        </group>
      ))}

      {/* Techo Parabólico de Chapa Oscura + 6 Cabreadas Metálicas */}
      <mesh
        position={[0, wallHeightY + 2.4, 0]}
        rotation={[0, 0, 0]}
      >
        <boxGeometry args={[hallWidthX + 0.6, 0.25, hallLengthZ + 0.6]} />
        <meshStandardMaterial
          color={CLUB_PALETTE.darkSheetRoof}
          roughness={0.75}
          metalness={0.35}
        />
      </mesh>
      {trussPositionsZ.map((z) => (
        <group key={z} position={[0, wallHeightY + 1.4, z]}>
          <mesh>
            <boxGeometry args={[hallWidthX - 0.4, 0.18, 0.18]} />
            <meshStandardMaterial color="#334155" metalness={0.6} roughness={0.45} />
          </mesh>
          <mesh position={[0, (roofPeakHeightY - wallHeightY) * 0.25, 0]}>
            <boxGeometry args={[hallWidthX * 0.55, 0.14, 0.14]} />
            <meshStandardMaterial color="#475569" metalness={0.6} roughness={0.45} />
          </mesh>
        </group>
      ))}

      {/* Lateral Derecho (+X, Lado Operador): Balcón Alto Blanco en Voladizo + Columnas + Mesa de Control */}
      <group name="right-operator-balcony">
        {/* Bandeja en voladizo */}
        <mesh position={[halfHallW - 1.15, rightBalconyY, 0]}>
          <boxGeometry args={[2.3, 0.24, hallLengthZ - 4]} />
          <meshStandardMaterial color={CLUB_PALETTE.clubWhite} roughness={0.65} />
        </mesh>
        {/* Baranda metálica superior */}
        <mesh position={[halfHallW - 2.25, rightBalconyY + 0.55, 0]}>
          <boxGeometry args={[0.06, 0.9, hallLengthZ - 4]} />
          <meshStandardMaterial color="#94a3b8" metalness={0.5} roughness={0.4} />
        </mesh>
        {/* Columnas azul oscuro inferiores */}
        {rightColumnPositionsZ.map((z) => (
          <mesh key={z} position={[halfHallW - 2.1, rightBalconyY / 2, z]}>
            <boxGeometry args={[0.26, rightBalconyY, 0.26]} />
            <meshStandardMaterial color={CLUB_PALETTE.deepClubBlue} roughness={0.7} />
          </mesh>
        ))}
        {/* Mesa / banco azul central del operador en planta baja hacia -Z */}
        <mesh position={[halfHallW - 1.35, 0.48, operatorTableZ]}>
          <boxGeometry args={[1.1, 0.95, 2.8]} />
          <meshStandardMaterial color={CLUB_PALETTE.perimeterBlue} roughness={0.55} />
        </mesh>
      </group>

      {/* Lateral Izquierdo (-X): Tribuna de 2 Escalones Altos (baranda en X = -9.80, pasillo 2.30 m) */}
      <group name="left-tiered-bleachers">
        <mesh position={[-halfHallW + 1.25, leftTierStepHeight / 2, 0]}>
          <boxGeometry args={[2.5, leftTierStepHeight, hallLengthZ - 5]} />
          <meshStandardMaterial color={CLUB_PALETTE.deepClubBlue} roughness={0.75} />
        </mesh>
        <mesh position={[-halfHallW + 0.675, leftTierStepHeight * 1.5, 0]}>
          <boxGeometry args={[1.35, leftTierStepHeight, hallLengthZ - 5]} />
          <meshStandardMaterial color={CLUB_PALETTE.clubWhite} roughness={0.75} />
        </mesh>
        {/* Baranda frontal en X = -9.80 */}
        <mesh position={[-halfHallW + 2.5, leftTierStepHeight + 0.42, 0]}>
          <boxGeometry args={[0.06, 0.85, hallLengthZ - 5]} />
          <meshStandardMaterial color="#94a3b8" metalness={0.5} roughness={0.4} />
        </mesh>
        {/* Franjas horizontales azules y blancas en muro detrás */}
        <mesh position={[-halfHallW + 0.18, 2.2, 0]}>
          <boxGeometry args={[0.06, 0.45, hallLengthZ - 5]} />
          <meshStandardMaterial color={CLUB_PALETTE.perimeterBlue} roughness={0.7} />
        </mesh>
        <mesh position={[-halfHallW + 0.18, 2.7, 0]}>
          <boxGeometry args={[0.06, 0.45, hallLengthZ - 5]} />
          <meshStandardMaterial color={CLUB_PALETTE.clubWhite} roughness={0.7} />
        </mesh>
      </group>

      {/* Sillas Plásticas de Festival (1 solo Draw Call con InstancedMesh) */}
      <instancedMesh
        ref={chairsRef}
        args={[undefined, undefined, chairTransforms.length]}
      >
        <boxGeometry args={[0.46, 0.48, 0.46]} />
        <meshStandardMaterial color="#1e293b" roughness={0.6} />
      </instancedMesh>

      {/* Telón Negro del Fondo (-Z) + Tablero Electrónico + Pantalla LED + Neón Patín + Drapeado */}
      <group name="stage-curtain-backdrop" position={[0, 0, curtainZ]}>
        {/* Tablero electrónico superior */}
        <mesh position={[0, curtainHeightY + 0.9, -0.25]}>
          <boxGeometry args={[4.4, 1.3, 0.28]} />
          <meshStandardMaterial color="#090d16" roughness={0.5} />
        </mesh>
        {/* Paño negro mate */}
        <mesh position={[0, curtainHeightY / 2, 0]}>
          <boxGeometry args={[curtainWidthX, curtainHeightY, 0.14]} />
          <meshStandardMaterial color={CLUB_PALETTE.blackCurtain} roughness={0.92} />
        </mesh>
        {/* Pantalla LED central luminosa */}
        <mesh position={[0, ledScreenHeightY / 2 + 0.25, 0.09]}>
          <planeGeometry args={[ledScreenWidthX, ledScreenHeightY]} />
          <meshStandardMaterial
            color={showLedScreenGlow ? '#0c4a6e' : '#090d16'}
            emissive={showLedScreenGlow ? CLUB_PALETTE.ledPortalGlow : '#000000'}
            emissiveIntensity={showLedScreenGlow ? 0.65 : 0}
            roughness={0.3}
          />
        </mesh>
        {/* Silueta neón blanca de patín con estrellas a la izquierda */}
        <group position={[-5.2, 2.55, 0.1]}>
          <mesh>
            <boxGeometry args={[1.1, 0.16, 0.04]} />
            <meshStandardMaterial
              color="#f8fafc"
              emissive="#f8fafc"
              emissiveIntensity={0.85}
            />
          </mesh>
          <mesh position={[-0.2, 0.45, 0]} rotation={[0, 0, -0.15]}>
            <boxGeometry args={[0.55, 0.75, 0.04]} />
            <meshStandardMaterial
              color="#f8fafc"
              emissive="#f8fafc"
              emissiveIntensity={0.85}
            />
          </mesh>
          <mesh position={[-0.38, -0.2, 0]}>
            <cylinderGeometry args={[0.14, 0.14, 0.06, 16]} />
            <meshStandardMaterial
              color="#f8fafc"
              emissive="#f8fafc"
              emissiveIntensity={0.85}
            />
          </mesh>
          <mesh position={[0.38, -0.2, 0]}>
            <cylinderGeometry args={[0.14, 0.14, 0.06, 16]} />
            <meshStandardMaterial
              color="#f8fafc"
              emissive="#f8fafc"
              emissiveIntensity={0.85}
            />
          </mesh>
        </group>
        {/* Drapeado decorativo azul y blanco a la derecha */}
        <mesh position={[5.1, 2.4, 0.09]} rotation={[0, 0, -0.22]}>
          <boxGeometry args={[2.9, 0.55, 0.05]} />
          <meshStandardMaterial color={CLUB_PALETTE.perimeterBlue} roughness={0.75} />
        </mesh>
        <mesh position={[5.3, 1.85, 0.1]} rotation={[0, 0, -0.18]}>
          <boxGeometry args={[2.7, 0.42, 0.05]} />
          <meshStandardMaterial color={CLUB_PALETTE.clubWhite} roughness={0.75} />
        </mesh>
      </group>

      {/* Aro Delantero Visible (+Z) — El aro trasero queda oculto detrás del telón en Z = -11.3 */}
      <group name="front-basketball-hoop">
        {/* Base / columna exterior jirafa en Z = +13.35 con acolchado azul */}
        <mesh position={[0, 0.15, 13.6]}>
          <boxGeometry args={[1.1, 0.3, 1.4]} />
          <meshStandardMaterial color={CLUB_PALETTE.deepClubBlue} roughness={0.75} />
        </mesh>
        <mesh position={[0, 1.85, 13.35]}>
          <boxGeometry args={[0.36, 3.4, 0.36]} />
          <meshStandardMaterial color={CLUB_PALETTE.perimeterBlue} roughness={0.65} />
        </mesh>
        {/* Brazo superior hacia el tablero en Z = +11.30 */}
        <mesh position={[0, 3.45, 12.35]}>
          <boxGeometry args={[0.18, 0.18, 2.1]} />
          <meshStandardMaterial color="#334155" metalness={0.6} roughness={0.4} />
        </mesh>
        {/* Tablero rectangular (1.80 m x 1.05 m) */}
        <mesh position={[0, 3.35, 11.3]}>
          <boxGeometry args={[1.8, 1.05, 0.06]} />
          <meshStandardMaterial color="#e2e8f0" roughness={0.3} />
        </mesh>
        <mesh position={[0, 3.22, 11.26]}>
          <boxGeometry args={[0.59, 0.45, 0.02]} />
          <meshStandardMaterial color="#f8fafc" roughness={0.4} />
        </mesh>
        {/* Aro naranja en Z = +10.925, Y = 3.05 */}
        <mesh position={[0, 3.05, hoopCenterZ]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.23, 0.022, 12, 24]} />
          <meshStandardMaterial color="#ea580c" roughness={0.4} metalness={0.3} />
        </mesh>
        {/* Red blanca */}
        <mesh position={[0, 2.84, hoopCenterZ]}>
          <cylinderGeometry args={[0.22, 0.14, 0.42, 14, 1, true]} />
          <meshStandardMaterial
            color="#f8fafc"
            roughness={0.8}
            side={THREE.DoubleSide}
            transparent
            opacity={0.82}
          />
        </mesh>
      </group>

      {/* 2 Lingas Aéreas de 5 Florones c/u (Z = -9.8 y Z = +10.2, Y = 5.5) */}
      {OVERHEAD_FLORON_LINGAS.map((linga) => (
        <group key={linga.id} name={linga.id} position={[0, linga.y, linga.z]}>
          {/* Cable / barra tensora */}
          <mesh>
            <boxGeometry args={[linga.spanWidthX, 0.04, 0.04]} />
            <meshStandardMaterial color="#1e293b" metalness={0.6} roughness={0.4} />
          </mesh>
          {/* 5 florones distribuidos */}
          {linga.fixtureXs.map((fx) => (
            <group key={fx} position={[fx, -0.1, 0]}>
              <mesh>
                <cylinderGeometry args={[0.14, 0.18, 0.16, 12]} />
                <meshStandardMaterial color="#0f172a" roughness={0.7} />
              </mesh>
              <mesh position={[0, -0.1, 0]}>
                <sphereGeometry args={[0.075, 10, 10]} />
                <meshStandardMaterial
                  color="#fef3c7"
                  emissive="#fbbf24"
                  emissiveIntensity={0.45}
                  roughness={0.25}
                />
              </mesh>
            </group>
          ))}
        </group>
      ))}
    </group>
  );
}
