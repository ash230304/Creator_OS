import {useEffect,useMemo,useRef,useState,type PointerEvent} from 'react';
import {request} from '@/lib/api';
import {locate,movePart,sourceAt,span,splitPart,total,type Part} from '@/lib/timeline';
import {outputTime,type Cut} from '@/lib/pauses';
import type {StudioEdit} from './edit';
import s from './studio.module.css';

type Props={id:string;edit:StudioEdit;cuts:Cut[];time:number;busy:boolean;seek:(t:number)=>void;
  change:(part:Partial<StudioEdit>)=>void;preview:()=>void;undo:()=>void;redo:()=>void};

export function Timeline({id,edit,cuts,time,busy,seek,change,preview,undo,redo}:Props){
  const {start,end,lines}=edit;
  const length=outputTime(end-start,cuts);
  const parts=edit.sequence??[{from:0,to:length}];
  const duration=total(parts);
  const [zoom,setZoom]=useState(1);
  const [levels,setLevels]=useState<number[]>([]);
  const [frames,setFrames]=useState<number[]>([]);
  const [message,setMessage]=useState('');
  const [loading,setLoading]=useState(false);
  const [drag,setDrag]=useState<{type:string;index:number;x:number;delta:number}>();
  const board=useRef<HTMLDivElement>(null);
  const at=outputTime(time-start,cuts);
  const index=parts.findIndex(p=>at>=p.from-.000001&&at<p.to-.000001);
  const offset=(i:number)=>total(parts.slice(0,i));
  const position=index<0?0:offset(index)+at-parts[index].from;
  const pct=(v:number)=>100*v/duration+'%';
  const source=(v:number)=>start+sourceAt(v,cuts);
  const clamp=(v:number)=>Math.min(duration-.00001,Math.max(0,v));
  function jump(t:number){seek(source(locate(parts,clamp(t)).at));}
  function commit(sequence:Part[],focus:number){
    setMessage('');
    change({sequence});
    seek(source(sequence[focus].from));
  }
  function split(){
    const next=splitPart(parts,index,at);
    if(next===parts){setMessage('Keep at least 0.25s on each side of a split. Maximum 12 clips.');return;}
    commit(next,index+1);
  }
  function step(dir:number){
    if(!frames.length){setMessage('Load frame times first.');return;}
    const order=dir>0?parts:[...parts].reverse();
    for(const p of order){
      if(index>=0 && (parts.indexOf(p)-index)*dir<0)continue;
      const ok=(t:number)=>{
        const v=outputTime(t-start,cuts);
        return v>=p.from-.000001&&v<p.to-.000001 && !cuts.some(c=>t-start>=c.from/100&&t-start<c.to/100)
          && (p!==parts[index]||(t-time)*dir>.0001);
      };
      const t=dir>0?frames.find(ok):frames.findLast(ok);
      if(t!==undefined){seek(t);return;}
    }
  }
  useEffect(()=>{
    function key(e:KeyboardEvent){
      if(busy||e.altKey||document.querySelector('dialog[open]')||
        (e.target as HTMLElement)?.closest('input,select,textarea,[contenteditable],video'))return;
      if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'){e.preventDefault();if(e.shiftKey)redo();else undo();return;}
      if(e.ctrlKey||e.metaKey)return;
      if(e.key.toLowerCase()==='s')split();
      else if(e.key===','||e.key==='.')step(e.key==='.'?1:-1);
      else return;
      e.preventDefault();
    }
    window.addEventListener('keydown',key);
    return ()=>window.removeEventListener('keydown',key);
  });
  async function analyse(){
    setLoading(true);setMessage('');
    const load=(path:string)=>request<number[]>('/videos/'+id+'/'+path+'?start='+start+'&end='+end);
    const f=await load('frames').catch(()=>[]);
    const peaks=await load('levels').catch(()=>[]);
    setFrames(f);setLevels(peaks);setLoading(false);
    setMessage([f.length?f.length+' frames':'Frame times unavailable',peaks.length?'Waveform ready':'No readable audio'].join(' · '));
  }
  const wave=useMemo(()=>{
    if(!levels.length)return [];
    const n=Math.ceil(300*zoom);
    return Array.from({length:n},(_,i)=>{
      const center=sourceAt(locate(parts,(i+.5)*duration/n).at,cuts)*100;
      const half=duration*50/n;
      const peak=Math.max(-96,...levels.slice(Math.max(0,Math.floor(center-half)),Math.ceil(center+half)));
      return Math.max(3,100+peak*1.6);
    });
  },[levels,zoom,duration,parts,cuts]);
  function begin(e:PointerEvent,type:string,i:number){
    if(busy)return;
    e.currentTarget.setPointerCapture(e.pointerId);
    setDrag({type,index:i,x:e.clientX,delta:0});
  }
  const delta=(e:PointerEvent)=>drag?(e.clientX-drag.x)*duration/board.current!.getBoundingClientRect().width:0;
  function release(e:PointerEvent){
    if(!drag)return;
    const i=drag.index,d=delta(e);
    setDrag(undefined);
    if(drag.type==='caption'){
      const l=lines[i];
      if(Math.abs(d)<.01){seek(l.start);return;}
      const anchor=outputTime(l.start-start,cuts);
      const owner=parts.find(p=>anchor>=p.from&&anchor<p.to);
      if(!owner)return;
      const shift=Math.max(start-l.start,Math.min(end-l.end,source(locate(parts,clamp(offset(parts.indexOf(owner))+anchor-owner.from+d)).at)-l.start));
      change({lines:lines.map((line,k)=>k!==i?line:{...line,start:line.start+shift,end:line.end+shift,
        wordStarts:line.wordStarts?.map(t=>t+shift)})});
      seek(l.start+shift);return;
    }
    const p=parts[i];
    if(drag.type==='move'){
      if(Math.abs(e.clientX-drag.x)<5){seek(source(p.from));return;}
      const destination=locate(parts,clamp((e.clientX-board.current!.getBoundingClientRect().left)*duration/board.current!.getBoundingClientRect().width)).index;
      if(i!==destination)commit(movePart(parts,i,destination),destination);
      return;
    }
    const low=Math.max(0,...parts.filter(x=>x.to<=p.from).map(x=>x.to));
    const high=Math.min(length,...parts.filter(x=>x.from>=p.to).map(x=>x.from));
    const trimmed=drag.type==='left'?{...p,from:Math.min(p.to-.25,Math.max(low,p.from+d))}:
      {...p,to:Math.max(p.from+.25,Math.min(high,p.to+d))};
    if(Math.abs(d)>.001)commit(parts.map((x,k)=>k===i?trimmed:x),i);
  }
  return <div className={s.timeline}>
    <div className={s.row}><strong>Timeline · {duration.toFixed(2)}s</strong>
      <button disabled={busy} onClick={split}>Split</button>
      <button disabled={busy} onClick={preview}>Preview timeline</button>
      <button disabled={busy||!edit.sequence} onClick={()=>change({sequence:undefined})}>Reset order & trims</button>
    </div>
    <div className={s.row}>
      <button disabled={loading} onClick={analyse}>{loading?'Reading…':'Load frames & audio'}</button>
      <button aria-label="Previous frame" disabled={!frames.length} onClick={()=>step(-1)}>◀</button>
      <button aria-label="Next frame" disabled={!frames.length} onClick={()=>step(1)}>▶</button>
      <label>Zoom {zoom}× <input type="range" aria-label="Timeline zoom" min="1" max="8" value={zoom} onChange={e=>setZoom(+e.target.value)}/></label>
    </div>
    <div className={s.scroll}>
      <div ref={board} className={s.board} style={{width:zoom*100+'%'}}
        onPointerMove={e=>{if(drag)setDrag({...drag,delta:e.clientX-drag.x});}} onPointerUp={release} onPointerCancel={()=>setDrag(undefined)}>
        <div className={s.ruler} onClick={e=>jump((e.clientX-e.currentTarget.getBoundingClientRect().left)*duration/e.currentTarget.clientWidth)}>
          {Array.from({length:5*zoom},(_,i)=><span key={i}>{(duration*i/(5*zoom)).toFixed(2)}</span>)}
        </div>
        {parts.map((p,i)=><div key={i} className={s.segment} data-active={i===index}
          style={{left:pct(offset(i)),width:pct(span(p)),transform:drag?.type==='move'&&drag.index===i?'translateX('+drag.delta+'px)':undefined}}>
          <i onPointerDown={e=>begin(e,'left',i)}/>
          <b onPointerDown={e=>begin(e,'move',i)}>#{i+1} · {source(p.from).toFixed(2)}s</b>
          <i onPointerDown={e=>begin(e,'right',i)}/>
        </div>)}
        <div className={s.envelope}>{wave.map((h,i)=><i key={i} style={{height:h+'%'}}/>)}</div>
        {parts.map((p,i)=>lines.map((l,k)=>{
          const a=outputTime(l.start-start,cuts),b=outputTime(l.end-start,cuts);
          const from=Math.max(a,p.from),to=Math.min(b,p.to);
          if(!l.text.trim()||to-from<.001)return null;
          return <div className={s.cue} key={i+'-'+k} title={l.text} onPointerDown={e=>begin(e,'caption',k)}
            style={{left:pct(offset(i)+from-p.from),width:pct(to-from),transform:drag?.type==='caption'&&drag.index===k?'translateX('+drag.delta+'px)':undefined}}>{l.text}</div>;
        }))}
        {index>=0&&<div className={s.needle} style={{left:pct(position)}}/>}
      </div>
    </div>
    {drag && <strong>{drag.type==='left'?'Trim start':drag.type==='right'?'Trim end':drag.type==='move'?'Move clip':'Move caption'} · {(drag.delta*duration/(board.current?.clientWidth||1)).toFixed(2)}s</strong>}
    <p>Click the ruler to seek. Drag clips to reorder, edges to trim and captions to retime. S splits. Comma and period step frames. ⌘/Ctrl Z undoes.</p>
    <p>Player shows source. Preview timeline renders your order. Changing the source range or cleanup cuts resets the arrangement.</p>
    {message&&<p role="status">{message}</p>}
  </div>;
}
