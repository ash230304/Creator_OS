'use client';
import {useState} from 'react';
import {request} from '@/lib/api';
import {detectPauses,outputTime,type Cut} from '@/lib/pauses';
import s from './studio.module.css';

type Props={id:string;start:number;end:number;cuts:Cut[];apply:(cuts:Cut[])=>void;seek:(t:number)=>void;
  preview:()=>void;busy:boolean};

export function Pauses({id,start,end,cuts,apply,seek,preview,busy}:Props){
  const [levels,setLevels]=useState<number[]>([]);
  const [threshold,setThreshold]=useState(-40);
  const [minimum,setMinimum]=useState(70);
  const [loading,setLoading]=useState(false);
  const [note,setNote]=useState('');
  const length=end-start;
  const result=outputTime(length,cuts);
  async function scan(){
    setLoading(true);setNote('');
    try{
      const data=await request<number[]>('/videos/'+id+'/levels?start='+start+'&end='+end);
      setLevels(data);
      if(!data.length)setNote('No audio samples found in the selection.');
    }catch(e){setNote(e instanceof Error?e.message:'Could not read audio.');}
    finally{setLoading(false);}
  }
  const candidates=levels.length?detectPauses(levels,threshold,minimum):cuts;
  const key=(c:Cut)=>c.from+'-'+c.to;
  const selected=new Set(cuts.map(key));
  const peaks=[];
  const width=Math.max(1,Math.ceil(levels.length/240));
  for(let i=0;i<levels.length;i+=width)peaks.push(Math.max(...levels.slice(i,i+width)));
  return <div className={s.pauses}>
    <div className={s.row}>
      <strong>Pause editor</strong>
      <span>{cuts.length?length.toFixed(2)+'s → '+result.toFixed(2)+'s':'Local audio analysis'}</span>
      {!levels.length&&<button disabled={loading} onClick={scan}>{loading?'Scanning…':'Scan pauses'}</button>}
      {cuts.length>0&&<button disabled={busy} onClick={preview}>Preview cut</button>}
    </div>
    {note&&<p role="alert">{note}</p>}
    {!!levels.length&&<>
      <div className={s.wave} aria-label="Waveform with selected pauses highlighted">
        {peaks.map((db,i)=><i key={i} style={{height:Math.max(4,(db+65)*1.6)+'%'}}/>)}
        {cuts.map(c=><b key={key(c)} style={{left:c.from/length+'%',width:(c.to-c.from)/length+'%'}}/>)}
      </div>
      <div className={s.row}>
        <label>Quiet below<select value={threshold} onChange={e=>setThreshold(+e.target.value)}>
          {[-50,-45,-40,-35,-30].map(n=><option key={n} value={n}>{n} dB</option>)}</select></label>
        <label>Minimum gap<select value={minimum} onChange={e=>setMinimum(+e.target.value)}>
          {[50,70,100,150,200].map(n=><option key={n} value={n}>{n/100}s</option>)}</select></label>
        <button disabled={!candidates.length} onClick={()=>apply(candidates)}>Apply {candidates.length} pauses</button>
      </div>
      <p>{candidates.length?'Keeps 0.15s on either side. Apply to replace existing pause cuts.':'No matching pauses. Adjust the settings or select a different range.'}</p>
    </>}
    {(!!cuts.length||!!candidates.length)&&<>
      <div className={s.gaps}>{candidates.map(c=><div key={key(c)}>
        <label><input type="checkbox" checked={selected.has(key(c))} onChange={e=>{
          const next=selected.has(key(c))?cuts.filter(x=>key(x)!==key(c)):
            [...cuts.filter(x=>x.to<c.from||x.from>c.to),c].sort((a,b)=>a.from-b.from);
          if(next.length<=64)apply(next);
        }}/>Cut {((c.to-c.from)/100).toFixed(2)}s</label>
        <button onClick={()=>seek(Math.max(start,start+c.from/100-.5))}>Go to {(start+c.from/100).toFixed(2)}s</button>
      </div>)}</div>
      {cuts.length>0&&<><button onClick={()=>apply([])}>Clear pause cuts</button>
        <p>The main player shows the source. Preview cut renders the edited MP4. Changing the range resets cuts.</p></>}
    </>}
  </div>;
}
