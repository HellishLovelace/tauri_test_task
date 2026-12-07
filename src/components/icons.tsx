/** Small inline SVG icons; they inherit `currentColor` and are hidden from screen readers. */

const common = {
  width: 16,
  height: 16,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 2,
  strokeLinecap: "round",
  strokeLinejoin: "round",
  "aria-hidden": true,
} as const;

export function NotesIcon() {
  return (
    <svg {...common}>
      <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" />
      <path d="M14 3v5h5M9 13h6M9 17h4" />
    </svg>
  );
}

export function SphereIcon() {
  return (
    <svg {...common}>
      <circle cx="12" cy="12" r="9" />
      <ellipse cx="12" cy="12" rx="4" ry="9" />
      <path d="M3 12h18" />
    </svg>
  );
}

export function TrashIcon() {
  return (
    <svg {...common} width={15} height={15}>
      <path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3" />
    </svg>
  );
}

export function PlusIcon() {
  return (
    <svg {...common} width={15} height={15}>
      <path d="M12 5v14M5 12h14" />
    </svg>
  );
}

/** Same motif as the app icon (src-tauri/icons/source.svg): a note sheet and a sphere. */
export function AppLogo() {
  return (
    <svg width={22} height={22} viewBox="0 0 24 24" aria-hidden="true">
      <defs>
        <linearGradient id="app-logo-gradient" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#7aa7ff" />
          <stop offset="1" stopColor="#2f5ec9" />
        </linearGradient>
      </defs>
      <rect x="1" y="1" width="22" height="22" rx="6" fill="url(#app-logo-gradient)" />
      <rect x="5" y="4.5" width="10" height="13" rx="1.8" fill="#fff" />
      <path d="M7 8h6M7 10.5h4.5M7 13h5" stroke="#9db8ee" strokeWidth="1.2" strokeLinecap="round" />
      <circle cx="16" cy="16" r="4.6" fill="#dce8ff" stroke="#2f5ec9" strokeWidth="1" />
      <path
        d="M11.4 16h9.2M16 11.4c-1.6 2.6-1.6 6.6 0 9.2"
        stroke="#3b6fe0"
        strokeWidth="0.9"
        fill="none"
      />
    </svg>
  );
}
