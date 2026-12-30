import { useEffect, useRef } from 'react'
import { previews } from '../pages/MainMenu'
import Icon from './Icon'

export default function Panel({title,close,settings,change,children}) {
  const ref=useRef(null)
  useEffect(()=>{
    const panel=ref.current
    panel.showModal()
    return ()=>panel.close()
  },[])
  function toggle(name,label) {
    return <label>{label}<input type="checkbox" checked={settings[name]}
      onChange={e=>change(name,e.target.checked)}/></label>
  }
  return <dialog ref={ref} aria-labelledby="panel-title" onCancel={event=>{
    event.preventDefault()
    close?.()
  }}>
    {close && <button className="close" aria-label="Close" onClick={close}><Icon name="Close"/></button>}
    <h2 id="panel-title">{title}</h2>
    {children || <>
      {title==='Settings' ? <>
        <label>Graphics quality<select value={settings.quality} onChange={e=>change('quality',e.target.value)}>
          <option>Low</option><option>Medium</option><option>High</option>
        </select></label>
        {toggle('motion','Ambient motion')}
        <label>Master volume · {settings.volume}%
          <input type="range" value={settings.volume} onChange={e=>change('volume',+e.target.value)}/>
        </label>
        {toggle('mute','Mute')}
        <label>Mouse sensitivity · {settings.sensitivity}×
          <input type="range" min=".2" max="2.5" step=".1" value={settings.sensitivity}
            onChange={e=>change('sensitivity',+e.target.value)}/>
        </label>
      </> : <><strong>Coming soon</strong><p>{previews[title]}</p></>}
      <button className="action" onClick={close}>Back</button>
    </>}
  </dialog>
}
