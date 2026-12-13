export function byteRange(value,size){
 if(!value)return null;
 const match=value.match(/^bytes=(\d*)-(\d*)$/);
 if(!match||(!match[1]&&!match[2]))return false;
 const start=match[1]?Number(match[1]):Math.max(0,size-Number(match[2]));
 const end=match[1]&&match[2]?Math.min(size-1,Number(match[2])):size-1;
 if(!Number.isSafeInteger(start)||!Number.isSafeInteger(end)||start<0||start>=size||end<start)return false;
 return {start,end,length:end-start+1};
}
