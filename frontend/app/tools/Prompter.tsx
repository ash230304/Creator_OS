'use client';

import {useEffect,useState,useRef} from 'react';
import {saveFile} from '@/lib/api';
import s from './tools.module.css';

export function Prompter({initial}:{initial:string}){
  const dialog=useRef<HTMLDialogElement>(null);
  const reader=useRef<HTMLDivElement>(null);
  const [text,setText]=useState('');
  const [speed,setSpeed]=useState(135);
  const [font,setFont]=useState(48);
  const [mirror,setMirror]=useState(false);
  const [playing,setPlaying]=useState(false);
  const seconds=Math.ceil((text.trim()?text.trim().split(/\s+/).length:0)*60/speed);
  useEffect(()=>{
    if(!playing||!reader.current)return;
    const el=reader.current;
    const limit=el.scrollHeight-el.clientHeight;
    let frame=0;
    let last=performance.now();
    let position=el.scrollTop;
    function tick(now:number){
      position+=(now-last)*limit/Math.max(1,seconds*1000);
      last=now;el.scrollTop=position;
      if(position>=limit)setPlaying(false);
      else frame=requestAnimationFrame(tick);
    }
    frame=requestAnimationFrame(tick);
    return ()=>cancelAnimationFrame(frame);
  },[playing,seconds,font]);
  return <>
    <button className="btn-secondary" onClick={()=>{
      if(!text)setText(initial);
      dialog.current?.showModal();
    }}>Open teleprompter</button>
    <dialog className={s.prompter} ref={dialog} onClose={()=>setPlaying(false)}>
      <div className={s.row}>
        <h2>Teleprompter</h2>
        <span>~{seconds}s</span>
        <button className="btn-secondary" onClick={()=>dialog.current?.close()}>Close</button>
      </div>
      {!playing&&<textarea aria-label="Script to read" value={text} placeholder="Paste your script or write it here" rows={3} onChange={e=>setText(e.target.value)}/>}
      <div className={s.row}>
        <button className="btn-primary" disabled={!text.trim()} onClick={()=>{
          const el=reader.current;
          if(el && !playing && el.scrollTop+el.clientHeight>=el.scrollHeight-2)el.scrollTop=0;
          setPlaying(!playing);
        }}>{playing?'Pause':'Start reading'}</button>
        <button className="btn-secondary" onClick={()=>{setPlaying(false);if(reader.current)reader.current.scrollTop=0;}}>Restart</button>
        <label>{speed} wpm <input type="range" min="65" max="230" step="5" value={speed} onChange={e=>setSpeed(+e.target.value)}/></label>
        <label>Type <input type="range" min="24" max="86" value={font} onChange={e=>setFont(+e.target.value)}/></label>
        <label><input type="checkbox" checked={mirror} onChange={e=>setMirror(e.target.checked)}/> Mirror</label>
        <button className="btn-ghost" onClick={()=>saveFile(new Blob([text],{type:'text/plain'}),'script.txt')}>Script ↓</button>
      </div>
      <div ref={reader} className={s.reader} style={{fontSize:font,transform:mirror?'scaleX(-1)':undefined}}>{text}</div>
    </dialog>
  </>;
}
