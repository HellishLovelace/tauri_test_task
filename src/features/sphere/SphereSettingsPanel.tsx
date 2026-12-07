import { useAtom } from "jotai";
import {
  SPHERE_SIZE_MAX,
  SPHERE_SIZE_MIN,
  SPHERE_SIZE_STEP,
  sphereAutoRotateAtom,
  sphereColorAtom,
  sphereSizeAtom,
} from "../../state/sphere";

export function SphereSettingsPanel() {
  const [color, setColor] = useAtom(sphereColorAtom);
  const [size, setSize] = useAtom(sphereSizeAtom);
  const [autoRotate, setAutoRotate] = useAtom(sphereAutoRotateAtom);

  return (
    <aside className="sphere-settings" aria-label="Настройки сферы">
      <h2 className="sphere-settings__heading">Настройки</h2>

      <label className="sphere-settings__field">
        <span>Цвет</span>
        <span className="sphere-settings__color">
          <input type="color" value={color} onChange={(event) => setColor(event.target.value)} />
          <code>{color}</code>
        </span>
      </label>

      <label className="sphere-settings__field">
        <span>
          Размер <output>{size.toFixed(1)}</output>
        </span>
        <input
          type="range"
          min={SPHERE_SIZE_MIN}
          max={SPHERE_SIZE_MAX}
          step={SPHERE_SIZE_STEP}
          value={size}
          onChange={(event) => setSize(Number(event.target.value))}
        />
      </label>

      <label className="sphere-settings__checkbox">
        <input
          type="checkbox"
          checked={autoRotate}
          onChange={(event) => setAutoRotate(event.target.checked)}
        />
        <span>Автовращение</span>
      </label>

      <p className="sphere-settings__hint">Вращайте камеру мышью, колесо меняет расстояние.</p>
    </aside>
  );
}
