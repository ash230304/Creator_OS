'use client';
import {useRef,useState} from 'react';
import {request,saveFile} from '@/lib/api';
import {pack,repurpose,type Version} from '@/lib/repurpose';
import type {TranscriptSegment} from '@/lib/types';
import s from './tools.module.css';

export function Repurpose({videoId,lines}:{videoId:string;lines:TranscriptSegment[]}){
  const modal=useRef<HTMLDialogElement>(null);
  const [versions,setVersions]=useState<Version[]>([]);
  const [source,setSource]=useState('');
  const [headline,setHeadline]=useState('');
  const [cta,setCta]=useState('');
  const [index,setIndex]=useState(0);
  const [busy,setBusy]=useState(false);
  const [status,setStatus]=useState('');
  const current=versions[index];
  const signature=()=>JSON.stringify(lines.map(l=>[l.start,l.end,l.text]));
  function build(){
    if(versions.some(v=>!v.saved)&&!confirm('Replace unsaved drafts with new versions from the current selection?'))return;
    setVersions(repurpose(lines,headline,cta));setSource(signature());setIndex(0);setStatus('');
  }
  function update(part:Partial<Version>){
    setVersions(versions.map((v,i)=>i===index?{...v,...part,saved:false}:v));
    setStatus('');
  }
  async function save(all:boolean){
    const pending=versions.filter((v,i)=>!v.saved&&(all||i===index));
    if(pending.some(v=>!v.title.trim()||!v.body.trim())){setStatus('Each draft needs a headline and body.');return;}
    setBusy(true);
    let count=0;
    try{
      for(const v of pending){
        setStatus('Saving '+v.channel+'…');
        const id=await request<string>('/drafts',{method:'POST',body:JSON.stringify({
          id:v.id,videoId,channel:v.channel,title:v.title,body:v.body,planned:null,published:false
        })});
        setVersions(prev=>prev.map(item=>item.channel===v.channel?{...item,id,saved:true}:item));
        count++;
      }
      setStatus('Saved to your dashboard planner. Nothing was published.');
    }catch(e){setStatus(count+' saved. '+(e instanceof Error?e.message:'Try again to save the rest.'));}
    finally{setBusy(false);}
  }
  return <>
    <button onClick={()=>{if(!versions.length&&lines.length)build();modal.current?.showModal();}}>Repurpose</button>
    <dialog className={s.modal} ref={modal} aria-label="Repurpose video" onCancel={e=>{if(busy)e.preventDefault();}}>
      <div className={s.form}>
        <div className={s.row}><h2>Repurpose video</h2><button disabled={busy} onClick={()=>modal.current?.close()}>Close</button></div>
        <p>Six editable drafts from selected captions. Built in your browser using excerpts. Save to the planner or download before leaving Studio.</p>
        {!lines.length&&<p>Add captions or import an SRT in Transcript, then select a range with speech.</p>}
        {current && source!==signature()&&<p role="alert">The selection changed. Rebuild to use the new captions.</p>}
        {!!lines.length&&<details className={s.options}>
          <summary>Customize or rebuild drafts</summary>
          <label>Shared headline<input maxLength={90} value={headline} onChange={e=>setHeadline(e.target.value)} placeholder="Use opening line"/></label>
          <label>Call to action<input maxLength={180} value={cta} onChange={e=>setCta(e.target.value)} placeholder="Optional closing line"/></label>
          <button disabled={busy} onClick={build}>Rebuild from selection</button>
        </details>}
        {current&&<>
          <div className={s.formats}>{versions.map((v,i)=><button disabled={busy} key={v.channel} aria-pressed={i===index}
            onClick={()=>{setIndex(i);setStatus('');}}>{v.channel}{v.saved?' ✓':''}</button>)}</div>
          <label>Draft headline<input disabled={busy} value={current.title} maxLength={300} onChange={e=>update({title:e.target.value})}/></label>
          <label>{current.channel} draft<textarea disabled={busy} rows={7} maxLength={12000} value={current.body} onChange={e=>update({body:e.target.value})}/></label>
          <p>{current.body.length} characters · {versions.filter(v=>v.saved).length} of 6 saved</p>
          <div className={s.row}>
            <button disabled={busy||!!current.saved} onClick={()=>save(false)}>{current.id?'Update draft':'Save draft'}</button>
            <button className={s.saveAll} disabled={busy||versions.every(v=>v.saved)} onClick={()=>save(true)}>Save all to planner</button>
          </div>
          <div className={s.row}>
            <button onClick={()=>navigator.clipboard.writeText(current.body).then(()=>setStatus('Draft copied.')).catch(()=>setStatus('Select the text to copy manually.'))}>Copy draft</button>
            <button onClick={()=>saveFile(new Blob([pack(versions)],{type:'text/plain;charset=utf-8'}),'creator-content.txt')}>Download all ↓</button>
          </div>
        </>}
        <p role="status">{status}</p>
      </div>
    </dialog>
  </>;
}
