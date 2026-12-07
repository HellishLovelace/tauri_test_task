import { useAtomValue } from "jotai";
import { useEffect, useRef } from "react";
import { sphereAutoRotateAtom, sphereColorAtom, sphereSizeAtom } from "../../state/sphere";
import { createSphereScene, type SphereSceneHandle } from "./sphereScene";

/**
 * Owns the Babylon engine for the lifetime of the component: created on mount,
 * disposed on unmount (leaving the page). Settings only update the existing scene.
 */
export function SphereCanvas() {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const sceneRef = useRef<SphereSceneHandle | null>(null);
  const color = useAtomValue(sphereColorAtom);
  const size = useAtomValue(sphereSizeAtom);
  const autoRotate = useAtomValue(sphereAutoRotateAtom);

  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) {
      return;
    }
    const handle = createSphereScene(canvas);
    sceneRef.current = handle;

    const observer = new ResizeObserver(() => handle.resize());
    observer.observe(container);
    const handleWindowResize = () => handle.resize();
    window.addEventListener("resize", handleWindowResize);

    return () => {
      observer.disconnect();
      window.removeEventListener("resize", handleWindowResize);
      sceneRef.current = null;
      handle.dispose();
    };
  }, []);

  // Declared after the creation effect, so they also apply the initial values.
  useEffect(() => sceneRef.current?.setColor(color), [color]);
  useEffect(() => sceneRef.current?.setSize(size), [size]);
  useEffect(() => sceneRef.current?.setAutoRotate(autoRotate), [autoRotate]);

  return (
    <div ref={containerRef} className="sphere-canvas">
      <canvas ref={canvasRef} className="sphere-canvas__canvas" aria-label="3D-сфера" />
    </div>
  );
}
