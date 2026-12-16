import {useMemo,useState} from 'react';
import {speechSuggestions} from '@/lib/captions';
import {combineCuts,outputTime,type Cut} from '@/lib/pauses';
import type {TranscriptSegment} from '@/lib/types';
import s from './studio.module.css';

type Props={
  lines:TranscriptSegment[];start:number;end:number;pauses:Cut[];speech:Cut[];
  preview:(cuts:Cut[])=>void;apply:(cuts:Cut[])=>void;play:(from:number,to:number)=>void;busy:boolean;
};

export function Cleanup({lines,start,end,pauses,speech,preview,apply,play,busy}:Props){
  const options=useMemo(()=>speechSuggestions(lines,start,end,speech),[lines,start,end,speech]);
  const [selected,setSelected]=useState<string[]>([]);
  const key=(c:Cut)=>c.from+'-'+c.to;
  const chosen=options.filter(c=>selected.includes(key(c)));
  const next=combineCuts(speech,chosen);
  const combined=combineCuts(pauses,next);
  const duration=outputTime(end-start,combined);
  const issue=combined.length>64 || next.length>64?'Keep at most 64 cuts.':
    duration<.249999?'Keep at least 0.25s of video.':'';
  const disabled=busy || !chosen.length || !!issue;
  return <div className={s.pauses}>
    <div className={s.row}>
      <strong>Speech cleanup</strong>
      <span>{options.length} suggestions</span>
      {!!speech.length && <button disabled={busy} onClick={()=>preview(speech)}>Preview applied cuts</button>}
      {!!speech.length && <button disabled={busy} onClick={()=>apply([])}>Restore speech</button>}
    </div>
    {!lines.some(l=>l.text.trim())?<p>Add captions or import an SRT in Transcript to find fillers and repeated takes.</p>:
      !options.length?<p>No more matching fillers or repeated phrases in this range.</p>:<>
      <p>Check “um”, “uh”, “erm” and the first of two identical phrases. Listen before cutting, especially when timing is estimated.</p>
      <div className={s.row}>
        <button onClick={()=>setSelected(options.map(key))}>Select all</button>
        <button disabled={!chosen.length} onClick={()=>setSelected([])}>Deselect all</button>
      </div>
      <div className={s.gaps}>
        {options.map(c=><div key={key(c)} className={s.suggestion}>
          <label><input type="checkbox" checked={selected.includes(key(c))}
            onChange={e=>setSelected(e.target.checked?[...selected,key(c)]:selected.filter(k=>k!==key(c)))}/>
            {c.kind} · {c.text}
            <small>{((c.to-c.from)/100).toFixed(2)}s · {c.estimated?'Estimated timing':'Timed'}</small>
          </label>
          <button onClick={()=>play(Math.max(start,start+c.from/100-.6),Math.min(end,c.listenUntil+.6))}>▶ {(start+c.from/100).toFixed(2)}s</button>
        </div>)}
      </div>
      {issue && <p role="alert">{issue}</p>}
      <div className={s.row}>
        <span>{chosen.length} selected · {duration.toFixed(2)}s after cuts</span>
        <button disabled={disabled} onClick={()=>preview(next)}>Preview cleanup</button>
        <button className={s.accent} disabled={disabled} onClick={()=>apply(next)}>Apply cleanup</button>
      </div>
    </>}
    {!!speech.length && <p>Speech cuts applied. The main player and transcript keep the original take. Changing the range clears all cuts.</p>}
  </div>;
}
