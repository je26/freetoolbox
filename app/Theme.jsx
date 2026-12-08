'use client';
import {useEffect,useState} from 'react';
import {Icon} from './Icons';
export default function Theme(){
 const [mode,set]=useState('light');
 useEffect(()=>set(document.documentElement.dataset.theme || 'light'),[]);
 const change=()=>{const t=mode==='dark'?'light':'dark';set(t);document.documentElement.dataset.theme=t;try{localStorage.setItem('ftb-theme',t)}catch{}};
 return <button className="theme" type="button" aria-label={mode==='dark'?'Switch to light mode':'Switch to dark mode'} onClick={change}><Icon name={mode==='dark'?'sun':'moon'} size={19}/></button>;
}
