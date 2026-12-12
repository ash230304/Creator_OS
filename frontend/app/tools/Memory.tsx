'use client';
import {useMemo,useRef,useState} from 'react';
import {request} from '@/lib/api';
import {presets,type Design} from '@/lib/captions';
import {blank,correctCaptions,type Profile} from '@/lib/memory';
import type {TranscriptSegment} from '@/lib/types';
import s from './memory.module.css';

const fields=[
  ['niche','Topics','Java, college life, filmmaking',120],
  ['audience','Audience','Students making their first app',200],
  ['language','Language','English, Hindi or Hinglish',60],
  ['voice','Writing style','Short sentences, friendly and practical',300],
  ['cta','Call to action','Save this tutorial for later',150],
  ['avoid','Avoid','Clickbait or exaggerated claims',200]
] as const;

export async function loadMemory(){
  return (await request<Profile|undefined>('/memory'))??null;
}
function saveMemory(data:Profile){
  return request<Profile>('/memory',{method:'PUT',body:JSON.stringify(data)});
}
function error(e:unknown){return e instanceof Error?e.message:'Could not save memory.';}

export function MemoryPanel({value,update}:{value:Profile|null;update:(p:Profile|null)=>void}){
  const modal=useRef<HTMLDialogElement>(null);
  const [draft,setDraft]=useState(blank);
  const [status,setStatus]=useState('');
  const [busy,setBusy]=useState(false);
  const [tab,setTab]=useState('Writing');
  async function persist(remove=false){
    if(remove&&!confirm('Forget your creator memory? Existing projects, saved edits and drafts will stay intact.'))return;
    setBusy(true);setStatus('');
    try{
      if(remove){
        await request('/memory/'+draft.revision,{method:'DELETE'});update(null);
      }else{
        const corrections=draft.corrections.map(r=>({from:r.from.trim(),to:r.to.trim()}));
        if(corrections.some(r=>!r.from||!r.to))throw new Error('Fill both sides of every correction or remove the empty row.');
        if(new Set(corrections.map(r=>r.from.toLowerCase())).size!==corrections.length)
          throw new Error('Each phrase can have only one replacement.');
        update(await saveMemory({...draft,corrections}));
      }
      modal.current?.close();
    }catch(e){setStatus(error(e));}finally{setBusy(false);}
  }
  return <section className={s.panel}>
    <div><strong>Creator memory</strong>
      <p>{value?[value.writing.niche,value.writing.language,value.tone.toLowerCase(),value.duration+'s',value.design?.name,
        value.corrections.length+' corrections'].filter(Boolean).join(' · '):'Save your writing preferences, editing defaults and common caption fixes.'}</p>
    </div>
    <button className="btn-secondary" onClick={()=>{setDraft(value??blank);setTab('Writing');setStatus('');modal.current?.showModal();}}>
      {value?'Manage memory':'Set up memory'}
    </button>
    <dialog ref={modal} className={s.modal}>
      <div className={s.heading}><h2>Creator memory</h2><button className="btn-ghost" onClick={()=>modal.current?.close()}>Close</button></div>
      <nav>{['Writing','Defaults','Corrections'].map(t=><button key={t} aria-pressed={tab===t} onClick={()=>setTab(t)}>{t}</button>)}</nav>
      {tab==='Writing'&&<>
        <p>Saved to your account. You choose whether to send these fields to Groq when generating a script or post.</p>
        <div className={s.grid}>{fields.map(([key,label,hint,max])=>
          <label key={key}>{label}<textarea rows={2} maxLength={max} placeholder={hint} value={draft.writing[key]}
            onChange={e=>setDraft({...draft,writing:{...draft.writing,[key]:e.target.value}})}/></label>)}</div>
      </>}
      {tab==='Defaults'&&<>
        <p>Use these settings for new work. Existing revisions take priority.</p>
        <div className={s.grid}>
          <label>New project platform<select value={draft.platform} onChange={e=>setDraft({...draft,platform:e.target.value as Profile['platform']})}>
            {['INSTAGRAM_REEL','YOUTUBE_SHORT','TIKTOK','GENERAL'].map(v=><option key={v} value={v}>{v.replace('_',' ')}</option>)}</select></label>
          <label>Script tone<select value={draft.tone} onChange={e=>setDraft({...draft,tone:e.target.value})}>
            {['DIRECT','EDUCATIONAL','ENTERTAINING','NEUTRAL','STORYTELLING'].map(v=><option key={v}>{v}</option>)}</select></label>
          <label>Script duration<select value={draft.duration} onChange={e=>setDraft({...draft,duration:e.target.value})}>
            {[15,30,45,60].map(v=><option key={v} value={v}>{v} seconds</option>)}</select></label>
          <label>Caption preset<select value={draft.design?.name??''} onChange={e=>setDraft({...draft,design:presets.find(p=>p.name===e.target.value)??null})}>
            <option value="">Studio default</option>{presets.map(p=><option key={p.name}>{p.name}</option>)}</select></label>
        </div>
        {draft.design&&<p>{draft.design.font} · {draft.design.motion} · {draft.design.accent} · {draft.design.size}%</p>}
        <p>You can also save a customized look from Styles in Studio.</p>
      </>}
      {tab==='Corrections'&&<>
        <p>Fix names or recurring transcription mistakes. Matches ignore case and respect word boundaries. Review changes in Studio before applying them.</p>
        {draft.corrections.map((r,i)=><div className={s.rule} key={i}>
          {(['from','to'] as const).map((k,j)=><label key={k}>{j?'Replace with':'Find'}
            <input placeholder={j?'CreatorOS':'creator oh ess'} value={r[k]} maxLength={80} onChange={e=>setDraft({...draft,corrections:draft.corrections.map((a,n)=>n===i?{...a,[k]:e.target.value}:a)})}/></label>)}
          <button className="btn-ghost" aria-label={'Remove correction '+(i+1)} onClick={()=>setDraft({...draft,corrections:draft.corrections.filter((_,n)=>n!==i)})}>×</button>
        </div>)}
        <button className="btn-secondary" disabled={draft.corrections.length>=40} onClick={()=>setDraft({...draft,corrections:[...draft.corrections,{from:'',to:''}]})}>+ Add correction</button>
      </>}
      {status&&<p role="alert">{status}</p>}
      <footer>{draft.revision&&<button disabled={busy} className="btn-ghost" onClick={()=>persist(true)}>Forget memory</button>}
        <button disabled={busy} className="btn-primary" onClick={()=>persist()}>Save memory</button></footer>
    </dialog>
  </section>;
}

export function WritingOptIn({profile,checked,set}:{profile?:Profile|null;checked:boolean;set:(v:boolean)=>void}){
  if(!profile||!Object.values(profile.writing).some(v=>v.trim()))return null;
  return <div className={s.opt}>
    <label><input type="checkbox" checked={checked} onChange={e=>set(e.target.checked)}/> Include writing preferences with this Groq request</label>
    <details><summary>Review preferences</summary>
      {fields.map(([key,title])=>profile.writing[key]&&<p key={key}><strong>{title}</strong> · {profile.writing[key]}</p>)}
    </details>
  </div>;
}

export function RememberStyle({profile,design,updated}:{profile:Profile|null;design:Design;updated:(value:Profile)=>void}){
  const [message,setMessage]=useState('');
  const [saving,setSaving]=useState(false);
  async function save(){
    setSaving(true);
    try{updated(await saveMemory({...profile??blank,design}));setMessage('Saved for future videos.');}
    catch(e){setMessage(error(e));}finally{setSaving(false);}
  }
  return <><button disabled={saving} onClick={save}>Remember this style</button>{message&&<p role="status">{message}</p>}</>;
}

export function Fixes({profile,lines,apply}:{profile:Profile|null;lines:TranscriptSegment[];apply:(lines:TranscriptSegment[])=>void}){
  const next=useMemo(()=>correctCaptions(lines,profile?.corrections??[]),[profile,lines]);
  const changed=next.map((line,i)=>({line,i})).filter(({line,i})=>line!==lines[i]);
  if(!changed.length)return null;
  return <details className={s.opt}><summary>Review fixes ({changed.length})</summary>
    <div className={s.changes}>{changed.map(({line,i})=><p key={i}><del>{lines[i].text}</del><br/>{line.text}</p>)}</div>
    <button onClick={()=>apply(next)}>Apply caption fixes</button>
  </details>;
}
