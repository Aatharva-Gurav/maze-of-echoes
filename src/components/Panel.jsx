import { useEffect, useRef } from 'react'
import { previews } from '../pages/MainMenu'
import Icon from './Icon'

export default function Panel({ title, close, quality, setQuality, motion, setMotion }) {
  const ref = useRef(null)
  useEffect(() => {
    const panel = ref.current
    panel.showModal()
    return () => panel.close()
  }, [])

  return <dialog aria-labelledby="panel-title" ref={ref} onCancel={close}>
    <button className="close" aria-label="Close" onClick={close}><Icon name="Close"/></button>
    <h2 id="panel-title">{title}</h2>
    {title === 'Settings' ? <>
      <label>Graphics quality
        <select value={quality} onChange={e => setQuality(e.target.value)}>
          <option>Low</option><option>Balanced</option><option>High</option>
        </select>
      </label>
      <label>Ambient motion
        <input type="checkbox" checked={motion} onChange={e => setMotion(e.target.checked)}/>
      </label>
    </> : <><strong>Coming soon</strong><p>{previews[title]}</p></>}
    <button className="action" onClick={close}>Back to menu</button>
  </dialog>
}
