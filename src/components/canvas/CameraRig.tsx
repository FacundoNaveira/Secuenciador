import { type ComponentRef, useEffect, useRef, type JSX } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import {
  CAMERA_PRESETS,
  type CameraPresetId,
} from '@/constants/floorBoxesLayout';

export interface CameraRigProps {
  readonly activeCameraPreset: CameraPresetId;
  readonly onManualCameraInteract: () => void;
}

const TARGET_POS = new THREE.Vector3();
const TARGET_LOOK = new THREE.Vector3();

export function CameraRig({
  activeCameraPreset,
  onManualCameraInteract,
}: CameraRigProps): JSX.Element {
  const controlsRef = useRef<ComponentRef<typeof OrbitControls>>(null);
  const isTransitioningRef = useRef(false);
  const { camera } = useThree();

  useEffect(() => {
    if (activeCameraPreset !== 'free') {
      isTransitioningRef.current = true;
    } else {
      isTransitioningRef.current = false;
    }
  }, [activeCameraPreset]);

  useFrame((_, delta) => {
    if (!isTransitioningRef.current || activeCameraPreset === 'free') {
      return;
    }

    const preset = CAMERA_PRESETS[activeCameraPreset];
    const controls = controlsRef.current;
    if (!preset || !controls) {
      return;
    }

    TARGET_POS.set(preset.position[0], preset.position[1], preset.position[2]);
    TARGET_LOOK.set(preset.target[0], preset.target[1], preset.target[2]);

    const lambda = 5.5;
    camera.position.x = THREE.MathUtils.damp(
      camera.position.x,
      TARGET_POS.x,
      lambda,
      delta
    );
    camera.position.y = THREE.MathUtils.damp(
      camera.position.y,
      TARGET_POS.y,
      lambda,
      delta
    );
    camera.position.z = THREE.MathUtils.damp(
      camera.position.z,
      TARGET_POS.z,
      lambda,
      delta
    );

    controls.target.x = THREE.MathUtils.damp(
      controls.target.x,
      TARGET_LOOK.x,
      lambda,
      delta
    );
    controls.target.y = THREE.MathUtils.damp(
      controls.target.y,
      TARGET_LOOK.y,
      lambda,
      delta
    );
    controls.target.z = THREE.MathUtils.damp(
      controls.target.z,
      TARGET_LOOK.z,
      lambda,
      delta
    );
    controls.update();

    if (
      camera.position.distanceTo(TARGET_POS) < 0.05 &&
      controls.target.distanceTo(TARGET_LOOK) < 0.05
    ) {
      isTransitioningRef.current = false;
    }
  });

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enableDamping
      dampingFactor={0.08}
      maxPolarAngle={Math.PI * 0.485}
      minDistance={3}
      maxDistance={34}
      onStart={() => {
        isTransitioningRef.current = false;
        onManualCameraInteract();
      }}
    />
  );
}
