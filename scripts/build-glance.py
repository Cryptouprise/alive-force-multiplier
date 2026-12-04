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
 ("01","Paid Acquisition","Identify and improve the advertising channels that can generate qualified interest in ALIVE, including paid social, search, video creative and retargeting.","From the opportunity inventory",["Paid ads","Local audiences","Retargeting","Video creative (optional)","Organic social","New ad channels"]),
 ("02","Direct Outreach","Evaluate and test direct communication channels that can introduce ALIVE to relevant local audiences, including email, direct mail and appropriate personal outreach.","From the opportunity inventory",["Cold email","On-demand direct mail","Door knocking","Calling, where appropriate","Visitor identification (optional, after privacy review)"]),
 ("03","Local Partnerships","Identify opportunities to generate memberships through relationships with local employers, businesses, apartment communities, community organizations and corporate wellness programs.","From the opportunity inventory",["Corporate partners","Apartment communities","Local connectors","Private studio takeovers","Local events","Sponsorships"]),
 ("04","Conversion & Retention","Improve the conversion of existing demand into paying memberships through faster lead response, better follow-up, first-visit conversion, database reactivation, referrals and member retention.","From the opportunity inventory",["Anonymous visitor recovery","Speed to lead","First-visit conversion","Guest passes","Win-backs","Reviews + referrals","Referral ladder","Retention"]),
 ("05","Intelligence & Optimization","Establish a central intelligence layer that measures performance, connects activities to outcomes, identifies opportunities and helps determine where ALIVE should invest its next dollar.","Covers",["Attribution","Performance monitoring","Experiment management","Reporting","Resource allocation","Local visibility"]),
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
 "ads":'<path d="M3 11v2a1 1 0 0 0 1 1h3l6 4V6L7 10H4a1 1 0 0 0-1 1z"/><path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/>',
 "mail":'<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3.5 7 8.5 6 8.5-6"/>',
 "people":'<circle cx="9" cy="8" r="3.2"/><path d="M3 20v-1a5 5 0 0 1 5-5h2a5 5 0 0 1 5 5v1"/><path d="M16 5.2a3.2 3.2 0 0 1 0 5.6M18 14.3a5 5 0 0 1 3 4.7v1"/>',
 "funnel":'<path d="M3 4h18l-7 8.5V19l-4 2v-8.5z"/>',
 "pulse":'<path d="M3 12h4l2.5-6 4 12 2.5-6H21"/>',
 "member":'<circle cx="10" cy="8" r="3.4"/><path d="M3.5 20v-.8A5.2 5.2 0 0 1 8.7 14h2.6"/><path d="m15 17.5 2.3 2.3 4.2-4.6"/>',
 "next":'<path d="M4 20 20 4M9 4h11v11"/>',
}
def svg(k,cls="gx-ic"): return f'<svg class="{cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">{ICON[k]}</svg>'
def li(a,b): return f"<li><b>{E_(a)}</b>{(' '+E_(b)) if b else ''}</li>"
def ps(lst,cls=""): return "".join(f'<p{(" class=%s" % chr(34)+cls+chr(34)) if cls else ""}>{E_(x)}</p>' for x in lst)

ARCH=[("01","Paid Acquisition","34,211,238","ads",["Vertical video ads: the walls, the heat, the classes","Local audiences near each studio","Retargeting pricing, trial and schedule visitors","ClassPass and Mindbody listings for off-peak mats"]),
 ("02","Direct Outreach","255,61,214","mail",["On-demand mailers, follow-up timed to delivery","Email sequences to local businesses","Calling only where appropriate, after compliance review"]),
 ("03","Local Partnerships","167,139,250","people",["Corporate HR and wellness teams","Luxury apartment communities","Private studio takeover in empty slots","Medspas, salons, run clubs, realtors"]),
 ("04","Conversion & Retention","61,220,132","funnel",["Speed to lead on every inquiry","Guest passes so trial members bring friends","Referral ladder: 3 referrals earns a reward","Review request after the 3rd class"]),
 ("05","Intelligence & Optimization","91,140,255","pulse",["Attribution by channel","Google Business Profile and directory cleanup","Experiment scorecard and weekly reporting"])]
INVENTORY=[("01 · Paid Acquisition",["Paid ads","Video creative (optional)","Organic social","New ad channels"]),
 ("02 · Direct Outreach",["Cold email","Direct mail","Door knocking","Calling, where appropriate"]),
 ("03 · Local Partnerships",["Corporate partners","Local events","Sponsorships"]),
 ("04 · Conversion & Retention",["Anonymous visitor recovery","Speed to lead","First-visit conversion","Win-backs","Reviews + referrals","Retention"])]
INTRO2="A bounded 90-day assessment, implementation, experimentation and optimization project. Chase is co-captain with you, Brandon, built inside ALIVE's existing system."
PICK="Every strategy shown is an example, not a commitment. We pick what wins."
PH=[("Days 1–30","Understand & Prioritize","$10,000","Days 1–7 set the baseline. Then agreed quick wins."),
    ("Days 31–60","Build & Validate","$10,000","Build and test only the experiments you select."),
    ("Days 61–90","Optimize & Transfer","$5,000","Optimize, document, train your operator, set the next roadmap.")]
GET_SHORT=["Baseline assessment of growth opportunities and revenue bottlenecks","Prioritized growth and experimentation roadmap","Agreed experiments with hypotheses and success criteria","Selected acquisition, conversion and retention systems, built in ALIVE's existing setup","Performance dashboard for the implemented initiatives","Documented experiment results and learnings","Operating documentation, procedures and operator training","Recommendations for future investment"]
PRICE_LINE="Paid in advance of each phase, subject to the final agreement. Campaign budgets and third-party costs are funded by ALIVE."

def _card(i,cls=""):
    n,t,rgb,ic,bl=ARCH[i]
    bl="".join("<li>"+E_(x)+"</li>" for x in bl)
    return '<div class="ar-c '+cls+'" style="--rgb:'+rgb+';--i:'+str(i)+'"><span class="ar-ico">'+svg(ic,"ar-svg")+'</span><div class="ar-ct"><i>'+n+'</i><b>'+E_(t)+'</b><ul>'+bl+'</ul></div></div>'
ARW='<svg class="ar-arw" viewBox="0 0 56 24" aria-hidden="true"><defs><linearGradient id="{id}" x1="0" x2="1"><stop offset="0" stop-color="{a}"/><stop offset="1" stop-color="{b}"/></linearGradient></defs><path class="ar-fl" d="M2 12h38" stroke="url(#{id})"/><path d="M38 5l12 7-12 7z" fill="{b}"/></svg>'
def arch(pfx="arch"):
    cyc="".join('<li style="--i:'+str(i)+'"><span>'+str(i+1)+'</span>'+c+'</li>' for i,c in enumerate(CYCLE))
    ins="".join(_card(i) for i in range(3))
    conv='<svg class="ar-conv" viewBox="0 0 64 100" preserveAspectRatio="none" aria-hidden="true"><path class="ar-fl" d="M0 17C34 17 30 50 64 50" stroke="rgb(34,211,238)"/><path class="ar-fl" d="M0 50H64" stroke="rgb(255,61,214)"/><path class="ar-fl" d="M0 83C34 83 30 50 64 50" stroke="rgb(167,139,250)"/></svg>'
    a2=ARW.format(id=pfx+"g2",a="#3ddc84",b="#FFD700")
    a3=ARW.format(id=pfx+"g3",a="#22d3ee",b="#3ddc84")
    bl5="".join("<li>"+E_(x)+"</li>" for x in ARCH[4][4])
    lab=E_("Intelligence & Optimization").replace("&amp;","&amp;")
    return ('<div class="ar" id="'+pfx+'" aria-label="System architecture: paid acquisition, direct outreach and local partnerships feed conversion and retention, which produces paying members. The intelligence and optimization layer monitors everything.">'
     '<div class="ar-top" style="--rgb:'+ARCH[4][2]+'"><span class="ar-ico">'+svg(ARCH[4][3],"ar-svg")+'</span><div class="ar-tt"><i>05</i><b>'+lab+'</b><small>The layer over everything. It measures the whole system and informs the next decision.</small></div><ul class="ar-tb">'+bl5+'</ul></div>'
     '<div class="ar-k">Acquisition inputs</div>'
     '<div class="ar-flow"><div class="ar-ins">'+ins+'</div><div class="ar-j">'+conv+'<div class="ar-jv">'+a3+'</div></div>'+_card(3,"ar-cr")+'<div class="ar-a2">'+a2+'</div>'
     '<div class="ar-pm" style="--rgb:255,215,0"><span class="ar-ico">'+svg("member","ar-svg")+'</span><b>Paying members</b></div></div>'
     '<div class="ar-cyc"><div class="ar-ck">The continuous improvement cycle</div><ol>'+cyc+'</ol><div class="ar-rep">↻ then repeat</div></div></div>')

def journey(pfx="gx"):
    steps=""
    for i,(ic,d,t,x) in enumerate(STEPS):
        steps+='<li class="gx-s" style="--i:'+str(i)+'"><span class="gx-dot">'+svg(ic)+'</span><div class="gx-tx"><span class="gx-n">'+E_(d)+'</span><b>'+E_(t)+'</b><p>'+E_(x)+'</p></div></li>'
    steps+='<li class="gx-s gx-goal" style="--i:4"><span class="gx-dot"><span class="gx-num">90</span></span><div class="gx-tx"><span class="gx-n">Day 90</span><b>Review + next roadmap</b><p>We sit down with the scorecard. The numbers decide what\'s next.</p></div></li>'
    bands="".join('<div class="gx-b" style="--i:'+str(i)+'"><span>'+E_(n)+'</span><b>'+p+'</b><em>'+E_(t)+'</em><i>'+E_(d)+'</i></div>' for i,(n,t,p,d) in enumerate(PHASES))
    return ('<div class="gx" id="'+pfx+'" aria-label="The 90-day journey in three phases"><ol class="gx-steps">'+steps+'</ol><div class="gx-bands">'+bands+'<div class="gx-tot" style="--i:3"><span>'+TOTAL[0]+'</span><b>'+TOTAL[1]+'</b><i>Paid in advance of each phase, subject to the final agreement.</i></div></div></div>')

def det(title,body,cid=""):
    return '<details class="gl-d"'+(' id="'+cid+'"' if cid else '')+'><summary>'+title+'</summary><div class="gl-db">'+body+'</div></details>'

def glance():
    ph="".join('<div class="ph" style="--i:'+str(i)+'"><span class="ph-d">'+E_(d)+'</span><b>'+E_(t)+'</b><em>'+p+'</em><p>'+E_(x)+'</p></div>' for i,(d,t,p,x) in enumerate(PH))
    get="".join("<li>"+E_(x)+"</li>" for x in GET_SHORT)
    inv="".join('<div class="inv-g"><b>'+E_(a)+'</b><ul>'+"".join("<li>"+E_(x)+"</li>" for x in b)+'</ul></div>' for a,b in INVENTORY)
    pil="".join('<div class="inv-g"><b>'+n+' · '+E_(t)+'</b><p>'+E_(d)+'</p></div>' for n,t,d,lab,ex in PILLARS)
    crit="".join('<li><span>'+str(i+1)+'</span>'+E_(c)+'</li>' for i,c in enumerate(CRIT))
    meas="".join("<li>"+E_(m)+"</li>" for m in MEASURES)
    terms="".join('<div class="tr"><dt>'+E_(a)+'</dt><dd>'+E_(b)+'</dd></div>' for a,b in TERMS)
    own="".join('<div class="tr"><dt>'+E_(a)+'</dt><dd>'+E_(b)+'</dd></div>' for a,b in OWN)
    part="".join('<div class="gp"><b>'+E_(a)+'</b><p>'+E_(b)+'</p></div>' for a,b in PARTNER)
    d1=det("The full opportunity list (16 examples, not a commitment)",'<p class="gl-small" style="margin:0 0 8px">'+E_(INVENTORY_NOTE)+'</p>'+inv+'<p class="gl-small">'+E_(RECEIVE_NOTE)+'</p>')
    d2=det("The five pillars, in detail",pil+'<p class="gl-small">'+E_(TOGETHER[0])+' '+E_(TOGETHER[3])+'</p>')
    d3=det("How we choose what to build",ps(WHAT_A)+'<ol class="gl-crit">'+crit+'</ol>'+ps(WHAT_B))
    d4=det("The 90 days, step by step",journey()+'<p class="gl-note">'+E_(JOURNEY_NOTE)+'</p>')
    d5=det("How we measure it · the Revenue Command Center",'<p class="gl-lead">'+E_(MEASURE_LEAD)+'</p><ul class="gl-mlist">'+meas+'</ul><div class="gl-goal"><b>300</b><div>'+ps(GOAL)+'</div></div>')
    d6=det("Terms: hours, meetings, budgets and optional video",'<dl class="tt">'+terms+'</dl>',"gl-terms")
    d7=det("Ownership and responsibilities",'<dl class="tt">'+own+'</dl><p class="gl-small">'+E_(OWN_NOTE)+'</p><div class="gp-row" style="margin-top:12px">'+part+'</div><p class="gl-pend">'+E_(PARTNER_END)+'</p>',"gl-own")
    d8=det("Compliance",'<p class="gl-comp2">'+E_(COMPLIANCE)+'</p><p class="gl-close">'+E_(CLOSE)+'</p>')
    return ('<section class="card sec glance" id="glance" aria-label="The proposal at a glance">'
     '<div class="gl-k">'+KICK+'</div><h2 class="gl-h">'+E_(H1)+'</h2><div class="gl-h2">'+E_(H2)+'</div>'
     '<p class="gl-sum">'+E_(INTRO[0])+'</p><p class="gl-scope">'+E_(INTRO2)+'</p>'
     +arch()+'<p class="gl-note">'+E_(PICK)+'</p>'
     '<div class="gl-bt gl-dt">The 90 days</div><div class="ph-row">'+ph+'</div>'
     '<div class="gl-bt gl-dt">What ALIVE gets</div><ol class="gl-get">'+get+'</ol>'
     '<div class="gl-price"><b>$25,000</b><span><strong>$10,000 + $10,000 + $5,000.</strong> '+E_(PRICE_LINE)+'</span></div>'
     '<div class="gl-pos"><b>'+E_(POSITION_A)+'</b><span>'+E_(POSITION_B)+'</span></div>'
     '<a class="btn-pack gl-dl" href="ALIVE-90-day-proposal.pdf" download>⬇ Download proposal (PDF)</a>'
     '<div class="gl-bt gl-dt">Details</div><div class="gl-dets">'+d1+d2+d3+d4+d5+d6+d7+d8+'</div>'
     '<div class="gl-jump" aria-label="Jump to the full sections"><span class="gl-jt">Jump to the full section:</span>'
     '<a href="#deliverable">The opportunity inventory</a><a href="#s-90">The 90 days</a><a href="#proposal">The proposal and price</a><a href="#how-we-work">How we meet</a></div>'
     "<script>(function(){if(!('IntersectionObserver' in window)||matchMedia('(prefers-reduced-motion: reduce)').matches)return;['gx','arch'].forEach(function(id){var g=document.getElementById(id);if(!g)return;g.classList.add('pre');var io=new IntersectionObserver(function(e){if(e[0].isIntersecting){g.classList.add('in');io.disconnect();}},{threshold:.15});io.observe(g);});})();</script>"
     '</section>\n')

CSS=open(__file__.replace('build-glance.py','glance.css')).read()
PRINT_CSS=open(__file__.replace('build-glance.py','glance-print.css')).read()

def printpage():
    ph="".join('<div class="ph"><span class="ph-d">'+E_(d)+'</span><b>'+E_(t)+'</b><em>'+p+'</em><p>'+E_(x)+'</p></div>' for d,t,p,x in PH)
    get="".join("<li>"+E_(x)+"</li>" for x in GET_SHORT)
    dl="".join("<li>"+E_(t)+"</li>" for _,t in DELIV)
    meas=" · ".join(MEASURES)
    terms="".join('<tr><th>'+E_(a)+'</th><td>'+E_(b)+'</td></tr>' for a,b in TERMS)
    own="".join('<tr><th>'+E_(a)+'</th><td>'+E_(b)+'</td></tr>' for a,b in OWN)
    inv="".join('<p class="small"><b>'+E_(a)+':</b> '+E_(", ".join(b))+'</p>' for a,b in INVENTORY)
    crit=", ".join(c.lower() for c in CRIT)
    pil="".join('<p class="small"><b>'+n+' · '+E_(t)+'.</b> '+E_(d)+'</p>' for n,t,d,lab,ex in PILLARS)
    head='<!doctype html><html lang="en"><head><meta charset="utf-8"><title>ALIVE x InfiniteAI: 90-day proposal</title><meta name="viewport" content="width=device-width,initial-scale=1"><style>'+PRINT_CSS+'</style></head><body>'
    p1=('<div class="top"><b>InfiniteAI &times; ALIVE Hot Yoga</b><span>The proposal at a glance</span></div>'
     '<h1>'+E_(H1)+'</h1><div class="h1b">'+E_(H2)+'</div><p class="sum">'+E_(INTRO[0])+'</p><p class="sum">'+E_(INTRO2)+'</p>'
     +arch("archp")+'<p class="small it">'+E_(PICK)+'</p>'
     '<div class="phr">'+ph+'</div>'
     '<h2>What ALIVE gets</h2><ol class="get">'+get+'</ol>'
     '<div class="price"><b>$25,000</b><span><strong>$10,000 + $10,000 + $5,000.</strong> '+E_(PRICE_LINE)+'</span></div>'
     '<div class="pos"><b>'+E_(POSITION_A)+'</b> '+E_(POSITION_B)+'</div>')
    p2=('<div class="pg2"><div class="top"><b>InfiniteAI &times; ALIVE Hot Yoga</b><span>Terms and details</span></div>'
     '<h2>Commercial terms</h2><table>'+terms+'</table>'
     '<h2>'+E_(OWN_H)+'</h2><table>'+own+'</table><p class="small">'+E_(OWN_NOTE)+'</p>'
     '<div class="cols"><h2>'+E_(MEASURE_H)+'</h2><p class="small">'+E_(MEASURE_LEAD)+' '+E_(meas)+'.</p><div class="goal"><b>300</b> '+E_(GOAL[0])+' '+E_(GOAL[1])+'</div>'
     '<h2>The full opportunity list (16 examples, not a commitment)</h2>'+inv+'<p class="small">'+E_(RECEIVE_NOTE)+'</p>'
     '<h2>How we choose what to build</h2><p class="small">'+E_(WHAT_A[0])+' We prioritize experiments based on: '+E_(crit)+'. '+E_(WHAT_B[1])+' '+E_(WHAT_B[2])+'</p>'
     '<h2>The five pillars, in detail</h2>'+pil+
     '<h2>'+E_(PARTNER_H)+'</h2>'+"".join('<p class="small"><b>'+E_(a)+'</b> '+E_(b)+'</p>' for a,b in PARTNER)+'<p class="small">'+E_(PARTNER_END)+'</p>'
     '<p class="small"><b>Compliance:</b> '+E_(COMPLIANCE)+'</p></div><p class="close">'+E_(CLOSE)+'</p>'
     '<div class="foot"><span>Chase Fowler &middot; InfiniteAI</span><span>Full detail: cryptouprise.github.io/alive-force-multiplier/plan.html</span></div></div>')
    return head+p1+p2+'</body></html>'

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
