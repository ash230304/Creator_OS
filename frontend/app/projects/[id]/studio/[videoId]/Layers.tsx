import {useRef,useState} from 'react';
import {upload} from '@/lib/api';
import {adjust,arrange,clamp,newLayer,original,type Asset,type Layer,type Mix} from '@/lib/layers';
import s from './studio.module.css';

type Props={id:string;mix?:Mix;length:number;busy:boolean;apply:(m:Mix)=>void;preview:()=>void};
export function Layers({id,mix=original,length,busy,apply,preview}:Props){
  const [selected,select]=useState(0);
  const [loading,setLoading]=useState(false);
  const [notice,setNotice]=useState('');
  const [drag,setDrag]=useState<{index:number;x:number;start:number}>();
  const file=useRef<HTMLInputElement>(null);
  const latest=useRef(mix);
  latest.current=mix;
  const layers=mix.layers;
  const index=Math.min(selected,layers.length-1);
  const layer=layers[index];
  const locked=loading||busy;
  const update=(patch:Partial<Layer>,at=index)=>apply({...mix,layers:layers.map((l,i)=>i===at?adjust(l,patch,length):l)});
  async function add(files:File[]){
    if(!files.length)return;
    if(layers.length+files.length>8){setNotice('Use up to eight layers.');return;}
    setLoading(true);
    const added:Layer[]=[];
    try{
      for(const f of files){
        setNotice('Importing '+f.name+'…');
        const form=new FormData();
        form.append('file',f);
        const asset=await upload<Asset>('/videos/'+id+'/layers',form);
        added.push(newLayer(length,f.name,asset));
      }
      setNotice('Imported '+added.length+'. Set start times to stagger overlapping layers.');
    }catch(e){setNotice(e instanceof Error?e.message:'Import failed.');}
    finally{
      setLoading(false);
      if(added.length){
        const base=latest.current;
        apply({...base,layers:[...base.layers,...added].slice(0,8)});
        select(base.layers.length);
      }
    }
  }
  function number(label:string,key:'duration'|'offset'|'start'|'fade'|'x'|'y'|'width'|'volume',min:number,max:number,step=.01){
    return <label>{label}<input type="number" min={min} max={max} step={step}
      key={index+'-'+key+'-'+layer[key]} defaultValue={+layer[key].toFixed(3)}
      onKeyDown={e=>{if(e.key==='Enter')e.currentTarget.blur();}}
      onBlur={e=>{
        const value=clamp(Number(e.target.value),min,max);
        const n=step===1?Math.round(value):value;
        if(n!==+layer[key].toFixed(3))update({[key]:n});
        e.target.value=String(n);
      }}/></label>;
  }
  return <div className={s.timeline}>
    <div className={s.row}><strong>Layers · {layers.length}/8</strong>
      <button disabled={locked||layers.length>=8} onClick={()=>file.current?.click()}>Import media</button>
      <button disabled={locked||layers.length>=8} onClick={()=>{select(layers.length);apply({...mix,layers:[...layers,newLayer(length,'Title')]});}}>Add text</button>
      <button disabled={locked} onClick={preview}>Preview mix</button>
    </div>
    <input ref={file} type="file" hidden multiple aria-label="Import layer files" accept="video/*,audio/*,image/png,image/jpeg,image/webp"
      onChange={e=>{const files=Array.from(e.target.files??[]);e.target.value='';void add(files);}}/>
    <p>Import video, music or images. Drag bars to move them on the finished timeline. Later layers appear on top, including over captions.</p>
    <div className={s.row}>
      <label>Source audio {mix.volume}%<input aria-label="Source volume" type="range" min={0} max={150} step={5} disabled={locked}
        value={mix.volume} onChange={e=>apply({...mix,volume:+e.target.value})}/></label>
      <label>Transition<select aria-label="Transition" value={mix.fade} disabled={locked} onChange={e=>apply({...mix,fade:+e.target.value})}>
        <option value={0}>Hard cut</option>{[.15,.3,.5,1].map(v=><option key={v} value={v}>Dip to black · {v}s</option>)}
      </select></label>
    </div>
    {layers.map((l,i)=>{
      const t=drag?.index===i?drag.start:l.start;
      return <div key={i} className={s.lane}>
        <button aria-pressed={i===index} disabled={locked} onClick={()=>select(i)}>{i+1} · {l.kind}</button>
        <div><b title={l.name} data-kind={l.kind}
          style={{left:100*Math.min(t/length,.97)+'%',width:100*Math.max(.03,Math.min(l.duration,length-t)/length)+'%'}}
          onPointerDown={e=>{if(locked)return;select(i);e.currentTarget.setPointerCapture(e.pointerId);setDrag({index:i,x:e.clientX,start:l.start});}}
          onPointerMove={e=>{if(drag?.index===i)setDrag({...drag,start:clamp(l.start+(e.clientX-drag.x)*length/e.currentTarget.parentElement!.clientWidth,0,length-l.duration)});}}
          onPointerUp={()=>{if(drag?.index===i&&drag.start!==l.start)update({start:+drag.start.toFixed(3)},i);setDrag(undefined);}}
          onPointerCancel={()=>setDrag(undefined)}>{t.toFixed(2)}s · {l.text||l.name}</b></div>
      </div>;
    })}
    {layer&&<fieldset className={s.layerFields} disabled={locked}>
      <legend>{layer.name}</legend>
      {layer.kind==='text'&&<label>Overlay text<textarea rows={2} maxLength={200} value={layer.text} onChange={e=>update({text:e.target.value})}/></label>}
      <div className={s.numbers}>
        {number('Start (s)','start',0,length-.1)}
        {number('Duration (s)','duration',.1,length)}
        {!!layer.available&&number('Media in (s)','offset',0,layer.available-.1)}
        {number('Fade (s)','fade',0,2)}
        {layer.kind!=='music'&&<>
          {number(layer.kind==='text'?'Text size':'Width %','width',5,100,1)}
          {number('Position X %','x',0,100,1)}
          {number('Position Y %','y',0,100,1)}
        </>}
        {!!layer.available&&number('Volume %','volume',0,150,1)}
      </div>
      {layer.kind==='video'&&<p>100% fills the frame. Reduce width for picture-in-picture. Imported video audio starts muted.</p>}
      <div className={s.row}>
        {[-1,1].map(dir=><button key={dir} disabled={!layers[index+dir]} onClick={()=>{apply(arrange(mix,index,dir));select(index+dir);}}>{dir<0?'Move back':'Move forward'}</button>)}
        <button onClick={()=>{apply({...mix,layers:layers.filter((_,i)=>i!==index)});select(Math.max(0,index-1));}}>Remove layer</button>
      </div>
    </fieldset>}
    {layers.some(l=>l.start+l.duration>length+.001)&&<p>Layers outside the current timeline are clipped or skipped. Adjust their start and duration to bring them back.</p>}
    {notice&&<p role="status">{notice}</p>}
  </div>;
}
