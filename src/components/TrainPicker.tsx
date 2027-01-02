'use client';
import {useEffect,useRef,useState,type KeyboardEvent} from 'react';
import {train} from '../engine/railway/active';
import {DECCAN} from '../engine/railway/trains';
import {ENTRIES,search} from '../engine/railway/search';
const href=(id:string)=>id===DECCAN.id?'/':`/?train=${id}`;
/** The train in use, which opens a list to search and scroll. */
export default function TrainPicker(){
 const [open,setOpen]=useState(false),[query,setQuery]=useState(''),[mark,setMark]=useState(0);
 const box=useRef<HTMLDivElement>(null),button=useRef<HTMLButtonElement>(null),input=useRef<HTMLInputElement>(null),list=useRef<HTMLUListElement>(null);
 const found=search(query);
 const show=()=>{setQuery('');setMark(Math.max(0,ENTRIES.findIndex(e=>e.id===train.id)));setOpen(true);};
 const hide=()=>{setOpen(false);button.current?.focus();};
 const pick=(id:string)=>{if(id===train.id)hide();else window.location.href=href(id);};
 useEffect(()=>{if(!open)return;input.current?.focus();
  const away=(e:PointerEvent)=>{if(!box.current?.contains(e.target as Node))setOpen(false);};document.addEventListener('pointerdown',away);return()=>document.removeEventListener('pointerdown',away);},[open]);
 // Keep the marked train in view, by scrolling the list and never the page.
 useEffect(()=>{const ul=list.current,li=ul?.children[mark] as HTMLElement|undefined;if(!open||!ul||!li)return;const a=li.getBoundingClientRect(),b=ul.getBoundingClientRect();if(a.top<b.top)ul.scrollTop-=b.top-a.top;else if(a.bottom>b.bottom)ul.scrollTop+=a.bottom-b.bottom;},[open,mark,query]);
 const key=(e:KeyboardEvent)=>{
  if(e.nativeEvent.isComposing)return; // still typing a Marathi word
  const last=found.length-1,to=e.key==='ArrowDown'?Math.min(last,mark+1):e.key==='ArrowUp'?mark-1:e.key==='PageDown'?Math.min(last,mark+5):e.key==='PageUp'?mark-5:undefined;
  if(to!==undefined){e.preventDefault();setMark(Math.max(0,to));}
  else if(e.key==='Enter'){e.preventDefault();if(found[mark])pick(found[mark].id);}
  else if(e.key==='Escape'){e.preventDefault();hide();}
 };
 return <div className="picker" ref={box} onBlur={e=>{if(open&&e.relatedTarget&&!box.current?.contains(e.relatedTarget))setOpen(false);}}>
  <button ref={button} className="picker-button" aria-haspopup="dialog" aria-expanded={open} aria-label={`Train ${train.number} ${train.name}. Change train`} onClick={()=>open?hide():show()}><span>{train.number} {train.name}</span><span aria-hidden>▾</span></button>
  {open&&<div className="picker-panel" role="dialog" aria-label="Choose a train">
   <input ref={input} type="search" role="combobox" aria-expanded aria-controls="trains" aria-autocomplete="list" aria-activedescendant={found[mark]?`train-${found[mark].id}`:undefined} aria-label="Search trains" placeholder="Number, name or station" autoComplete="off" spellCheck={false} enterKeyHint="go" value={query} onChange={e=>{setQuery(e.target.value);setMark(0);}} onKeyDown={key}/>
   <ul id="trains" ref={list} role="listbox" aria-label="Trains">{found.map((e,i)=><li key={e.id} id={`train-${e.id}`} role="option" aria-selected={e.id===train.id} className={i===mark?'marked':''} onClick={()=>pick(e.id)}><strong>{e.id} {e.name}</strong><small>{e.from} to {e.to}{e.id===train.id&&', showing now'}</small></li>)}</ul>
   <p role="status">{found.length?`${found.length} ${found.length===1?'train':'trains'}`:'No train matches. Try a number or a station.'}</p>
  </div>}
 </div>;
}
