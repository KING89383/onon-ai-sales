"use client";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { renderWebsite, type WebsiteContent } from "@/lib/website-renderer";

const emptyBrief = {
  businessName:"", businessType:"", description:"", audience:"", location:"",
  services:"", contact:"", style:"Modern editorial", goal:"Get more enquiries", language:"English"
};
type Brief = typeof emptyBrief;

export default function WebsiteStudio() {
  const [brief,setBrief]=useState<Brief>(emptyBrief);
  const [content,setContent]=useState<WebsiteContent|null>(null);
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState("");
  const [saved,setSaved]=useState(false);
  const [leadId,setLeadId]=useState("");
  const [device,setDevice]=useState<"desktop"|"mobile">("desktop");
  const [cloudReady,setCloudReady]=useState(false);
  const [cloudEnabled,setCloudEnabled]=useState(false);
  const [cloudStatus,setCloudStatus]=useState("Checking cloud backup…");

  useEffect(()=>{
    try{
      const pending=localStorage.getItem("onon-website-brief");
      if(pending){
        const parsed=JSON.parse(pending) as {leadId?:string;businessName?:string;businessType?:string};
        // eslint-disable-next-line react-hooks/set-state-in-effect
        if(parsed.leadId)setLeadId(parsed.leadId);
        setBrief(current=>({...current,businessName:parsed.businessName||current.businessName,businessType:parsed.businessType||current.businessType}));
        setMessage("CRM business loaded. Add owner-confirmed details before generating.");
      }
      const raw=localStorage.getItem("onon-latest-website-draft");
      if(raw){setContent(JSON.parse(raw) as WebsiteContent);setSaved(true);}
    }catch{/* Keep the studio usable if a local draft is invalid. */}
  },[]);

  useEffect(()=>{
    let active=true;
    (async()=>{
      try{
        const response=await fetch("/api/cloud-state",{cache:"no-store"});
        const data=await response.json();
        if(!active)return;
        if(!response.ok)throw new Error("Cloud backup unavailable");
        if(!data.configured){setCloudStatus("Saved in this browser · cloud database not connected");setCloudReady(true);return;}
        setCloudEnabled(true);
        const localDraft=localStorage.getItem("onon-latest-website-draft");
        const remoteDraft=data.state?.latestWebsiteDraft;
        if(!localDraft&&remoteDraft){localStorage.setItem("onon-latest-website-draft",JSON.stringify(remoteDraft));setContent(remoteDraft as WebsiteContent);setSaved(true);}
        const localRaw=localStorage.getItem("onon-website-projects");
        const localArchive=localRaw?JSON.parse(localRaw) as Array<{projectId:string;businessName:string;updatedAt:string;content:WebsiteContent}>:[];
        const remoteArchive=Array.isArray(data.state?.studioProjects)?data.state.studioProjects as Array<{projectId:string;businessName:string;updatedAt:string;content:WebsiteContent}>:[];
        const merged=Array.from(new Map([...remoteArchive,...localArchive].map(item=>[item.projectId,item])).values()).slice(0,30);
        if(merged.length)localStorage.setItem("onon-website-projects",JSON.stringify(merged));
        setCloudStatus("Cloud backup connected");
        setCloudReady(true);
      }catch{
        if(active){setCloudStatus("Cloud backup unavailable · local drafts preserved");setCloudReady(true);}
      }
    })();
    return ()=>{active=false;};
  },[]);

  useEffect(()=>{
    if(!cloudReady||!cloudEnabled)return;
    const timer=window.setTimeout(async()=>{
      try{
        const rawDraft=localStorage.getItem("onon-latest-website-draft");
        const rawArchive=localStorage.getItem("onon-website-projects");
        const response=await fetch("/api/cloud-state",{method:"PUT",headers:{"Content-Type":"application/json"},body:JSON.stringify({latestWebsiteDraft:rawDraft?JSON.parse(rawDraft):null,studioProjects:rawArchive?JSON.parse(rawArchive):[]})});
        if(!response.ok)throw new Error("Cloud sync failed");
        setCloudStatus("Website drafts backed up to cloud");
      }catch{setCloudStatus("Cloud sync failed · local drafts preserved");}
    },1000);
    return ()=>window.clearTimeout(timer);
  },[content,saved,cloudReady,cloudEnabled]);

  const html=useMemo(()=>content?renderWebsite(content):"",[content]);
  function update<K extends keyof Brief>(key:K,value:string){setBrief(current=>({...current,[key]:value}));}

  async function generate(event:React.FormEvent<HTMLFormElement>){
    event.preventDefault();setBusy(true);setMessage("");setSaved(false);
    try{
      const response=await fetch("/api/build",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(brief)});
      const data=await response.json();
      if(!response.ok)throw new Error(data.error||"Could not generate the website.");
      const next={...data.content,leadId,projectId:leadId||crypto.randomUUID()} as WebsiteContent & {leadId:string;projectId:string};
      setContent(next);localStorage.setItem("onon-latest-website-draft",JSON.stringify(next));
      const raw=localStorage.getItem("onon-website-projects");
      const archive=raw?JSON.parse(raw) as Array<{projectId:string;businessName:string;updatedAt:string;content:WebsiteContent}>:[];
      const projectId=next.projectId;
      localStorage.setItem("onon-website-projects",JSON.stringify([{projectId,businessName:next.businessName,updatedAt:new Date().toISOString(),content:next},...archive.filter(x=>x.projectId!==projectId)].slice(0,30)));
      setSaved(true);setMessage("Premium website draft created and saved locally. Check every business fact before delivery.");
    }catch(error){setMessage(error instanceof Error?error.message:"Website generation failed.");}
    finally{setBusy(false);}
  }
  function download(){
    if(!html)return;
    const url=URL.createObjectURL(new Blob([html],{type:"text/html;charset=utf-8"}));
    const a=document.createElement("a");a.href=url;a.download=(content?.businessName||"onon-website").toLowerCase().replace(/[^a-z0-9]+/g,"-")+".html";a.click();URL.revokeObjectURL(url);
  }
  function openPreview(){
    if(!html)return;
    const url=URL.createObjectURL(new Blob([html],{type:"text/html;charset=utf-8"}));
    window.open(url,"_blank","noopener,noreferrer");
    window.setTimeout(()=>URL.revokeObjectURL(url),60000);
  }

  return <main className="studio-shell studio-v2">
    <header className="studio-topbar"><Link href="/" className="studio-back">← ONON AI SALES</Link><div><span className="studio-live-dot"/> PREMIUM WEBSITE STUDIO</div><span className="studio-version">DESIGN ENGINE · V2</span></header>
    <div className="studio-content">
      <div className="studio-heading"><div className="studio-eyebrow">ONON CREATIVE ENGINE</div><h1>Not just a website.<br/>A <em>whole experience.</em></h1><p>Generate a polished, responsive website in the selected language. ONON AI also understands customer messages in different languages and drafts replies in the customer’s language.</p></div>
      <div className="studio-layout">
        <form className="studio-form" onSubmit={generate}>
          <div className="studio-form-head"><span>01 / CREATIVE BRIEF</span><small>Owner-confirmed details only</small></div>
          <label>Business name *<input required maxLength={100} value={brief.businessName} onChange={e=>update("businessName",e.target.value)} placeholder="e.g. Atelier Café"/></label>
          <label>Business type *<input required maxLength={120} value={brief.businessType} onChange={e=>update("businessType",e.target.value)} placeholder="e.g. Independent coffee shop"/></label>
          <label>Describe the business *<textarea required maxLength={1000} rows={4} value={brief.description} onChange={e=>update("description",e.target.value)} placeholder="What makes this business distinct? Use facts supplied by its owner."/></label>
          <label>Who does it serve?<input maxLength={300} value={brief.audience} onChange={e=>update("audience",e.target.value)} placeholder="Its real customers or audience"/></label>
          <label>Confirmed services / products<textarea maxLength={700} rows={3} value={brief.services} onChange={e=>update("services",e.target.value)} placeholder="Separate items with commas. Only include confirmed offerings."/></label>
          <div className="studio-two"><label>Location<input maxLength={160} value={brief.location} onChange={e=>update("location",e.target.value)} placeholder="City or neighbourhood"/></label><label>Verified contact<input maxLength={240} value={brief.contact} onChange={e=>update("contact",e.target.value)} placeholder="Public email or phone"/></label></div>
          <div className="studio-two"><label>Website language<select value={brief.language} onChange={e=>update("language",e.target.value)}><option>English</option><option>French</option><option>Dutch</option><option>German</option><option>Spanish</option><option>Italian</option><option>Portuguese</option><option>Arabic</option><option>Japanese</option><option>Chinese</option><option>Polish</option><option>Turkish</option></select></label><label>Art direction<select value={brief.style} onChange={e=>update("style",e.target.value)}><option>Modern editorial</option><option>Minimal and calm</option><option>Warm and welcoming</option><option>Bold and contemporary</option><option>Premium and elegant</option></select></label><label>Primary goal<select value={brief.goal} onChange={e=>update("goal",e.target.value)}><option>Get more enquiries</option><option>Explain services</option><option>Show products</option><option>Encourage visits</option><option>Build brand awareness</option></select></label></div>
          <button className="studio-generate" type="submit" disabled={busy}>{busy?"✧ Designing your experience...":"✧ Build premium website"}</button>
          {message&&<div className="studio-message" role="status">{message}</div>}
          <p className="studio-disclaimer">The layout, animation and styling are generated locally. Photography loads from Unsplash. AI copy remains a draft; verify all details and obtain customer approval before publishing.</p>
        </form>
        <section className="studio-preview-wrap studio-preview-v2">
          <div className="studio-preview-toolbar"><div><span>02 / LIVE WEBSITE</span><small>{content?content.status:"Your design canvas is ready"}</small></div><div className="studio-preview-actions"><button type="button" className={device==="desktop"?"active":""} onClick={()=>setDevice("desktop")} aria-label="Desktop preview">▰</button><button type="button" className={device==="mobile"?"active":""} onClick={()=>setDevice("mobile")} aria-label="Mobile preview">▯</button>{content&&<><button type="button" onClick={openPreview}>↗ Open</button><button type="button" onClick={download}>↓ Export HTML</button></>}</div></div>
          {content?<div className={"studio-iframe-stage "+(device==="mobile"?"mobile-stage":"")}><iframe title="Interactive website preview" srcDoc={html} sandbox="allow-scripts allow-popups allow-forms" className="studio-live-iframe"/></div>:<div className="preview-empty studio-empty"><div className="preview-empty-mark">O</div><strong>Your next website starts here</strong><p>Complete the creative brief to generate a complete interactive website — not just a block of text.</p><div className="studio-empty-tags"><span>SCROLL REVEALS</span><span>HOVER MOTION</span><span>RESPONSIVE</span><span>LIVE PREVIEW</span></div></div>}
          {content&&<div className="preview-meta"><span><b>SEO TITLE</b>{content.metaTitle}</span><span><b>STYLE</b>{content.style}</span><span><b>LANGUAGE</b>{content.language||"English"}</span><span><b>SAVED</b>{saved?"In this browser":"Not saved"}</span></div>}
        </section>
      </div>
      <div className="studio-bottom-note"><span>ONON CREATIVE ENGINE V2</span><span>{cloudEnabled?cloudStatus:(saved?"Latest website saved locally":"Your projects stay in this browser")}</span><Link href="/">Return to sales dashboard ↗</Link></div>
    </div>
  </main>;
}
