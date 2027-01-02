'use client';
import {useEffect,useMemo,useRef,useState} from 'react';
import {train} from '../engine/railway/active';
import {findTrains,linkTo} from '../engine/railway/search';
/** The train list: type to search, scroll, or use the arrow keys. */
export default function Picker(){
 const [open,setOpen]=useState(false),[query,setQuery]=useState(''),[at,setAt]=useState(0);
 const box=useRef<HTMLDivElement>(null),button=useRef<HTMLButtonElement>(null),list=useRef<HTMLUListElement>(null);
 const found=useMemo(()=>findTrains(query),[query]);
 const show=()=>{setQuery('');setAt(Math.max(0,findTrains('').findIndex(f=>f.t.id===train.id)));setOpen(true);};
 const close=(back=true)=>{setOpen(false);if(back)button.current?.focus();};
 const go=(id:string)=>{if(id===train.id)close();else window.location.href=linkTo(id);};
 useEffect(()=>{if(!open)return;const away=(e:PointerEvent)=>{if(!box.current?.contains(e.target as Node))setOpen(false);};document.addEventListener('pointerdown',away);return()=>document.removeEventListener('pointerdown',away);},[open]);
 // Keeps the marked train in view by scrolling the list only, never the page.
 useEffect(()=>{const l=list.current,item=l?.children[at] as HTMLElement|undefined;if(!open||!l||!item)return;const a=item.offsetTop,b=a+item.offsetHeight;if(a<l.scrollTop)l.scrollTop=a;else if(b>l.scrollTop+l.clientHeight)l.scrollTop=b-l.clientHeight;},[open,at,found]);
 const key=(e:React.KeyboardEvent)=>{const last=found.length-1;
  if(e.nativeEvent.isComposing)return; // still writing a Marathi letter
  if(e.key==='ArrowDown')setAt(Math.min(last,at+1));else if(e.key==='ArrowUp')setAt(Math.max(0,at-1));else if(e.key==='PageDown')setAt(Math.min(last,at+5));else if(e.key==='PageUp')setAt(Math.max(0,at-5));
  else if(e.key==='Enter'){if(found[at])go(found[at].t.id);}else if(e.key==='Escape')close();else return;
  e.preventDefault();};
 return <div className="picker" ref={box} onBlur={e=>{if(e.relatedTarget&&!box.current?.contains(e.relatedTarget as Node))setOpen(false);}}>
  <button ref={button} type="button" className="picker-button" aria-haspopup="dialog" aria-expanded={open} onClick={()=>open?close():show()}><span><small>Train</small> {train.number} {train.name}</span><span aria-hidden>▾</span></button>
  {open&&<div className="picker-panel" role="dialog" aria-label="Choose a train">
   <input autoFocus type="text" enterKeyHint="go" autoComplete="off" spellCheck={false} placeholder="Number, name or station" aria-label="Search trains by number, name or station" role="combobox" aria-expanded="true" aria-autocomplete="list" aria-controls="train-list" aria-activedescendant={found[at]?`train-${found[at].t.id}`:undefined} value={query} onChange={e=>{setQuery(e.target.value);setAt(0);}} onKeyDown={key}/>
   <ul id="train-list" role="listbox" aria-label="Trains" ref={list}>{found.map(({t,via},i)=><li key={t.id} id={`train-${t.id}`} role="option" aria-selected={t.id===train.id} className={(i===at?'at':'')+(t.id===train.id?' current':'')} onPointerMove={()=>{if(i!==at)setAt(i);}} onClick={()=>go(t.id)}>
    <span className="picker-name"><b>{t.number}</b> {t.name}{!t.away&&<em>{t.up?'Up':'Down'}</em>}</span><small>{t.from} to {t.to}{via&&`, stops at ${via}`}</small></li>)}</ul>
   <p role="status">{found.length?`${found.length} train${found.length===1?'':'s'}. Up runs towards Mumbai, down runs away from it; trains elsewhere are marked with neither.`:'No train matches. Try a number, a name or a station.'}</p>
  </div>}
 </div>;
}
