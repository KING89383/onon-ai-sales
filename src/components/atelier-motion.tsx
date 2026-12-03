"use client";
import {useEffect} from "react";
export default function AtelierMotion(){
 useEffect(()=>{
  const root=document.querySelector<HTMLElement>(".atelier");
  if(!root)return;
  const move=(event:PointerEvent)=>{root.style.setProperty("--mx",event.clientX+"px");root.style.setProperty("--my",event.clientY+"px")};
  window.addEventListener("pointermove",move,{passive:true});
  const nodes=[...root.querySelectorAll<HTMLElement>(".hero-copy,.hero-photo,.section-head,.feature,.story-photo,.story>div:last-child,.closing,.page-intro,.two-col,.menu-layout,.visit-grid,.events article,.contact-layout,.demo-form")];
  nodes.forEach((node,i)=>{node.classList.add("motion-ready");node.style.setProperty("--reveal-delay",Math.min(i%4,3)*90+"ms")});
  const observer=new IntersectionObserver(entries=>entries.forEach(entry=>{if(entry.isIntersecting){entry.target.classList.add("motion-in");observer.unobserve(entry.target)}}),{threshold:.12});
  nodes.forEach(node=>observer.observe(node));
  return()=>{window.removeEventListener("pointermove",move);observer.disconnect()};
 },[]);
 return null;
}
