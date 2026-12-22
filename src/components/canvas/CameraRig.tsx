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
  minX: -9.9,
  maxX: 9.9,
  minY: 0.5,
  maxY: 10.9,
  minZ: -14.6,
  maxZ: 14.6,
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

export function wrapCursorCoordinate(value: number, span: number): number {
  if (!Number.isFinite(value) || !Number.isFinite(span) || span <= 0) {
    return 0;
  }
  return ((value % span) + span) % span;
}

export function sanitizeMouseDelta(
  dx: number,
  dy: number,
  maxAbsDelta = 85
): readonly [number, number] {
  if (
    !Number.isFinite(dx) ||
    !Number.isFinite(dy) ||
    !Number.isFinite(maxAbsDelta) ||
    maxAbsDelta <= 0 ||
    Math.abs(dx) > maxAbsDelta ||
    Math.abs(dy) > maxAbsDelta
  ) {
    return [0, 0];
  }
  return [dx, dy];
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
  const skipNextMoveSpikeRef = useRef(false);
  const lastClientRef = useRef({ x: 0, y: 0 });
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

    const releasePointerLock = () => {
      if (
        typeof document !== 'undefined' &&
        document.pointerLockElement === domElement
      ) {
        try {
          document.exitPointerLock?.();
        } catch {
          // Ignore pointer lock exit errors in synthetic environments
        }
      }
    };

    const handleMouseDown = (e: MouseEvent) => {
      if (e.button !== 0 && e.button !== 2) {
        return;
      }
      isDraggingRef.current = true;
      lastClientRef.current = { x: e.clientX, y: e.clientY };
      skipNextMoveSpikeRef.current = true;
      isTransitioningRef.current = false;
      notifyManualInteraction();

      if (typeof domElement.requestPointerLock === 'function') {
        try {
          Promise.resolve(domElement.requestPointerLock()).catch(() => {});
        } catch {
          // Ignore pointer lock rejections in headless/synthetic environments
        }
      }
    };

    const handlePointerLockChange = () => {
      skipNextMoveSpikeRef.current = true;
    };

    const handleWindowMouseMove = (e: MouseEvent) => {
      if (!isDraggingRef.current) {
        return;
      }

      const isPointerLocked =
        typeof document !== 'undefined' &&
        document.pointerLockElement === domElement;

      const rawDx = isPointerLocked
        ? e.movementX
        : e.clientX - lastClientRef.current.x;
      const rawDy = isPointerLocked
        ? e.movementY
        : e.clientY - lastClientRef.current.y;
      lastClientRef.current = { x: e.clientX, y: e.clientY };

      if (skipNextMoveSpikeRef.current) {
        skipNextMoveSpikeRef.current = false;
        if (Math.abs(rawDx) > 28 || Math.abs(rawDy) > 28) {
          return;
        }
      }

      const [dx, dy] = sanitizeMouseDelta(rawDx, rawDy);
      if (dx === 0 && dy === 0) {
        return;
      }

      yawRef.current -= dx * MOUSE_SENSITIVITY;
      pitchRef.current = clampPitch(pitchRef.current - dy * MOUSE_SENSITIVITY);
      camera.rotation.set(pitchRef.current, yawRef.current, 0, 'YXZ');
    };

    const stopDragging = () => {
      isDraggingRef.current = false;
      skipNextMoveSpikeRef.current = false;
      releasePointerLock();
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
      stopDragging();
    };

    domElement.addEventListener('mousedown', handleMouseDown);
    domElement.addEventListener('contextmenu', handleContextMenu);
    domElement.addEventListener('wheel', handleWheel, { passive: false });

    document.addEventListener('pointerlockchange', handlePointerLockChange);
    window.addEventListener('mousemove', handleWindowMouseMove);
    window.addEventListener('mouseup', stopDragging);
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    window.addEventListener('blur', handleWindowBlur);

    return () => {
      domElement.removeEventListener('mousedown', handleMouseDown);
      domElement.removeEventListener('contextmenu', handleContextMenu);
      domElement.removeEventListener('wheel', handleWheel);

      document.removeEventListener('pointerlockchange', handlePointerLockChange);
      window.removeEventListener('mousemove', handleWindowMouseMove);
      window.removeEventListener('mouseup', stopDragging);
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('blur', handleWindowBlur);
      releasePointerLock();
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
