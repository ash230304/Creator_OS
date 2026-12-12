'use client';

import {useEffect,useRef,useState,type RefObject} from 'react';
import {atTime,cropFocus,correct} from '@/lib/reframe';
import {request} from '@/lib/api';
import s from './studio.module.css';

type Props={
  id:string;player:RefObject<HTMLVideoElement|null>;start:number;end:number;time:number;
  focus:number;track?:number[];disabled:boolean;preview:()=>void;
  apply:(edit:{track?:number[],focus?:number})=>void;
};
export function Reframe({id,player,start,end,time,focus,track,disabled,preview,apply}:Props){
  const [loading,setLoading]=useState(false);
  const [message,setMessage]=useState('');
  const [aspect,setAspect]=useState(0);
  const canvas=useRef<HTMLCanvasElement>(null);
  const alive=useRef(true);
  const position=track?atTime(track,time-start):focus;

  useEffect(()=>{
    alive.current=true;
    const video=player.current;
    if(!video)return;
    let frame=0;
    function draw(){
      if(!video||video.readyState<2||!canvas.current)return;
      const ratio=video.videoWidth/video.videoHeight;
      setAspect(ratio);
      const current=track?atTime(track,video.currentTime-start):focus;
      video.style.objectPosition=current+'% center';
      const el=canvas.current;
      const ctx=el.getContext('2d');
      if(!ctx)return;
      const w=el.width,h=Math.round(w/ratio);
      if(el.height!==h)el.height=h;
      ctx.drawImage(video,0,0,w,h);
      const span=Math.min(w,h*9/16);
      const left=(w-span)*current/100;
      ctx.fillStyle='rgba(0,0,0,0.62)';
      ctx.fillRect(0,0,left,h);ctx.fillRect(left+span,0,w-left-span,h);
      ctx.strokeStyle='#e8ff47';ctx.lineWidth=4;ctx.strokeRect(left+2,2,span-4,h-4);
    }
    function loop(){
      draw();
      if(video&&!video.paused)frame=requestAnimationFrame(loop);
    }
    function play(){cancelAnimationFrame(frame);loop();}
    video.addEventListener('play',play);
    video.addEventListener('loadeddata',draw);
    video.addEventListener('seeked',draw);
    play();
    return ()=>{
      alive.current=false;
      video.removeEventListener('play',play);
      video.removeEventListener('loadeddata',draw);
      video.removeEventListener('seeked',draw);
      cancelAnimationFrame(frame);
      video.style.objectPosition='50% center';
    };
  },[player,track,focus,start]);
  async function scan(){
    const v=player.current;
    if(!v)return;
    v.pause();setLoading(true);setMessage('');
    try{
      const result=await request<{centres:number[],audioUsed:boolean}>('/videos/'+id+'/reframe?start='+start+'&end='+end);
      if(!alive.current)return;
      if(!result.centres.length){setMessage('No clear movement found. Pick the subject in the frame above.');return;}
      apply({track:result.centres.map(x=>cropFocus(x,aspect))});
      v.currentTime=start;
      setMessage(result.audioUsed?'Tracked motion during audible sections.':'Tracked motion only. No clear audio detected.');
    }catch(e){setMessage(e instanceof Error?e.message:'Scan failed.');}
    finally{setLoading(false);}
  }
  function adjust(value:number){
    const v=player.current;
    v?.pause();
    if(track)apply({track:correct(track,(v?.currentTime??time)-start,value)});
    else apply({focus:value});
  }
  return <div className={s.reframe}>
    <canvas ref={canvas} width={480} height={270} aria-label="Source frame with vertical crop" onClick={e=>{
      if(loading||!aspect)return;
      const box=e.currentTarget.getBoundingClientRect();
      adjust(cropFocus((e.clientX-box.left)/box.width,aspect));
    }}/>
    {aspect>0&&aspect<=9/16?<p>This video already fills the vertical frame.</p>:<>
      <button disabled={loading||disabled||!aspect} onClick={scan}>
        {loading?'Scanning motion…':track?'Rescan speaker':'Auto reframe'}
      </button>
      <label>{track?'Adjust here':'Horizontal focus'} · {Math.round(position)}%
        <input type="range" disabled={loading} min={0} max={100} value={Math.round(position)}
          onChange={e=>adjust(+e.target.value)}/>
      </label>
      {track&&<div className={s.row}>
        <button disabled={disabled||loading} onClick={preview}>Preview crop</button>
        <button disabled={loading} onClick={()=>{apply({track:undefined,focus:Math.round(position)});setMessage('');}}>Lock here</button>
      </div>}
      <p>{track?'Click the source frame to correct the crop near this time. Changing the range resets tracking.':'Follows visible movement. Best for a fixed camera and one speaker.'}</p>
      {message&&<p role="status">{message}</p>}
    </>}
  </div>;
}
