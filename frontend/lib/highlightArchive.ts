import {Zip,ZipPassThrough} from 'fflate';
import type {Highlight} from './moments';

// MP4 is already compressed. Stream each file into the archive before rendering the next.
export async function highlightArchive(
  clips:Highlight[],render:(clip:Highlight,index:number)=>Promise<Blob>,stopped:()=>boolean
){
  const parts:Blob[]=[];
  const zip=new Zip((error,data)=>{
    if(error)throw error;
    parts.push(new Blob([new Uint8Array(data)]));
  });
  const notes:string[]=[];
  try{
    for(const [i,clip] of clips.entries()){
      if(stopped())return null;
      const file=await render(clip,i);
      if(stopped())return null;
      const name='highlight-'+String(i+1).padStart(2,'0')+'.mp4';
      const entry=new ZipPassThrough(name);
      zip.add(entry);
      const reader=file.stream().getReader();
      while(true){
        const {done,value}=await reader.read();
        if(done)break;
        entry.push(value);
      }
      entry.push(new Uint8Array(),true);
      notes.push([name,clip.title,'Source '+clip.start+'s – '+clip.end+'s',
        clip.score+'/100 · '+clip.wpm+' words/min · '+clip.reasons.join(', ')].join('\n'));
    }
    const manifest=new ZipPassThrough('highlights.txt');
    zip.add(manifest);
    manifest.push(new TextEncoder().encode(notes.join('\n\n')),true);
    zip.end();
    return new Blob(parts,{type:'application/zip'});
  }finally{zip.terminate();}
}
