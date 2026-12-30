import Icon from '../components/Icon'

export const previews = {
  Multiplayer: 'Explore the Archive with friends in shared rooms.',
  'Daily Challenges': 'Take on a new maze each day.',
  Leaderboards: 'Compare your fastest runs with other explorers.',
  Profile: 'Track your progress and achievements.',
}

export default function MainMenu({ onChoose, ready }) {
  return <main className="menu">
    <div className="crest" aria-hidden="true">
      <svg viewBox="0 0 80 68" fill="none" stroke="currentColor" width="74">
        <circle cx="40" cy="34" r="24"/><path d="M40 1 62 34 40 67 18 34Z M1 34h27M52 34h27 M40 11 52 34 40 57 28 34Z"/>
        <path d="M40 20 46 34 40 48 34 34Z" fill="#98faff"/>
      </svg>
    </div>
    <h1>Maze <span>of</span><br/> Echoes</h1>
    <p>Every path holds a secret. Every echo tells a story.</p>
    <nav aria-label="Main menu">
      {['Play', ...Object.keys(previews), 'Settings'].map(name =>
        <button key={name} aria-label={name} disabled={name === 'Play' && !ready} onClick={() => onChoose(name)}>
          <Icon name={name}/>{name}
        </button>)}
    </nav>
  </main>
}
