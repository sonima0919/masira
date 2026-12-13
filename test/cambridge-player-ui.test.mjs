import test from 'node:test';
import assert from 'node:assert/strict';
import {mountCambridgePlayer,unmountCambridgePlayer} from '../public/cambridge-player-ui.mjs';

function fixture(){
 const listeners=new Map(),viewListeners=new Map(),focus=[],clicks=[],panes=[new Map(),new Map()],open={options:true,notes:true};
 const rect=()=>({top:0,bottom:800,left:0,right:1200,height:60});
 const options={classList:{contains:name=>name==='exam-options'},setAttribute(){}},notes={classList:{contains:name=>name==='exam-notes-panel'},setAttribute(){}};
 const trigger=action=>({click(){clicks.push(action);open[action==='practice-options'?'options':'notes']=false;},focus(){focus.push(action);}});
 const view={requestAnimationFrame:()=>1,cancelAnimationFrame(){},addEventListener:(key,fn)=>viewListeners.set(key,fn),removeEventListener:key=>viewListeners.delete(key)};
 const doc={defaultView:view,querySelector:selector=>trigger(selector.includes('practice-notes')?'practice-notes':'practice-options')};
 const root={ownerDocument:doc,isConnected:true,classList:{contains:name=>name==='cambridge-player'},style:{setProperty(){}},dataset:{},getBoundingClientRect:rect,
  querySelector(selector){
   if(selector==='.exam-options')return open.options?options:null;
   if(selector==='.exam-notes-panel')return open.notes?notes:null;
   if(selector.startsWith('.exam-tools'))return trigger(selector.includes('practice-notes')?'practice-notes':'practice-options');
   if(['.exam-toolbar','.exam-workspace','.exam-footer'].includes(selector))return {getBoundingClientRect:rect};
   return null;
  },
  querySelectorAll:selector=>selector==='.exam-source,.exam-answers'?panes.map(attributes=>({setAttribute:(key,value)=>attributes.set(key,value)})):[],
  addEventListener:(key,fn)=>listeners.set(key,fn),removeEventListener:key=>listeners.delete(key)
 };
 const key=(value,target,extra={})=>{const event={key:value,target,defaultPrevented:false,preventDefault(){this.defaultPrevented=true;},stopPropagation(){},...extra};listeners.get('keydown')?.(event);return event;};
 return {root,options,notes,panes,listeners,viewListeners,focus,clicks,key};
}

test('Cambridge highlights can be activated from the keyboard without changing ordinary text input',()=>{
 const f=fixture();mountCambridgePlayer(f.root);let activations=0;
 const mark={click(){activations++;},closest:selector=>selector==='[data-practice-mark]'?mark:null};
 assert.equal(f.key('Enter',mark).defaultPrevented,true);
 assert.equal(f.key(' ',mark).defaultPrevented,true);
 f.key(' ',mark,{repeat:true});assert.equal(activations,2);
 const input={closest:()=>null};assert.equal(f.key(' ',input).defaultPrevented,false);
 unmountCambridgePlayer();
});

test('Escape closes the panel containing focus and returns to its trigger; cleanup removes handlers',()=>{
 const f=fixture(),dispose=mountCambridgePlayer(f.root);
 f.key('Escape',{closest:selector=>selector==='.exam-options,.exam-notes-panel'?f.notes:null});
 assert.deepEqual(f.clicks,['practice-notes']);assert.deepEqual(f.focus,['practice-notes']);
 assert.equal(f.panes[0].get('tabindex'),'0');assert.equal(f.panes[1].get('tabindex'),'0');
 dispose();assert.equal(f.listeners.size,0);assert.equal(f.viewListeners.size,0);assert.equal(f.root.dataset.cambridgeMounted,undefined);
});
