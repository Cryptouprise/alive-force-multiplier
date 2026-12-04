#!/usr/bin/env python3
"""Builds the 'proposal at a glance' section on plan.html and the printable proposal-print.html.
Client-facing copy follows Gabe's page copy (page-copy.md) near-verbatim and the rules in his revision brief.
No invented numbers. Run from the repo root; idempotent."""
import re,html
E_=lambda s:html.escape(s,quote=False)

KICK="The proposal at a glance"
H1="What We're Building for ALIVE"
H2="An Integrated Customer Acquisition & Retention System"
INTRO=["The objective of this 90-day engagement is to establish a systematic, measurable approach to acquiring, converting and retaining more paying members across ALIVE's three studios.",
       "Rather than treating every marketing channel as an independent initiative, we organize ALIVE's growth opportunities into five interconnected pillars."]
SCOPE="This is a bounded 90-day assessment, implementation, experimentation and optimization project. Chase is co-captain with you, Brandon, and everything is built inside ALIVE's existing system. It is not an open-ended outsourced marketing department, and InfiniteAI does not take over the running of ALIVE's whole marketing."
POSITION_A="ALIVE is not buying 16 marketing services."
POSITION_B="ALIVE is buying a structured system for identifying, implementing, measuring and improving the most valuable opportunities to acquire and retain more paying members."

# (num, title, Gabe description, example label, examples)
PILLARS=[
 ("01","Paid Acquisition","Identify and improve the advertising channels that can generate qualified interest in ALIVE, including paid social, search, video creative and retargeting.","From the opportunity inventory",["Paid ads","Video creative (optional)","Organic social","New ad channels"]),
 ("02","Direct Outreach","Evaluate and test direct communication channels that can introduce ALIVE to relevant local audiences, including email, direct mail and appropriate personal outreach.","From the opportunity inventory",["Cold email","Direct mail","Door knocking","Calling, where appropriate"]),
 ("03","Local Partnerships","Identify opportunities to generate memberships through relationships with local employers, businesses, apartment communities, community organizations and corporate wellness programs.","From the opportunity inventory",["Corporate partners","Local events","Sponsorships"]),
 ("04","Conversion & Retention","Improve the conversion of existing demand into paying memberships through faster lead response, better follow-up, first-visit conversion, database reactivation, referrals and member retention.","From the opportunity inventory",["Speed to lead","First-visit conversion","Win-backs","Reviews + referrals","Retention"]),
 ("05","Intelligence & Optimization","Establish a central intelligence layer that measures performance, connects activities to outcomes, identifies opportunities and helps determine where ALIVE should invest its next dollar.","Covers",["Attribution","Performance monitoring","Experiment management","Reporting","Resource allocation"]),
]
INVENTORY_NOTE="The 16 opportunities shown under the pillars are an opportunity inventory, not a commitment to implement every channel."
TOGETHER_H="How the Pillars Work Together"
TOGETHER=["These pillars are not isolated marketing services. They are components of a coordinated revenue system.",
 "For example, a local business could discover ALIVE through an advertisement, receive a relevant email, encounter a neighborhood promotion and ultimately book a team class.",
 "Each appropriate touchpoint reinforces the same offer. Once a prospect expresses interest, the conversion system helps move that opportunity toward a paying membership.",
 "The intelligence layer measures the results and informs which activities should continue, change, expand or stop."]
CYCLE=["Observe","Identify","Prioritize","Test","Measure","Improve"]
WHAT_H="We Don't Build Everything. We Build What Works."
WHAT_A=["At the beginning of the engagement, we evaluate ALIVE's existing systems, membership economics, customer journey and available growth opportunities.",
 "Together, we identify the highest-value opportunities and prioritize experiments based on:"]
CRIT=["Potential financial impact","Implementation effort","Cost and time to validate","Existing studio capacity","Measurability","Operational sustainability"]
WHAT_B=["We then build, launch and evaluate the selected initiatives.",
 "When an experiment produces promising results, we validate the economics before allocating additional resources. When an experiment fails to justify further investment, we stop or modify it.",
 "The goal is not to operate every possible marketing channel. The goal is to establish a repeatable process for identifying and scaling the channels that create the greatest value for ALIVE."]

JOURNEY_H="The 90-Day Journey"
STEPS=[
 ("diag","Days 1–7","Baseline","Establish baseline economics, current systems, customer journey, studio capacity and revenue leakage."),
 ("build","Days 8–30","Quick wins","Implement agreed quick wins, prioritizing existing demand and conversion improvements where justified by the data."),
 ("test","Days 31–60","Build & validate","Build and validate selected acquisition and retention experiments."),
 ("board","Days 61–90","Optimize & transfer","Optimize validated initiatives, document the system, transfer operating knowledge and establish the next roadmap."),
]
PHASES=[("Phase 1 · Month 1","Understand & Prioritize","$10,000","Establish baseline performance, identify revenue leakage, evaluate growth opportunities and implement initial improvements within the agreed scope."),
        ("Phase 2 · Month 2","Build & Validate","$10,000","Launch selected experiments, integrate the relevant systems and measure their commercial performance."),
        ("Phase 3 · Month 3","Optimize & Transfer","$5,000","Improve validated initiatives, document the operating playbook, train the designated ALIVE operator and establish the next priorities based on actual results.")]
TOTAL=("Total engagement fee","$25,000")
JOURNEY_NOTE="Not all 16 opportunities need to be active by day 90. Only initiatives that are selected, scoped and approved get built."

RECEIVE_H="What ALIVE Receives"
RECEIVE_LEAD="At the end of the engagement, ALIVE will have:"
DELIV=[("diag","A documented baseline assessment of its growth opportunities and revenue bottlenecks."),
 ("route","A prioritized growth and experimentation roadmap."),
 ("test","Agreed experiments with documented hypotheses and success criteria."),
 ("build","Selected acquisition, conversion and retention systems implemented within its existing infrastructure."),
 ("board","A centralized performance dashboard for the implemented initiatives."),
 ("doc","Documented experiment results and commercial learnings."),
 ("train","Operating documentation, procedures and operator training for the implemented workflows."),
 ("next","Clear recommendations for future investment and improvement.")]
RECEIVE_NOTE="Channels that have not been selected, scoped and approved are not part of the deliverable."

MEASURE_H="How we measure it · the Revenue Command Center"
MEASURE_LEAD="Where data is available, the board tracks:"
MEASURES=["Qualified inquiries","Lead response time","First classes booked","First classes attended","First-visit-to-membership conversion","New paying members","Retained members","Acquisition cost per paying member","Incremental contribution from new memberships","Progress toward the shared growth objective"]
GOAL=["The initial shared growth objective is 300 new paying members. During the engagement, we will validate the feasibility, economics and appropriate timeline of this objective using ALIVE's actual business data.",
      "Membership growth is a shared performance objective, rather than a guaranteed contractual result."]

TERMS_H="Commercial terms"
TERMS=[("Engagement fee","$25,000 USD for the 90-day engagement."),
 ("Payments","Month 1: $10,000. Month 2: $10,000. Month 3: $5,000. Payment in advance of each phase, subject to the final agreement."),
 ("Campaign budgets","Campaign budgets and approved third-party expenses (ad spend, postage, inboxes, phone minutes, software) are separate from the fee and funded directly by ALIVE."),
 ("Time","Up to 12 hours a week of InfiniteAI delivery time. That covers all of it: meetings, research, building, testing and troubleshooting."),
 ("Meetings","One to two meetings a week (30 to 60 minutes) as needed, more early on while we find our flow, plus a weekly scorecard."),
 ("Extra work","Additional work requires separate scope and approval."),
 ("Optional video","If chosen, month one includes 20 custom videos within the $25,000 (our normal Revboo offer is $2,000 a month for 10 videos). Formats, delivery schedule and revision rounds are defined in the final agreement. There is no unlimited content production.")]
OWN_H="Ownership and responsibilities"
OWN=[("ALIVE's data and accounts","ALIVE's. Customer data, ad accounts, CRM and inboxes stay in ALIVE's name."),
 ("ALIVE-specific deliverables","ALIVE's, subject to payment: the assessment, roadmap, configured workflows, campaigns, creative, reports and documentation built for ALIVE."),
 ("InfiniteAI's software and IP","Stays InfiniteAI's. Existing software, reusable technology and know-how are licensed for use during the engagement. Any continued use and software costs after day 90 are agreed separately."),
 ("Third-party services","Run on ALIVE's own accounts, at ALIVE's cost, under each provider's terms.")]
OWN_NOTE="Support after day 90 is only by separate agreement. No perpetual access to pre-existing InfiniteAI technology is implied."
PARTNER_H="Our Partnership"
PARTNER=[("InfiniteAI brings","the technical infrastructure, implementation experience, strategic thinking and experimentation capability."),
         ("ALIVE provides","its business expertise, operational resources, approved campaign budgets and final decision-making authority.")]
PARTNER_END="Together, we build a system that ALIVE can continue to operate, measure and improve beyond the initial engagement."
COMPLIANCE="All outreach, contact data, ad audiences and automated communications are subject to permissions and compliance review before launch. Prior marketing contact is not consent for automated calls. Demos on these pages are demonstrations and simulations, not live results."
CLOSE="The end product is not another marketing campaign. It is a better way for ALIVE to grow."
TUNE=[("Speed to lead:","every inquiry answered fast."),("Follow-up:","every first class followed up, plus no-shows and win-backs."),("Win-backs:","leads you already own, plus cancelled and lapsed members."),("Website widget:","chat and call-me-now on the site, booking on the spot."),("A/B-tested website pages:","we try different versions of your pages and keep what works.")]

ICON={
 "diag":'<circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5 21 21"/><path d="M7.5 10.5h6"/>',
 "board":'<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 16v-4M12 16V8M17 16v-6"/>',
 "test":'<path d="M9 3h6M10 3v6l-5.5 9.5A1.7 1.7 0 0 0 6 21h12a1.7 1.7 0 0 0 1.5-2.5L14 9V3"/><path d="M7.5 15h9"/>',
 "build":'<path d="M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.6 2.6-2.4-.6-.6-2.4z"/>',
 "route":'<circle cx="6" cy="19" r="2"/><circle cx="18" cy="5" r="2"/><path d="M8 19h7a3.5 3.5 0 0 0 0-7H9a3.5 3.5 0 0 1 0-7h7"/>',
 "doc":'<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M9 13h6M9 17h6"/>',
 "train":'<circle cx="12" cy="7" r="3.5"/><path d="M5 21v-1.5A5.5 5.5 0 0 1 10.5 14h3a5.5 5.5 0 0 1 5.5 5.5V21"/>',
 "next":'<path d="M4 20 20 4M9 4h11v11"/>',
}
def svg(k,cls="gx-ic"): return f'<svg class="{cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">{ICON[k]}</svg>'
def li(a,b): return f"<li><b>{E_(a)}</b>{(' '+E_(b)) if b else ''}</li>"
def ps(lst,cls=""): return "".join(f'<p{(" class=%s" % chr(34)+cls+chr(34)) if cls else ""}>{E_(x)}</p>' for x in lst)

def arch(pfx="arch"):
    ins="".join(f'<div class="ar-n" style="--i:{i}"><i>{n}</i><b>{E_(t)}</b></div>' for i,(n,t,_,_,_) in enumerate(PILLARS[:3]))
    cyc="".join(f'<li style="--i:{i}"><span>{i+1}</span>{c}</li>' for i,c in enumerate(CYCLE))
    return f'''<div class="ar" id="{pfx}" aria-label="System architecture: paid acquisition, direct outreach and local partnerships feed conversion and retention, which produces paying members. The intelligence and optimization layer monitors everything.">
    <div class="ar-layer"><i>05</i><b>Intelligence &amp; Optimization</b><small>Monitors the whole system and informs the next decision</small></div>
    <div class="ar-body">
      <div class="ar-k">Acquisition inputs</div>
      <div class="ar-ins">{ins}</div>
      <div class="ar-join" aria-hidden="true"><span></span><span></span><span></span></div>
      <div class="ar-cr"><i>04</i><b>Conversion &amp; Retention</b><small>Speed to lead · follow-up · first visit · win-backs · retention</small></div>
      <div class="ar-down" aria-hidden="true"></div>
      <div class="ar-pm"><b>Paying members</b></div>
    </div>
    <div class="ar-cyc"><div class="ar-ck">The continuous improvement cycle</div><ol>{cyc}</ol><div class="ar-rep">↻ then repeat</div></div>
  </div>'''

def journey(pfx="gx"):
    steps=""
    for i,(ic,d,t,x) in enumerate(STEPS):
        steps+=f'<li class="gx-s" style="--i:{i}"><span class="gx-dot">{svg(ic)}</span><div class="gx-tx"><span class="gx-n">{E_(d)}</span><b>{E_(t)}</b><p>{E_(x)}</p></div></li>'
    steps+=f'<li class="gx-s gx-goal" style="--i:4"><span class="gx-dot"><span class="gx-num">90</span></span><div class="gx-tx"><span class="gx-n">Day 90</span><b>Review + next roadmap</b><p>We sit down with the scorecard. The numbers decide what\'s next.</p></div></li>'
    bands="".join(f'<div class="gx-b" style="--i:{i}"><span>{E_(n)}</span><b>{p}</b><em>{E_(t)}</em><i>{E_(d)}</i></div>' for i,(n,t,p,d) in enumerate(PHASES))
    return f'''<div class="gx" id="{pfx}" aria-label="The 90-day journey in three phases">
    <ol class="gx-steps">{steps}</ol>
    <div class="gx-bands">{bands}<div class="gx-tot" style="--i:3"><span>{TOTAL[0]}</span><b>{TOTAL[1]}</b><i>Paid in advance of each phase, subject to the final agreement.</i></div></div>
  </div>'''

def deliv_tiles():
    return "".join(f'<li style="--i:{i}"><span class="dv-ic">{svg(ic,"dv-svg")}</span><span class="dv-n">{i+1}</span><p>{E_(t)}</p></li>' for i,(ic,t) in enumerate(DELIV))

def glance():
    pil="".join(f'<article class="pz"><div class="pz-h"><span class="pz-n">{n}</span><b>{E_(t)}</b></div><p>{E_(d)}</p><div class="pz-ex"><span>{E_(lab)}:</span><ul>{"".join(f"<li>{E_(x)}</li>" for x in ex)}</ul></div></article>' for n,t,d,lab,ex in PILLARS)
    crit="".join(f'<li><span>{i+1}</span>{E_(c)}</li>' for i,c in enumerate(CRIT))
    meas="".join(f'<li>{E_(m)}</li>' for m in MEASURES)
    terms="".join(f'<div class="tr"><dt>{E_(a)}</dt><dd>{E_(b)}</dd></div>' for a,b in TERMS)
    own="".join(f'<div class="tr"><dt>{E_(a)}</dt><dd>{E_(b)}</dd></div>' for a,b in OWN)
    part="".join(f'<div class="gp"><b>{E_(a)}</b><p>{E_(b)}</p></div>' for a,b in PARTNER)
    return f'''<section class="card sec glance" id="glance" aria-label="The proposal at a glance">
  <div class="gl-k">{KICK}</div>
  <h2 class="gl-h">{E_(H1)}</h2>
  <div class="gl-h2">{E_(H2)}</div>
  {ps(INTRO,"gl-sum")}
  <p class="gl-scope">{E_(SCOPE)}</p>
  <div class="gl-pos"><b>{E_(POSITION_A)}</b><span>{E_(POSITION_B)}</span></div>
  <div class="gl-bt gl-dt">The system · how it fits together</div>
  {arch()}
  <a class="btn-pack gl-dl" href="ALIVE-90-day-proposal.pdf" download>⬇ Download proposal (PDF)</a>
  <div class="gl-bt gl-dt">The five pillars</div>
  <div class="pz-list">{pil}</div>
  <p class="gl-note">{E_(INVENTORY_NOTE)}</p>
  <div class="gl-box gl-tog"><div class="gl-bt">{E_(TOGETHER_H)}</div>{ps(TOGETHER)}</div>
  <div class="gl-box gl-what"><h3 class="gl-h3">{E_(WHAT_H)}</h3>{ps(WHAT_A)}<ol class="gl-crit">{crit}</ol>{ps(WHAT_B)}</div>
  <div class="gl-bt gl-dt">{E_(JOURNEY_H)}</div>
  {journey()}
  <p class="gl-note">{E_(JOURNEY_NOTE)}</p>
  <div class="gl-bt gl-dt">{E_(RECEIVE_H)}</div>
  <p class="gl-lead">{E_(RECEIVE_LEAD)}</p>
  <ol class="dv" id="dv">{deliv_tiles()}</ol>
  <p class="gl-note">{E_(RECEIVE_NOTE)}</p>
  <div class="gl-box gl-meas"><div class="gl-bt">{E_(MEASURE_H)}</div><p class="gl-lead">{E_(MEASURE_LEAD)}</p><ul class="gl-mlist">{meas}</ul></div>
  <div class="gl-goal"><b>300</b><div>{ps(GOAL)}</div></div>
  <div class="gl-grid">
    <div class="gl-box" id="gl-terms"><div class="gl-bt">{E_(TERMS_H)}</div><dl class="tt">{terms}</dl></div>
    <div class="gl-box" id="gl-own"><div class="gl-bt">{E_(OWN_H)}</div><dl class="tt">{own}</dl><p class="gl-small">{E_(OWN_NOTE)}</p></div>
  </div>
  <div class="gl-box gl-part"><div class="gl-bt">{E_(PARTNER_H)}</div><div class="gp-row">{part}</div><p class="gl-pend">{E_(PARTNER_END)}</p></div>
  <p class="gl-comp"><b>Compliance:</b> {E_(COMPLIANCE)}</p>
  <p class="gl-close">{E_(CLOSE)}</p>
  <div class="gl-jump" aria-label="Jump to the full sections">
    <span class="gl-jt">Jump to the full section:</span>
    <a href="#deliverable">The opportunity inventory</a><a href="#s-90">The 90 days</a><a href="#wib">What could be built</a><a href="#proposal">The proposal and price</a><a href="#how-we-work">How we meet</a><a href="#after90">After day 90</a><a href="#close">Why it's priced this way</a><a href="#close-week">Week one</a><a href="#close-roles">Who owns what</a>
  </div>
  <script>(function(){{if(!('IntersectionObserver' in window)||matchMedia('(prefers-reduced-motion: reduce)').matches)return;['gx','arch','dv'].forEach(function(id){{var g=document.getElementById(id);if(!g)return;g.classList.add('pre');var io=new IntersectionObserver(function(e){{if(e[0].isIntersecting){{g.classList.add('in');io.disconnect();}}}},{{threshold:.15}});io.observe(g);}});}})();</script>
</section>
'''

CSS=open(__file__.replace('build-glance.py','glance.css')).read()
PRINT_CSS=open(__file__.replace('build-glance.py','glance-print.css')).read()

def printpage():
    pil="".join(f'<div class="pz"><b>{n} · {E_(t)}</b><p>{E_(d)}</p><p class="ex"><i>{E_(lab)}:</i> {E_(", ".join(ex))}</p></div>' for n,t,d,lab,ex in PILLARS)
    crit=", ".join(c.lower() for c in CRIT)
    dl="".join(f"<li>{E_(t)}</li>" for _,t in DELIV)
    meas=" · ".join(MEASURES)
    terms="".join(f'<tr><th>{E_(a)}</th><td>{E_(b)}</td></tr>' for a,b in TERMS)
    own="".join(f'<tr><th>{E_(a)}</th><td>{E_(b)}</td></tr>' for a,b in OWN)
    return f'''<!doctype html><html lang="en"><head><meta charset="utf-8"><title>ALIVE x InfiniteAI: 90-day proposal</title><meta name="viewport" content="width=device-width,initial-scale=1"><style>{PRINT_CSS}</style></head><body>
<div class="top"><b>InfiniteAI &times; ALIVE Hot Yoga</b><span>The proposal at a glance</span></div>
<h1>{E_(H1)}</h1><div class="h1b">{E_(H2)}</div>
{ps(INTRO,"sum")}
<p class="sum">{E_(SCOPE)}</p>
<div class="pos"><b>{E_(POSITION_A)}</b> {E_(POSITION_B)}</div>
{arch("archp")}
<h2>The five pillars</h2><div class="pzg">{pil}</div>
<p class="small">{E_(INVENTORY_NOTE)}</p>
<h2>{E_(TOGETHER_H)}</h2>{ps(TOGETHER)}
<h2>{E_(WHAT_H)}</h2>{ps(WHAT_A[:1])}<p>We prioritize experiments based on: {E_(crit)}.</p>{ps(WHAT_B)}
<h2>{E_(JOURNEY_H)}</h2>
{journey("gxp")}
<p class="small">{E_(JOURNEY_NOTE)}</p>
<div class="two"><div><h2>{E_(RECEIVE_H)}</h2><p>{E_(RECEIVE_LEAD)}</p><ol class="dl">{dl}</ol><p class="small">{E_(RECEIVE_NOTE)}</p></div>
<div><h2>{E_(MEASURE_H)}</h2><p>{E_(MEASURE_LEAD)} {E_(meas)}.</p><div class="goal"><b>300</b> {E_(GOAL[0])} {E_(GOAL[1])}</div></div></div>
<h2>{E_(TERMS_H)}</h2><table>{terms}</table>
<h2>{E_(OWN_H)}</h2><table>{own}</table><p class="small">{E_(OWN_NOTE)}</p>
<h2>{E_(PARTNER_H)}</h2>{"".join(f"<p><b>{E_(a)}</b> {E_(b)}</p>" for a,b in PARTNER)}<p>{E_(PARTNER_END)}</p>
<p class="small"><b>Compliance:</b> {E_(COMPLIANCE)}</p>
<p class="close">{E_(CLOSE)}</p>
<div class="foot"><span>Chase Fowler &middot; InfiniteAI</span><span>Full detail: cryptouprise.github.io/alive-force-multiplier/plan.html</span></div>
</body></html>'''

if __name__=="__main__":
    open("proposal-print.html","w").write(printpage())
    s=open("plan.html").read()
    s=re.sub(r'<section class="card sec glance".*?</section>\n\n','',s,flags=re.S)
    s=re.sub(r'/\* glance:start \*/.*?/\* glance:end \*/\n','',s,flags=re.S)
    if 'wib-tune' not in s:
        old='<div class="wib-meter"><b>🧘 Members you already have.</b><div class="wib-track" aria-hidden="true"><i></i></div></div>\n      </div>\n'
        assert old in s
        s=s.replace(old,old+'      <ul class="wib-tune">'+"".join(li(a,b) for a,b in TUNE)+'</ul>\n',1)
    marker='</section>\n\n<section class="card scene sec" id="s-one">'
    assert marker in s
    s=s.replace(marker,'</section>\n\n'+glance()+'\n<section class="card scene sec" id="s-one">',1)
    s=s.replace('\n</style>','\n/* glance:start */'+CSS+'/* glance:end */\n</style>',1)
    open("plan.html","w").write(s)
