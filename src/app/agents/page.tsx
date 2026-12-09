"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

type Task = { agent: string; title: string; detail: string; approval: "not_required" | "required"; priority: "high" | "medium" | "low" };
type Plan = { summary: string; tasks: Task[]; risks: string[]; firstStep: string; createdAt: string; status: string };
type CrmLead = { id: string; company: string; industry?: string; website?: string; notes?: string; email?: string; contact?: string };
const agents = [
  { name: "Coordinator", role: "Turns goals into ordered work plans", icon: "✧" },
  { name: "Research", role: "Checks public business information and evidence", icon: "⌕" },
  { name: "Website", role: "Prepares website drafts from confirmed details", icon: "▣" },
  { name: "Quality Assurance", role: "Checks content, links and responsive behaviour", icon: "✓" },
  { name: "Growth", role: "Prepares ethical, permission-aware growth ideas", icon: "↗" },
];

export default function AgentsPage() {
  const router = useRouter();
  const [goal, setGoal] = useState("Create a polished website sample for a real local business using only facts the owner has confirmed.");
  const [business, setBusiness] = useState("");
  const [budget, setBudget] = useState("€0 · free tools only");
  const [plan, setPlan] = useState<Plan | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [crmLeads, setCrmLeads] = useState<CrmLead[]>([]);
  const [selectedLeadId, setSelectedLeadId] = useState("");
  const [handoffNotice, setHandoffNotice] = useState("");

  useEffect(() => {
    try {
      const raw = localStorage.getItem("onon-sales-leads");
      const parsed = raw ? JSON.parse(raw) as CrmLead[] : [];
      const valid = Array.isArray(parsed) ? parsed.filter((lead) => lead && typeof lead.id === "string" && typeof lead.company === "string") : [];
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setCrmLeads(valid);
      if (valid[0]) setSelectedLeadId(valid[0].id);
    } catch {
      setHandoffNotice("The CRM list could not be read from this browser. Open the dashboard to check it.");
    }
  }, []);

  async function createPlan(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setNotice("");
    setPlan(null);
    try {
      const response = await fetch("/api/agents/plan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ goal, business, budget }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not create the plan.");
      setPlan(data.plan);
      setNotice("Plan created. No external actions were taken.");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "The coordinator failed.");
    } finally {
      setBusy(false);
    }
  }

  function handoffToWebsiteStudio() {
    const lead = crmLeads.find((item) => item.id === selectedLeadId);
    if (!lead) {
      setHandoffNotice("Choose a CRM lead first.");
      return;
    }
    try {
      localStorage.setItem("onon-website-brief", JSON.stringify({
        leadId: lead.id,
        businessName: lead.company,
        businessType: lead.industry || "",
      }));
      setHandoffNotice(lead.company + " is ready in Website Studio. Confirm the business details with its owner before generating.");
      router.push("/studio");
    } catch {
      setHandoffNotice("Could not prepare the handoff in this browser.");
    }
  }

  const selectedLead = crmLeads.find((lead) => lead.id === selectedLeadId);

  return (
    <main className="agent-hub-shell">
      <header className="agent-hub-topbar">
        <Link href="/" className="agent-hub-back">← ONON AI SALES</Link>
        <span><i /> LOCAL AI WORKSPACE</span>
      </header>
      <div className="agent-hub-content">
        <div className="agent-hub-hero">
          <div className="agent-hub-eyebrow">ONON AI AGENCY · AGENT COMMAND</div>
          <h1>A team of AI.<br /><em>One clear mission.</em></h1>
          <p>Coordinate research, website creation, quality checks and growth planning from one workspace. The coordinator uses your local AI model, and specialist workflows can hand work to the CRM and Website Studio.</p>
        </div>

        <section className="agent-hub-team">
          <div className="agent-hub-section-title"><div><span>01 / SPECIALIST TEAM</span><h2>Your agents</h2></div><b>5 ROLES</b></div>
          <div className="agent-hub-agent-grid">
            {agents.map((agent) => <article className="agent-hub-agent" key={agent.name}><div className="agent-hub-agent-icon">{agent.icon}</div><strong>{agent.name}</strong><p>{agent.role}</p><span className="agent-hub-status">READY</span></article>)}
          </div>
        </section>

        <section className="agent-hub-handoff">
          <div className="agent-hub-section-title"><div><span>02 / LIVE WORKFLOWS</span><h2>Connect your existing tools</h2></div><b>CRM + STUDIO</b></div>
          <div className="agent-hub-handoff-grid">
            <article className="agent-hub-tool-card">
              <span className="agent-hub-tool-kicker">WEBSITE AGENT</span>
              <h3>Turn a CRM lead into a website brief</h3>
              <p>Choose an existing business. ONON will pass its name and listed category to Website Studio. The description, services, audience and contact details remain blank until verified.</p>
              <label className="agent-hub-select-label">Choose a CRM business
                <select value={selectedLeadId} onChange={(event) => setSelectedLeadId(event.target.value)} disabled={!crmLeads.length}>
                  {!crmLeads.length && <option value="">No CRM leads found</option>}
                  {crmLeads.map((lead) => <option value={lead.id} key={lead.id}>{lead.company}</option>)}
                </select>
              </label>
              {selectedLead && <div className="agent-hub-lead-preview"><strong>{selectedLead.company}</strong><span>{selectedLead.industry || "Business type not listed"}</span><small>{selectedLead.website || "No website recorded"} · no contact details are sent</small></div>}
              <button type="button" onClick={handoffToWebsiteStudio} disabled={!selectedLead}>Prepare in Website Studio ↗</button>
              {handoffNotice && <p className="agent-hub-notice" role="status">{handoffNotice}</p>}
              <small>Only a local browser handoff. It does not publish or contact the business.</small>
            </article>
            <article className="agent-hub-tool-card">
              <span className="agent-hub-tool-kicker">RESEARCH + GROWTH AGENTS</span>
              <h3>Use the existing CRM workspace</h3>
              <p>Discover public business listings, review prospects, prepare one-to-one message drafts and manage permission records from the existing dashboard.</p>
              <div className="agent-hub-shortcuts">
                <Link href="/#discover">Open business discovery ↗</Link>
                <Link href="/#leads">Open CRM leads ↗</Link>
                <Link href="/#inbox">Open inbox and drafts ↗</Link>
              </div>
              <small>Customer messaging can be automated for appropriate recipients once the sending workflow is connected.</small>
            </article>
          </div>
        </section>

        <section className="agent-hub-workspace">
          <div className="agent-hub-section-title"><div><span>03 / TASK ORCHESTRATOR</span><h2>Give the team a goal</h2></div><b>LOCAL MODEL · QWEN</b></div>
          <div className="agent-hub-columns">
            <form className="agent-hub-form" onSubmit={createPlan}>
              <label>What should ONON achieve?<textarea required maxLength={500} rows={5} value={goal} onChange={(event) => setGoal(event.target.value)} /></label>
              <label>Business context (optional)<textarea maxLength={700} rows={4} value={business} onChange={(event) => setBusiness(event.target.value)} placeholder="Business type, confirmed services, audience, and approved facts..." /></label>
              <label>Budget<select value={budget} onChange={(event) => setBudget(event.target.value)}><option>€0 · free tools only</option><option>Up to €25 · approval required</option><option>Up to €50 · approval required</option></select></label>
              <button type="submit" disabled={busy || !goal.trim()}>{busy ? "✧ Coordinating agents..." : "✧ Create execution plan"}</button>
              {notice && <p className="agent-hub-notice" role="status">{notice}</p>}
              <small>This coordinator currently plans tasks only. Publishing and messaging integrations are the next execution modules; payments stay approval-only.</small>
            </form>
            <div className="agent-hub-plan">
              {plan ? <>
                <div className="agent-hub-plan-status"><span>COORDINATOR OUTPUT</span><b>PLAN READY</b></div>
                <h3>{plan.summary}</h3>
                <div className="agent-hub-first-step"><span>START HERE</span><p>{plan.firstStep}</p></div>
                <div className="agent-hub-task-list">{plan.tasks.map((task, index) => <article className="agent-hub-task" key={task.agent + task.title}><div className="agent-hub-task-top"><span>{String(index + 1).padStart(2, "0")} / {task.agent.toUpperCase()}</span><b className={"priority-" + task.priority}>{task.priority}</b></div><strong>{task.title}</strong><p>{task.detail}</p><small>{task.approval === "required" ? "REQUIRES YOUR APPROVAL" : "PREPARATION TASK"}</small></article>)}</div>
                {plan.risks.length > 0 && <div className="agent-hub-risks"><strong>Things to check</strong>{plan.risks.map((risk, index) => <p key={index}>• {risk}</p>)}</div>}
                <div className="agent-hub-plan-foot">{plan.status}</div>
              </> : <div className="agent-hub-empty"><div>✧</div><strong>Your execution plan appears here</strong><p>Give the coordinator a goal. It will split work between specialist roles and flag payments or actions outside configured permissions.</p></div>}
            </div>
          </div>
        </section>

        <section className="agent-hub-guardrails"><strong>ONON execution policy</strong><p>Agents handle routine work automatically across connected tools. Website publishing and customer communications can run within configured permissions and approved destinations. Payments and purchases always require your approval.</p></section>
        <footer className="agent-hub-footer"><span>ONON AI AGENCY</span><Link href="/">Return to sales dashboard ↗</Link></footer>
      </div>
    </main>
  );
}
