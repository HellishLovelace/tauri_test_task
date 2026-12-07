import { SphereCanvas } from "./SphereCanvas";
import { SphereSettingsPanel } from "./SphereSettingsPanel";
import "./sphere.css";

export default function SpherePage() {
  return (
    <div className="sphere-page">
      <SphereCanvas />
      <SphereSettingsPanel />
    </div>
  );
}
