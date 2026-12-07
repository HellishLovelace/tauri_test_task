/**
 * Babylon.js scene for the sphere page, independent of React.
 * Settings are applied to the existing objects; the scene is never rebuilt for them.
 */
import { ArcRotateCamera } from "@babylonjs/core/Cameras/arcRotateCamera";
import { Engine } from "@babylonjs/core/Engines/engine";
import { EngineStore } from "@babylonjs/core/Engines/engineStore";
import { DirectionalLight } from "@babylonjs/core/Lights/directionalLight";
import { HemisphericLight } from "@babylonjs/core/Lights/hemisphericLight";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { DynamicTexture } from "@babylonjs/core/Materials/Textures/dynamicTexture";
import { Color3, Color4 } from "@babylonjs/core/Maths/math.color";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { CreateSphere } from "@babylonjs/core/Meshes/Builders/sphereBuilder";
import { Scene } from "@babylonjs/core/scene";

/** Radians per second. */
const AUTO_ROTATION_SPEED = 0.8;
const STRIPE_COUNT = 12;

export interface SphereSceneHandle {
  setColor(hex: string): void;
  setSize(diameter: number): void;
  setAutoRotate(enabled: boolean): void;
  resize(): void;
  dispose(): void;
}

/** Development-only counters, exposed as `window.__sphereStats` for checks. */
const stats = {
  created: 0,
  disposed: 0,
  frames: 0,
  cameraAlpha: 0,
  liveEngines: () => EngineStore.Instances.length,
};
if (import.meta.env.DEV) {
  window.__sphereStats = stats;
}

/** Light texture with meridian stripes; multiplied by `diffuseColor`, it makes rotation visible. */
function createStripeTexture(scene: Scene): DynamicTexture {
  const width = 1024;
  const height = 512;
  const texture = new DynamicTexture("sphere-stripes", { width, height }, scene, true);
  const context = texture.getContext();
  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, width, height);
  context.fillStyle = "#c8c8c8";
  const stripeWidth = width / STRIPE_COUNT / 2;
  for (let i = 0; i < STRIPE_COUNT; i++) {
    context.fillRect(i * stripeWidth * 2, 0, stripeWidth, height);
  }
  texture.update();
  return texture;
}

export function createSphereScene(canvas: HTMLCanvasElement): SphereSceneHandle {
  const engine = new Engine(canvas, true, { stencil: false }, true);
  const scene = new Scene(engine);
  scene.clearColor = new Color4(0.08, 0.09, 0.12, 1);

  const camera = new ArcRotateCamera(
    "camera",
    -Math.PI / 2,
    Math.PI / 2.6,
    6,
    Vector3.Zero(),
    scene,
  );
  camera.lowerRadiusLimit = 2.5;
  camera.upperRadiusLimit = 12;
  camera.wheelDeltaPercentage = 0.01;
  camera.attachControl(canvas, true);

  const ambient = new HemisphericLight("ambient", new Vector3(0, 1, 0), scene);
  ambient.intensity = 0.5;
  ambient.groundColor = new Color3(0.25, 0.27, 0.35);
  const sun = new DirectionalLight("sun", new Vector3(-1, -1.5, 1), scene);
  sun.intensity = 0.9;

  const material = new StandardMaterial("sphere-material", scene);
  material.diffuseTexture = createStripeTexture(scene);
  material.specularColor = new Color3(0.35, 0.35, 0.35);
  material.specularPower = 48;

  const sphere = CreateSphere("sphere", { diameter: 1, segments: 48 }, scene);
  sphere.material = material;

  let autoRotate = true;
  scene.onBeforeRenderObservable.add(() => {
    stats.frames += 1;
    stats.cameraAlpha = camera.alpha;
    if (autoRotate) {
      sphere.rotation.y += (AUTO_ROTATION_SPEED * engine.getDeltaTime()) / 1000;
    }
  });

  engine.runRenderLoop(() => scene.render());
  stats.created += 1;
  console.debug("[sphere] scene created", { ...stats, liveEngines: stats.liveEngines() });

  let disposed = false;
  return {
    setColor(hex) {
      material.diffuseColor = Color3.FromHexString(hex);
    },
    setSize(diameter) {
      sphere.scaling.setAll(diameter);
    },
    setAutoRotate(enabled) {
      autoRotate = enabled;
    },
    resize() {
      engine.resize();
    },
    dispose() {
      if (disposed) {
        return;
      }
      disposed = true;
      engine.stopRenderLoop();
      camera.detachControl();
      scene.dispose();
      engine.dispose();
      stats.disposed += 1;
      console.debug("[sphere] scene disposed", { ...stats, liveEngines: stats.liveEngines() });
    },
  };
}
