// The crop is stored as a percentage of available horizontal travel.
export function cropFocus(centre:number,aspect:number) {
  const fraction=(9/16)/aspect;
  if(fraction>=1)return 50;
  return Math.max(0,Math.min(100,Math.round((centre-fraction/2)/(1-fraction)*10000)/100));
}

export function atTime(track:number[],seconds:number){
  const position=Math.max(0,Math.min(track.length-1,seconds*8));
  const i=Math.floor(position);
  return track[i]+(position-i)*((track[i+1]??track[i])-track[i]);
}

export function correct(track:number[],seconds:number,focus:number){
  const frame=Math.max(0,Math.min(track.length-1,Math.round(seconds*8)));
  return track.map((value,i)=>{
    // Hold for half a second each side, then blend back to automatic framing.
    const weight=Math.max(0,Math.min(1,(12-Math.abs(i-frame))/8));
    return Math.round((value*(1-weight)+focus*weight)*100)/100;
  });
}
