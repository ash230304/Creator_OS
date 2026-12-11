'use client';
import {useRef,useState} from 'react';
import type {TranscriptSegment} from '@/lib/types';
import {saveFile} from '@/lib/api';
import s from './tools.module.css';

function seconds(value:string) {
  const [h,m,t]=value.replace(',','.').split(':').map(Number);
  return 3600*h+60*m+t;
}
export function parseCaptions(input:string,duration:number){
  const result:TranscriptSegment[]=[];
  const pattern=/^(\d{1,2}:\d\d:\d\d[.,]\d{3})\s*-->\s*(\d{1,2}:\d\d:\d\d[.,]\d{3})/;
  for(const cue of input.trim().replace(/\r/g,'').split(/\n\s*\n/)){
    const lines=cue.split('\n');
    const index=lines.findIndex(line=>pattern.test(line));
    if(index<0) continue;
    const [,a,b]=lines[index].match(pattern)!;
    const start=seconds(a),end=Math.min(duration,seconds(b));
    const text=lines.slice(index+1).join(' ').trim();
    if(end>start && text)result.push({start,end,text});
  }
  return result.sort((a,b)=>a.start-b.start);
}

export function Cover({player,initial}:{player:React.RefObject<HTMLVideoElement|null>,initial:string}){
  const ref=useRef<HTMLDialogElement>(null);
  const canvas=useRef<HTMLCanvasElement>(null);
  const [title,setTitle]=useState('');
  const [accent,setAccent]=useState('#e8ff47');
  const [error,setError]=useState('');
  function draw(label:string,tint:string){
    const el=canvas.current!, video=player.current;
    const ctx=el.getContext('2d');
    if(!ctx||!video||video.readyState<2){setError('Play or seek to a frame first.');return;}
    setError('');
    const scale=Math.max(el.width/video.videoWidth,el.height/video.videoHeight);
    const w=video.videoWidth*scale,h=video.videoHeight*scale;
    ctx.drawImage(video,(1280-w)/2,(720-h)/2,w,h);
    const gradient=ctx.createLinearGradient(0,0,1100,0);
    gradient.addColorStop(0,'rgba(0,0,0,.92)');gradient.addColorStop(1,'rgba(0,0,0,.05)');
    ctx.fillStyle=gradient;ctx.fillRect(0,0,1280,720);
    ctx.fillStyle=tint;ctx.fillRect(70,135,100,12);
    let lines:string[]=[];
    for(let size=100;size>=44;size-=4){
      ctx.font='900 '+size+'px system-ui';
      lines=[''];
      for(const word of label.trim().split(/\s+/)){
        const i=lines.length-1;
        const next=(lines[i]+' '+word).trim();
        if(ctx.measureText(next).width>780 && lines[i]) lines.push(word);
        else lines[i]=next;
      }
      if(lines.length*size*1.1<440){
        lines.forEach((line,i)=>{
          ctx.fillStyle=i===lines.length-1?tint:'white';
          ctx.fillText(line,64,195+(i+.8)*size*1.1,780);
        });
        break;
      }
    }
  }
  return <>
    <button onClick={()=>{
      player.current?.pause();
      const text=title||initial.slice(0,75);
      setTitle(text);ref.current?.showModal();draw(text,accent);
    }}>Design thumbnail</button>
    <dialog className={s.modal} ref={ref}>
      <div className={s.form}>
        <div className={s.row}><h2>Thumbnail</h2><button onClick={()=>ref.current?.close()}>Close</button></div>
        <canvas width={1280} height={720} style={{width:'100%',borderRadius:8}} ref={canvas}/>
        <p>{error||'Uses the current video frame. Seek in the player to pick another.'}</p>
        <label>Cover headline<input value={title} maxLength={75} onChange={e=>{setTitle(e.target.value);draw(e.target.value,accent);}}/></label>
        <div className={s.row}>
          {['#e8ff47','#67e8f9','#ff9466','#f0abfc','#ffffff'].map(t=><button key={t} aria-label={'Use '+t} style={{background:t,height:32,width:32,borderRadius:'50%'}} onClick={()=>{setAccent(t);draw(title,t);}}/>)}
        </div>
        <button disabled={!!error} onClick={()=>canvas.current?.toBlob(b=>{if(b)saveFile(b,'thumbnail.png');})}>Download PNG ↓</button>
      </div>
    </dialog>
  </>;
}
