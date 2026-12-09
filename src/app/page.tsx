"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";

type LeadStatus = "New" | "Qualified" | "Contacted" | "Interested";
type QuoteStatus = "Draft" | "Awaiting adult approval" | "Approved to share" | "Declined";
type PaymentStatus = "Not requested" | "Awaiting payment" | "Paid (adult verified)";
type ProjectStage = "Not started" | "Building" | "Client review" | "Ready to hand over" | "Delivered";
type InboxMessage = { id: string; leadId: string; direction: "Customer" | "ONON draft"; body: string; createdAt: string };
type GmailSummary = { configured: boolean; connected: boolean; sendEnabled?: boolean; email?: string; error?: string };
type GmailMessage = { id: string; threadId: string; from: string; senderEmail?: string; subject: string; date: string; snippet: string; body?: string; unread: boolean; messageId?: string; references?: string };
type Prospect = { id: string; company: string; industry: string; website: string; address: string; score: number; source: string; notes: string; mapUrl: string; };
type Lead = {
  id: string;
  company: string;
  contact: string;
  email: string;
  industry: string;
  website: string;
  status: LeadStatus;
  score: number;
  source: string;
  notes: string;
  quoteAmount?: string;
  quoteStatus?: QuoteStatus;
  paymentStatus?: PaymentStatus;
  projectStage?: ProjectStage;
  projectChecklist?: string[];
  marketingOptIn?: boolean;
  optInEvidence?: string;
  doNotContact?: boolean;
};

const projectTasks = [
  "Confirm the customer brief and supplied content",
  "Agree the written scope and price with adult supervision",
  "Build the desktop and mobile layouts",
  "Check links, spelling, forms and mobile layout",
  "Show the preview and collect one review round",
  "Confirm final approval and handover details",
];

const starterLeads: Lead[] = [
  { id: "local-succulente", company: "Succulente", contact: "", email: "", industry: "Vegan bakery & patisserie", website: "https://succulente.be/", status: "New", score: 50, source: "Public listing · researched", notes: "WEBSITE REVIEW: An existing public website is listed by Shop in Anderlecht. The current Odoo information page explains ordering in-store, by phone or email, with advance-order deadlines, opening hours, address and allergen information. No clear evidence of a need for a replacement website. Verdict: NOT A PRIORITY for a basic website rebuild; do not claim they lack a website. Public sources: https://www.shopinanderlecht.be/shop/succulente/ and https://srl-succulente.odoo.com/informations. Address: Rue Dr Huet 108, 1070 Anderlecht." },
  { id: "local-made-in-anderlecht", company: "Made in Anderlecht", contact: "", email: "", industry: "Shared local-producer shop", website: "https://madeinanderlecht.com/", status: "New", score: 50, source: "Public listing · researched", notes: "WEBSITE REVIEW: Existing website and public municipal/shop-directory presence. This is a shared local-producer retail initiative connected to Anderlecht's local economic development, not a typical independent single-business prospect. No evidence of a website need. Verdict: SKIP as a first paid prospect; do not pitch a generic website rebuild. Public sources: https://www.shopinanderlecht.be/shop/made-in-anderlecht/ and https://www.anderlecht.be/nl/markten-winkelen-en-gastronomie. Address: Rue Wayez 135, 1070 Anderlecht." },
  { id: "local-las-flores", company: "Las Flores MX", contact: "", email: "", industry: "Mexican grocery & tortilleria", website: "https://www.shop.lasfloresmx.com/", status: "New", score: 50, source: "Public listing · researched", notes: "WEBSITE REVIEW: Existing online shop with product categories, online ordering, loyalty programme, gift cards, contact form, pickup information and published contact details. It already has substantial e-commerce functionality. No clear evidence of a need for a replacement website. Verdict: NOT A PRIORITY for a basic landing-page service; do not imply their website is missing. Public source: https://www.shop.lasfloresmx.com/contact. Anderlecht pickup: Rue Georges Moreau 123, 1070 Anderlecht." },
  { id: "local-mike-becky", company: "MIKE&BECKY", contact: "", email: "", industry: "Artisan bean-to-bar chocolate maker", website: "https://mikeandbecky.be/", status: "New", score: 50, source: "Public listing · researched", notes: "WEBSITE REVIEW: Existing polished e-commerce website with product catalogue, cart, shipping information, store locator, events, wholesale link and contact details. It is not a suitable target for a basic website rebuild based on public evidence. Verdict: NOT A PRIORITY; do not claim a website problem. Public sources: https://mikeandbecky.be/ and https://mikeandbecky-pro.odoo.com/contactus. Production workshop: Rue des Grives 25, 1070 Anderlecht." },
];

const statusClass: Record<LeadStatus, string> = {
  New: "status-new",
  Qualified: "status-qualified",
  Contacted: "status-contacted",
  Interested: "status-interested",
};

export default function Home() {
  const router = useRouter();
  const [leads, setLeads] = useState<Lead[]>(starterLeads);
  const [ready, setReady] = useState(false);
  const [cloudConfigured, setCloudConfigured] = useState(false);
  const [cloudHydrated, setCloudHydrated] = useState(false);
  const [cloudStatus, setCloudStatus] = useState("Checking cloud backup…");
  const [showAdd, setShowAdd] = useState(false);
  const [selected, setSelected] = useState<string>("local-succulente");
  const [draft, setDraft] = useState("");
  const [outreachRecipient, setOutreachRecipient] = useState("");
  const [outreachSubject, setOutreachSubject] = useState("A quick question about your website");
  const [guardianReviewed, setGuardianReviewed] = useState(false);
  const [outreachBusy, setOutreachBusy] = useState(false);
  const [agentBusy, setAgentBusy] = useState(false);
  const [agentMessage, setAgentMessage] = useState("");
  const [qualification, setQualification] = useState("");
  const [qualifyBusy, setQualifyBusy] = useState(false);
  const [query, setQuery] = useState("");
  const [discoveryLocation, setDiscoveryLocation] = useState("1070 Anderlecht, Belgium");
  const [discoveryCategory, setDiscoveryCategory] = useState("local");
  const [discovered, setDiscovered] = useState<Prospect[]>([]);
  const [discoveryBusy, setDiscoveryBusy] = useState(false);
  const [discoveryMessage, setDiscoveryMessage] = useState("");
  const [discoverySource, setDiscoverySource] = useState("");
  const [newLead, setNewLead] = useState({ company: "", contact: "", email: "", industry: "", website: "", notes: "" });
  const [inboxMessages, setInboxMessages] = useState<InboxMessage[]>([]);
  const [inboxInput, setInboxInput] = useState("");
  const [inboxDraft, setInboxDraft] = useState("");
  const [inboxBusy, setInboxBusy] = useState(false);
  const [inboxNotice, setInboxNotice] = useState("");
  const [gmailStatus, setGmailStatus] = useState<GmailSummary>({ configured: false, connected: false });
  const [gmailMessages, setGmailMessages] = useState<GmailMessage[]>([]);
  const [replyQueueDrafts, setReplyQueueDrafts] = useState<Array<{ id: string; recipient_email: string; subject: string; status: string; draft_body: string }>>([]);
  const [gmailBusy, setGmailBusy] = useState(false);
  const [processInboxBusy, setProcessInboxBusy] = useState(false);
  const [gmailNotice, setGmailNotice] = useState("");
  const [gmailRecipient, setGmailRecipient] = useState("");
  const [contactPreferenceStatus, setContactPreferenceStatus] = useState<"active" | "opted_out" | "blocked">("opted_out");
  const [contactPreferenceBasis, setContactPreferenceBasis] = useState("unknown");
  const [contactPreferenceEvidence, setContactPreferenceEvidence] = useState("");
  const [contactPreferenceSource, setContactPreferenceSource] = useState("");
  const [gmailSubject, setGmailSubject] = useState("");
  const [gmailReplyContext, setGmailReplyContext] = useState<GmailMessage | null>(null);
  const [gmailSendBusy, setGmailSendBusy] = useState(false);
  const [campaignQueue, setCampaignQueue] = useState<string[]>([]);
  const [optInEvidence, setOptInEvidence] = useState("");
  const [optInConfirmed, setOptInConfirmed] = useState(false);
  const [growthNotice, setGrowthNotice] = useState("");

  useEffect(() => {
    try {
      const savedInbox = localStorage.getItem("onon-sales-inbox");
      // eslint-disable-next-line react-hooks/set-state-in-effect
      if (savedInbox) setInboxMessages(JSON.parse(savedInbox) as InboxMessage[]);
      const savedQueue = localStorage.getItem("onon-sales-campaign-queue");
      if (savedQueue) setCampaignQueue(JSON.parse(savedQueue) as string[]);
      const saved = localStorage.getItem("onon-sales-leads");
      const stored = saved ? JSON.parse(saved) as Lead[] : [];
      const realSaved = stored.filter((lead) => lead.source !== "Demo data" && !lead.id.startsWith("demo-"));
      const refreshedSaved = realSaved.map((lead) => {
        const researched = starterLeads.find((item) => item.company.toLowerCase() === lead.company.toLowerCase());
        return researched && (lead.source === "Public business listing" || lead.source === "Public listing · researched")
          ? { ...lead, industry: researched.industry, website: researched.website, source: researched.source, notes: researched.notes, score: 50 }
          : lead;
      });
      const existingNames = new Set(refreshedSaved.map((lead) => lead.company.toLowerCase()));
      setLeads([...starterLeads.filter((lead) => !existingNames.has(lead.company.toLowerCase())), ...refreshedSaved]);
    } catch {
      // If old browser data is invalid, start with the verified public business examples.
      setLeads(starterLeads);
    }
    setReady(true);
  }, []);

  useEffect(() => {
    if (ready) localStorage.setItem("onon-sales-leads", JSON.stringify(leads));
  }, [leads, ready]);

  useEffect(() => { if (ready) localStorage.setItem("onon-sales-inbox", JSON.stringify(inboxMessages)); }, [inboxMessages, ready]);
  useEffect(() => { if (ready) localStorage.setItem("onon-sales-campaign-queue", JSON.stringify(campaignQueue)); }, [campaignQueue, ready]);

  useEffect(() => {
    if (!ready) return;
    let active = true;
    (async () => {
      try {
        const response = await fetch("/api/cloud-state", { cache: "no-store" });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "Cloud backup unavailable.");
        if (!active) return;
        if (!data.configured) {
          setCloudStatus("Local backup only · cloud database not connected");
          setCloudHydrated(true);
          return;
        }
        setCloudConfigured(true);
        if (data.state) {
          const remote = data.state as { leads?: Lead[]; inboxMessages?: InboxMessage[]; campaignQueue?: string[] };
          if (Array.isArray(remote.leads)) setLeads((local) => Array.from(new Map([...remote.leads!, ...local].map((lead) => [lead.id, lead])).values()));
          if (Array.isArray(remote.inboxMessages)) setInboxMessages((local) => Array.from(new Map([...remote.inboxMessages!, ...local].map((message) => [message.id, message])).values()));
          if (Array.isArray(remote.campaignQueue)) setCampaignQueue((local) => Array.from(new Set([...remote.campaignQueue!, ...local])));
        }
        setCloudStatus("Cloud database connected · syncing workspace");
        setCloudHydrated(true);
      } catch {
        if (active) { setCloudStatus("Cloud backup unavailable · local data preserved"); setCloudHydrated(true); }
      }
    })();
    return () => { active = false; };
  }, [ready]);

  useEffect(() => {
    if (!cloudHydrated || !cloudConfigured) return;
    const timer = window.setTimeout(async () => {
      setCloudStatus("Saving cloud backup…");
      try {
        const response = await fetch("/api/cloud-state", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ leads, inboxMessages, campaignQueue }),
        });
        if (!response.ok) throw new Error("Cloud backup save failed.");
        setCloudStatus("Cloud backup saved");
      } catch {
        setCloudStatus("Cloud backup failed · local data preserved");
      }
    }, 1200);
    return () => window.clearTimeout(timer);
  }, [cloudHydrated, cloudConfigured, leads, inboxMessages, campaignQueue]);

  useEffect(() => {
    let active = true;
    fetch("/api/gmail/status").then((response) => response.json()).then((data: GmailSummary) => {
      if (active) setGmailStatus(data);
    }).catch(() => {
      if (active) setGmailNotice("Could not check the Gmail connection.");
    });
    return () => { active = false; };
  }, []);

  async function logoutWorkspace() {
    try { await fetch("/api/auth/logout", { method: "POST" }); } finally { router.replace("/login"); }
  }

  const selectedLead = leads.find((lead) => lead.id === selected) ?? leads[0];
  const filteredLeads = useMemo(() => leads.filter((lead) =>
    [lead.company, lead.contact, lead.industry, lead.status].join(" ").toLowerCase().includes(query.toLowerCase())
  ), [leads, query]);
  const qualified = leads.filter((lead) => lead.status === "Qualified" || lead.status === "Interested").length;
  const contacted = leads.filter((lead) => lead.status === "Contacted" || lead.status === "Interested").length;
  const eligibleContacts = leads.filter((lead) => lead.marketingOptIn && !lead.doNotContact && Boolean(lead.email.trim()) && Boolean(lead.optInEvidence?.trim()));
  const queuedLeads = campaignQueue.map((id) => leads.find((lead) => lead.id === id)).filter((lead): lead is Lead => Boolean(lead && lead.marketingOptIn && !lead.doNotContact && lead.email.trim() && lead.optInEvidence?.trim()));
  const suppressedContacts = leads.filter((lead) => lead.doNotContact).length;

  function addLead(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const lead: Lead = {
      ...newLead,
      id: crypto.randomUUID(),
      status: "New",
      score: 50,
      source: "Manually added",
    };
    setLeads((current) => [lead, ...current]);
    setSelected(lead.id);
    setNewLead({ company: "", contact: "", email: "", industry: "", website: "", notes: "" });
    setShowAdd(false);
    setDraft("");
    setAgentMessage("Lead added. Review the details, then use the AI assistant to prepare a relevant first message.");
  }

  async function discoverBusinesses(event?: FormEvent<HTMLFormElement>) {
    event?.preventDefault();
    setDiscoveryBusy(true);
    setDiscoveryMessage("");
    setDiscovered([]);
    try {
      const params = new URLSearchParams({ location: discoveryLocation, category: discoveryCategory });
      const response = await fetch("/api/discover?" + params.toString());
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Business discovery failed.");
      setDiscovered(data.businesses || []);
      setDiscoverySource(data.location || "");
      setDiscoveryMessage(data.count ? data.note : "No named businesses were found in this area. Try another category or nearby city.");
    } catch (error) {
      setDiscoveryMessage(error instanceof Error ? error.message : "Could not complete the directory search.");
    } finally {
      setDiscoveryBusy(false);
    }
  }

  function saveAllDiscoveredProspects() {
    const existingNames = new Set(leads.map((lead) => lead.company.toLowerCase()));
    const additions: Lead[] = discovered
      .filter((prospect) => !existingNames.has(prospect.company.toLowerCase()))
      .map((prospect) => ({
        id: crypto.randomUUID(),
        company: prospect.company,
        contact: "",
        email: "",
        industry: prospect.industry,
        website: prospect.website,
        status: "New" as LeadStatus,
        score: prospect.score,
        source: prospect.source,
        notes: prospect.notes + (prospect.address ? " Public address: " + prospect.address : "") + (prospect.mapUrl ? " Map: " + prospect.mapUrl : ""),
      }));
    if (additions.length) {
      setLeads((current) => [...additions, ...current]);
      setSelected(additions[0].id);
    }
    setAgentMessage(additions.length
      ? additions.length + " research leads saved. Verify each business and its website before considering outreach."
      : "All discovered businesses are already in your lead list.");
  }

  function saveDiscoveredProspect(prospect: Prospect) {
    const lead: Lead = {
      id: crypto.randomUUID(),
      company: prospect.company,
      contact: "",
      email: "",
      industry: prospect.industry,
      website: prospect.website,
      status: "New",
      score: prospect.score,
      source: prospect.source,
      notes: prospect.notes + (prospect.address ? " Public address: " + prospect.address : "") + (prospect.mapUrl ? " Map: " + prospect.mapUrl : ""),
    };
    const existing = leads.find((item) => item.company.toLowerCase() === lead.company.toLowerCase());
    if (existing) {
      setSelected(existing.id);
      setAgentMessage("This company is already in your lead list. We selected the existing record.");
      return;
    }
    setLeads((current) => [lead, ...current]);
    setSelected(lead.id);
    setAgentMessage("Prospect saved. The public listing does not prove product fit; review it before deciding what to do next.");
  }

  async function generateDraft(leadOverride?: Lead) {
    const lead = leadOverride || selectedLead;
    if (!lead) return;
    setAgentBusy(true);
    setAgentMessage("");
    setDraft("");
    try {
      const response = await fetch("/api/agent", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ lead, product: "ONON AI Website Studio", offer: "A proposed small-business website refresh: a responsive 4–5 section landing page, clear business information, mobile and desktop layout, basic page title and description, one review round, and handover instructions. This is an early-stage service concept, not a proven agency." }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "The local AI could not create a draft.");
      setDraft(data.draft);
      setOutreachRecipient(lead.email || "");
      setOutreachSubject("A quick question about your website");
      setGuardianReviewed(false);
      setAgentMessage("Draft created locally with Ollama for " + lead.company + ". Check the opt-in record and have an adult supervisor review before sending.");
    } catch (error) {
      setAgentMessage(error instanceof Error ? error.message : "Could not reach the local AI. Check that Ollama is running.");
    } finally {
      setAgentBusy(false);
    }
  }

  async function sendProspectEmail() {
    if (!selectedLead || !outreachRecipient.trim() || !outreachSubject.trim() || !draft.trim()) {
      setAgentMessage("Add one verified business email address and complete the subject and message first.");
      return;
    }
    if (!guardianReviewed) {
      setAgentMessage("An adult supervisor must review the recipient, lawful basis, sender identity and full message before this email can be sent.");
      return;
    }
    const confirmed = window.confirm("Send this one-to-one email to " + outreachRecipient.trim() + " for " + selectedLead.company + "? Confirm the adult supervisor has reviewed and approved it.");
    if (!confirmed) return;
    setOutreachBusy(true);
    setAgentMessage("");
    try {
      const response = await fetch("/api/gmail/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ to: outreachRecipient.trim(), subject: outreachSubject.trim(), message: draft.trim(), approvalConfirmed: true }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Email could not be sent.");
      updateSelectedLead({ status: "Contacted" });
      setCampaignQueue((current) => current.filter((id) => id !== selectedLead.id));
      setAgentMessage("Email sent to " + outreachRecipient.trim() + ". Record the date and respect any refusal or opt-out.");
      setGuardianReviewed(false);
    } catch (error) {
      setAgentMessage(error instanceof Error ? error.message : "Email could not be sent.");
    } finally {
      setOutreachBusy(false);
    }
  }

  function verifyMarketingOptIn() {
    if (!selectedLead) return;
    if (!selectedLead.email.trim() || !/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(selectedLead.email.trim())) {
      setGrowthNotice("Add one verified business email address to this lead first.");
      return;
    }
    if (!optInConfirmed || !optInEvidence.trim()) {
      setGrowthNotice("An adult supervisor must confirm explicit marketing permission and record where and when it was given.");
      return;
    }
    updateSelectedLead({ marketingOptIn: true, optInEvidence: optInEvidence.trim(), doNotContact: false });
    setOptInConfirmed(false);
    setGrowthNotice("Opt-in record saved for " + selectedLead.company + ". This contact can now be added to the campaign queue.");
  }

  function suppressSelectedLead() {
    if (!selectedLead) return;
    updateSelectedLead({ marketingOptIn: false, doNotContact: true });
    setCampaignQueue((current) => current.filter((id) => id !== selectedLead.id));
    setGrowthNotice(selectedLead.company + " is suppressed and will not be added to campaigns.");
  }

  function addEligibleContactsToQueue() {
    const eligibleIds = eligibleContacts.map((lead) => lead.id);
    setCampaignQueue((current) => [...new Set([...current, ...eligibleIds])]);
    setGrowthNotice(eligibleIds.length
      ? eligibleIds.length + " verified opt-in contact(s) are available. Existing queued contacts were kept."
      : "No eligible contacts yet. Add a verified email and documented explicit opt-in first.");
  }

  function prepareQueuedEmail(lead: Lead) {
    setSelected(lead.id);
    setDraft("");
    setOptInEvidence(lead.optInEvidence || "");
    setAgentMessage("Preparing a personalised draft for the selected opted-in contact...");
    void generateDraft(lead);
  }

  async function analyzeProspect() {
    if (!selectedLead) return;
    setQualifyBusy(true);
    setQualification("");
    setAgentMessage("");
    try {
      const response = await fetch("/api/qualify", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ lead: selectedLead }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "The local AI could not assess this prospect.");
      setQualification(data.analysis);
    } catch (error) {
      setAgentMessage(error instanceof Error ? error.message : "Could not reach the local AI.");
    } finally {
      setQualifyBusy(false);
    }
  }

  async function loadContactPreference() {
    if (!gmailRecipient.trim()) {
      setGmailNotice("Enter one contact email address first.");
      return;
    }
    try {
      const response = await fetch("/api/communications/permissions?email=" + encodeURIComponent(gmailRecipient.trim()), { cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not load this contact preference.");
      const record = data.preferences?.[0];
      if (!record) {
        setContactPreferenceStatus("opted_out");
        setContactPreferenceBasis("unknown");
        setContactPreferenceEvidence("");
        setContactPreferenceSource("");
        setGmailNotice("No saved record found. The form remains set to the safe default: opted out.");
        return;
      }
      setContactPreferenceStatus(record.status);
      setContactPreferenceBasis(record.permission_basis || "unknown");
      setContactPreferenceEvidence(record.evidence || "");
      setContactPreferenceSource(record.source || "");
      setGmailNotice("Loaded the existing contact preference for " + record.email + ".");
    } catch (error) {
      setGmailNotice(error instanceof Error ? error.message : "Could not load this contact preference.");
    }
  }

  async function saveContactPreference() {
    if (!gmailRecipient.trim()) {
      setGmailNotice("Load a customer email or enter one recipient address first.");
      return;
    }
    try {
      const response = await fetch("/api/communications/permissions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: gmailRecipient.trim(),
          status: contactPreferenceStatus,
          permissionBasis: contactPreferenceBasis,
          evidence: contactPreferenceEvidence.trim(),
          source: contactPreferenceSource.trim(),
          capturedAt: new Date().toISOString(),
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not save this contact preference.");
      setGmailNotice("Contact preference saved for " + gmailRecipient.trim() + ". An active status is not blanket marketing permission.");
    } catch (error) {
      setGmailNotice(error instanceof Error ? error.message : "Could not save this contact preference.");
    }
  }

  async function processInboxWithCoordinator() {
    setProcessInboxBusy(true);
    setGmailNotice("Coordinator is checking the latest inbox messages and preparing reply drafts. Nothing will be sent.");
    try {
      const response = await fetch("/api/communications/process-inbox", { method: "POST" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Inbox processing failed.");
      await loadReplyQueue();
      setGmailNotice("Inbox processed: " + data.queued + " new drafts queued, " + data.skipped + " skipped, " + data.alreadyQueued + " already queued. No emails were sent.");
    } catch (error) {
      setGmailNotice(error instanceof Error ? error.message : "Inbox processing failed.");
    } finally {
      setProcessInboxBusy(false);
    }
  }

  async function loadReplyQueue() {
    try {
      const response = await fetch("/api/communications/reply-queue", { cache: "no-store" });
      const data = await response.json();
      if (response.ok) setReplyQueueDrafts(data.drafts || []);
    } catch {
      // The inbox remains usable if persistent queue storage is not configured.
    }
  }

  async function queueInboxDraft() {
    if (!gmailReplyContext?.id || !gmailRecipient.trim() || !gmailSubject.trim() || !inboxDraft.trim()) {
      setGmailNotice("Load a real Gmail message and prepare its reply before queueing.");
      return;
    }
    try {
      const response = await fetch("/api/communications/reply-queue", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          gmailMessageId: gmailReplyContext.id,
          threadId: gmailReplyContext.threadId,
          recipientEmail: gmailRecipient.trim(),
          subject: gmailSubject.trim(),
          draftBody: inboxDraft.trim(),
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not queue this draft.");
      await loadReplyQueue();
      setGmailNotice(data.duplicate ? "This Gmail message already has a queued draft. No duplicate was created." : "Reply draft saved to the persistent queue. It has not been sent.");
    } catch (error) {
      setGmailNotice(error instanceof Error ? error.message : "Could not queue this draft.");
    }
  }

  async function updateQueuedDraft(id: string, status: "reviewed" | "dismissed") {
    try {
      const response = await fetch("/api/communications/reply-queue", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, status }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not update the queue.");
      await loadReplyQueue();
    } catch (error) {
      setGmailNotice(error instanceof Error ? error.message : "Could not update the queue.");
    }
  }

  async function loadGmailInbox() {
    setGmailBusy(true);
    setGmailNotice("");
    try {
      const response = await fetch("/api/gmail/messages");
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not load Gmail.");
      setGmailMessages(data.messages || []);
      await loadReplyQueue();
      setGmailNotice((data.messages || []).length ? "Loaded the latest inbox messages. Nothing has been sent or changed in Gmail." : "No inbox messages were returned.");
    } catch (error) {
      setGmailNotice(error instanceof Error ? error.message : "Could not load Gmail.");
    } finally { setGmailBusy(false); }
  }

  async function disconnectGmail() {
    setGmailBusy(true);
    try {
      const response = await fetch("/api/gmail/disconnect", { method: "POST" });
      if (!response.ok) throw new Error("Could not disconnect Gmail.");
      setGmailStatus({ configured: true, connected: false });
      setGmailMessages([]);
      setGmailNotice("Gmail disconnected. The saved Gmail connection was removed.");
    } catch (error) {
      setGmailNotice(error instanceof Error ? error.message : "Could not disconnect Gmail.");
    } finally { setGmailBusy(false); }
  }

  function setInboxFromGmail(message: GmailMessage) {
    const match = message.senderEmail || message.from.match(/<([^>]+)>/)?.[1] || message.from.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i)?.[0] || "";
    const matchedLead = leads.find((lead) => lead.email.trim().toLowerCase() === match.toLowerCase());
    if (matchedLead) setSelected(matchedLead.id);
    setGmailRecipient(match);
    setGmailSubject(message.subject.toLowerCase().startsWith("re:") ? message.subject : "Re: " + message.subject);
    setGmailReplyContext(message);
    setInboxInput("From: " + message.from + "\nSubject: " + message.subject + "\n\n" + (message.body || message.snippet));
    setGmailNotice(matchedLead
      ? "Full email loaded and matched to " + matchedLead.company + ". Check the sender and message before drafting."
      : "Full email loaded. No saved lead matched this sender, so check the selected business before saving or replying.");
  }

  async function sendInboxEmail() {
    if (!gmailRecipient.trim() || !gmailSubject.trim() || !inboxDraft.trim()) {
      setGmailNotice("Choose a recipient, enter a subject and prepare the message before sending.");
      return;
    }
    const confirmed = window.confirm("Send this email from " + (gmailStatus.email || "your connected Gmail") + " to " + gmailRecipient + "? Review the recipient, subject and full message first.");
    if (!confirmed) return;
    setGmailSendBusy(true);
    setGmailNotice("");
    try {
      const response = await fetch("/api/gmail/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          to: gmailRecipient.trim(),
          subject: gmailSubject.trim(),
          message: inboxDraft.trim(),
          threadId: gmailReplyContext?.threadId,
          inReplyTo: gmailReplyContext?.messageId,
          references: [gmailReplyContext?.references, gmailReplyContext?.messageId].filter(Boolean).join(" "),
          approvalConfirmed: true,
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Email could not be sent.");
      setInboxMessages((current) => [...current, { id: crypto.randomUUID(), leadId: selectedLead?.id || "", direction: "ONON draft", body: "SENT to " + gmailRecipient + "\nSubject: " + gmailSubject + "\n\n" + inboxDraft.trim(), createdAt: new Date().toISOString() }]);
      setInboxDraft("");
      setGmailReplyContext(null);
      setGmailNotice("Email sent successfully from " + gmailStatus.email + ".");
    } catch (error) {
      setGmailNotice(error instanceof Error ? error.message : "Email could not be sent.");
    } finally {
      setGmailSendBusy(false);
    }
  }

  function exportLeads() {
    const columns = ["company", "contact", "email", "industry", "website", "status", "profile_score", "source", "notes"] as const;
    const escapeCell = (value: string | number) => '"' + String(value ?? "").replace(/"/g, '""') + '"';
    const csv = [columns.join(","), ...leads.map((lead) => columns.map((column) => escapeCell(column === "profile_score" ? lead.score : lead[column as keyof Lead] as string)).join(","))].join("\n");
    const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "onon-ai-leads.csv";
    anchor.click();
    URL.revokeObjectURL(url);
  }

  async function copyDraft() {
    if (!draft) return;
    await navigator.clipboard.writeText(draft);
    setAgentMessage("Draft copied. You can paste it into your email client after reviewing it.");
  }

  function addCustomerMessage() {
    if (!selectedLead || !inboxInput.trim()) return;
    const message: InboxMessage = { id: crypto.randomUUID(), leadId: selectedLead.id, direction: "Customer", body: inboxInput.trim(), createdAt: new Date().toISOString() };
    setInboxMessages((current) => [...current, message]);
    setInboxInput("");
    setInboxDraft("");
    setInboxNotice("Customer message saved locally. Generate a reply draft when ready.");
  }

  async function generateInboxReply() {
    if (!selectedLead || !inboxInput.trim()) {
      setInboxNotice("Paste the latest customer message above first.");
      return;
    }
    setInboxBusy(true);
    setInboxNotice("");
    setInboxDraft("");
    try {
      const history = inboxMessages.filter((message) => message.leadId === selectedLead.id).map(({ direction, body }) => ({ direction, body }));
      const response = await fetch("/api/inbox-draft", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ lead: selectedLead, message: inboxInput.trim(), history }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not draft a reply.");
      setInboxDraft(data.draft);
      setInboxNotice("AI reply prepared locally. Review it carefully; nothing has been sent.");
    } catch (error) {
      setInboxNotice(error instanceof Error ? error.message : "Could not create a reply draft.");
    } finally {
      setInboxBusy(false);
    }
  }

  function saveInboxDraft() {
    if (!selectedLead || !inboxDraft.trim()) return;
    const message: InboxMessage = { id: crypto.randomUUID(), leadId: selectedLead.id, direction: "ONON draft", body: inboxDraft.trim(), createdAt: new Date().toISOString() };
    setInboxMessages((current) => [...current, message]);
    setInboxDraft("");
    setInboxNotice("Draft saved in the local conversation history. It was not sent.");
  }

  function updateStatus(id: string, status: LeadStatus) {
    setLeads((current) => current.map((lead) => lead.id === id ? { ...lead, status } : lead));
  }

  function updateSelectedLead(patch: Partial<Lead>) {
    if (!selectedLead) return;
    setLeads((current) => current.map((lead) => lead.id === selectedLead.id ? { ...lead, ...patch } : lead));
  }

  function openWebsiteStudio() {
    if (!selectedLead) return;
    localStorage.setItem("onon-website-brief", JSON.stringify({
      leadId: selectedLead.id,
      businessName: selectedLead.company,
      businessType: selectedLead.industry || "",
      website: selectedLead.website || "",
      preparedAt: new Date().toISOString(),
    }));
    router.push("/studio");
  }

  function buildQuoteText() {
    if (!selectedLead) return "";
    const amount = selectedLead.quoteAmount?.trim() ? "€" + selectedLead.quoteAmount.trim() : "Price to be agreed";
    return [
      "WEBSITE PROJECT PROPOSAL — DRAFT",
      "Prepared for: " + selectedLead.company,
      "",
      "Proposed project: Small business website",
      "Price: " + amount,
      "",
      "Included: one responsive 4–5 section landing page, business information supplied by the customer, mobile and desktop layouts, basic page title and description, one review round, and handover instructions.",
      "",
      "Not included: online payments, e-commerce, booking systems, custom databases, ongoing hosting, paid advertising, photography, legal copy, or guaranteed search rankings.",
      "",
      "This is a draft for discussion only, not an accepted quote or contract. Scope, price, timing, permissions, and payment arrangements must be reviewed and agreed with an adult supervisor before it is shared as a formal offer.",
    ].join("\n");
  }

  async function copyQuote() {
    const quote = buildQuoteText();
    if (!quote) return;
    await navigator.clipboard.writeText(quote);
    setAgentMessage("Draft proposal copied. It still needs adult review before being shared.");
  }

  return (
    <main className="app-shell">
      <aside className="sidebar">
        <div className="brand-lockup">
          <div className="brand-mark">O</div>
          <div><div className="brand-name">ONON <span>AI</span></div><div className="brand-caption">SALES INTELLIGENCE</div></div>
        </div>
        <div className="workspace-switch"><span className="workspace-dot" /> Personal workspace <span className="chevron">⌄</span></div>
        <div className="nav-label">WORKSPACE</div>
        <nav className="nav-list">
          <a className="nav-item active" href="#overview"><span>◫</span> Overview</a>
          <a className="nav-item" href="#discover"><span>⌕</span> Discover</a>
          <a className="nav-item" href="#growth-engine"><span>↗</span> Growth engine</a>
          <a className="nav-item" href="/studio"><span>✧</span> Website studio</a>
          <a className="nav-item" href="/agents"><span>◈</span> AI Agency</a>
          <a className="nav-item" href="/demo"><span>↗</span> Sample demo</a>
          <a className="nav-item" href="/offer"><span>◇</span> Service offer</a>
          <a className="nav-item" href="#leads"><span>◎</span> Leads <b>{leads.length}</b></a>
          <a className="nav-item" href="#agent"><span>✧</span> AI assistant</a>
          <a className="nav-item" href="#inbox"><span>✉</span> Customer inbox</a>
          <a className="nav-item" href="#pipeline"><span>▤</span> Pipeline</a>
          <a className="nav-item" href="#deal-desk"><span>◈</span> Deal desk</a>
        </nav>
        <div className="nav-label tools-label">TOOLS</div>
        <nav className="nav-list">
          <a className="nav-item" href="#activity"><span>◷</span> Activity</a>
          <a className="nav-item" href="#settings"><span>⚙</span> Settings</a>
        </nav>
        <div className="sidebar-bottom">
          <div className="local-card"><div className="local-indicator"><i /> AI PROVIDER</div><strong>Provider configurable</strong><span>Local Ollama or cloud model</span><div className="local-foot">Selected through server settings</div></div>
          <div className="profile-row"><div className="avatar">K</div><div><strong>Workspace owner</strong><span>Free local edition</span></div><span className="more">•••</span></div>
        </div>
      </aside>

      <section className="main-panel" id="overview">
        <header className="topbar"><div className="breadcrumb">Workspace <span>/</span> Overview</div><div className="topbar-right"><span className="system-status" title={cloudStatus}><i /> {cloudStatus}</span><button className="icon-button" onClick={logoutWorkspace} aria-label="Sign out" title="Sign out">↪</button><div className="avatar small">K</div></div></header>
        <div className="page-content">
          <div className="welcome-row"><div><div className="eyebrow">YOUR WORKSPACE</div><h1>Your sales command center</h1><p className="subheading">Organize prospects, understand their needs, and prepare better first conversations.</p></div><button className="primary-button" onClick={() => setShowAdd(true)}><span>＋</span> Add a lead</button></div>

          <div className="notice"><span className="notice-icon">✦</span><div><strong>Local-first mode is active</strong><p>Four local businesses have been researched. All already have websites; none is currently confirmed as a good fit for a basic website rebuild.</p></div><span className="notice-tag">€0 SETUP</span><a className="text-button" href="/demo">View website demo ↗</a></div>

          <div className="section-heading"><div><h2>Overview</h2><p>Your pipeline at a glance</p></div><span className="period-pill">All time <span>⌄</span></span></div>
          <div className="stats-grid">
            <div className="stat-card"><div className="stat-top"><span>Total leads</span><span className="stat-icon">◎</span></div><div className="stat-value">{leads.length.toString().padStart(2, "0")}</div><div className="stat-bottom"><span className="stat-neutral">In your workspace</span></div></div>
            <div className="stat-card"><div className="stat-top"><span>Qualified leads</span><span className="stat-icon gold">✧</span></div><div className="stat-value">{qualified.toString().padStart(2, "0")}</div><div className="stat-bottom"><span className="stat-neutral">Need a closer look</span></div></div>
            <div className="stat-card"><div className="stat-top"><span>Contacted</span><span className="stat-icon">↗</span></div><div className="stat-value">{contacted.toString().padStart(2, "0")}</div><div className="stat-bottom"><span className="stat-neutral">Tracked in pipeline</span></div></div>
            <div className="stat-card"><div className="stat-top"><span>Customers won</span><span className="stat-icon">⌑</span></div><div className="stat-value">—</div><div className="stat-bottom"><span className="stat-neutral">No revenue recorded yet</span></div></div>
          </div>

          <section className="panel-card discovery-panel" id="discover">
            <div className="panel-header"><div><h2>Lead discovery</h2><p>Search public business directory listings within about 3.5 km of a city or town centre. Results are prospects to review, not confirmed customers.</p></div><span className="live-pill"><i /> USER-INITIATED</span></div>
            <form className="discovery-form" onSubmit={discoverBusinesses}>
              <label>Location<input value={discoveryLocation} onChange={(event) => setDiscoveryLocation(event.target.value)} placeholder="City, country" required /></label>
              <label>Business type<select value={discoveryCategory} onChange={(event) => setDiscoveryCategory(event.target.value)}><option value="local">Local small-business categories</option><option value="all">All listed businesses</option><option value="shops">Shops and crafts</option><option value="services">Local services</option><option value="agencies">Agencies and offices</option></select></label>
              <button className="primary-button" type="submit" disabled={discoveryBusy || !discoveryLocation.trim()}>{discoveryBusy ? "Searching directory..." : "⌕ Find businesses"}</button>
            </form>
            {discoverySource && <div className="discovery-source">Search area: {discoverySource}</div>}
            {discoveryMessage && <div className="agent-message discovery-note">{discoveryMessage}</div>}
            {discovered.length > 0 && <div className="discovery-results">
              <div className="discovery-results-actions"><span>{discovered.length} directory records · research only</span><button className="secondary-button" type="button" onClick={saveAllDiscoveredProspects}>＋ Save all new leads</button></div>
              {discovered.map((prospect) => <article className="prospect-card" key={prospect.id}>
                <div className="prospect-card-main"><div className="company-avatar">{prospect.company.slice(0,1).toUpperCase()}</div><div><strong>{prospect.company}</strong><span>{prospect.industry}{prospect.address ? " · " + prospect.address : ""}</span>{prospect.website && <a href={prospect.website.startsWith("http") ? prospect.website : "https://" + prospect.website} target="_blank" rel="noreferrer">{prospect.website}</a>}</div></div>
                <div className="prospect-card-actions"><span className="profile-score">{prospect.score}% profile</span><button className="text-button" onClick={() => saveDiscoveredProspect(prospect)}>＋ Save lead</button>{prospect.mapUrl && <a href={prospect.mapUrl} target="_blank" rel="noreferrer">Map ↗</a>}</div>
              </article>)}
              <div className="table-footer"><span>{discovered.length} public listings returned</span><span>© OpenStreetMap contributors · ODbL</span></div>
            </div>}
            <div className="discovery-links"><span>Other markets need different directories:</span><a href="https://discord.com/servers" target="_blank" rel="noreferrer">Discord communities ↗</a><a href="https://www.google.com/search?q=independent+online+stores+Belgium" target="_blank" rel="noreferrer">Online stores ↗</a><a href="https://www.google.com/search?q=marketing+and+creative+agencies+Belgium" target="_blank" rel="noreferrer">Agencies ↗</a></div>
            <p className="discovery-disclaimer">Public directory data can be incomplete or outdated. Profile score measures listing completeness only, not buying intent. No personal emails are harvested and no outreach is sent.</p>
          </section>

          <section className="panel-card growth-engine" id="growth-engine">
            <div className="panel-header"><div><div className="agent-kicker">ONON GROWTH ENGINE · V1</div><h2>Customer acquisition workspace</h2><p>Turn researched businesses into a permission-based campaign queue. Public directory records alone are never treated as marketing permission.</p></div><span className="live-pill"><i /> LOCAL WORKFLOW</span></div>
            <div className="growth-metrics">
              <div><span>Researched leads</span><strong>{leads.length}</strong></div>
              <div><span>Verified opt-ins</span><strong>{eligibleContacts.length}</strong></div>
              <div><span>Campaign queue</span><strong>{queuedLeads.length}</strong></div>
              <div><span>Do not contact</span><strong>{suppressedContacts}</strong></div>
            </div>
            <div className="growth-columns">
              <div className="growth-card">
                <div className="deal-card-title">01 / CONTACT PERMISSION</div>
                {selectedLead ? <>
                  <div className="growth-selected"><strong>{selectedLead.company}</strong><span>{selectedLead.email || "No business email saved"}</span><small>{selectedLead.doNotContact ? "Suppressed · do not contact" : selectedLead.marketingOptIn ? "Opt-in recorded" : "No marketing permission recorded"}</small></div>
                  <label>Evidence reference (e.g. form submission date and source)<input value={optInEvidence} onChange={(event) => setOptInEvidence(event.target.value)} placeholder="Where and when did they opt in?" /></label>
                  <label className="project-task"><input type="checkbox" checked={optInConfirmed} onChange={(event) => setOptInConfirmed(event.target.checked)} /><span>Adult supervisor confirms this business explicitly agreed to receive marketing emails and the evidence above is accurate.</span></label>
                  <button className="secondary-button" type="button" onClick={verifyMarketingOptIn}>Save verified opt-in</button>
                  <button className="text-button growth-suppress" type="button" onClick={suppressSelectedLead}>Suppress / do not contact</button>
                </> : <p>Select a lead first.</p>}
              </div>
              <div className="growth-card">
                <div className="deal-card-title">02 / CAMPAIGN QUEUE</div>
                <p className="growth-copy">Only contacts with a verified email, explicit opt-in and recorded evidence can enter this queue. Opt-outs are removed and suppressed.</p>
                <button className="generate-button" type="button" onClick={addEligibleContactsToQueue}>＋ Add eligible contacts to queue</button>
                {queuedLeads.length ? <div className="growth-queue">{queuedLeads.slice(0, 8).map((lead) => <div className="growth-queue-row" key={lead.id}><div><strong>{lead.company}</strong><span>{lead.email}</span></div><button className="text-button" type="button" onClick={() => prepareQueuedEmail(lead)}>Prepare email ↗</button></div>)}{queuedLeads.length > 8 && <small>+ {queuedLeads.length - 8} more queued contacts</small>}</div> : <div className="growth-empty">Your campaign queue is empty. Verified opt-ins will appear here.</div>}
              </div>
            </div>
            {growthNotice && <div className="agent-message">{growthNotice}</div>}
            <p className="discovery-disclaimer">V1 creates and manages a local queue; it does not bulk-send or run background campaigns. Each message still requires individual review and confirmation. Keep proof of permission, honour withdrawals immediately, and use an email provider whose terms permit your campaign.</p>
          </section>

          <div className="content-grid">
            <section className="panel-card leads-panel" id="leads">
              <div className="panel-header"><div><h2>Recent leads</h2><p>Manage and qualify potential customers</p></div><div className="panel-actions"><button className="text-button" onClick={exportLeads}>↓ Export CSV</button><button className="text-button" onClick={() => setShowAdd(true)}>＋ Add lead</button></div></div>
              <div className="table-tools"><div className="search-box"><span>⌕</span><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search leads..." /></div><span className="results-count">{filteredLeads.length} records</span></div>
              <div className="lead-table-wrap"><table className="lead-table"><thead><tr><th>COMPANY</th><th>STATUS</th><th>PROFILE SCORE</th><th>SOURCE</th><th></th></tr></thead><tbody>
                {filteredLeads.map((lead) => <tr key={lead.id} onClick={() => { setSelected(lead.id); setDraft(""); setQualification(""); }} className={selected === lead.id ? "selected-row" : ""}><td><div className="company-cell"><div className="company-avatar">{lead.company.slice(0, 1).toUpperCase()}</div><div><strong>{lead.company}</strong><span>{lead.industry || lead.contact || "Business prospect"}</span></div></div></td><td><span className={"status-pill " + statusClass[lead.status]}>{lead.status}</span></td><td><div className="score-cell"><div className="score-track"><i style={{ width: lead.score + "%" }} /></div><span>{lead.score}</span></div></td><td><span className="source-label">{lead.source}</span></td><td><button className="row-more" aria-label={"Select " + lead.company}>···</button></td></tr>)}
                {filteredLeads.length === 0 && <tr><td colSpan={5} className="empty-row">No leads match your search.</td></tr>}
              </tbody></table></div>
              <div className="table-footer"><span>Showing {filteredLeads.length} of {leads.length} leads</span><span>Browser storage + cloud backup when configured</span></div>
            </section>

            <section className="panel-card agent-panel" id="agent">
              <div className="agent-heading"><div className="agent-symbol">✧</div><div><div className="agent-kicker">ONON AI AGENT</div><h2>Sales copilot</h2></div><span className="live-pill"><i /> READY</span></div>
              <p className="agent-description">Review public facts carefully. Do not assume a business needs a website or invent a problem.</p>
              {selectedLead ? <div className="selected-prospect"><div className="prospect-label">SELECTED PROSPECT</div><strong>{selectedLead.company}</strong><span>{selectedLead.contact || "Contact not added"} · {selectedLead.industry || "Industry not specified"}</span></div> : <div className="selected-prospect">Add a lead to begin.</div>}
              <button className="generate-button" onClick={analyzeProspect} disabled={!selectedLead || qualifyBusy}>{qualifyBusy ? <><span className="spinner" /> Analyzing listing...</> : <><span>⌕</span> Generate public research questions</>}</button>
              {qualification && <div className="draft-box"><div className="draft-top"><strong>AI research questions</strong><span className="source-label">LOCAL AI</span></div><p>{qualification}</p></div>}
              <button className="generate-button secondary-generate" onClick={() => generateDraft()} disabled={!selectedLead || agentBusy}>{agentBusy ? <><span className="spinner" /> Writing draft...</> : <><span>✧</span> Prepare feedback email</>}</button>
              {agentMessage && <div className="agent-message">{agentMessage}</div>}
              {draft && <div className="draft-box"><div className="draft-top"><strong>Personalised outreach draft</strong><button onClick={copyDraft}>Copy ↗</button></div><label className="inbox-label">Verified business email<input type="email" value={outreachRecipient} onChange={(event) => setOutreachRecipient(event.target.value)} placeholder="name@business.com" /></label><label className="inbox-label">Subject<input value={outreachSubject} onChange={(event) => setOutreachSubject(event.target.value)} /></label><label className="inbox-label">Email message<textarea value={draft} onChange={(event) => setDraft(event.target.value)} rows={7} /></label><label className="project-task"><input type="checkbox" checked={guardianReviewed} onChange={(event) => setGuardianReviewed(event.target.checked)} /><span>Adult supervisor reviewed this exact recipient, the reason for contacting them, sender details, message and applicable email/privacy rules.</span></label><button className="generate-button" type="button" onClick={sendProspectEmail} disabled={outreachBusy || !gmailStatus.connected || !gmailStatus.sendEnabled || !guardianReviewed}>{outreachBusy ? "Sending..." : "Send one-to-one email ↗"}</button><p className="discovery-disclaimer">No bulk campaigns or automatic cold-email blasts. Contact only an appropriate published business contact, identify the sender honestly, and stop if they decline or opt out.</p></div>}
              <div className="agent-foot"><span>◉</span> Drafts run locally · Gmail sends only after adult review and explicit confirmation</div>
            </section>
          </div>

          <section className="panel-card inbox-panel" id="inbox">
            <div className="panel-header"><div><h2>Customer inbox</h2><p>Connect an authorised mailbox to read incoming messages and prepare AI-assisted replies.</p></div><span className="live-pill"><i /> GMAIL CONNECTOR</span></div>
            <div className="gmail-connect-card">
              <div><strong>{gmailStatus.connected ? "Gmail connected" : "Gmail connection"}</strong><span>{gmailStatus.connected ? gmailStatus.email : gmailStatus.configured ? "Ready for Google authorisation" : "Google OAuth setup is still required"}</span></div>
              <div className="gmail-connect-actions">
                {gmailStatus.connected ? <><button className="secondary-button" type="button" onClick={loadGmailInbox} disabled={gmailBusy || processInboxBusy}>{gmailBusy ? "Loading..." : "↻ Load inbox"}</button><button className="generate-button" type="button" onClick={processInboxWithCoordinator} disabled={processInboxBusy || gmailBusy}>{processInboxBusy ? "Coordinating..." : "✧ Process inbox with AI"}</button><a className="text-button" href="/api/gmail/connect">Upgrade send permission ↗</a><button className="text-button" type="button" onClick={disconnectGmail} disabled={gmailBusy || processInboxBusy}>Disconnect</button></> : gmailStatus.configured ? <a className="primary-button" href="/api/gmail/connect">Connect Gmail ↗</a> : <span className="source-label">Setup required</span>}
              </div>
            </div>
            {!gmailStatus.configured && <p className="discovery-disclaimer">To enable Gmail, configure a Google OAuth Web client, the correct callback URL for this environment, and a server-side encryption key. Cloud deployments also require Supabase token storage. The connection requests Gmail read and send permissions.</p>}
            {gmailMessages.length > 0 && <div className="gmail-message-list">{gmailMessages.map((message) => <article className="gmail-message" key={message.id}><div><strong>{message.subject}</strong><span>{message.from} · {message.date}</span></div><p>{message.body || message.snippet}</p><button className="text-button" type="button" onClick={() => setInboxFromGmail(message)}>Use full email in reply assistant</button></article>)}</div>}
            {replyQueueDrafts.length > 0 && <div className="gmail-message-list"><strong>Persistent reply queue · {replyQueueDrafts.length}</strong>{replyQueueDrafts.map((item) => <article className="gmail-message" key={item.id}><div><strong>{item.subject}</strong><span>{item.recipient_email} · {item.status}</span></div><p>{item.draft_body}</p><div className="inbox-actions"><button className="secondary-button" type="button" onClick={() => updateQueuedDraft(item.id, "reviewed")}>Mark reviewed</button><button className="text-button" type="button" onClick={() => updateQueuedDraft(item.id, "dismissed")}>Dismiss</button></div></article>)}</div>}
            <div className="inbox-draft">
              <div><strong>Contact preference record</strong><span>Applies to the address in the reply recipient field</span></div>
              <label className="inbox-label">Contact email<input type="email" value={gmailRecipient} onChange={(event) => setGmailRecipient(event.target.value)} placeholder="customer@example.com" /></label>
              <button className="secondary-button" type="button" onClick={loadContactPreference}>Load saved preference</button>
              <label className="inbox-label">Status<select value={contactPreferenceStatus} onChange={(event) => setContactPreferenceStatus(event.target.value as "active" | "opted_out" | "blocked")}><option value="active">Active · no suppression recorded</option><option value="opted_out">Opted out · suppress</option><option value="blocked">Blocked · suppress</option></select></label>
              <label className="inbox-label">Recorded basis<select value={contactPreferenceBasis} onChange={(event) => setContactPreferenceBasis(event.target.value)}><option value="unknown">Unknown / not verified</option><option value="inbound_request">Customer initiated this request</option><option value="explicit_consent">Explicit consent recorded</option><option value="existing_customer">Existing customer relationship</option><option value="other">Other documented basis</option></select></label>
              <label className="inbox-label">Evidence / context<textarea value={contactPreferenceEvidence} onChange={(event) => setContactPreferenceEvidence(event.target.value)} rows={2} placeholder="Record what the customer actually said or agreed to." /></label>
              <label className="inbox-label">Evidence source<input value={contactPreferenceSource} onChange={(event) => setContactPreferenceSource(event.target.value)} placeholder="Email message ID, form, or source reference" /></label>
              <button className="secondary-button" type="button" onClick={saveContactPreference}>Save contact preference</button>
              <p className="discovery-disclaimer">Active only means no opt-out/block is recorded. It does not prove marketing consent or decide legal permission.</p>
            </div>
            {gmailNotice && <div className="agent-message">{gmailNotice}</div>}
            {selectedLead ? <>
              <div className="inbox-business"><strong>{selectedLead.company}</strong><span>{selectedLead.email || "No verified business email saved"}</span></div>
              <div className="inbox-history">{inboxMessages.filter((message) => message.leadId === selectedLead.id).map((message) => <article className={"inbox-message " + (message.direction === "Customer" ? "customer-message" : "onon-message")} key={message.id}><div><strong>{message.direction}</strong><time>{new Date(message.createdAt).toLocaleString()}</time></div><p>{message.body}</p></article>)}{inboxMessages.filter((message) => message.leadId === selectedLead.id).length === 0 && <div className="inbox-empty">No conversation history saved for this business yet.</div>}</div>
              <label className="inbox-label">Latest customer message or conversation note<textarea value={inboxInput} onChange={(event) => setInboxInput(event.target.value)} placeholder="Paste a message received from the business, or add a note..." rows={4} /></label>
              <div className="inbox-actions"><button className="secondary-button" type="button" onClick={addCustomerMessage} disabled={!inboxInput.trim()}>Save customer message</button><button className="generate-button" type="button" onClick={generateInboxReply} disabled={inboxBusy || !inboxInput.trim()}>{inboxBusy ? "Preparing reply..." : "✧ Generate AI reply"}</button></div>
              {inboxDraft && <div className="inbox-draft"><div><strong>AI email draft</strong><span>Review before sending</span></div><label className="inbox-label">Recipient email<input type="email" value={gmailRecipient} onChange={(event) => setGmailRecipient(event.target.value)} placeholder="customer@example.com" /></label><label className="inbox-label">Subject<input value={gmailSubject} onChange={(event) => setGmailSubject(event.target.value)} placeholder="Email subject" /></label><textarea value={inboxDraft} onChange={(event) => setInboxDraft(event.target.value)} rows={5} /><div className="inbox-actions"><button className="secondary-button" type="button" onClick={() => navigator.clipboard.writeText(inboxDraft)}>Copy draft</button><button className="secondary-button" type="button" onClick={saveInboxDraft}>Save locally</button><button className="secondary-button" type="button" onClick={queueInboxDraft} disabled={!gmailReplyContext?.id}>Queue draft · not sent</button><button className="generate-button" type="button" onClick={sendInboxEmail} disabled={gmailSendBusy || !gmailStatus.connected || !gmailStatus.sendEnabled}>{gmailSendBusy ? "Sending..." : "Send email ↗"}</button></div></div>}
              {inboxNotice && <div className="agent-message">{inboxNotice}</div>}
            </> : <div className="pipeline-empty">Select a lead to open its local inbox.</div>}
            <p className="discovery-disclaimer">ONON can read incoming email text and send only after you review the recipient, subject and full message and confirm. Production sending remains disabled until its cloud mailbox setup is verified. No bulk sending or background auto-send is enabled.</p>
          </section>

          <section className="panel-card deal-desk" id="deal-desk">
            <div className="panel-header"><div><h2>Deal & project desk</h2><p>Prepare a proposal, track payment status manually, and manage delivery for the selected lead.</p></div><span className="live-pill"><i /> APPROVAL-LED</span></div>
            {selectedLead ? <>
              <div className="deal-selected"><span>SELECTED BUSINESS</span><strong>{selectedLead.company}</strong><small>{selectedLead.email || "No verified business email saved"} · {selectedLead.status}</small></div>
              <div className="deal-grid">
                <div className="deal-card">
                  <div className="deal-card-title">01 / Proposal builder</div>
                  <label>Proposed project price (€)<input inputMode="decimal" value={selectedLead.quoteAmount ?? ""} onChange={(event) => updateSelectedLead({ quoteAmount: event.target.value })} placeholder="e.g. 300" /></label>
                  <label>Proposal status<select value={selectedLead.quoteStatus ?? "Draft"} onChange={(event) => updateSelectedLead({ quoteStatus: event.target.value as QuoteStatus })}><option>Draft</option><option>Awaiting adult approval</option><option>Approved to share</option><option>Declined</option></select></label>
                  <div className="deal-hint">The proposal is only a draft. Do not promise a price, deadline or scope until an adult has reviewed the arrangement.</div>
                  <button className="generate-button" onClick={copyQuote}>Copy proposal draft ↗</button>
                </div>
                <div className="deal-card">
                  <div className="deal-card-title">02 / Payment tracking</div>
                  <label>Payment status<select value={selectedLead.paymentStatus ?? "Not requested"} onChange={(event) => updateSelectedLead({ paymentStatus: event.target.value as PaymentStatus })}><option>Not requested</option><option>Awaiting payment</option><option>Paid (adult verified)</option></select></label>
                  <div className="deal-hint">This is a manual record only. ONON AI does not collect money, create payment links or verify bank transactions.</div>
                  <div className="deal-payment-note"><strong>{selectedLead.paymentStatus ?? "Not requested"}</strong><span>Update only after an adult checks the real payment record.</span></div>
                </div>
                <div className="deal-card">
                  <div className="deal-card-title">03 / Website delivery</div>
                  <button className="generate-button" type="button" onClick={openWebsiteStudio}>✧ Create website draft for {selectedLead.company}</button>
                  <label>Project stage<select value={selectedLead.projectStage ?? "Not started"} onChange={(event) => updateSelectedLead({ projectStage: event.target.value as ProjectStage })}><option>Not started</option><option>Building</option><option>Client review</option><option>Ready to hand over</option><option>Delivered</option></select></label>
                  <div className="project-checklist">{projectTasks.map((task) => <label className="project-task" key={task}><input type="checkbox" checked={(selectedLead.projectChecklist ?? []).includes(task)} onChange={(event) => { const current = selectedLead.projectChecklist ?? []; updateSelectedLead({ projectChecklist: event.target.checked ? [...current, task] : current.filter((item) => item !== task) }); }} /><span>{task}</span></label>)}</div>
                  <div className="deal-hint">{(selectedLead.projectChecklist ?? []).length} of {projectTasks.length} delivery checks completed.</div>
                </div>
              </div>
            </> : <div className="pipeline-empty">Select a lead to prepare a proposal and manage a project.</div>}
            <p className="discovery-disclaimer">No email is sent, no contract is accepted and no payment is processed from this panel. Adult supervision is required for real customer agreements and payments.</p>
          </section>

          <section className="pipeline-section" id="pipeline"><div className="section-heading"><div><h2>Pipeline</h2><p>Move each prospect forward as conversations develop</p></div></div><div className="pipeline-grid">
            {(["New", "Qualified", "Contacted", "Interested"] as LeadStatus[]).map((status) => <div className="pipeline-column" key={status}><div className="pipeline-title"><span className={"pipeline-dot " + statusClass[status]} />{status}<b>{leads.filter((lead) => lead.status === status).length}</b></div>{leads.filter((lead) => lead.status === status).map((lead) => <div className="pipeline-lead" key={lead.id}><strong>{lead.company}</strong><span>{lead.contact || "No contact yet"}</span><select value={lead.status} onChange={(event) => updateStatus(lead.id, event.target.value as LeadStatus)} aria-label={"Update status for " + lead.company}><option>New</option><option>Qualified</option><option>Contacted</option><option>Interested</option></select></div>)}{leads.filter((lead) => lead.status === status).length === 0 && <div className="pipeline-empty">No leads here yet</div>}</div>)}
          </div></section>

          <footer className="footer-note"><span>ONON AI SALES</span><span>Local-first workspace · Built to earn trust before scale</span></footer>
        </div>
      </section>

      {showAdd && <div className="modal-backdrop" onClick={() => setShowAdd(false)}><form className="add-modal" onSubmit={addLead} onClick={(event) => event.stopPropagation()}><div className="modal-heading"><div><div className="eyebrow">NEW PROSPECT</div><h2>Add a lead</h2></div><button type="button" className="close-button" onClick={() => setShowAdd(false)}>×</button></div><label>Company name<input required value={newLead.company} onChange={(e) => setNewLead({ ...newLead, company: e.target.value })} placeholder="e.g. Acme Studio" /></label><div className="form-two"><label>Contact name<input value={newLead.contact} onChange={(e) => setNewLead({ ...newLead, contact: e.target.value })} placeholder="Optional" /></label><label>Business email<input type="email" value={newLead.email} onChange={(e) => setNewLead({ ...newLead, email: e.target.value })} placeholder="name@company.com" /></label></div><div className="form-two"><label>Industry<input value={newLead.industry} onChange={(e) => setNewLead({ ...newLead, industry: e.target.value })} placeholder="e.g. E-commerce" /></label><label>Website<input value={newLead.website} onChange={(e) => setNewLead({ ...newLead, website: e.target.value })} placeholder="company.com" /></label></div><label>Why might they need help?<textarea value={newLead.notes} onChange={(e) => setNewLead({ ...newLead, notes: e.target.value })} placeholder="Add public business context or your notes..." rows={3} /></label><div className="modal-actions"><button type="button" className="secondary-button" onClick={() => setShowAdd(false)}>Cancel</button><button type="submit" className="primary-button">Save lead</button></div><p className="modal-disclaimer">Only add business contact details you have a legitimate reason to use.</p></form></div>}
    </main>
  );
}
