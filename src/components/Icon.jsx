const paths = {
  Play: 'M6 3 21 12 6 21Z',
  Multiplayer: 'M15 21v-2a6 5 0 0 0-12 0v2 M13 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0 M16 4a4 4 0 0 1 0 7 M17 14q5 1 5 7',
  'Daily Challenges': 'M4 5h16v16H4z M8 3v4m8-4v4M4 10h16 M9 15l2 2 4-4',
  Leaderboards: 'M7 3h10v7a5 5 0 0 1-10 0z M7 5H2q0 7 6 7m9-7h5q0 7-6 7M12 15v5m-5 1h10',
  Profile: 'M16 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0 M4 21a8 7 0 0 1 16 0z',
  Settings: 'M10 2h4l1 3 2 1 3-.4 2 3.5-2 2v2l2 2-2 3.5-3-.5-2 1-1 3h-4l-1-3-2-1-3 .5-2-3.5 2-2v-2l-2-2 2-3.5L7 6l2-1z M16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
  Fullscreen: 'M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6',
  Close: 'M5 5l14 14M19 5 5 19',
}

export default function Icon({ name }) {
  return <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" stroke="currentColor"
    strokeWidth="1.6" strokeLinejoin="round" strokeLinecap="round" fill="none">
    <path d={paths[name]} fill={name === 'Play' ? 'currentColor' : 'none'} />
  </svg>
}
