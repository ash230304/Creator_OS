'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useParams } from 'next/navigation';
import {Reframe} from './Reframe';
import {Pauses} from './Pauses';
import {loadMemory,RememberStyle,Fixes} from '@/app/tools/Memory';
import type {Profile} from '@/lib/memory';
import {AnimatedText,CaptionStyles} from '@/app/tools/CaptionStyles';
import {compile,presets,type Design} from '@/lib/captions';
import {outputTime,retime,type Cut} from '@/lib/pauses';
import {findMoments,shorten} from '@/lib/moments';
import {CreatePost} from '@/app/tools/Publishing';
import {Cover,parseCaptions} from '@/app/tools/MediaExtras';
import Link from 'next/link';
import { api, media, saveFile } from '@/lib/api';
import type { Clip, TranscriptSegment } from '@/lib/types';
import s from './studio.module.css';

type Edit = {
  start: number;
  end: number;
  portrait: boolean;
  cuts?: Cut[];
  focus?: number;
  track?: number[];
  style?: string;
  design?: Design;
  normalize?: boolean;
  captions: boolean;
  lines: TranscriptSegment[];
  saved?: string;
  clipId?: string;
};

function stamp(t: number) {
  return new Date(Math.round(t * 1000)).toISOString().slice(11,23).replace('.',',');
}

function subtitles(lines:TranscriptSegment[]) {
  return lines
    .map((line,i) => [
      i+1,
      stamp(line.start) + ' --> ' + stamp(line.end),
      line.text.trim().replace(/[\r\n]+/g,' '), ''
    ].join('\n')).join('\n');
}

function message(e: unknown) { return e instanceof Error ? e.message : 'Please try again.'; }

export default function Studio() {
  const {id,videoId} = useParams<{id:string;videoId:string}>();
  const player = useRef<HTMLVideoElement>(null);
  const dialog=useRef<HTMLDialogElement>(null);
  const [profile,setProfile]=useState<Profile|null>(null);
  const [showStyles,setShowStyles]=useState(false);
  const panel=useRef<HTMLElement>(null);
  function styles(open:boolean){
    setShowStyles(open);
    if(panel.current)panel.current.scrollTop=0;
    if(open && window.innerWidth<=950)panel.current?.scrollIntoView({behavior:'smooth'});
  }
  const [preview,setPreview]=useState('');
  useEffect(()=>()=>{if(preview)URL.revokeObjectURL(preview);},[preview]);
  const [source,setSource] = useState('');
  const [name,setName] = useState('');
  const [duration,setDuration] = useState(0);
  const [time,setTime] = useState(0);
  const [clips,setClips] = useState<Clip[]>([]);
  const [history,setHistory] = useState<Edit[]>([]);
  const [edit,setEdit] = useState<Edit>({start:0,end:0,portrait:false,captions:true,lines:[]});
  const currentEdit=useRef(edit);
  currentEdit.current=edit;
  const [notice,setNotice] = useState('Loading source…');
  const [target,setTarget]=useState(30);
  const [moments,setMoments]=useState<ReturnType<typeof findMoments>>([]);
  const [busy,setBusy] = useState(false);
  const [query,setQuery] = useState('');
  const [dirty,setDirty] = useState(false);
  const length = edit.end - edit.start;
  const valid = length >= .25 && length <= 180 && edit.start >= 0 && edit.end <= duration + .1;
  const active = [...edit.lines].reverse().find(l => l.start <= time && l.end > time);
  const cuts=edit.cuts??[];
  const lines=retime(edit.lines,edit.start,edit.end,cuts);
  const text=subtitles(lines);
  const live=useMemo(()=>edit.design?compile(edit.lines,edit.design,edit.start,edit.end,t=>t):[],
    [edit.lines,edit.design,edit.start,edit.end]);
  const exact=edit.lines.length>0 && edit.lines.every(l=>l.wordStarts?.length===l.text.trim().split(/\s+/).length);
  const excerpt=lines.map(l=>l.text.trim()).join(' ');
  const words=excerpt.trim()?excerpt.trim().split(/\s+/).length:0;
  const editedLength=length-cuts.reduce((total,c)=>total+(c.to-c.from)/100,0);
  const undo = useRef<Edit[]>([]);
  const redo = useRef<Edit[]>([]);
  function step(from:Edit[],to:Edit[]){
    const next=from.pop();
    if(next){setMoments([]);to.push(edit);setEdit(next);setDirty(true);setNotice('');}
  }

  useEffect(() => {
    let cancelled = false;
    let url = '';
    async function load() {
      const video = await api.videos.getById(videoId);
      const [blob, candidates, versions, memory, transcript] = await Promise.all([
        media('/videos/'+videoId+'/source'), api.clips.forVideo(videoId), api.studio.revisions(videoId),loadMemory().catch(()=>null),
        video.status === 'COMPLETED' ? api.transcript.forVideo(videoId).catch(() => null) : null
      ]);
      if (cancelled) return;
      setProfile(memory);
      const records: Edit[] = versions.map(v => JSON.parse(v));
      const selected = candidates.find(c => c.id === new URLSearchParams(location.search).get('clip'));
      const initial = records[0] ?? {start:0,end:Math.min(60,video.durationSeconds || 0),
        portrait:false,captions:true,design:memory?.design??presets[0],lines:transcript?.segments || []};
      const savedSelection = selected && records.find(v => v.clipId === selected.id);
      if (savedSelection) setEdit(savedSelection);
      else if (selected) setEdit({...initial,cuts:[],track:undefined,clipId:selected.id,start:selected.startTime,end:Math.min(video.durationSeconds || selected.endTime,selected.endTime)});
      else setEdit(initial);
      setHistory(records);
      setClips(candidates);
      setName(video.originalFilename);
      setDuration(video.durationSeconds || 0);
      url = URL.createObjectURL(blob);
      setSource(url);
      setNotice(video.status === 'COMPLETED' && !transcript ? 'Transcript unavailable. Add captions manually.' : '');
    }
    load().catch(e => { if (!cancelled) setNotice(message(e)); });
    return () => {cancelled = true; if (url) URL.revokeObjectURL(url);};
  },[videoId]);

  useEffect(() => {
    if (!dirty) return;
    function warn(e: BeforeUnloadEvent) { e.preventDefault(); e.returnValue = ''; }
    window.addEventListener('beforeunload',warn);
    return () => window.removeEventListener('beforeunload',warn);
  },[dirty]);

  function seek(t: number) {
    if (player.current) player.current.currentTime = Math.max(0,Math.min(duration,t));
    setTime(t);
  }
  function change(part: Partial<Edit>) {
    if(part.lines)setMoments([]);
    undo.current.push(edit);
    if(undo.current.length>60)undo.current.shift();
    redo.current=[];
    setEdit(e => ({...e,...part,...(part.start!==undefined || part.end!==undefined ? {cuts:[],track:undefined} : {})}));
    setDirty(true);
    setNotice('');
  }
  function lineEdit(i: number, part: Partial<TranscriptSegment>) {
    change({lines:edit.lines.map((l,j) => i===j ? {...l,...part} : l)});
  }
  async function save() {
    const version = {...edit,saved:new Date().toISOString()};
    setBusy(true);
    try {
      await api.studio.save(videoId,version);
      setHistory(h => [version,...h].slice(0,20));
      const address = new URL(location.href);
      if (version.clipId) address.searchParams.set('clip',version.clipId);
      else address.searchParams.delete('clip');
      window.history.replaceState(null,'',address);
      if (currentEdit.current===edit) setDirty(false);
      setNotice('Revision saved');
    } catch(e) {setNotice(message(e));} finally {setBusy(false);}
  }
  async function render(showPreview=false) {
    player.current?.pause();
    setBusy(true);
    setNotice('Rendering MP4…');
    try {
      const v=player.current;
      const cues=edit.design&&edit.captions?compile(edit.lines,edit.design,edit.start,edit.end,t=>outputTime(t-edit.start,cuts)):[];
      const design=edit.design&&cues.length?{...edit.design,cues,aspect:v?.videoWidth&&v.videoHeight?v.videoWidth/v.videoHeight:16/9}:undefined;
      const file = await media('/videos/'+videoId+'/export',{
        design,cuts,track:edit.portrait?edit.track:undefined,start:edit.start,end:edit.end,portrait:edit.portrait,focus:edit.focus??50,style:edit.style??"Classic",normalize:!!edit.normalize,subtitles:edit.captions && !edit.design ? text : ''
      });
      if(showPreview){
        setPreview(URL.createObjectURL(file));
        dialog.current?.showModal();
        setNotice('Preview ready');
        return;
      }
      saveFile(file,'creator-'+(edit.portrait?'vertical':'original')+'.mp4');
      setNotice('Export ready');
    } catch(e) {setNotice(message(e));} finally {setBusy(false);}
  }

  return <main className={s.studio}>
    <dialog className={s.preview} ref={dialog} onClose={()=>setPreview('')}>
      {preview&&<video src={preview} controls playsInline/>}
      <button onClick={()=>dialog.current?.close()}>Back to editor</button>
      <a download="creator-cut.mp4" href={preview}>Download cut ↓</a>
    </dialog>
    <header>
      <Link href={'/projects/'+id+'?tab=video'} onClick={e => {
        if (dirty && !confirm('Leave without saving this revision?')) e.preventDefault();
      }}>← Project</Link>
      <strong>CREATOROS <span>/ Studio</span></strong>
      <span role="status">{notice || (dirty ? 'Unsaved changes' : name)}</span>
      <button disabled={!undo.current.length} onClick={()=>step(undo.current,redo.current)}>Undo</button>
      <button disabled={!redo.current.length} onClick={()=>step(redo.current,undo.current)}>Redo</button>
      <CreatePost profile={profile} videoId={videoId} name={name} excerpt={excerpt}/>
      <button disabled={!valid || busy} onClick={save}>Save revision</button>
      <button className={s.accent} disabled={!valid || busy} onClick={()=>render()}>Export MP4 ↓</button>
    </header>
    <div className={s.workspace}>
      <aside>
        <h2>Highlights</h2>
        {!clips.length && <p>Set your own range below the preview, or process this video from the project.</p>}
        {clips.map(c => <button key={c.id} className={s.card} onClick={() => {
          change({clipId:c.id,start:c.startTime,end:Math.min(duration,c.endTime)}); seek(c.startTime);
        }}>
          <b>#{c.rank} · {c.durationSeconds.toFixed(1)}s</b>
          <span>{stamp(c.startTime).slice(0,8)} — {stamp(c.endTime).slice(0,8)}</span>
          <small>Highlight score {c.score.toFixed(2)}</small>
        </button>)}
        {edit.lines.length>0 && <>
          <label>Target length<select style={{padding:8,marginTop:5}} value={target} onChange={e=>{setTarget(+e.target.value);setMoments([]);}}>
            {[15,30,60,90].map(n=><option value={n} key={n}>Up to {n} seconds</option>)}
          </select></label>
          <button onClick={()=>{
            const result=findMoments(edit.lines,target);
            setMoments(result);
            setNotice(result.length?'Suggested from caption timing and text':'Try a longer target or select a range manually.');
          }}>Find moments offline</button>
          {moments.map((m,i)=><button className={s.card} key={i} onClick={()=>{
            change({start:m.start,end:m.end,clipId:undefined});seek(m.start);
          }}><small>{stamp(m.start).slice(0,8)} · {(m.end-m.start).toFixed(1)}s</small>{m.title}</button>)}
        </>}
        <h2>Frame</h2>
        <div className={s.row}>{[false,true].map(p => <button key={String(p)} aria-pressed={edit.portrait===p}
          onClick={() => change({portrait:p})}>{p?'9:16':'Original'}</button>)}</div>
        {edit.portrait && source && <Reframe key={edit.start+'-'+edit.end} id={videoId} player={player}
          start={edit.start} end={edit.end} time={time} track={edit.track} focus={edit.focus??50}
          apply={change} disabled={busy||!valid} preview={()=>render(true)}/>}
        <Cover player={player} initial={active?.text||name.replace(/\.[^.]+$/,'')}/>
        <h2>Finishing</h2>
        <label><input type="checkbox" checked={!!edit.normalize} onChange={e=>change({normalize:e.target.checked})}/> Level audio on export</label>
        <button className={s.accent} onClick={()=>styles(true)}>Caption styles · {edit.design?.name??edit.style??'Classic'}</button>
        <div className={s.row}>{['Classic','Lime','Box'].map(style=>
          <button style={{padding:'7px 4px'}} key={style} aria-pressed={!edit.design&&style===(edit.style??'Classic')} onClick={()=>change({style,design:undefined,captions:true})}>{style}</button>)}</div>
        <label><input type="checkbox" checked={edit.captions} onChange={e => change({captions:e.target.checked})}/> Burn in captions</label>
        <button disabled={!valid || !text} onClick={() => saveFile(new Blob([text],{type:'text/plain'}),'captions.srt')}>Download SRT ↓</button>
        <h2>Revisions</h2>
        {!history.length && <p>Save an edit to revisit it here.</p>}
        {history.map((v,i) => <button className={s.card} key={i} onClick={() => {
          if (dirty && !confirm('Replace unsaved changes?')) return;
          setMoments([]);undo.current=[];redo.current=[];setEdit(v);seek(v.start);setDirty(false);setNotice('Revision loaded');
        }}>{new Date(v.saved!).toLocaleString()} <span>{(v.end-v.start).toFixed(1)}s · {v.portrait?'Vertical':'Original'}</span></button>)}
      </aside>
      <section>
        <div className={s.stage}>
          <div className={edit.portrait?s.vertical:s.original}>
            {source && <video ref={player} controls playsInline src={source}
              onError={() => setNotice('Browser preview unavailable for this codec. You can still export MP4.')}
              onLoadedMetadata={e => {
                const v=e.currentTarget;
                if (Number.isFinite(v.duration)) {
                  setDuration(v.duration);
                  setEdit(prev => ({...prev,end:Math.min(prev.end || 60,v.duration)}));
                }
                v.currentTime=edit.start;
              }}
              onPlay={e => {if (e.currentTarget.currentTime >= edit.end || e.currentTarget.currentTime < edit.start) seek(edit.start);}}
              onTimeUpdate={e => {
                const v=e.currentTarget;
                setTime(v.currentTime);
                if (!v.paused && v.currentTime >= edit.end) v.pause();
              }}/>}
            {edit.captions && edit.design && source && <AnimatedText player={player} cues={live} design={edit.design} portrait={edit.portrait}/>}
            {edit.captions && !edit.design && active && <div className={s.subtitle} style={{color:edit.style==='Lime'?'#e8ff47':'white',background:edit.style==='Box'?'#000c':undefined}}>{active.text}</div>}
          </div>
        </div>
        <div className={s.transport}>
          <button onClick={() => {seek(edit.start);void player.current?.play();}} disabled={!valid}>▶ Play selection</button>
          <span>{stamp(time).slice(0,11)} / {stamp(duration).slice(0,11)}</span>
          <b>{length.toFixed(2)} s</b>
        </div>
        <div className={s.track}><div style={{left:100*edit.start/(duration||1)+'%',width:100*Math.max(0,length)/(duration||1)+'%'}}/></div>
        {(['start','end'] as const).map(k => <div key={k} className={s.range}>
          <label htmlFor={k}>{k==='start'?'In':'Out'}</label>
          <input aria-label={k+' slider'} type="range" min={0} max={duration} step=".01" value={edit[k]}
            onChange={e => {change({[k]:+e.target.value});seek(+e.target.value);}}/>
          <input id={k} type="number" min={0} step=".01" max={duration} value={+edit[k].toFixed(3)}
            onChange={e => {const t=Math.max(0,Math.min(duration,+e.target.value));change({[k]:t});seek(t);}}/>
          <button onClick={() => change({[k]:time})}>Set here</button>
        </div>)}
        {!valid && <p>Select 0.25 to 180 seconds. The out point must follow the in point.</p>}
        {valid&&<Pauses key={edit.start+'-'+edit.end} id={videoId} start={edit.start} end={edit.end}
          cuts={cuts} apply={cuts=>change({cuts})} seek={seek} busy={busy} preview={()=>render(true)}/>}
      </section>
      <aside ref={panel}>
        <div className={s.row}>
          <button aria-pressed={!showStyles} onClick={()=>styles(false)}>Transcript</button>
          <button aria-pressed={showStyles} onClick={()=>styles(true)}>Styles</button>
        </div>
        {showStyles ? <>
          <h2>Caption presets</h2>
          {profile?.design&&<button onClick={()=>change({design:profile.design!,captions:true})}>Use my style · {profile.design.font}</button>}
          {edit.design&&<RememberStyle profile={profile} design={edit.design} updated={setProfile}/>}
          {!live.length&&<p>{edit.lines.length?'Choose a preset and a range containing speech.':'Import SRT or add a caption under Transcript to see the animation.'}</p>}
          <CaptionStyles value={edit.design??presets[0]} update={design=>change({design,captions:true})}
            disabled={!valid||busy||!edit.captions||!live.length} preview={()=>render(true)} exact={exact}/>
        </> : <>
        <Fixes profile={profile} lines={edit.lines} apply={next=>{change({lines:next});setQuery('');setNotice('Caption fixes applied · Undo to revert');}}/>
        <p>{words} selected words · {valid?Math.round(words*60/editedLength):0} words/min</p>
        <label>Import SRT<input type="file" style={{width:'100%',marginTop:8}} disabled={!duration} accept=".srt" onChange={async e=>{
          const file=e.currentTarget.files?.[0]; e.currentTarget.value='';
          if(!file)return;
          try {
            if(file.size>700000) throw new Error('Choose a subtitle file smaller than 700 KB.');
            const lines=parseCaptions(await file.text(),duration);
            if(!lines.length)throw new Error('No valid SRT cues within this video.');
            if(edit.lines.length&&!confirm('Replace the current captions with this subtitle file?'))return;
            change({lines});setQuery('');setNotice('Imported '+lines.length+' captions');
          }catch(e){setNotice(message(e));}
        }}/></label>
        <button disabled={!edit.lines.length} onClick={()=>{
          change({lines:shorten(edit.lines)});
          setNotice('Shorter captions use estimated timing. Undo to revert.');
        }}>Split long captions</button>
        <button disabled={!edit.lines.length} onClick={()=>saveFile(new Blob([edit.lines.map(l=>l.text).join('\n')],{type:'text/plain'}),'transcript.txt')}>Full transcript ↓</button>
        <input type="search" placeholder="Find spoken words" aria-label="Find spoken words" value={query} onChange={e=>setQuery(e.target.value)}/>
        <button disabled={!valid} onClick={() => {
          setQuery('');
          change({lines:[...edit.lines,{start:edit.start,end:edit.end,text:''}]});
        }}>+ Caption selected range</button>
        <p>Click a timestamp to seek. Clear a line to omit it from the export.</p>
        {edit.lines.map((line,i) => line.text.toLowerCase().includes(query.toLowerCase()) &&
          <div key={i} className={s.line} data-active={active===line}>
            <div className={s.row}>
              <button onClick={() => seek(line.start)}>{stamp(line.start).slice(0,8)}</button>
              <button onClick={() => {change({start:line.start});seek(line.start);}}>In</button>
              <button onClick={() => change({end:Math.min(duration,line.end)})}>Out</button>
            </div>
            <textarea aria-label={'Caption '+(i+1)} rows={3} value={line.text} onChange={e=>lineEdit(i,{text:e.target.value})}/>
          </div>)}
        </>}
      </aside>
    </div>
  </main>;
}
