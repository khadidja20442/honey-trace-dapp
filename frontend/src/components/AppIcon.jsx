const paths = {
  home: <><path d="m3 10 9-7 9 7" /><path d="M5 9v11h5v-6h4v6h5V9" /></>,
  search: <><circle cx="10.5" cy="10.5" r="6.5" /><path d="m16 16 5 5" /></>,
  hive: <><path d="M8 8a4 4 0 0 1 8 0M6 8h12a2 2 0 0 1 0 4H6a2 2 0 0 1 0-4ZM5 12h14a2 2 0 0 1 0 4H5a2 2 0 0 1 0-4ZM4 16h16a2 2 0 0 1 0 4H4a2 2 0 0 1 0-4Z" /></>,
  lab: <><path d="M9 3h6M10 3v7L4 20a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1l-6-10V3M8 15h8" /></>,
  jar: <><path d="M6 3h12v4H6zM7 7l-2 3v9a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-9l-2-3M5 12h14M5 17h14" /></>,
  truck: <><path d="M3 5h11v12H3zM14 9h4l3 4v4h-7M14 13h7" /><circle cx="7" cy="18" r="2" /><circle cx="18" cy="18" r="2" /></>,
  store: <><path d="M4 10v11h16V10M3 10l2-7h14l2 7M3 10a3 3 0 0 0 6 0 3 3 0 0 0 6 0 3 3 0 0 0 6 0M9 21v-7h6v7M9 3l-1 7M15 3l1 7" /></>,
  shield: <><path d="m12 3 8 3v6c0 5-8 9-8 9s-8-4-8-9V6l8-3Z" /><path d="m8 12 3 3 5-6" /></>,
  wallet: <><path d="M20 8V5H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h15V8H5a2 2 0 0 1 0-4l12-2v3M20 12h-5v5h5" /><path d="M17 14.5h.01" /></>,
  layers: <><path d="m12 3 9 5-9 5-9-5 9-5ZM3 12l9 5 9-5M3 16l9 5 9-5" /></>,
  route: <><circle cx="6" cy="18" r="3" /><circle cx="18" cy="18" r="3" /><circle cx="12" cy="5" r="3" /><path d="m10 8-3 7m7-7 3 7" /></>,
  arrow: <path d="M4 12h16m-6-6 6 6-6 6" />,
  pause: <path d="M8 5v14M16 5v14" />,
  play: <path d="m8 4 12 8-12 8V4Z" />,
  reset: <path d="M3 10a9 9 0 1 1 1 8M3 4v6h6" />,
}

export default function AppIcon({ name, size = 24, ...props }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>{paths[name] ?? paths.shield}</svg>
}
