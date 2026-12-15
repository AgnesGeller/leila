(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.LeilaLearning=api;})(typeof window!=='undefined'?window:globalThis,function(){
  'use strict';
  const kinds=['definition','cloze','example','order','recall','matching','return','word-choice'];
  const labels=['Magyarázat felismerése','Hiányzó kulcsszó','Példa és fogalom','Mondatépítés','Saját válasz','Összekapcsolás','Újabb visszahívás','Hiányzó szó kiválasztása'];
  const normalize=value=>String(value).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('hu').replace(/[.,!?;:„”"()]/g,'').replace(/\s+/g,' ').trim();
  function context(text,at,length){const matches=[...text.slice(0,at).matchAll(/[.!?]\s+/g)],last=matches.at(-1),start=last?last.index+last[0].length:0;const end=text.slice(at+length).search(/[.!?](?=\s|$)/);return {text:text.slice(start,end<0?text.length:at+length+end+1),at:at-start};}
  function sentenceContext(text,at,length){
    let start=0,end=text.length;
    for(const boundary of text.matchAll(/([.!?])(\s+)/g)){
      const stop=boundary.index+1;
      if(boundary[1]==='.'){
        const lastToken=text.slice(0,boundary.index).match(/[\p{L}\p{N}]+$/u)?.[0]||'';
        const next=text[stop+boundary[2].length]||'';
        // Numbered articles, dates and abbreviations can contain an internal period.
        if(/^([IVXLCDM]+|\d+|dr|prof|pl|stb|kb|ún|vö|sz|évi|Smtv|Mttv)$/u.test(lastToken)||/\p{Ll}/u.test(next))continue;
      }
      if(stop<=at){start=stop+boundary[2].length;continue;}
      if(stop>=at+length){end=stop;break;}
    }
    return {text:text.slice(start,end),at:at-start};
  }
  function repeatsInSentence(item,term){
    const remainder=item.text.slice(0,item.at)+' '+item.text.slice(item.at+term.length);
    return normalize(remainder).includes(normalize(term));
  }
  function shuffle(items,seed){const result=[...items];let x=(seed+1)>>>0;for(let i=result.length-1;i>0;i--){x=(Math.imul(x,1664525)+1013904223)>>>0;const j=x%(i+1);[result[i],result[j]]=[result[j],result[i]];}return result;}
  function phrases(part,fullSentences=false){
    const candidates=part.keywords.split(';').map(s=>s.trim().replace(/\.$/,'')).filter(s=>s.length>=3&&s.length<=60);
    const texts=[part.definition,part.text,part.answer,part.example];
    if(!fullSentences)texts.push(part.anchor||'');
    const extract=fullSentences?sentenceContext:context;
    const found=[];
    for(const term of candidates)for(const text of texts){
      const lower=text.toLocaleLowerCase('hu'),search=term.toLocaleLowerCase('hu');let at=lower.indexOf(search);
      while(at>=0){
        const before=text[at-1]||'';
        let length=term.length;
        // In the source the article number may be followed by the possessive form “cikke”.
        if(fullSentences&&/^[ivxlcdm]+\. cikk$/i.test(term)&&lower[at+length]==='e')length++;
        const after=text[at+length]||'';
        if(!/[\p{L}\p{N}]/u.test(before)&&!/[\p{L}\p{N}]/u.test(after)){
          const item={...extract(text,at,length),term:text.slice(at,at+length),base:term};
          if(!fullSentences||!repeatsInSentence(item,item.term)){found.push(item);break;}
        }
        at=lower.indexOf(search,at+1);
      }
      if(found.some(item=>normalize(item.base)===normalize(term)))break;
    }
    if(!found.length){const words=[...part.definition.matchAll(/[\p{L}]{6,}/gu)].sort((a,b)=>b[0].length-a[0].length);const match=words.find(word=>!fullSentences||!repeatsInSentence({text:part.definition,at:word.index},word[0]));if(!match)throw Error('Nincs kiegészíthető szó.');found.push({text:part.definition,term:match[0],at:match.index});}
    return found;
  }
  function cloze(part,variant=0,expanded=true){
    const candidates=phrases(part,true);
    // Keep the source keywords first. If there are too few, use other words from the source.
    const seen=new Set(candidates.map(item=>normalize(item.term)));
    for(const text of [part.definition,part.text,part.answer]){
      for(const match of text.matchAll(/\p{L}[\p{L}\p{N}-]{6,}/gu)){
        if(!expanded||candidates.length>=3)break;
        const term=match[0],key=normalize(term);
        const item={...sentenceContext(text,match.index,term.length),term};
        if(seen.has(key)||repeatsInSentence(item,term))continue;
        seen.add(key);
        candidates.push(item);
      }
    }
    const item=candidates[variant%candidates.length];
    return {...item,before:item.text.slice(0,item.at),after:item.text.slice(item.at+item.term.length)};
  }
  function chunks(part){const text=part.answer.split(/\s+/).length<4?part.definition:part.answer;const words=text.split(/\s+/);const size=Math.max(2,Math.ceil(words.length/4));const result=[];for(let i=0;i<words.length;i+=size)result.push(words.slice(i,i+size).join(' '));return result;}
  function choices(topic,part,field,seed){
    const others=topic.parts.filter(p=>p.label!==part.label&&p[field]!==part[field]);
    return shuffle([part,...shuffle(others,seed+7).slice(0,2)],seed).map(p=>({id:p.label,text:p[field]}));
  }
  function wordChoices(topic,part,variant,seed,expanded=true){const correct=cloze(part,variant,expanded).term;const terms=topic.parts.flatMap(p=>phrases(p).map(item=>item.term));const candidates=new Map(terms.map(term=>[normalize(term),term]));candidates.delete(normalize(correct));const others=expanded?[...candidates.values()]:[...new Set(terms)].filter(term=>normalize(term)!==normalize(correct));return shuffle([correct,...shuffle(others,seed+7).slice(0,2)].map((text,i)=>({id:'abc'[i],text})),seed);}
  function matching(topic,part,seed){
    const candidates=phrases(part,true),seen=new Set(candidates.map(p=>normalize(p.term)));
    for(const match of part.text.matchAll(/[\p{L}]{7,}/gu)){
      if(candidates.length>=5)break;
      const term=match[0],key=normalize(term),item={...sentenceContext(part.text,match.index,term.length),term};
      if(seen.has(key)||repeatsInSentence(item,term))continue;
      seen.add(key);
      candidates.push(item);
    }
    return shuffle(candidates,seed).slice(0,3).map((item,i)=>({label:'abc'[i],title:item.term,definition:item.text.slice(0,item.at)+' ___ '+item.text.slice(item.at+item.term.length)}));
  }
  function create(){return {step:0,round:0,cycles:0,passed:false,weak:[],review:[],draft:'',selection:{},order:[],oralPhase:0,help:0,lastAnswer:'',lastCompletedAt:0,dueAt:0,successDays:0,frames:{},completed:[],finished:false,expandedWords:true};}
  function clean(raw){
    const value=create();if(!raw||typeof raw!=='object')return value;
    value.expandedWords=raw.expandedWords===true;
    for(const [key,max] of [['step',8],['round',9999],['cycles',9999],['oralPhase',1],['successDays',999],['help',3]])if(Number.isInteger(raw[key])&&raw[key]>=0&&raw[key]<=max)value[key]=raw[key];
    for(const key of ['weak','review'])value[key]=[...new Set((Array.isArray(raw[key])?raw[key]:[]).filter(n=>Number.isInteger(n)&&n>=0&&n<8))];
    const tasks=value.review.length?value.review:kinds.map((_,i)=>i);value.step=Math.min(value.step,tasks.length);
    value.completed=[...new Set((Array.isArray(raw.completed)?raw.completed:tasks.slice(0,value.step)).filter(n=>Number.isInteger(n)&&n>=0&&n<8))];value.finished=raw.finished===true||(raw.finished===undefined&&value.step===tasks.length&&raw.lastCompletedAt>0);
    if(raw.frames&&typeof raw.frames==='object')for(const [key,frame] of Object.entries(raw.frames))if(/^[0-7]$/.test(key)&&frame&&typeof frame==='object'){const safe=clean({...frame,frames:undefined});value.frames[key]=Object.fromEntries(['draft','selection','order','oralPhase','help','passed'].map(k=>[k,safe[k]]));}
    value.passed=raw.passed===true;value.draft=typeof raw.draft==='string'?raw.draft.slice(0,500):'';value.lastAnswer=typeof raw.lastAnswer==='string'?raw.lastAnswer.slice(0,500):'';
    for(const key of ['lastCompletedAt','dueAt'])if(Number.isFinite(raw[key])&&raw[key]>=0&&raw[key]<=8640000000000000)value[key]=raw[key];
    if(raw.selection&&typeof raw.selection==='object')for(const [key,answer] of Object.entries(raw.selection))if(/^[a-d]$|^pick$/.test(key)&&typeof answer==='string'&&/^[a-d]$/.test(answer))value.selection[key]=answer;
    if(Array.isArray(raw.order)&&raw.order.length<=16&&raw.order.every(n=>Number.isInteger(n)&&n>=0&&n<16)&&new Set(raw.order).size===raw.order.length)value.order=raw.order;
    return value;
  }
  function tasks(entry){return entry.review.length?entry.review:kinds.map((_,i)=>i);}
  function finish(entry,now=Date.now()){
    if(tasks(entry).length===8)entry.cycles++;if(!entry.weak.length&&(entry.successDays===0||!entry.lastCompletedAt||now-entry.lastCompletedAt>=86400000))entry.successDays++;
    entry.lastCompletedAt=now;entry.dueAt=now+(entry.weak.length?15*60000:[1,3,7,14][Math.min(3,Math.max(0,entry.successDays-1))]*86400000);
    entry.draft='';entry.selection={};entry.order=[];
  }
  function restart(entry,weakOnly=false){const review=weakOnly&&entry.weak.length?[...entry.weak.filter(n=>n!==7),7]:[];const next={...create(),round:entry.round+1,cycles:entry.cycles,lastAnswer:entry.lastAnswer,lastCompletedAt:entry.lastCompletedAt,dueAt:entry.dueAt,successDays:entry.successDays,review};Object.assign(entry,next);}
  return {kinds,labels,normalize,shuffle,phrases,cloze,chunks,choices,wordChoices,matching,create,clean,tasks,finish,restart};
});
