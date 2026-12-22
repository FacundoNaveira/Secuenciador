import { useEffect, useMemo, useRef, type JSX } from 'react';
import '@react-three/fiber';
import * as THREE from 'three';
import { CLUB_PALETTE, VENUE_DIMENSIONS } from '@/constants/clubBarracasLayout';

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
  const frontRowsZ = [14.9, 15.65, 16.4];
  for (const z of frontRowsZ) {
    for (let x = -6.2; x <= 6.2; x += 0.72) {
      if (Math.abs(x) < 0.55) {
        continue; // pasillo central
      }
      chairs.push({ x, y: 0.24, z, rotY: Math.PI });
    }
  }

  // Hilera lateral baja derecha fuera de la cancha
  for (let z = -10.5; z <= 10.5; z += 1.4) {
    chairs.push({ x: 8.65, y: 0.24, z, rotY: -Math.PI / 2 });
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
  } = VENUE_DIMENSIONS;

  const halfHallW = hallWidthX / 2;
  const halfHallL = hallLengthZ / 2;
  const halfCourtW = courtWidthX / 2;
  const halfCourtL = courtLengthZ / 2;
  const lineW = 0.06;

  const trussPositionsZ = [-13.5, -8.1, -2.7, 2.7, 8.1, 13.5];
  const rightColumnPositionsZ = [-12, -6, 0, 6, 12];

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

      {/* Líneas Rojas Auxiliares Internas (y = 0.005) */}
      <group position={[0, 0.005, 0]}>
        <mesh position={[0, 0, -9]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[courtWidthX - 2.4, 0.05]} />
          <meshStandardMaterial color={CLUB_PALETTE.courtLineRed} roughness={0.5} />
        </mesh>
        <mesh position={[0, 0, 9]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[courtWidthX - 2.4, 0.05]} />
          <meshStandardMaterial color={CLUB_PALETTE.courtLineRed} roughness={0.5} />
        </mesh>
        <mesh position={[-halfCourtW + 1.2, 0, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[0.05, 18]} />
          <meshStandardMaterial color={CLUB_PALETTE.courtLineRed} roughness={0.5} />
        </mesh>
        <mesh position={[halfCourtW - 1.2, 0, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[0.05, 18]} />
          <meshStandardMaterial color={CLUB_PALETTE.courtLineRed} roughness={0.5} />
        </mesh>
      </group>

      {/* Líneas Blancas de Básquet (y = 0.006) */}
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
        {/* Áreas / llaves */}
        <mesh position={[0, 0, -halfCourtL + 2.9]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[1.75, 1.81, 32]} />
          <meshStandardMaterial color={CLUB_PALETTE.courtLineWhite} roughness={0.45} />
        </mesh>
        <mesh position={[0, 0, halfCourtL - 2.9]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[1.75, 1.81, 32]} />
          <meshStandardMaterial color={CLUB_PALETTE.courtLineWhite} roughness={0.45} />
        </mesh>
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
        position={[0, wallHeightY + 1.15, 0]}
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
        <group key={z} position={[0, wallHeightY + 0.7, z]}>
          <mesh>
            <boxGeometry args={[hallWidthX - 0.4, 0.18, 0.18]} />
            <meshStandardMaterial color="#334155" metalness={0.6} roughness={0.45} />
          </mesh>
          <mesh position={[0, (roofPeakHeightY - wallHeightY) * 0.35, 0]}>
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
        <mesh position={[halfHallW - 1.35, 0.48, -6.5]}>
          <boxGeometry args={[1.1, 0.95, 2.8]} />
          <meshStandardMaterial color={CLUB_PALETTE.perimeterBlue} roughness={0.55} />
        </mesh>
      </group>

      {/* Lateral Izquierdo (-X): Tribuna de 2 Escalones Altos + Franjas Azul/Blanco */}
      <group name="left-tiered-bleachers">
        <mesh position={[-halfHallW + 1.35, leftTierStepHeight / 2, 0]}>
          <boxGeometry args={[2.7, leftTierStepHeight, hallLengthZ - 5]} />
          <meshStandardMaterial color={CLUB_PALETTE.deepClubBlue} roughness={0.75} />
        </mesh>
        <mesh position={[-halfHallW + 0.75, leftTierStepHeight * 1.5, 0]}>
          <boxGeometry args={[1.5, leftTierStepHeight, hallLengthZ - 5]} />
          <meshStandardMaterial color={CLUB_PALETTE.clubWhite} roughness={0.75} />
        </mesh>
        {/* Baranda frontal */}
        <mesh position={[-halfHallW + 2.65, leftTierStepHeight + 0.42, 0]}>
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
    </group>
  );
}
