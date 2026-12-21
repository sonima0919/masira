// Private lookup for an explicit answer request in untimed practice.
import volumeTwo from '../content/cambridge-2-evidence.json' with {type:'json'};
import passages from '../content/cambridge-1-evidence.json' with {type:'json'};

// Printed Q markers sometimes fall on the middle or the last line of the clue.
// Include the surrounding lines needed for the answer, before stripping the margin labels.
const context={
 1:{2:[0,1],3:[0,1],4:[3,0],9:[1,0],10:[1,0],11:[0,1],12:[1,0],13:[0,1],14:[0,1],15:[1,0],16:[0,1],17:[0,1],18:[1,0],20:[0,1],21:[0,1],22:[0,1],23:[0,3],24:[0,1],25:[0,1],27:[0,1],28:[1,0],30:[0,1],31:[0,2],32:[1,1],33:[0,1],34:[0,1],35:[1,0],37:[0,1],38:[1,1],39:[0,1],40:[0,1]},
 2:{1:[0,1],4:[0,1],5:[0,2],7:[0,1],8:[1,0],10:[1,0],11:[1,0],14:[1,0],15:[1,0],16:[1,0],17:[1,1],18:[1,0],19:[1,0],20:[1,0],21:[0,1],23:[0,2],24:[2,2],25:[1,0],27:[0,1],29:[0,1],30:[1,0],31:[0,1],32:[0,1],33:[1,0],34:[1,0],35:[1,0],36:[1,0],37:[1,0],38:[1,0],39:[1,0],40:[1,0],41:[1,0]},
 3:{1:[0,1],3:[0,1],4:[0,1],9:[1,0],11:[0,1],12:[0,1],13:[1,0],14:[2,0],15:[0,1],16:[1,0],17:[1,0],18:[1,0],19:[1,0],20:[2,0],21:[1,0],22:[1,0],23:[1,0],24:[1,0],25:[0,3],26:[0,1],27:[0,2],28:[1,0],30:[1,0],33:[1,1],34:[1,0],35:[1,0],36:[0,1],37:[0,1],38:[0,2],39:[1,1],40:[1,0],41:[1,1],42:[1,0]},
 4:{1:[1,0],5:[2,0],6:[1,0],9:[1,0],11:[1,2],12:[1,0],13:[1,0],14:[0,1],15:[0,1],16:[0,1],18:[1,0],19:[1,0],20:[1,0],21:[1,0],22:[0,1],23:[1,0],24:[1,0],25:[1,0],26:[1,0],27:[0,1],28:[0,1],29:[1,0],30:[1,0],32:[0,1],33:[1,0],34:[1,0],35:[1,0],36:[1,0],37:[1,0],38:[1,0],39:[2,0],40:[1,0],41:[2,0],42:[1,0]}
};
function transcript(section,q,number,test){
 const part=section.parts.find(p=>p.questionIds.includes(q.id));
 const script=section.transcripts?.find(t=>t.partId===part?.id);
 if(!script)return;
 const lines=script.text.split('\n');
 const hits=lines.flatMap((line,i)=>(line.match(/\bQ\d+\b/g)||[]).includes('Q'+number)?[i]:[]);
 if(!hits.length)return;
 const [before,after]=context[test]?.[number]||[0,0];
 let first=Math.max(0,hits[0]-before),last=Math.min(lines.length-1,hits.at(-1)+after);
 if(test===1&&number===41){first=2;last=4;} // Speaker's introduction gives the aim of the talk.
 if(test===4&&number===31){first=hits[0]+5;last=hits[0]+8;} // The name is spoken after the marker.
 const clean=lines.map(line=>line.replace(/\bQ\d+(?: and Q\d+)?\b.*$/,'').replace(/^-{5,}$/,'').replace(/\s+/g,' ').trim());
 const text=clean.join('\n'),start=clean.slice(0,first).join('\n').length+(first?1:0),end=clean.slice(0,last+1).join('\n').length;
 if(start>=end)return;
 return {kind:'listening',text,ranges:[{start,end}]};
}
export function practiceEvidence(bank,section,questionId){
 if(bank.id.startsWith('cambridge-2-')&&bank.provenance?.bookReview==='cambridge-2-source-v1'){
  const q=section.questions.find(item=>item.id===questionId);
  if(!q||!['listening','reading'].includes(section.skill))return;
  const listening=section.skill==='listening';
  const part=section.parts.find(p=>p.questionIds.includes(q.id));
  const source=listening?section.transcripts?.find(t=>t.partId===part?.id):section.materials.find(m=>m.id===q.materialId);
  if(!source?.text)return;
  const ranges=[];
  for(const [index,item] of section.questions.entries()){
   if(item!==q&&(!q.answerGroup||item.answerGroup!==q.answerGroup))continue;
   const quote=volumeTwo[bank.id.at(-1)+section.skill[0]+(index+1)];
   const start=source.text.indexOf(quote);
   if(!quote||start<0||source.text.lastIndexOf(quote)!==start)return;
   ranges.push({start,end:start+quote.length});
  }
  return listening?{kind:'listening',text:source.text,ranges:merge(ranges)}:
   {kind:'reading',materialId:source.id,ranges:merge(ranges),contextOnly:q.acceptedAnswers.includes('NOT GIVEN')};
 }
 if(!bank.id.startsWith('cambridge-1-')||bank.provenance?.bookReview!=='cambridge-1-source-v1')return;
 const ix=section.questions.findIndex(q=>q.id===questionId);
 if(ix<0)return;
 const q=section.questions[ix];
 const questions=q.answerGroup?section.questions.filter(x=>x.answerGroup===q.answerGroup):[q];
 if(section.skill==='listening'){
  const snippets=questions.map(x=>transcript(section,x,section.questions.indexOf(x)+1,Number(bank.id.slice(-1))));
  if(snippets.some(s=>!s||s.text!==snippets[0].text))return;
  return {...snippets[0],ranges:merge(snippets.flatMap(s=>s.ranges))};
 }
 if(section.skill!=='reading')return;
 const material=section.materials.find(m=>m.id===q.materialId);
 if(!material)return;
 const ranges=[];
 for(const item of questions){
  const quote=passages[item.id];
  if(!quote)return;
  const start=material.text.indexOf(quote);
  if(start<0||start!==material.text.lastIndexOf(quote))return;
  ranges.push({start,end:start+quote.length});
 }
 const contextOnly=q.acceptedAnswers.includes('NOT GIVEN')||questionId==='c1-academic-t4-reading-q12';
 return {kind:'reading',materialId:material.id,ranges:merge(ranges),contextOnly};
}
function merge(ranges){
 const ordered=[];
 for(const r of ranges.sort((a,b)=>a.start-b.start)){
  const prev=ordered.at(-1);
  if(prev&&r.start<=prev.end+1)prev.end=Math.max(prev.end,r.end);
  else ordered.push({...r});
 }
 return ordered;
}
