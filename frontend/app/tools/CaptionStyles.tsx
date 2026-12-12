'use client';
import {useEffect,useRef,useState,type RefObject} from 'react';
import {fonts,motions,presets,type Cue,type Design} from '@/lib/captions';
import s from './captions.module.css';

export function CaptionStyles({value,update,preview,disabled,exact}:{value:Design;update:(design:Design)=>void;preview:()=>void;disabled:boolean;exact:boolean}){
  const set=(diff:Partial<Design>)=>update({...value,...diff});
  return <div className={s.controls}>
    <div className={s.gallery}>
      {presets.map(p=><button type="button" key={p.name} aria-label={p.name} aria-pressed={p.name===value.name}
        onClick={()=>update({...p,position:value.position})}>
        <span style={{fontFamily:p.font,textTransform:p.caps?'uppercase':'none'}}>
          <b style={{color:p.accent,background:p.motion==='box'?'#070707':undefined}}>{p.name}</b>
        </span>
        <small>{motions[p.motion]}</small>
      </button>)}
    </div>
    <label>Font<select aria-label="Caption font" value={value.font} style={{fontFamily:value.font}}
      onChange={e=>set({font:e.target.value as Design['font']})}>
      {fonts.map(f=><option key={f} style={{fontFamily:f}}>{f}</option>)}
    </select></label>
    <label>Motion<select value={value.motion} onChange={e=>set({motion:e.target.value as Design['motion']})}>
      {Object.entries(motions).map(([id,label])=><option key={id} value={id}>{label}</option>)}
    </select></label>
    <div className={s.colors}>
      {['#e8ff47','#ffffff','#ff7958','#7effcb','#69e8ff','#fca4e8'].map(color=>
        <button key={color} aria-label={'Accent '+color} style={{background:color}} onClick={()=>set({accent:color})}/>)}
      <input aria-label="Custom caption color" type="color" value={value.accent} onChange={e=>set({accent:e.target.value})}/>
    </div>
    <label>Size · {value.size}%<input type="range" min={70} max={140} step={5} value={value.size} onChange={e=>set({size:+e.target.value})}/></label>
    <label>Vertical position · {value.position}%<input type="range" min={15} max={85} value={value.position} onChange={e=>set({position:+e.target.value})}/></label>
    {!['punch','rise'].includes(value.motion)&&<label>Words per group · {value.group}<input type="range" min={1} max={5} value={value.group} onChange={e=>set({group:+e.target.value})}/></label>}
    <label><input type="checkbox" checked={value.caps} onChange={e=>set({caps:e.target.checked})}/> Uppercase</label>
    <button disabled={disabled} onClick={preview}>Preview rendered captions</button>
    <p>{exact?'Using transcript word timestamps.':'Missing word timestamps are estimated from each caption.'} SRT files contain plain text and timing.</p>
  </div>;
}

export function AnimatedText({design,cues,player,portrait}:{design:Design;cues:Cue[];player:RefObject<HTMLVideoElement|null>;portrait:boolean}){
  const [area,setArea]=useState({width:0,height:0});
  const [cue,setCue]=useState<Cue>();
  const text=useRef<HTMLDivElement>(null);
  useEffect(()=>{
    const v=player.current;if(!v)return;
    function resize(){
      if(!v)return;
      const ratio=v.videoWidth/v.videoHeight || 16/9;
      const width=portrait?v.clientWidth:Math.min(v.clientWidth,v.clientHeight*ratio);
      setArea({width,height:portrait?v.clientHeight:width/ratio});
    }
    const observer=new ResizeObserver(resize);
    observer.observe(v);v.addEventListener('loadedmetadata',resize);resize();
    let frame=0;
    let last:Cue|undefined;
    function tick(){
      if(!v)return;
      const t=v.currentTime;
      const current=cues.find(c=>c.start<=t&&t<c.end);
      if(last!==current){last=current;setCue(current);}
      if(current&&text.current){
        const progress=Math.min(1,(t-current.start)/Math.min(.145,(current.end-current.start)*.6));
        text.current.style.transform=design.motion==='punch'?'scale('+(0.7+0.3*progress)+')':
          design.motion==='rise'?'translateY('+((1-progress)*.4)+'em)':'none';
        text.current.style.opacity=design.motion==='rise'?String(Math.min(1,progress*2)):'1';
      }
      if(!v.paused)frame=requestAnimationFrame(tick);
    }
    function sync(){cancelAnimationFrame(frame);tick();}
    setCue(undefined);sync();
    v.addEventListener('play',sync);v.addEventListener('seeked',sync);v.addEventListener('pause',sync);
    return ()=>{cancelAnimationFrame(frame);observer.disconnect();v.removeEventListener('play',sync);v.removeEventListener('pause',sync);
      v.removeEventListener('seeked',sync);v.removeEventListener('loadedmetadata',resize);};
  },[player,cues,design.motion,portrait]);
  if(!cue || !area.width)return null;
  const {before,word,after}=cue;
  const n=[before,word,after].filter(Boolean).join(' ').length;
  const size=Math.min(Math.min(area.height*78/1080,area.width*.103)*design.size/100,area.width*1.13/n);
  return <div className={s.overlay} style={{width:area.width*.93,top:'calc(50% + '+(area.height*(design.position-50)/100)+'px)',fontFamily:design.font,fontSize:size}}>
    <div ref={text}><span className={design.motion==='box'?s.box:undefined}>
      {before&&<span style={{color:design.motion==='sweep'?design.accent:'white'}}>{before} </span>}
      <span style={{color:design.accent}}>{word}</span>
      {after&&design.motion!=='build'&&' '+after}
    </span></div>
  </div>;
}
