export type Instructions={
  portrait?:boolean;seconds?:number;normalize?:boolean;captions?:boolean;
  preset?:string;bold?:boolean;accent?:string;animated?:boolean;
  fillers?:boolean;repeats?:boolean;silence?:boolean;
};
const colors:Record<string,string>={yellow:'#ffdf00',white:'#ffffff',red:'#ff4747',lime:'#e8ff47',blue:'#55aaff',pink:'#fca4e8'};
export function parseEdit(input:string):Instructions{
  const plan:Instructions={};
  function set<K extends keyof Instructions>(key:K,value:Instructions[K]){
    if(plan[key]!==undefined && plan[key]!==value)throw Error('Conflicting instructions. Choose one setting for '+key+'.');
    plan[key]=value;
  }
  const text=input.toLowerCase().trim().replace(/[.!]+$/,'').replace(/\s+/g,' ')
    .replace(/\b(?:and then|and|then)\b|[,+;]|\. /g,'|');
  for(const raw of text.split('|').filter(s=>s.trim())){
    const clause=raw.trim().replace(/^(?:please |can you )+/,'');
    const action=clause.replace(/^(?:remove|cut out|cut|delete|trim|skip) (?:all )?(?:the )?/,'');
    if(/^(?:filler(?: words?)?|fillers|ums?|uhs?)$/.test(action)){set('fillers',true);continue;}
    if(/^(?:repeated|duplicate) (?:takes?|phrases?|lines?)$|^repeats?$/.test(action)){set('repeats',true);continue;}
    if(/^(?:silences?|(?:silent |long )?pauses?|silent gaps?)$/.test(action)){set('silence',true);continue;}
    if(/^(?:level|normalize|normalise) (?:the )?(?:audio|volume)$/.test(clause)){set('normalize',true);continue;}
    if(/^(?:disable|turn off) audio leveling$/.test(clause)){set('normalize',false);continue;}
    if(/^(?:remove|hide|disable|turn off) (?:the )?(?:captions|subtitles)$/.test(clause)){set('captions',false);continue;}
    if(/^(?:remove|cut|skip|delete|hide|disable|turn off) /.test(clause))throw Error('Unsupported removal request “'+clause+'”.');
    const format=clause.replace(/^(?:make|turn|convert|switch|set|trim|shorten|crop|change|create)(?: (?:this|it|the video|the clip))?(?: into| to)? /,'').replace(/^a /,'');
    const range=format.match(/^(?:(\d+(?:\.\d+)?)[ -]?(?:seconds?|secs?|s)(?: |$))?(vertical|portrait|9:16|reels?|(?:youtube )?shorts?|original(?: format)?|horizontal|landscape|clip|video)?$/);
    if(range && (range[1]||range[2]&&!/^(clip|video)$/.test(range[2]))){
      if(range[1]){
        const seconds=Number(range[1]);
        if(seconds<.25 || seconds>180)throw Error('Choose a length from 0.25 to 180 seconds.');
        set('seconds',seconds);
      }
      if(range[2] && !['clip','video'].includes(range[2]))set('portrait',!/^(original|horizontal|landscape)/.test(range[2]));
      continue;
    }
    const style=clause.replace(/^(?:apply|add|use|enable|show|turn on|make|set) (?:the )?/,'')
      .replace(/^(?:captions|subtitles) (?:to )?/,'');
    if(/^(?:(?:bold|yellow|white|red|lime|blue|pink|animated|neon|punch|bubble|rush|editorial|headline|marker|replay) )*(?:captions|subtitles|preset)$/.test(style)
      || /^(?:neon|punch|bubble|rush|editorial|headline|marker|replay|bold|yellow|white|red|lime|blue|pink|animated)$/.test(style)){
      set('captions',true);
      for(const word of style.split(' ')){
        if(word==='bold'||word==='animated')set(word,true);
        else if(colors[word])set('accent',colors[word]);
        else if(!['captions','subtitles','preset'].includes(word))set('preset',word);
      }
      continue;
    }
    throw Error('Unrecognized instruction “'+clause+'”. Try an example below.');
  }
  if(!Object.keys(plan).length)throw Error('Enter an editing instruction.');
  return plan;
}
