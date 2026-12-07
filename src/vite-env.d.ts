/// <reference types="vite/client" />

interface Window {
  /** Development-only sphere scene counters (see src/features/sphere/sphereScene.ts). */
  __sphereStats?: {
    created: number;
    disposed: number;
    frames: number;
    cameraAlpha: number;
    liveEngines: () => number;
  };
}
