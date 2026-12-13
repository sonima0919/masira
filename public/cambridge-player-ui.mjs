// Layout and keyboard accessibility for the Cambridge test surface.
// Never reads or changes answers, clocks or session state.
let disposeCurrent=null;
export function unmountCambridgePlayer(){disposeCurrent?.();disposeCurrent=null;}
export function mountCambridgePlayer(element){
 unmountCambridgePlayer();
 if(!element?.classList?.contains('cambridge-player'))return ()=>{};
 const doc=element.ownerDocument,view=doc.defaultView;if(!view)return ()=>{};
 let frame=0,disposed=false;
 const measure=()=>{
  frame=0;if(disposed||!element.isConnected)return;
  const root=element.getBoundingClientRect(),toolbar=element.querySelector('.exam-toolbar')?.getBoundingClientRect(),workspace=element.querySelector('.exam-workspace')?.getBoundingClientRect(),footer=element.querySelector('.exam-footer')?.getBoundingClientRect();
  const top=Math.max(0,(workspace?.top??root.top)-root.top),footerHeight=Math.max(0,footer?.height||0),footerTop=Math.max(top,(footer?.top??root.bottom)-root.top);
  element.style.setProperty('--cambridge-toolbar-height',Math.round(toolbar?.height||0)+'px');
  element.style.setProperty('--cambridge-workspace-top',Math.round(top)+'px');
  element.style.setProperty('--cambridge-footer-height',Math.round(footerHeight)+'px');
  element.style.setProperty('--cambridge-notes-space',Math.max(120,Math.floor(footerTop-top-12))+'px');
 };
 const schedule=()=>{if(!disposed&&!frame)frame=view.requestAnimationFrame(measure);};
 const observer=typeof view.ResizeObserver==='function'?new view.ResizeObserver(schedule):null;
 for(const node of [element,...element.querySelectorAll('.exam-toolbar,.exam-instructions,.exam-listening-strip,.exam-footer,.exam-alert,.exam-mobile-switch')])observer?.observe(node);
 const keyboard=event=>{
  if(event.defaultPrevented)return;
  const mark=event.target.closest?.('[data-practice-mark]');
  if(mark&&['Enter',' '].includes(event.key)){
   event.preventDefault();if(!event.repeat)mark.click();return;
  }
  if(event.key!=='Escape')return;
  // If both panels are open, close the panel being used first.
  const activePanel=event.target.closest?.('.exam-options,.exam-notes-panel');
  const action=activePanel?.classList.contains('exam-notes-panel')?'practice-notes':activePanel?.classList.contains('exam-options')?'practice-options':element.querySelector('.exam-options')?'practice-options':element.querySelector('.exam-notes-panel')?'practice-notes':null;
  if(!action)return;
  const button=element.querySelector('.exam-tools [data-action="'+action+'"]');
  if(!button)return;event.preventDefault();event.stopPropagation();button.click();
  // The existing action re-renders the player. Return focus to its new trigger.
  doc.querySelector('.cambridge-player .exam-tools [data-action="'+action+'"]')?.focus({preventScroll:true});
 };
 for(const pane of element.querySelectorAll('.exam-source,.exam-answers'))pane.setAttribute('tabindex','0');
 element.querySelector('.exam-options')?.setAttribute('aria-label','Test options');
 element.querySelector('.exam-notes-panel')?.setAttribute('aria-label','My notes');
 element.addEventListener('keydown',keyboard);view.addEventListener('resize',schedule);view.visualViewport?.addEventListener('resize',schedule);
 element.dataset.cambridgeMounted='true';measure();schedule();
 const current=element.querySelector('.exam-question-nav [aria-current="true"]');
 // Only reveal the currently selected navigation item; keep answer-input focus untouched.
 if(current){
  for(const container of [current.closest('.exam-question-nav'),element.querySelector('.exam-part-bar')]){
   if(!container)continue;const item=current.getBoundingClientRect(),bounds=container.getBoundingClientRect();
   if(container.scrollWidth>container.clientWidth){if(item.left<bounds.left)container.scrollLeft-=bounds.left-item.left;else if(item.right>bounds.right)container.scrollLeft+=item.right-bounds.right;}
   if(container.scrollHeight>container.clientHeight){if(item.top<bounds.top)container.scrollTop-=bounds.top-item.top;else if(item.bottom>bounds.bottom)container.scrollTop+=item.bottom-bounds.bottom;}
  }
 }
 const dispose=()=>{if(disposed)return;disposed=true;if(frame)view.cancelAnimationFrame(frame);observer?.disconnect();view.removeEventListener('resize',schedule);view.visualViewport?.removeEventListener('resize',schedule);element.removeEventListener('keydown',keyboard);delete element.dataset.cambridgeMounted;};
 disposeCurrent=dispose;return dispose;
}
