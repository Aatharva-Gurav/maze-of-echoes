import { useEffect, useRef, useState } from 'react'
import MainMenu from '../pages/MainMenu'
import Panel from '../components/Panel'
import Icon from '../components/Icon'

export default function App() {
  const canvas = useRef(null)
  const engine = useRef(null)
  const [playing, setPlaying] = useState(false)
  const [panel, setPanel] = useState(null)
  const [quality, setQuality] = useState('Balanced')
  const [motion, setMotion] = useState(() => !matchMedia('(prefers-reduced-motion: reduce)').matches)
  const [error, setError] = useState('')
  const [ready, setReady] = useState(false)

  useEffect(() => {
    let cancelled = false
    async function start() {
      const { createEngine } = await import('../game/core/engine')
      if (cancelled) return
      const game = createEngine(canvas.current)
      engine.current = game
      await game.ready
      if (!cancelled) setReady(true)
    }
    start().catch(reason => {
      if (cancelled) return
      console.error(reason)
      setError('The Archive could not load. Check WebGL 2 support and reload.')
    })
    return () => {
      cancelled = true
      engine.current?.dispose()
      engine.current = null
    }
  }, [])

  useEffect(() => {
    if (!ready) return
    engine.current.configure({ playing, motion, quality })
  }, [ready, playing, motion, quality])

  useEffect(() => {
    function escape(event) {
      if (event.key === 'Escape') setPlaying(false)
    }
    window.addEventListener('keydown', escape)
    return () => window.removeEventListener('keydown', escape)
  }, [])

  return <div className={playing ? 'game' : 'home'}>
    <canvas ref={canvas} aria-label="Archive of Echoes"/>
    {playing ? <main className="hud">
      <button className="action" onClick={() => setPlaying(false)}>← Back to menu</button>
      <section><h2>Archive of Echoes</h2>Move the crystal with WASD or arrow keys · Esc to return</section>
    </main> : <>
      <MainMenu onChoose={name => name === 'Play' ? setPlaying(true) : setPanel(name)}/>
      <footer>v0.1.0 <i/> Prototype</footer>
    </>}
    {(!ready || error) && <div className="status" role="status">{error || 'Opening the Archive…'}</div>}
    {document.fullscreenEnabled && <button className="expand" aria-label="Toggle fullscreen"
      onClick={() => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen())
        .catch(() => setError('Fullscreen unavailable.'))}><Icon name="Fullscreen"/></button>}
    {panel && <Panel {...{title: panel, close: () => setPanel(null), quality, setQuality, motion, setMotion}}/>}
  </div>
}
