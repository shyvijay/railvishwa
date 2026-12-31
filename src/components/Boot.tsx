'use client';
import {useEffect,useState,type ComponentType} from 'react';
import {prepare} from '../engine/railway/choice';
// The engine reads its line as it loads, so the train is chosen first and everything else follows.
export default function Boot(){
 const [Page,setPage]=useState<ComponentType|null>(null),[failed,setFailed]=useState(false);
 useEffect(()=>{let gone=false;const id=new URLSearchParams(window.location.search).get('train');
  prepare(id).then(()=>import('./Journey')).then(m=>{if(!gone)setPage(()=>m.default);}).catch(()=>{if(!gone)setFailed(true);});return()=>{gone=true;};},[]);
 if(Page)return <Page/>;
 return <main className="shell"><header className="header"><a className="brand" href="/" aria-label="RailVishwa home"><span className="brandmark">R<span>╱</span></span><span>RailVishwa <small>रेलविश्व</small></span></a></header>
  <section className="intro"><h1 aria-live="polite">{failed?'This train could not be loaded':'Finding the train…'}</h1>{failed&&<p><button className="link" onClick={()=>window.location.reload()}>Try again</button> or <a href="/">see the Deccan Queen</a>.</p>}</section></main>;
}
