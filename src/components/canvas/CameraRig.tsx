import { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import {
  CAMERA_PRESETS,
  type CameraPresetId,
} from '@/constants/floorBoxesLayout';

export interface CameraRigProps {
  readonly activeCameraPreset: CameraPresetId;
  readonly onManualCameraInteract: () => void;
}

export interface SphericalAngles {
  readonly yaw: number;
  readonly pitch: number;
}

export interface CameraBounds {
  readonly minX: number;
  readonly maxX: number;
  readonly minY: number;
  readonly maxY: number;
  readonly minZ: number;
  readonly maxZ: number;
}

export const VENUE_CAMERA_BOUNDS: CameraBounds = {
  minX: -15.5,
  maxX: 15.5,
  minY: 0.45,
  maxY: 27.5,
  minZ: -19.5,
  maxZ: 23.5,
};

const MIN_PITCH = -1.46;
const MAX_PITCH = 1.46;
const BASE_FLY_SPEED = 8.5;
const SPRINT_FLY_SPEED = 17.5;
const MOUSE_SENSITIVITY = 0.0032;
const WHEEL_DOLLY_STEP = 1.35;

const TARGET_POS = new THREE.Vector3();
const TEMP_FWD = new THREE.Vector3();
const TEMP_RIGHT = new THREE.Vector3();
const TEMP_MOVE = new THREE.Vector3();
const WORLD_UP = new THREE.Vector3(0, 1, 0);

const TRACKED_KEY_CODES = new Set<string>([
  'KeyW',
  'KeyS',
  'KeyA',
  'KeyD',
  'KeyQ',
  'KeyE',
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
  'ShiftLeft',
  'ShiftRight',
]);

function clampPitch(pitch: number): number {
  if (!Number.isFinite(pitch)) {
    return 0;
  }
  return Math.max(MIN_PITCH, Math.min(MAX_PITCH, pitch));
}

function clampAxis(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) {
    return (min + max) * 0.5;
  }
  return Math.max(min, Math.min(max, value));
}

export function computeYawPitchFromLookAt(
  position: readonly [number, number, number],
  target: readonly [number, number, number]
): SphericalAngles {
  const dx = target[0] - position[0];
  const dy = target[1] - position[1];
  const dz = target[2] - position[2];
  const horizDist = Math.hypot(dx, dz);

  const yaw = Math.atan2(-dx, -dz);
  const pitch = clampPitch(Math.atan2(dy, horizDist));

  return { yaw, pitch };
}

export function clampCameraPosition(
  x: number,
  y: number,
  z: number,
  bounds: CameraBounds = VENUE_CAMERA_BOUNDS
): readonly [number, number, number] {
  return [
    clampAxis(x, bounds.minX, bounds.maxX),
    clampAxis(y, bounds.minY, bounds.maxY),
    clampAxis(z, bounds.minZ, bounds.maxZ),
  ];
}

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) {
    return false;
  }
  const tag = target.tagName;
  return (
    tag === 'INPUT' ||
    tag === 'TEXTAREA' ||
    tag === 'SELECT' ||
    target.isContentEditable
  );
}

export function CameraRig({
  activeCameraPreset,
  onManualCameraInteract,
}: CameraRigProps): null {
  const { camera, gl } = useThree();
  const isTransitioningRef = useRef(false);
  const isDraggingRef = useRef(false);
  const lastPointerRef = useRef({ x: 0, y: 0 });
  const pressedKeysRef = useRef<Set<string>>(new Set());

  const initialPreset = CAMERA_PRESETS.front;
  const initialAngles = computeYawPitchFromLookAt(
    initialPreset.position,
    initialPreset.target
  );
  const yawRef = useRef(initialAngles.yaw);
  const pitchRef = useRef(initialAngles.pitch);

  const activePresetRef = useRef<CameraPresetId>(activeCameraPreset);
  activePresetRef.current = activeCameraPreset;

  const onManualInteractRef = useRef(onManualCameraInteract);
  onManualInteractRef.current = onManualCameraInteract;

  useEffect(() => {
    camera.rotation.order = 'YXZ';
    camera.rotation.set(pitchRef.current, yawRef.current, 0, 'YXZ');
  }, [camera]);

  useEffect(() => {
    if (activeCameraPreset !== 'free') {
      isTransitioningRef.current = true;
    } else {
      isTransitioningRef.current = false;
    }
  }, [activeCameraPreset]);

  useEffect(() => {
    const domElement = gl.domElement;

    const notifyManualInteraction = () => {
      if (activePresetRef.current !== 'free') {
        activePresetRef.current = 'free';
        onManualInteractRef.current();
      }
    };

    const handlePointerDown = (e: PointerEvent) => {
      if (e.button !== 0 && e.button !== 2) {
        return;
      }
      isDraggingRef.current = true;
      lastPointerRef.current = { x: e.clientX, y: e.clientY };
      if (typeof domElement.setPointerCapture === 'function') {
        try {
          domElement.setPointerCapture(e.pointerId);
        } catch {
          // Ignore if pointer capture is unavailable in synthetic tests
        }
      }
      isTransitioningRef.current = false;
      notifyManualInteraction();
    };

    const handlePointerMove = (e: PointerEvent) => {
      if (!isDraggingRef.current) {
        return;
      }
      const dx = e.clientX - lastPointerRef.current.x;
      const dy = e.clientY - lastPointerRef.current.y;
      lastPointerRef.current = { x: e.clientX, y: e.clientY };

      yawRef.current -= dx * MOUSE_SENSITIVITY;
      pitchRef.current = clampPitch(pitchRef.current - dy * MOUSE_SENSITIVITY);
      camera.rotation.set(pitchRef.current, yawRef.current, 0, 'YXZ');
    };

    const stopDragging = () => {
      isDraggingRef.current = false;
    };

    const handleContextMenu = (e: MouseEvent) => {
      e.preventDefault();
    };

    const handleWheel = (e: WheelEvent) => {
      e.preventDefault();
      if (e.deltaY === 0) {
        return;
      }
      isTransitioningRef.current = false;
      notifyManualInteraction();

      camera.getWorldDirection(TEMP_FWD);
      const step = -Math.sign(e.deltaY) * WHEEL_DOLLY_STEP;
      const [nx, ny, nz] = clampCameraPosition(
        camera.position.x + TEMP_FWD.x * step,
        camera.position.y + TEMP_FWD.y * step,
        camera.position.z + TEMP_FWD.z * step
      );
      camera.position.set(nx, ny, nz);
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.altKey || e.metaKey || isEditableTarget(e.target)) {
        return;
      }
      if (!TRACKED_KEY_CODES.has(e.code)) {
        return;
      }
      if (e.code.startsWith('Arrow')) {
        e.preventDefault();
      }
      pressedKeysRef.current.add(e.code);
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      pressedKeysRef.current.delete(e.code);
    };

    const handleWindowBlur = () => {
      pressedKeysRef.current.clear();
      isDraggingRef.current = false;
    };

    domElement.addEventListener('pointerdown', handlePointerDown);
    domElement.addEventListener('pointermove', handlePointerMove);
    domElement.addEventListener('pointerup', stopDragging);
    domElement.addEventListener('pointercancel', stopDragging);
    domElement.addEventListener('lostpointercapture', stopDragging);
    domElement.addEventListener('contextmenu', handleContextMenu);
    domElement.addEventListener('wheel', handleWheel, { passive: false });

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    window.addEventListener('blur', handleWindowBlur);

    return () => {
      domElement.removeEventListener('pointerdown', handlePointerDown);
      domElement.removeEventListener('pointermove', handlePointerMove);
      domElement.removeEventListener('pointerup', stopDragging);
      domElement.removeEventListener('pointercancel', stopDragging);
      domElement.removeEventListener('lostpointercapture', stopDragging);
      domElement.removeEventListener('contextmenu', handleContextMenu);
      domElement.removeEventListener('wheel', handleWheel);

      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('blur', handleWindowBlur);
    };
  }, [camera, gl]);

  useFrame((_, rawDelta) => {
    const delta = Math.min(rawDelta, 0.1);
    const keys = pressedKeysRef.current;

    const moveFwd =
      (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0) -
      (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0);
    const moveRight =
      (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) -
      (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0);
    const moveUp = (keys.has('KeyE') ? 1 : 0) - (keys.has('KeyQ') ? 1 : 0);

    if (moveFwd !== 0 || moveRight !== 0 || moveUp !== 0) {
      isTransitioningRef.current = false;
      if (activePresetRef.current !== 'free') {
        activePresetRef.current = 'free';
        onManualInteractRef.current();
      }

      camera.getWorldDirection(TEMP_FWD);
      TEMP_RIGHT.crossVectors(TEMP_FWD, WORLD_UP).normalize();

      TEMP_MOVE.set(0, 0, 0)
        .addScaledVector(TEMP_FWD, moveFwd)
        .addScaledVector(TEMP_RIGHT, moveRight);
      TEMP_MOVE.y += moveUp;

      if (TEMP_MOVE.lengthSq() > 0) {
        TEMP_MOVE.normalize();
        const isSprint = keys.has('ShiftLeft') || keys.has('ShiftRight');
        const speed = isSprint ? SPRINT_FLY_SPEED : BASE_FLY_SPEED;
        const [nx, ny, nz] = clampCameraPosition(
          camera.position.x + TEMP_MOVE.x * speed * delta,
          camera.position.y + TEMP_MOVE.y * speed * delta,
          camera.position.z + TEMP_MOVE.z * speed * delta
        );
        camera.position.set(nx, ny, nz);
      }
      return;
    }

    if (!isTransitioningRef.current || activeCameraPreset === 'free') {
      return;
    }

    const preset = CAMERA_PRESETS[activeCameraPreset];
    if (!preset) {
      return;
    }

    TARGET_POS.set(preset.position[0], preset.position[1], preset.position[2]);
    const targetAngles = computeYawPitchFromLookAt(
      preset.position,
      preset.target
    );

    const lambda = 6.0;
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

    const deltaYaw = Math.atan2(
      Math.sin(targetAngles.yaw - yawRef.current),
      Math.cos(targetAngles.yaw - yawRef.current)
    );
    yawRef.current = THREE.MathUtils.damp(
      yawRef.current,
      yawRef.current + deltaYaw,
      lambda,
      delta
    );
    pitchRef.current = THREE.MathUtils.damp(
      pitchRef.current,
      targetAngles.pitch,
      lambda,
      delta
    );
    camera.rotation.set(pitchRef.current, yawRef.current, 0, 'YXZ');

    if (
      camera.position.distanceTo(TARGET_POS) < 0.03 &&
      Math.abs(deltaYaw) < 0.005 &&
      Math.abs(targetAngles.pitch - pitchRef.current) < 0.005
    ) {
      camera.position.copy(TARGET_POS);
      yawRef.current = targetAngles.yaw;
      pitchRef.current = targetAngles.pitch;
      camera.rotation.set(pitchRef.current, yawRef.current, 0, 'YXZ');
      isTransitioningRef.current = false;
    }
  });

  return null;
}
