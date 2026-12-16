'use client';
import {useState,useEffect, useRef} from 'react';
import type {Profile} from '@/lib/memory';
import {WritingOptIn} from './Memory';
import {request,saveFile} from '@/lib/api';
import s from './tools.module.css';

type Usage={enabled:boolean;prompts:number;audioSeconds:number;maxPrompts:number;maxSeconds:number};
type Draft={id?:string;videoId:string;title:string;channel:string;body:string;planned:string|null;published:boolean};
const channels = {instagram:'Instagram',youtube:'YouTube',linkedin:'LinkedIn',newsletter:'Newsletter'};
type Channel=keyof typeof channels;
type Kit=Record<Channel|'title',string>;
const warn=(error:unknown)=>error instanceof Error?error.message:'Please try again.';
function send<T>(path:string,value:unknown,method='POST'){
  return request<T>(path,{method,body:JSON.stringify(value)});
}

export function UsagePanel(){
  const [usage,setUsage]=useState<Usage>();
  const [message,setMessage]=useState('');
  const [busy,setBusy]=useState(false);
  useEffect(()=>{
    const load=()=>request<Usage>('/usage').then(setUsage).catch(e=>setMessage(warn(e)));
    load();
    window.addEventListener('focus',load);
    return ()=>window.removeEventListener('focus',load);
  },[]);
  async function toggle(){
    if(!usage || (!usage.enabled && !confirm('Only enable if you have checked that the configured Groq account is on the Free plan. Prompts and audio will be sent to Groq. Confirm Free plan and enable cloud requests?')))return;
    setBusy(true);
    try{setUsage(await send<Usage>('/usage',!usage.enabled,'PUT'));setMessage('');}
    catch(e){setMessage(warn(e));}finally{setBusy(false);}
  }
  return <section className={s.budget}>
    {usage && <>
      <div><strong>Cloud AI · {usage.enabled?'Enabled':'Paused'}</strong>
        <p>Shared studio limits · Reset at 00:00 UTC. <a href="https://console.groq.com/settings/billing" target="_blank" rel="noreferrer">Check Groq plan ↗</a></p></div>
      <label>{usage.prompts} / {usage.maxPrompts} text calls<progress value={usage.prompts} max={usage.maxPrompts}/></label>
      <label>{Math.ceil(usage.audioSeconds/60)} / {usage.maxSeconds/60} audio min<progress value={usage.audioSeconds} max={usage.maxSeconds}/></label>
      <button className="btn-secondary" disabled={busy} onClick={toggle}>{usage.enabled?'Pause AI':'Confirm free plan'}</button>
    </>}
    {message && <p role="alert">{message}</p>}
  </section>
}

function calendar(drafts:Draft[]){
  function escape(value:string){return value.replace(/\\/g,'\\\\').replace(/\r?\n/g,'\\n').replace(/[,;]/g,'\\$&');}
  const data=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//CreatorOS//Publishing//EN'];
  for(const d of drafts)if(d.planned&&!d.published){
    data.push('BEGIN:VEVENT','UID:'+d.id+'@creatoros.local','DTSTAMP:'+new Date().toISOString().replace(/[-:]/g,'').split('.')[0]+'Z',
      'DTSTART;VALUE=DATE:'+d.planned.replaceAll('-',''),'SUMMARY:'+escape(d.channel+' · '+d.title),'DESCRIPTION:'+escape(d.body),'END:VEVENT');
  }
  data.push('END:VCALENDAR','');
  saveFile(new Blob([data.join('\r\n')],{type:'text/calendar'}),'creator-calendar.ics');
}

export function Planner(){
  const [drafts,setDrafts]=useState<Draft[]>([]);
  const [message,setMessage]=useState('');
  const [edit,setEdit]=useState<Draft>();
  const [filter,setFilter]=useState('All');
  const [loaded,setLoaded]=useState(false);
  const load=()=>request<Draft[]>('/drafts').then(setDrafts).catch(e=>setMessage(warn(e))).finally(()=>setLoaded(true));
  useEffect(()=>{load();},[]);
  async function update(d:Draft,remove=false){
    if(remove&&!confirm('Delete this draft?'))return;
    try{
      if(remove) await request('/drafts/'+d.id,{method:'DELETE'});
      else await send('/drafts',d);
      setEdit(undefined);setMessage('');await load();
    }catch(e){setMessage(warn(e));}
  }
  const visible=drafts.filter(d=>filter==='All'||filter===(d.published?'Published':d.planned?'Planned':'Unscheduled'));
  return <section className={s.planner}>
    <div className={s.row}><h2>Publishing planner</h2>
      <select aria-label="Filter drafts" value={filter} onChange={e=>setFilter(e.target.value)}>
        {['All','Planned','Unscheduled','Published'].map(x=><option key={x}>{x}</option>)}
      </select>
      <button className="btn-secondary" disabled={!drafts.some(d=>d.planned&&!d.published)} onClick={()=>calendar(drafts)}>Calendar ↓</button>
    </div>
    <p>{loaded&&!drafts.length?'Open a video in Studio and choose “Create post” to plan your first release.':'Dates are reminders. You control when each post goes live.'}</p>
    {message&&<p role="status">{message}</p>}
    {visible.map(d=>edit?.id===d.id && edit?
      <div key={d.id} className={s.form}>
        <Fields draft={edit} set={setEdit}/>
        <div className={s.row}><button className="btn-primary" onClick={()=>update(edit)}>Save changes</button>
        <button className="btn-secondary" onClick={()=>setEdit(undefined)}>Cancel</button>
        <button className="btn-ghost" onClick={()=>update(d,true)}>Delete</button></div>
      </div>:
      <article key={d.id} className={s.item}>
        <div><small>{d.published?'Published':d.planned||'Unscheduled'} · {d.channel}</small><h3>{d.title}</h3></div>
        <button className="btn-secondary" onClick={()=>setEdit(d)}>Edit</button>
        <button className="btn-secondary" onClick={()=>navigator.clipboard.writeText(d.title+'\n\n'+d.body).then(()=>setMessage('Copied to clipboard')).catch(()=>setMessage('Open Edit to copy manually.'))}>Copy</button>
        <button className="btn-ghost" onClick={()=>update({...d,published:!d.published})}>{d.published?'Reopen':'Mark published'}</button>
      </article>)}
  </section>
}

function Fields({draft,set}:{draft:Draft,set:(d:Draft)=>void}){
  return <>
    <div className={s.row}>
      <label>Channel<select value={draft.channel} onChange={e=>set({...draft,channel:e.target.value})}>{[...Object.values(channels),"X thread","Carousel","Hashtags"].map(c=><option key={c}>{c}</option>)}</select></label>
      <label>Planned date<input type="date" value={draft.planned||''} onChange={e=>set({...draft,planned:e.target.value||null})}/></label>
    </div>
    <label>Headline<input maxLength={300} value={draft.title} onChange={e=>set({...draft,title:e.target.value})}/></label>
    <label>Post body<textarea rows={6} maxLength={12000} value={draft.body} onChange={e=>set({...draft,body:e.target.value})}/></label>
  </>;
}

export function CreatePost({videoId,name,excerpt,profile}:{videoId:string,name:string,excerpt:string,profile:Profile|null}){
  const [useWriting,setUseWriting]=useState(false);
  const dialog=useRef<HTMLDialogElement>(null);
  const [voice,setVoice]=useState('Conversational');
  const [kit,setKit]=useState<Kit>();
  const [draft,setDraft]=useState<Draft>({videoId,title:'',body:'',channel:'Instagram',planned:null,published:false});
  const [status,setStatus]=useState('');
  const [busy,setBusy]=useState(false);
  function useCopy(data:Kit,key:Channel){
    setDraft(d=>({...d,id:undefined,title:data.title,body:data[key],channel:channels[key]}));
    setStatus('Edit the copy and save each channel separately.');
  }
  async function generate(){
    setBusy(true);setStatus('Preparing four drafts…');
    try{
      const data=await send<Kit>('/videos/'+videoId+'/kit',{text:excerpt,voice,memoryRevision:useWriting?profile?.revision:undefined});
      setKit(data);useCopy(data,'instagram');
    }catch(e){setStatus(warn(e));}finally{setUseWriting(false);setBusy(false);}
  }
  async function save(){
    setBusy(true);
    try{
      const id=await send<string>('/drafts',draft);
      setDraft({...draft,id});setStatus('Saved to your dashboard planner.');
    }catch(e){setStatus(warn(e));}finally{setBusy(false);}
  }
  return <>
    <button onClick={()=>{
      if(!draft.title&&!draft.body) setDraft({...draft,title:name.replace(/\.[^.]+$/,''),body:excerpt.slice(0,12000)});
      dialog.current?.showModal();
    }}>Create post</button>
    <dialog ref={dialog} className={s.modal} onClose={()=>setUseWriting(false)}>
      <div className={s.form}>
        <div className={s.row}><h2>Publishing desk</h2><button onClick={()=>dialog.current?.close()}>Close</button></div>
        <WritingOptIn profile={profile} checked={useWriting} set={setUseWriting}/>
        <p>Write a draft for free or send the selected captions to Groq for four versions. Matching requests reuse saved results.</p>
        <div className={s.row}>
          <select aria-label="Writing style" value={voice} onChange={e=>setVoice(e.target.value)}>
            {['Conversational','Educational','Concise','Storytelling','Hindi','Hinglish','English'].map(v=><option key={v}>{v}</option>)}
          </select>
          <button disabled={busy||!excerpt.trim()||excerpt.length>6000} onClick={generate}>Generate with Groq</button>
        </div>
        {!excerpt.trim()&&<p>Add captions to your selection for AI suggestions.</p>}
        {excerpt.length>6000&&<p>Shorten the selection to 6,000 characters for AI suggestions.</p>}
        {kit&&<div className={s.row}>{(Object.keys(channels) as Channel[]).map(k=><button key={k} onClick={()=>useCopy(kit,k)}>{channels[k]}</button>)}</div>}
        <Fields draft={draft} set={setDraft}/>
        <div className={s.row}>
          <button disabled={busy||!draft.title.trim()||!draft.body.trim()} onClick={save}>{draft.id?'Update draft':'Save draft'}</button>
          <button onClick={()=>saveFile(new Blob([draft.title+'\n\n'+draft.body],{type:'text/plain'}),'post.txt')}>Text ↓</button>
          <button onClick={()=>{setDraft({...draft,id:undefined,body:excerpt.slice(0,12000)});setKit(undefined);setStatus('Using current selection.');}}>Reset to selection</button>
        </div>
        <p role="status">{status}</p>
      </div>
    </dialog>
  </>;
}
