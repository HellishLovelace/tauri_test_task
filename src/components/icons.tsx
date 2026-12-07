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

export function AppLogo() {
  return (
    <svg width={22} height={22} viewBox="0 0 24 24" aria-hidden="true">
      <defs>
        <linearGradient id="app-logo-gradient" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#7aa7ff" />
          <stop offset="1" stopColor="#3b6fe0" />
        </linearGradient>
      </defs>
      <rect x="2" y="2" width="20" height="20" rx="6" fill="url(#app-logo-gradient)" />
      <circle cx="12" cy="12" r="5" fill="none" stroke="#fff" strokeWidth="1.8" />
      <path d="M7 12h10" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}
