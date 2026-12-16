import {useMemo,useState} from 'react';
import {findMoments,type Highlight} from '@/lib/moments';
import type {TranscriptSegment} from '@/lib/types';
import s from './studio.module.css';

type Props={
  lines:TranscriptSegment[];duration:number;busy:boolean;progress:string;
  play:(from:number,to:number)=>void;edit:(clip:Highlight)=>void;
  download:(clips:Highlight[])=>void;stop:()=>void;
};

function clock(t:number){
  return Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0');
}

export function Highlights({lines,duration,busy,progress,play,edit,download,stop}:Props){
  const [target,setTarget]=useState(30);
  const [scan,setScan]=useState<TranscriptSegment[]|null>(null);
  const [selected,setSelected]=useState<number[]>([]);
  const active=!!scan && scan===lines;
  const results=useMemo(()=>active?findMoments(lines.map(l=>({...l,end:Math.min(duration,l.end)})),target):[],
    [active,lines,target,duration]);
  const picked=results.filter(m=>selected.includes(m.start));
  return <div className={s.highlights}>
    <h2>Smart highlights</h2>
    {!lines.some(l=>l.text.trim())?<p>Import SRT in Transcript or process the video to rank clips.</p>:<>
      <label>Target length<select disabled={busy} value={target} onChange={e=>{setTarget(+e.target.value);setScan(null);}}>
        {[15,30,60,90].map(n=><option value={n} key={n}>Up to {n} seconds</option>)}
      </select></label>
      <button disabled={busy||!duration} onClick={()=>{setScan(lines);setSelected([]);}}>Find highlights</button>
    </>}
    {active && !results.length && <p>No eligible clips. Try a longer target or add at least four seconds of continuous captions.</p>}
    {!!results.length && <>
      <p>Ranked by opening, pace, length and ending. Scores reflect transcript cues only.</p>
      {results.map((m,i)=><article key={m.start}>
        <label><input type="checkbox" disabled={busy} checked={selected.includes(m.start)}
          onChange={e=>setSelected(e.target.checked?[...selected,m.start]:selected.filter(t=>t!==m.start))}/>
          #{i+1} · {m.score}/100</label>
        <strong>{m.title}</strong>
        <small>{clock(m.start)} · {(m.end-m.start).toFixed(1)}s · {m.wpm} wpm</small>
        <p>{m.reasons.join(' · ')}</p>
        <div className={s.row}>
          <button onClick={()=>play(m.start,m.end)}>▶ Listen</button>
          <button disabled={busy} onClick={()=>edit(m)}>Edit 9:16</button>
        </div>
      </article>)}
      <button disabled={busy} onClick={()=>setSelected(picked.length===results.length?[]:results.map(m=>m.start))}>
        {picked.length===results.length?'Clear selection':'Select all highlights'}</button>
      <p>ZIP uses source ranges with a centered vertical crop and current caption and audio settings. For custom cuts or tracking, edit each clip separately.</p>
      <button className={s.accent} disabled={busy||!picked.length} onClick={()=>download(picked)}>Export {picked.length} in ZIP ↓</button>
    </>}
    {progress && <><p role="status">{progress}</p><button onClick={stop}>Cancel batch</button></>}
  </div>;
}
