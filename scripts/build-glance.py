#!/usr/bin/env python3
"""Builds the 'proposal at a glance' block for plan.html and the printable proposal-print.html.
Copy comes from wording already on plan.html plus Chase's own framing of the 90-day journey.
No invented results: the board only ever says 'tracked weekly'. Run from the repo root; idempotent."""
import re,html
E_=lambda s:html.escape(s,quote=False)

KICK="The proposal at a glance"
H_A="A 90-day journey to the fastest path to"
H_B="300 new members."
LEAD="About 100 a month once the flow gets good. We build an engine that tests every path, lets the time wasters waste time faster so we know, and builds only what wins."
CO="Chase is co-captain with you, Brandon. Everything is built inside your own system, and you own all of it."

# Infographic: (icon, title, when, one line)
STEPS=[
 ("diag","Diagnose","Month 1 · first","Map every customer journey. Find the drop-offs, the leverage points and the fires."),
 ("board","Measure","Month 1, then weekly","The board goes up: one scoreboard, updated every week."),
 ("test","Test","Months 1 to 3","The testing army tries every path. Losers get cut fast."),
 ("build","Build","Quick wins first","Build the winners inside your system. You own them."),
 ("goal","300","Day 90","The proven path to 300, with the board showing what works."),
]
BANDS=[("Month 1","$10,000","Diagnose · board live · first fires out"),
       ("Month 2","$10,000","Testing army running · winners built"),
       ("Month 3","$5,000","Scale the winners · day‑90 review")]
TOTAL=("Total for 90 days","$25,000")

# Deliverables: (num, title, when, we_do, you_get, extra_kind, extra)
DELIV=[
 ("1","Heavy diagnostic","Month 1 · first",
  "We map every customer journey, from the first click or call to the first class to a member. We find the breakage points, where people drop off, and the leverage points, where a small change moves the most.",
  "A clear list of fires to put out for quick wins, in priority order.",
  "prio",["Fastest needle-movers first","Then we work down the list","We stay in scope"]),
 ("2","The board (Revenue Command Center)","Month 1, then every week",
  "One scoreboard where everything lands and gets measured every week.",
  "One screen that shows what is working, what is not, and where we can spend more.",
  "board",["Ad click rates, week over week","Inbound calls","What's converting","Where we can spend more"]),
 ("3","The testing army","Months 1 to 3",
  "AI agents plus simple processes and systems that test every path to find the leverage point. We try new things fast and kill the losers fast.",
  "Answers instead of guesses. The time wasters waste time faster, so we know.",
  "chips",["Ads","Social media","Inbound calls","Cold calling","Competitors: what's working for them","A one- or two-person sales team?"]),
 ("4","Build the winners","Quick wins first, then months 2 and 3",
  "We build what wins, inside your system.",
  "Working systems that you own.",
  "list",[("Speed to lead:","every inquiry answered fast."),("Follow-up:","every first class followed up, plus no-shows."),("Win-backs:","leads you already own, plus cancelled and lapsed members."),("Website widget:","chat and call-me-now on the site, booking on the spot."),("A/B-tested website pages:","we try different versions of your pages and keep what works.")]),
 ("5","Day-90 outcome","Day 90",
  "We sit down with the scorecard. The numbers decide what's next.",
  "The proven path to 300 new members, with the board showing what works.",
  None,None),
]
OPT_T="Available when it moves the needle · options, not obligations"
OPT_N="You choose which of these to turn on. None of them is assumed."
OPTS=[
 ("Video (optional Revboo pillar)","If you choose it, month one includes 20 custom videos. Our normal Revboo offer is $2,000 a month for 10 videos, so those 20 are included in the $25,000."),
 ("Ads and ad creative","Intent ads and new ad channels, where they pay off."),
 ("Mailers","Picks the photos and offer, builds the postcard, sends on your approval."),
 ("A local caller","A part-time caller working the highest-probability local lists."),
 ("Field","Door app. One or two days, if we need it."),
]
MEET="One to two meetings a week (30 to 60 minutes) as needed, more early on while we find our flow, plus a weekly scorecard. Chase sends the agenda ahead. You approve the build list."
OWN=["You own everything we build for ALIVE. It is built in your system, so you already have it.",
     "You own the outcomes and the responsibility, and the final call stays with you. You make every major decision.",
     "Chase owns the execution of what we build. His existing tools are licensed to ALIVE's studios for as long as you use them.",
     "Ad spend and tools (postage, inboxes, phone minutes) run on ALIVE's own accounts, billed to you directly."]
WEEK1="Week one is layer one of force multiplying. We find the trash we can turn into cash, spot the systems that already work and can be tightened, and point all of it at 300 new members."
WEEK1_YOU="Your part: in the team meeting you pick a pillar, and you approve the build list."
PRICE="This is the lowest I can charge. No bonus, no revenue share, and nothing per member."
TUNE=[("Speed to lead:","every inquiry answered fast."),("Follow-up:","every first class followed up, plus no-shows and win-backs."),("Win-backs:","leads you already own, plus cancelled and lapsed members."),("Website widget:","chat and call-me-now on the site, booking on the spot."),("A/B-tested website pages:","we try different versions of your pages and keep what works.")]

ICON={
 "diag":'<circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5 21 21"/><path d="M7.5 10.5h6"/>',
 "board":'<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 16v-4M12 16V8M17 16v-6"/>',
 "test":'<path d="M9 3h6M10 3v6l-5.5 9.5A1.7 1.7 0 0 0 6 21h12a1.7 1.7 0 0 0 1.5-2.5L14 9V3"/><path d="M7.5 15h9"/>',
 "build":'<path d="M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.6 2.6-2.4-.6-.6-2.4z"/>',
}
def svg(k,cls="gx-ic"): return f'<svg class="{cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">{ICON[k]}</svg>'
def li(a,b): return f"<li><b>{E_(a)}</b>{(' '+E_(b)) if b else ''}</li>"

def infographic(pfx="gx"):
    steps=""
    for i,(ic,t,w,d) in enumerate(STEPS):
        dot='<span class="gx-num">300</span>' if ic=="goal" else svg(ic)
        steps+=f'<li class="gx-s{" gx-goal" if ic=="goal" else ""}" style="--i:{i}"><span class="gx-dot">{dot}</span><div class="gx-tx"><span class="gx-n">{"Goal" if ic=="goal" else "Step "+str(i+1)}</span><b>{E_("300 new members" if ic=="goal" else t)}</b><small>{E_(w)}</small><p>{E_(d)}</p></div></li>'
    bands="".join(f'<div class="gx-b" style="--i:{i}"><span>{n}</span><b>{p}</b><i>{E_(d)}</i></div>' for i,(n,p,d) in enumerate(BANDS))
    return f'''<div class="gx" id="{pfx}" aria-label="The 90-day journey: diagnose, measure, test, build, 300 new members">
    <ol class="gx-steps">{steps}</ol>
    <div class="gx-bands">{bands}<div class="gx-tot" style="--i:3"><span>{TOTAL[0]}</span><b>{TOTAL[1]}</b></div></div>
  </div>'''

def extra(kind,x):
    if kind=="prio": return '<div class="gd-x"><span class="gd-xl">How we prioritize</span><ol class="gd-prio">'+"".join(f"<li>{E_(s)}</li>" for s in x)+'</ol></div>'
    if kind=="board": return '<div class="gd-x"><span class="gd-xl">On the board</span><ul class="gd-board">'+"".join(f'<li><span>{E_(s)}</span><em>tracked weekly</em></li>' for s in x)+'</ul></div>'
    if kind=="chips": return '<div class="gd-x"><span class="gd-xl">Paths we test</span><ul class="gd-chips">'+"".join(f"<li>{E_(s)}</li>" for s in x)+'</ul></div>'
    if kind=="list": return '<div class="gd-x"><span class="gd-xl">What gets built</span><ul class="gd-ck">'+"".join(li(a,b) for a,b in x)+'</ul></div>'
    return ""

def glance():
    cards=""
    for n,t,w,do,get,k,x in DELIV:
        cards+=f'''<article class="gd{" gd-out" if n=="5" else ""}"><div class="gd-h"><span class="gd-num">{n}</span><div><b>{E_(t)}</b><small>{E_(w)}</small></div></div><div class="gd-cols"><div><span class="gd-l">What we do</span><p>{E_(do)}</p></div><div><span class="gd-l gd-lg">What you get</span><p class="gd-get">{E_(get)}</p></div></div>{extra(k,x)}</article>'''
    opts="".join(f'<li><b>{E_(a)}</b><span>{E_(b)}</span></li>' for a,b in OPTS)
    own="".join(f"<li>{E_(x)}</li>" for x in OWN)
    return f'''<section class="card sec glance" id="glance" aria-label="The proposal at a glance">
  <div class="gl-k">{KICK}</div>
  <h2 class="gl-h">{E_(H_A)} <span>{E_(H_B)}</span></h2>
  <p class="gl-sum">{E_(LEAD)}</p>
  {infographic()}
  <p class="gl-co">{E_(CO)}</p>
  <a class="btn-pack gl-dl" href="ALIVE-90-day-proposal.pdf" download>⬇ Download proposal (PDF)</a>
  <div class="gl-bt gl-dt">The deliverables · what you see and get</div>
  <div class="gd-list">{cards}</div>
  <div class="gl-box gl-opts"><div class="gl-bt">{E_(OPT_T)}</div><p class="gl-on">{E_(OPT_N)}</p><ul class="gl-ol">{opts}</ul></div>
  <div class="gl-grid">
    <div class="gl-box" id="gl-meet"><div class="gl-bt">How we meet</div><p>{E_(MEET)}</p></div>
    <div class="gl-box" id="gl-week1"><div class="gl-bt">Week one</div><p>{E_(WEEK1)}</p><p class="gl-you">{E_(WEEK1_YOU)}</p></div>
    <div class="gl-box" id="gl-own"><div class="gl-bt">Who owns what</div><ul>{own}</ul></div>
    <div class="gl-box" id="gl-price"><div class="gl-bt">The price</div><p><b class="gl-pr">$25,000</b> for 90 days: $10,000 in month one, $10,000 in month two, $5,000 in month three.</p><p>{E_(PRICE)}</p></div>
  </div>
  <div class="gl-jump" aria-label="Jump to the full sections">
    <span class="gl-jt">Jump to the full section:</span>
    <a href="#wib">What I'll build you</a><a href="#proposal">The proposal and price</a><a href="#how-we-work">How we meet</a><a href="#after90">After day 90</a><a href="#close">Why it's priced this way</a><a href="#close-week">Week one</a><a href="#close-roles">Who owns what</a>
  </div>
  <script>(function(){{var g=document.getElementById('gx');if(!g||!('IntersectionObserver' in window)||matchMedia('(prefers-reduced-motion: reduce)').matches)return;g.classList.add('pre');var io=new IntersectionObserver(function(e){{if(e[0].isIntersecting){{g.classList.add('in');io.disconnect();}}}},{{threshold:.2}});io.observe(g);}})();</script>
</section>
'''

CSS='''
.wib-tune{list-style:none;margin:12px 0 0;padding:0;display:flex;flex-direction:column;gap:6px;font-size:13.5px;line-height:1.45;color:#cfd3d8}.wib-tune li{padding-left:18px;position:relative}.wib-tune li:before{content:"\\2713";position:absolute;left:0;color:var(--live);font-weight:800}.wib-tune b{color:#fff}
.glance{padding:24px;border-color:rgba(255,215,0,.35);background:radial-gradient(120% 60% at 50% 0,rgba(255,215,0,.07),transparent 60%),var(--panel)}
.glance .gl-k{font-size:11px;letter-spacing:3px;color:var(--gold);font-weight:700;text-transform:uppercase}
.glance h2.gl-h{margin:8px 0 10px;font-size:34px;line-height:1.08;letter-spacing:-.7px;max-width:820px}.glance .gl-h span{color:var(--gold)}
.glance p{margin:0;color:#c9ced3;font-size:15.5px;line-height:1.55}
.gl-sum{font-size:17px!important;color:#eef0f2!important;max-width:760px}
.gl-co{margin-top:14px!important;font-size:15px!important}
/* infographic */
.gx{position:relative;margin:22px 0 4px;padding:22px 18px 18px;border:1px solid rgba(255,215,0,.28);border-radius:18px;background:linear-gradient(180deg,rgba(255,215,0,.06),rgba(255,215,0,.015));overflow:hidden}
.gx-steps{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:repeat(5,1fr);gap:12px;position:relative;z-index:1}
.gx-s{display:flex;flex-direction:column;align-items:center;text-align:center;gap:10px}
.gx-dot{width:58px;height:58px;border-radius:50%;display:flex;align-items:center;justify-content:center;background:#0c0d10;border:2px solid var(--gold);color:var(--gold);box-shadow:0 0 0 6px rgba(255,215,0,.07),0 0 22px rgba(255,215,0,.18);flex:none}
.gx-ic{width:26px;height:26px}
.gx-goal .gx-dot{background:var(--gold);color:#111;box-shadow:0 0 0 7px rgba(255,215,0,.14),0 0 34px rgba(255,215,0,.45)}
.gx-num{font-family:'Geist Mono',monospace;font-weight:800;font-size:19px;letter-spacing:-.5px}
.gx-tx{display:flex;flex-direction:column;gap:3px}
.gx-n{font-size:10px;letter-spacing:2px;text-transform:uppercase;color:var(--mut);font-weight:700}
.gx-tx b{font-size:19px;color:#fff;line-height:1.15}.gx-goal .gx-tx b{color:var(--gold)}
.gx-tx small{font-size:11.5px;color:var(--gold);font-weight:600;letter-spacing:.3px}
.gx .gx-tx p{font-size:13.5px;line-height:1.45;color:#c9ced3;margin-top:3px}
.gx-s{position:relative}
.gx-s:not(:last-child):after{content:"";position:absolute;top:28px;left:calc(50% + 36px);width:calc(100% + 12px - 72px);height:2px;background:linear-gradient(90deg,var(--gold),rgba(255,215,0,.35));transform-origin:0 50%;z-index:0}
.gx-bands{display:grid;grid-template-columns:1fr 1fr 1fr 1.15fr;gap:8px;margin-top:20px}
.gx-b,.gx-tot{border-radius:12px;padding:10px 12px;border:1px solid var(--line);background:var(--panel2);display:flex;flex-direction:column;gap:2px}
.gx-b span,.gx-tot span{font-size:10.5px;letter-spacing:2px;text-transform:uppercase;color:var(--gold);font-weight:700}
.gx-b b,.gx-tot b{font-family:'Geist Mono',monospace;font-size:21px;color:#fff;line-height:1.15}
.gx-b i{font-style:normal;font-size:12.5px;color:#aeb4bb;line-height:1.35}
.gx-tot{background:linear-gradient(90deg,rgba(255,215,0,.18),rgba(255,215,0,.06));border-color:rgba(255,215,0,.5);justify-content:center}.gx-tot b{color:var(--gold);font-size:25px}
.gx.pre .gx-s,.gx.pre .gx-b,.gx.pre .gx-tot{opacity:0;transform:translateY(14px)}
.gx.pre .gx-s:after{transform:scaleX(0)}
.gx.in .gx-s,.gx.in .gx-b,.gx.in .gx-tot{opacity:1;transform:none;transition:opacity .6s ease,transform .6s cubic-bezier(.2,.7,.2,1);transition-delay:calc(var(--i)*140ms)}
.gx.in .gx-b,.gx.in .gx-tot{transition-delay:calc(700ms + var(--i)*110ms)}
.gx.in .gx-s:after{transform:none;transition:transform .5s ease calc(150ms + var(--i)*140ms)}
.gx.in .gx-goal .gx-dot{animation:gxp 2.6s ease-in-out 1.4s infinite}
@keyframes gxp{0%,100%{box-shadow:0 0 0 7px rgba(255,215,0,.14),0 0 34px rgba(255,215,0,.45)}50%{box-shadow:0 0 0 11px rgba(255,215,0,.07),0 0 46px rgba(255,215,0,.6)}}
@media(prefers-reduced-motion:reduce){.gx *{transition:none!important;animation:none!important}}
@media print{.gx.pre .gx-s,.gx.pre .gx-b,.gx.pre .gx-tot{opacity:1;transform:none}.gx.pre .gx-s:after{transform:none}}
/* deliverable cards */
.gd-list{display:flex;flex-direction:column;gap:12px;margin-top:10px}
.gd{background:var(--panel2);border:1px solid var(--line);border-radius:16px;padding:16px 18px;display:flex;flex-direction:column;gap:12px}
.gd-out{border-color:rgba(255,215,0,.5);background:linear-gradient(90deg,rgba(255,215,0,.1),var(--panel2))}
.gd-h{display:flex;gap:12px;align-items:center}
.gd-num{width:34px;height:34px;border-radius:50%;flex:none;display:flex;align-items:center;justify-content:center;font-family:'Geist Mono',monospace;font-weight:800;font-size:16px;color:#111;background:var(--gold)}
.gd-h b{display:block;font-size:20px;line-height:1.2;color:#fff}.gd-h small{display:block;font-size:12px;color:var(--gold);font-weight:600;margin-top:2px}
.gd-cols{display:grid;grid-template-columns:1fr 1fr;gap:16px}
.gd-l{display:block;font-size:10.5px;letter-spacing:2px;text-transform:uppercase;color:var(--mut);font-weight:700;margin-bottom:4px}.gd-lg{color:var(--live)}
.glance .gd-get{color:#fff;font-weight:600}
.gd-x{border-top:1px dashed var(--line);padding-top:10px}
.gd-xl{display:block;font-size:10.5px;letter-spacing:2px;text-transform:uppercase;color:var(--gold);font-weight:700;margin-bottom:8px}
.gd-prio{list-style:none;margin:0;padding:0;display:flex;gap:8px;counter-reset:p;flex-wrap:wrap}
.gd-prio li{counter-increment:p;flex:1 1 160px;display:flex;align-items:center;gap:8px;font-size:14.5px;color:#eef0f2;font-weight:600;padding:9px 12px;border-radius:12px;border:1px solid rgba(255,215,0,.3);background:rgba(255,215,0,.05)}
.gd-prio li:before{content:counter(p);font-family:'Geist Mono',monospace;color:var(--gold);font-weight:800}
.gd-board{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:1fr 1fr;gap:8px}
.gd-board li{display:flex;justify-content:space-between;align-items:center;gap:8px;padding:9px 12px;border-radius:10px;background:#0c0d10;border:1px solid var(--line);font-size:14px;color:#eef0f2}
.gd-board em{font-style:normal;font-family:'Geist Mono',monospace;font-size:10.5px;color:var(--live);border:1px solid rgba(61,220,132,.4);background:rgba(61,220,132,.1);padding:2px 7px;border-radius:999px;white-space:nowrap}
.gd-chips{list-style:none;margin:0;padding:0;display:flex;flex-wrap:wrap;gap:8px}
.gd-chips li{font-size:14px;color:#eef0f2;padding:7px 12px;border-radius:999px;border:1px solid var(--line);background:#0c0d10}
.gd-ck{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:7px}
.gd-ck li{position:relative;padding-left:26px;font-size:15px;line-height:1.4;color:#e4e7ea}.gd-ck b{color:#fff}
.gd-ck li:before{content:"\\2713";position:absolute;left:0;top:1px;width:18px;height:18px;border-radius:50%;background:rgba(61,220,132,.16);border:1px solid rgba(61,220,132,.5);color:var(--live);font-size:11px;font-weight:800;display:flex;align-items:center;justify-content:center}
.gl-box{background:var(--panel2);border:1px solid var(--line);border-radius:14px;padding:16px}.gl-box p+p{margin-top:8px}.gl-box ul{margin:0;padding-left:18px;color:#c9ced3;font-size:15px;line-height:1.5;display:flex;flex-direction:column;gap:6px}
.gl-bt{font-size:11px;letter-spacing:2px;text-transform:uppercase;color:var(--gold);font-weight:700;margin-bottom:8px}
.gl-opts{margin-top:14px;border-style:dashed;border-color:rgba(255,215,0,.35)}.gl-on{font-size:14px!important;color:var(--mut)!important;margin-bottom:10px!important}.gl-ol{list-style:none;padding:0!important;gap:10px!important}.gl-ol li{display:flex;flex-direction:column;gap:2px;font-size:14.5px!important}.gl-ol b{color:#fff}.gl-ol span{color:#c9ced3}
.gl-dt{margin:22px 0 0}.gl-you{color:#fff!important;font-weight:600}.gl-pr{font-family:'Geist Mono',monospace;color:var(--gold);font-size:18px}
.gl-grid{display:grid;grid-template-columns:repeat(2,1fr);gap:10px;margin-top:10px}
.gl-jump{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-top:18px}
.gl-jump a:not(.btn-pack){font-size:13.5px;color:#eef0f2;text-decoration:none;padding:9px 13px;border-radius:999px;border:1px solid var(--line);background:var(--panel2)}
.gl-jump a:not(.btn-pack):hover{border-color:rgba(255,215,0,.5);color:var(--gold)}
.gl-dl{display:flex;justify-content:center;margin-top:16px;font-size:15px;padding:13px 16px;max-width:420px}.gl-jt{flex:1 1 100%;font-size:11px;letter-spacing:1.5px;text-transform:uppercase;color:var(--mut);margin-top:4px}
@media(max-width:900px){
.glance{padding:18px 16px}.glance h2.gl-h{font-size:29px}
.gx{padding:18px 14px 14px}
.gx-steps{grid-template-columns:1fr;gap:16px}
.gx-s{flex-direction:row;align-items:flex-start;text-align:left;gap:14px}
.gx-dot{width:50px;height:50px}.gx-ic{width:23px;height:23px}.gx-num{font-size:16px}
.gx-s:not(:last-child):after{top:58px;left:24px;width:2px;height:calc(100% + 16px - 66px);background:linear-gradient(180deg,var(--gold),rgba(255,215,0,.35));transform-origin:50% 0}
.gx.pre:not(.in) .gx-s:after{transform:scaleY(0)}
.gx-tx b{font-size:20px}.gx .gx-tx p{font-size:14.5px}
.gx-bands{grid-template-columns:1fr 1fr 1fr;gap:6px}.gx-b{padding:9px 9px}.gx-b b{font-size:17px}.gx-b span{font-size:9.5px;letter-spacing:1.5px}.gx-b i{font-size:11.5px}
.gx-tot{grid-column:1/-1;flex-direction:row;justify-content:space-between;align-items:center}
.gd{padding:15px}.gd-cols,.gd-board,.gl-grid{grid-template-columns:1fr}.gd-cols{gap:10px}.gd-h b{font-size:19px}
.gl-dl{max-width:none}}
'''

PRINT_CSS='''
@page{size:Letter;margin:.5in .55in}
*{box-sizing:border-box}body{font:10.5pt/1.4 Geist,"Helvetica Neue",Arial,sans-serif;color:#111;margin:0;-webkit-print-color-adjust:exact;print-color-adjust:exact}
.top{display:flex;justify-content:space-between;align-items:flex-end;border-bottom:3px solid #c9a200;padding-bottom:7px}
.top b{font-size:9.5pt;letter-spacing:2px;text-transform:uppercase;color:#7a6200}.top span{font-size:9pt;color:#555}
h1{font-size:22pt;line-height:1.1;margin:11px 0 5px}h1 span{color:#9a7b00}
p{margin:0 0 5px}.sum{font-size:11pt}
.gx{margin:10px 0 8px;padding:14px 12px 12px;border-radius:12px;background:#121316;color:#eee;position:relative}
.gx-steps{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:repeat(5,1fr);gap:8px;position:relative;z-index:1}
.gx-s{display:flex;flex-direction:column;align-items:center;text-align:center;gap:6px}
.gx-dot{width:40px;height:40px;border-radius:50%;display:flex;align-items:center;justify-content:center;background:#121316;border:2px solid #FFD700;color:#FFD700}
.gx-ic{width:19px;height:19px}.gx-goal .gx-dot{background:#FFD700;color:#111}.gx-num{font-weight:800;font-size:12pt}
.gx-tx{display:flex;flex-direction:column;gap:1px}.gx-n{font-size:6.5pt;letter-spacing:1.5px;text-transform:uppercase;color:#999;font-weight:700}
.gx-tx b{font-size:11pt;color:#fff}.gx-goal .gx-tx b{color:#FFD700}.gx-tx small{font-size:7.5pt;color:#FFD700;font-weight:600}.gx-tx p{font-size:8pt;line-height:1.35;color:#ccc;margin:2px 0 0}
.gx-s{position:relative}.gx-s:not(:last-child):after{content:"";position:absolute;top:20px;left:calc(50% + 26px);width:calc(100% + 8px - 52px);height:2px;background:#FFD700}
.gx-bands{display:grid;grid-template-columns:1fr 1fr 1fr 1.15fr;gap:6px;margin-top:12px}
.gx-b,.gx-tot{border-radius:8px;padding:6px 9px;border:1px solid #333;background:#1b1d21;display:flex;flex-direction:column}
.gx-b span,.gx-tot span{font-size:7pt;letter-spacing:1.5px;text-transform:uppercase;color:#FFD700;font-weight:700}
.gx-b b,.gx-tot b{font-size:13pt;color:#fff}.gx-b i{font-style:normal;font-size:7.5pt;color:#bbb}
.gx-tot{border-color:#c9a200;background:#2a2510;justify-content:center}.gx-tot b{color:#FFD700;font-size:15pt}
h2{font-size:9.5pt;letter-spacing:1.5px;text-transform:uppercase;color:#7a6200;margin:11px 0 5px}
.gd{border:1px solid #bbb;border-radius:8px;padding:7px 10px;margin-bottom:6px;break-inside:avoid}
.gd-h{display:flex;gap:8px;align-items:baseline}.gd-num{font-weight:800;color:#fff;background:#9a7b00;border-radius:50%;width:18px;height:18px;display:inline-flex;align-items:center;justify-content:center;font-size:9pt;flex:none}
.gd-h b{font-size:11pt}.gd-h small{font-size:8.5pt;color:#7a6200;font-weight:600;margin-left:6px}
.gd-cols{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-top:3px}.gd-l{display:block;font-size:7pt;letter-spacing:1.5px;text-transform:uppercase;color:#777;font-weight:700}.gd-lg{color:#1b7a43}
.gd-cols p{font-size:9.5pt;margin:0}.gd-get{font-weight:600}
.gd-x{font-size:9pt;color:#333;margin-top:4px;border-top:1px dashed #ccc;padding-top:3px}.gd-x b{color:#7a6200}
.q{margin:0;padding:0;list-style:none}.q li{position:relative;padding-left:14px;margin-bottom:3px;font-size:9.5pt}.q li:before{content:"\\2713";position:absolute;left:0;color:#1b7a43;font-weight:800}
.grid{display:grid;grid-template-columns:1fr 1fr;gap:2px 18px}.grid>div{break-inside:avoid}
.grid ul{margin:0;padding:0}.grid li{list-style:disc;margin-left:14px;font-size:9.5pt;margin-bottom:2px}.grid p{font-size:9.5pt}.small{font-size:9pt;color:#444}
.foot{margin-top:10px;border-top:1px solid #bbb;padding-top:5px;font-size:8.5pt;color:#555;display:flex;justify-content:space-between}
.pb{break-before:page}
@media screen{body{max-width:8.5in;margin:0 auto;padding:.5in}}
'''

def printpage():
    cards=""
    for n,t,w,do,get,k,x in DELIV:
        if k=="list": xs="; ".join(a.rstrip(":") for a,b in x)
        elif k=="board": xs="; ".join(x)+" (each tracked weekly)"
        elif x: xs="; ".join(x)
        else: xs=""
        lab={"prio":"How we prioritize","board":"On the board","chips":"Paths we test","list":"What gets built"}.get(k,"")
        xh=f'<div class="gd-x"><b>{lab}:</b> {E_(xs)}</div>' if xs else ""
        cards+=f'<div class="gd"><div class="gd-h"><span class="gd-num">{n}</span><b>{E_(t)}</b><small>{E_(w)}</small></div><div class="gd-cols"><div><span class="gd-l">What we do</span><p>{E_(do)}</p></div><div><span class="gd-l gd-lg">What you get</span><p class="gd-get">{E_(get)}</p></div></div>{xh}</div>'
    own="".join(f"<li>{E_(x)}</li>" for x in OWN)
    opts="".join(f"<li><b>{E_(a)}.</b> {E_(b)}</li>" for a,b in OPTS)
    gx=infographic("gxp")
    return f'''<!doctype html><html lang="en"><head><meta charset="utf-8"><title>ALIVE x Infinite AI: 90-day proposal</title><meta name="viewport" content="width=device-width,initial-scale=1"><style>{PRINT_CSS}</style></head><body>
<div class="top"><b>Infinite AI &times; ALIVE Hot Yoga</b><span>The proposal at a glance</span></div>
<h1>{E_(H_A)} <span>{E_(H_B)}</span></h1>
<p class="sum">{E_(LEAD)}</p>
{gx}
<p class="sum">{E_(CO)}</p>
<h2>The deliverables · what you see and get</h2>
{cards}
<h2>{E_(OPT_T)}</h2><p class="small">{E_(OPT_N)}</p><ul class="q">{opts}</ul>
<div class="grid">
<div><h2>How we meet</h2><p>{E_(MEET)}</p></div>
<div><h2>Week one</h2><p>{E_(WEEK1)}</p><p><b>{E_(WEEK1_YOU)}</b></p></div>
<div><h2>Who owns what</h2><ul>{own}</ul></div>
<div><h2>The price</h2><p><b>$25,000</b> for 90 days: $10,000 in month one, $10,000 in month two, $5,000 in month three.</p><p>{E_(PRICE)}</p><p>Day 90: we sit down with the scorecard. The numbers decide what's next.</p></div>
</div>
<div class="foot"><span>Chase Fowler &middot; Infinite AI</span><span>Full detail: cryptouprise.github.io/alive-force-multiplier/plan.html</span></div>
</body></html>'''

if __name__=="__main__":
    open("proposal-print.html","w").write(printpage())
    s=open("plan.html").read()
    s=re.sub(r'<section class="card sec glance".*?</section>\n\n','',s,flags=re.S)
    s=re.sub(r'/\* glance:start \*/.*?/\* glance:end \*/\n','',s,flags=re.S)
    s=s.replace('<p class="next-intro">On day 60 we look at the real results together','<p class="next-intro">On day 90 we look at the real results together')
    if 'wib-tune' not in s:
        old='<div class="wib-meter"><b>🧘 Members you already have.</b><div class="wib-track" aria-hidden="true"><i></i></div></div>\n      </div>\n'
        assert old in s
        s=s.replace(old,old+'      <ul class="wib-tune">'+"".join(li(a,b) for a,b in TUNE)+'</ul>\n',1)
    if 'href="#glance"' not in s:
        old='<div class="from1"><a class="btn-pack" href="#s-brain">See the engine ↓</a>'
        assert old in s
        s=s.replace(old,'<div class="from1"><a class="btn-pack" href="#glance">See the proposal ↓</a><a class="btn-pack" style="background:transparent;border-color:var(--line);box-shadow:none" href="#s-brain">See the engine ↓</a>',1)
    marker='</section>\n\n<section class="card scene sec" id="s-one">'
    assert marker in s
    s=s.replace(marker,'</section>\n\n'+glance()+'\n<section class="card scene sec" id="s-one">',1)
    s=s.replace('\n</style>','\n/* glance:start */'+CSS+'/* glance:end */\n</style>',1)
    open("plan.html","w").write(s)
