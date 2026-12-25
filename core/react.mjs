'use client';
import {createElement as h,useMemo,useState} from 'react';
import {keyboardText,transliterate} from './browser.mjs';
export function useThaana(value,mode='keyboard'){
  const [composing,set]=useState(false);
  const preview=useMemo(()=>composing?value:(mode==='latin'?transliterate:keyboardText)(value),[value,mode,composing]);
  return {preview,composing,onCompositionStart:()=>set(true),onCompositionEnd:()=>set(false)};
}
export function ThaanaEditor({value,onChange,mode,label='Thaana input'}){
  const {preview,composing,...events}=useThaana(value,mode);
  return h('div',null,
    h('textarea',{...events,'aria-label':label,dir:'auto',value,onChange:e=>onChange(e.target.value)}),
    h('output',{lang:'dv',dir:'rtl','aria-live':'polite'},preview),
    h('button',{type:'button',disabled:composing||preview===value,onClick:()=>onChange(preview)},'Use Thaana'));
}

import {translator} from './localize.mjs';
export function useMessages(source,target,locale='dv'){
  return useMemo(()=>translator(source,target,locale),[source,target,locale]);
}
