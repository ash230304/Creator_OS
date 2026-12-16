export type Asset={id:string;kind:'video'|'music'|'image';duration:number};
export type Layer={
  asset?:string;kind:Asset['kind']|'text';name:string;available:number;text:string;
  start:number;duration:number;offset:number;x:number;y:number;width:number;volume:number;fade:number;
};
export type Mix={layers:Layer[];volume:number;fade:number};
export const original:Mix={layers:[],volume:100,fade:0};
export const clamp=(v:number,min:number,max:number)=>Math.min(max,Math.max(min,v));
export function newLayer(length:number,name:string,asset?:Asset):Layer{
  const kind=asset?.kind??'text';
  return {asset:asset?.id,kind,name,available:asset?.duration??0,text:kind==='text'?'Your title':'',
    start:0,duration:Math.min(length,asset?.duration||5),offset:0,x:50,y:kind==='text'?18:50,
    width:kind==='video'?100:30,volume:kind==='music'?20:0,fade:.25};
}
export function adjust(layer:Layer,patch:Partial<Layer>,length:number){
  const next={...layer,...patch};
  next.start=clamp(next.start,0,length-.1);
  next.offset=next.available?clamp(next.offset,0,next.available-.1):0;
  next.duration=clamp(next.duration,.1,Math.min(length-next.start,next.available?next.available-next.offset:180));
  return next;
}
export function arrange(mix:Mix,index:number,step:number){
  const layers=mix.layers.slice();
  if(!layers[index]||!layers[index+step])return mix;
  layers.splice(index+step,0,...layers.splice(index,1));
  return {...mix,layers};
}
export function renderMix(mix?:Mix){
  if(!mix||(!mix.layers.length&&mix.volume===100&&!mix.fade))return undefined;
  return {...mix,layers:mix.layers.map(({asset,kind,text,start,duration,offset,x,y,width,volume,fade})=>
    ({asset,kind,text,start,duration,offset,x,y,width,volume,fade}))};
}
