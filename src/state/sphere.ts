import { atom } from "jotai";

export const SPHERE_SIZE_MIN = 0.5;
export const SPHERE_SIZE_MAX = 3;
export const SPHERE_SIZE_STEP = 0.1;

/** Sphere color as a `#rrggbb` hex string. */
export const sphereColorAtom = atom("#4f8cff");

/** Sphere diameter in scene units. */
export const sphereSizeAtom = atom(1.5);

export const sphereAutoRotateAtom = atom(true);
