'use client';
import {useEffect,useRef,useState} from 'react';
import {categories,tools,href} from './site';
import {Icon} from './Icons';
export default function Catalog(){
 const [cat,setCat]=useState('All tools'), [q,setQ]=useState('');
 const input=useRef(null);
 useEffect(()=>{const h=(e)=>{if(e.key==='/'&&!e.ctrlKey&&!e.metaKey&&!/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)&&!document.activeElement.isContentEditable){e.preventDefault();input.current?.focus()}};window.addEventListener('keydown',h);return()=>window.removeEventListener('keydown',h)},[]);
 const found=tools.filter(a=>(cat==='All tools'||a.category===cat)&&[a.name,a.lead,a.category].join(' ').toLowerCase().includes(q.trim().toLowerCase()));
 return <section className="wrap catalog" id="tools" aria-labelledby="catalog-title">
  <div className="catalog-head"><div><p className="eyebrow">THE COLLECTION</p><h2 id="catalog-title">Find the right tool.</h2></div>
  <label className="search"><Icon name="search" size={20}/><input ref={input} value={q} onChange={e=>setQ(e.target.value)} placeholder="Search tools…" aria-label="Search tools"/><kbd aria-hidden="true">/</kbd></label></div>
  <div className="filters" aria-label="Filter by category">{categories.map(c=><button key={c} type="button" aria-pressed={cat===c} onClick={()=>setCat(c)}>{c}</button>)}</div>
  <p className="sr-only" role="status">{found.length} tools found</p>
  {found.length===0?<div className="empty"><strong>No tools found.</strong><p>Try a different term or choose All tools.</p><button className="btn secondary" onClick={()=>{setCat('All tools');setQ('')}}>Clear filters</button></div>:
   <div className="cards">{found.map(t=><a key={t.id} href={href(t.id)} className="card"><div className="card-top"><span className={'toolicon '+t.color}><Icon name={t.icon} size={24}/></span><span className="category">{t.category}</span></div><h3>{t.name}</h3><p>{t.lead}</p><span className="open">Open tool <Icon name="chevron" size={18}/></span></a>)}</div>}
 </section>
}
