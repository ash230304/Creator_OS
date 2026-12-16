import {useEffect,useMemo,useState} from 'react';
import {api, saveFile} from '@/lib/api';
import {clock,note,report,review,spokenScript} from '@/lib/director';
import type {Script,TranscriptSegment} from '@/lib/types';
import s from './studio.module.css';

export function Director({project,script,update,lines,play}:{
  project:string;script:string;update:(text:string)=>void;lines:TranscriptSegment[];play:(t:number,end:number)=>void;
}){
  const [scripts,setScripts]=useState<Script[]|null>([]);
  useEffect(()=>{
    let active=true;
    api.scripts.forProject(project).then(list=>{if(active)setScripts(list);})
      .catch(()=>{if(active)setScripts(null);});
    return ()=>{active=false;};
  },[project]);
  const result=useMemo(()=>review(script,lines),[script,lines]);
  const {matches,wpm,fillers,repeats,gaps}=result;
  const matched=matches.filter(m=>m.status==='Matched').length;
  return <div className={s.director}>
    <h2>Script check</h2>
    <p>Compare wording across the full source transcript. Runs in your browser.</p>
    {scripts===null && <p>Couldn’t load project scripts. You can still paste one below.</p>}
    {!!scripts?.length && <select aria-label="Load project script" value="" onChange={e=>{
      const item=scripts.find(x=>x.id===e.target.value);
      if(item && (!script.trim() || confirm('Replace the Director text with this script?')))update(spokenScript(item.content));
    }}>
      <option value="" disabled>Load project script…</option>
      {scripts.map(item=><option key={item.id} value={item.id}>{item.idea}</option>)}
    </select>}
    <textarea aria-label="Director script" rows={5} value={script} placeholder={'Paste one point per line\nHook\nMain idea\nCall to action'} onChange={e=>update(e.target.value)}/>
    <p>Save revision keeps this script with your edit.</p>
    {!result.count ? <p>Import SRT or add captions in Transcript to start.</p> : <>
      <div className={s.metrics}>
        <span><b>{wpm}</b> words/min</span><span><b>{fillers}</b> um / uh / erm</span>
        <span><b>{repeats}</b> word repeats</span><span><b>{gaps}</b> gaps ≥2s</span>
      </div>
      <p>Based on caption timing. Check paraphrases and intentional repeats by ear.</p>
      {result.error && <p role="alert">{result.error}</p>}
      {!!matches.length && <>
        <strong aria-live="polite">{matched} of {matches.length} points matched</strong>
        <progress aria-label="Matched points" value={matched} max={matches.length}/>
        <button onClick={()=>saveFile(new Blob([report(result)],{type:'text/plain;charset=utf-8'}),'director-notes.txt')}>Download review ↓</button>
        {matches.map((m,i)=><article key={i}>
          <b data-match={m.status==='Matched'}>{i+1} · {m.status}</b>
          <div>{m.point}</div>
          {m.quote && <p>“{m.quote}”</p>}
          {note(m) && <p>{note(m)}</p>}
          {m.start!==undefined && <button onClick={()=>play(m.start!,m.end!)}>▶ Review {clock(m.start)}</button>}
        </article>)}
      </>}
    </>}
  </div>;
}
