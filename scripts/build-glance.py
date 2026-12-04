#!/usr/bin/env python3
"""Builds the 'proposal at a glance' block for plan.html and the printable proposal-print.html.
Every sentence here is copied or trimmed from wording already on plan.html. Nothing new is promised."""
import re,sys,html
E_=lambda s:html.escape(s,quote=False)

GOALLINE_A="The goal: more members from every lead,"
GOALLINE_B="fastest wins first."
QUICK_T="Fastest wins first · tune what you already have"
QUICK_N="Traffic you already bought, leads you already own, members you already have. We start where the money is closest, then add the next pillar."
QUICK=[("Speed to lead:","every inquiry answered fast"),("Follow-up:","every first class followed up, plus no-shows and win-backs"),("Website widget:","chat and call-me-now on the site, booking on the spot"),("A/B-tested website pages:","we try different versions of your pages and keep what works")]
GOALLINE_A="The goal: more members from every lead,"
GOALLINE_B="fastest wins first."
SUMMARY="A $25,000 partnership. Chase is co-captain with you, Brandon, building your AI sales ship. He builds the systems inside your own system, and you own all of it. $10,000 in month one, $10,000 in month two, and $5,000 in month three."
GOAL="Everything points at 300 new members."
PILLARS="A pillar is one way to win members: ads, video, social, cold email, mail, doors, calls, speed to lead, first visit follow up, partners, retention, reviews."
DELIVER_T="What I deliver · systems built in your stack, working"
MONTHS=[
 ("Month 1","Map + build the base","$10,000",[
   ("Pillar map:","all 16 options researched and scored, with where we would start. You choose what to build."),
   ("Speed to lead:","every inquiry answered fast."),
   ("Follow-up:","every first class followed up."),
   ("Revenue Command Center:","one board where everything lands, with a weekly scorecard."),
 ]),
 ("Month 2","Build + launch","$10,000",[
   ("Pillars you chose go live","and stack on each other. We run them with you."),
   ("Voice agents:","answering every call, booking first classes, and following up on leads, no-shows and win-backs."),
   ("Win-backs:","leads you already own, plus cancelled and lapsed members."),
   ("Website widget:","chat and call-me-now on the site, booking on the spot."),
 ]),
 ("Month 3","Tune + run it with you","$5,000",[
   ("A/B-tested website pages:","we try different versions of your pages and keep what works."),
   ("Cut what's weak, double what works","and keep testing it with you there."),
   ("Add the next pillar",""),
   ("Day-90 review:","we sit down with the scorecard. The numbers decide what's next."),
 ]),
]
TOTAL=("Total for the 90-day build","$25,000")
OPT_T="Available when it moves the needle · options, not obligations"
OPT_N="You choose which of these to turn on. None of them is assumed."
OPTS=[
 ("Video (optional Revboo pillar)","If you choose it, month one includes 20 custom videos, plus help boosting your social with attention, numbers, and focus. Our normal Revboo offer is $2,000 a month for 10 videos, so those 20 are included in the $25,000. Blogs and posts only where you actually need them."),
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
DAY90="Day 90: we sit down with the scorecard. The numbers decide what's next."
TUNE=[("Speed to lead:","every inquiry answered fast."),("Follow-up:","every first class followed up, plus no-shows and win-backs."),("Win-backs:","leads you already own, plus cancelled and lapsed members."),("Website widget:","chat and call-me-now on the site, booking on the spot."),("A/B-tested website pages:","we try different versions of your pages and keep what works.")]

def li(a,b): return f"<li><b>{E_(a)}</b>{(' '+E_(b)) if b else ''}</li>"

def glance():
    mo=""
    for n,t,pay,items in MONTHS:
        lis="".join(li(x,y) for x,y in items)
        mo+=f'<article class="gl-mo"><div class="gl-moh"><div><span class="gl-mn">{n}</span><b>{E_(t)}</b></div><span class="gl-pay">{pay}</span></div><ul class="gl-ck">{lis}</ul></article>'
    opts="".join(f'<li><b>{E_(a)}</b><span>{E_(b)}</span></li>' for a,b in OPTS)
    own="".join(f"<li>{E_(x)}</li>" for x in OWN)
    return f'''<section class="card sec glance" id="glance" aria-label="The proposal at a glance">
  <div class="gl-k">The proposal at a glance</div>
  <h2 class="gl-h">{GOALLINE_A} <span>{GOALLINE_B}</span></h2>
  <p class="gl-sum">{E_(SUMMARY)}</p>
  <div class="gl-goal"><b>300</b><span>{E_(GOAL)}</span></div>
  <a class="btn-pack gl-dl" href="ALIVE-90-day-proposal.pdf" download>⬇ Download proposal (PDF)</a>
  <div class="gl-bt gl-dt">{E_(DELIVER_T)}</div>
  <div class="gl-months">{mo}</div>
  <div class="gl-total"><span>{TOTAL[0]}</span><b>{TOTAL[1]}</b></div>
  <p class="gl-pill-note">{E_(PILLARS)}</p>
  <div class="gl-box gl-opts"><div class="gl-bt">{E_(OPT_T)}</div><p class="gl-on">{E_(OPT_N)}</p><ul class="gl-ol">{opts}</ul></div>
  <div class="gl-grid">
    <div class="gl-box" id="gl-meet"><div class="gl-bt">How we meet</div><p>{E_(MEET)}</p></div>
    <div class="gl-box" id="gl-week1"><div class="gl-bt">Week one</div><p>{E_(WEEK1)}</p><p class="gl-you">{E_(WEEK1_YOU)}</p></div>
    <div class="gl-box" id="gl-own"><div class="gl-bt">Who owns what</div><ul>{own}</ul></div>
    <div class="gl-box" id="gl-price"><div class="gl-bt">The price</div><p>{E_(PRICE)}</p><p>{E_(DAY90)}</p></div>
  </div>
  <div class="gl-jump" aria-label="Jump to the full sections">
    <span class="gl-jt">Jump to the full section:</span>
    <a href="#wib">What I'll build you</a><a href="#proposal">The proposal and price</a><a href="#how-we-work">How we meet</a><a href="#after90">After day 90</a><a href="#close">Why it's priced this way</a><a href="#close-week">Week one</a><a href="#close-roles">Who owns what</a>
  </div>
</section>
'''

CSS='''
.wib-tune{list-style:none;margin:12px 0 0;padding:0;display:flex;flex-direction:column;gap:6px;font-size:13.5px;line-height:1.45;color:#cfd3d8}.wib-tune li{padding-left:18px;position:relative}.wib-tune li:before{content:"\u2713";position:absolute;left:0;color:var(--live);font-weight:800}.wib-tune b{color:#fff}
.glance{padding:20px;border-color:rgba(255,215,0,.35);background:linear-gradient(180deg,rgba(255,215,0,.05),var(--panel) 160px)}
.glance .gl-k{font-size:11px;letter-spacing:3px;color:var(--gold);font-weight:700;text-transform:uppercase}
.glance h2.gl-h{margin:6px 0 8px;font-size:30px;line-height:1.08;letter-spacing:-.6px}.glance .gl-h span{color:var(--gold)}
.glance p{margin:0;color:#c9ced3;font-size:15px;line-height:1.55}
.gl-sum{font-size:16px!important;color:#eef0f2!important}
.gl-goal{display:flex;align-items:center;gap:12px;margin:12px 0 0;padding:10px 14px;border:1px solid rgba(255,215,0,.4);border-radius:14px;background:rgba(255,215,0,.08)}
.gl-goal b{font-family:'Geist Mono',monospace;font-size:34px;color:var(--gold);line-height:1}.gl-goal span{font-size:14px;line-height:1.35;color:#eef0f2}
.gl-months{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin-top:8px}
.gl-mo{background:var(--panel2);border:1px solid var(--line);border-radius:14px;padding:14px;display:flex;flex-direction:column;gap:8px}
.gl-moh{display:flex;justify-content:space-between;align-items:flex-start;gap:10px}
.gl-mn{display:block;font-size:11px;letter-spacing:2px;text-transform:uppercase;color:var(--gold);font-weight:700}.gl-moh b{display:block;font-size:16px;margin-top:2px}
.gl-pay{font-family:'Geist Mono',monospace;font-size:20px;font-weight:700;color:var(--gold);white-space:nowrap}
.gl-ck{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:7px}
.gl-ck li{position:relative;padding-left:26px;font-size:14.5px;line-height:1.4;color:#e4e7ea}
.gl-ck li:before{content:"✓";position:absolute;left:0;top:1px;width:18px;height:18px;border-radius:50%;background:rgba(61,220,132,.16);border:1px solid rgba(61,220,132,.5);color:var(--live);font-size:11px;font-weight:800;display:flex;align-items:center;justify-content:center}
.gl-opt{font-size:13.5px!important;color:#e4e7ea!important;border-top:1px dashed var(--line);padding-top:8px}.gl-optk{font-size:9px;font-weight:800;letter-spacing:1px;padding:2px 6px;border-radius:5px;background:rgba(255,215,0,.12);color:var(--gold);border:1px solid rgba(255,215,0,.35);margin-right:4px}
.gl-total{display:flex;justify-content:space-between;align-items:center;margin-top:10px;padding:12px 16px;border-radius:14px;background:linear-gradient(90deg,rgba(255,215,0,.16),rgba(255,215,0,.05));border:1px solid rgba(255,215,0,.45);font-weight:600}
.gl-total b{font-family:'Geist Mono',monospace;font-size:24px;color:var(--gold)}
.gl-engine{margin-top:14px!important}.gl-pill-note{margin-top:8px!important;font-size:13px!important;color:var(--mut)!important}
.gl-box{background:var(--panel2);border:1px solid var(--line);border-radius:14px;padding:14px}.gl-box p+p{margin-top:8px}.gl-box ul{margin:0;padding-left:18px;color:#c9ced3;font-size:15px;line-height:1.5;display:flex;flex-direction:column;gap:6px}
.gl-bt{font-size:11px;letter-spacing:2px;text-transform:uppercase;color:var(--gold);font-weight:700;margin-bottom:8px}
.gl-quick{margin-top:14px;border-color:rgba(61,220,132,.35)}.gl-quick .gl-ck{margin-bottom:8px;padding-left:0}.gl-quick b{color:#fff}.gl-qn{font-size:13px!important;color:var(--mut)!important}
.gl-opts{margin-top:14px;border-style:dashed;border-color:rgba(255,215,0,.35)}.gl-on{font-size:13.5px!important;color:var(--mut)!important;margin-bottom:8px!important}.gl-ol{list-style:none;padding:0!important;gap:9px!important}.gl-ol li{display:flex;flex-direction:column;gap:2px;font-size:14px!important}.gl-ol b{color:#fff}.gl-ol span{color:#c9ced3}.gl-dt{margin:16px 0 0}.gl-mo .gl-ck li b{color:#fff}.gl-you{color:#fff!important;font-weight:600}
.gl-grid{display:grid;grid-template-columns:repeat(2,1fr);gap:10px;margin-top:10px}
.gl-jump{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-top:16px}
.gl-jump a:not(.btn-pack){font-size:13px;color:#eef0f2;text-decoration:none;padding:8px 12px;border-radius:999px;border:1px solid var(--line);background:var(--panel2)}
.gl-jump a:not(.btn-pack):hover{border-color:rgba(255,215,0,.5);color:var(--gold)}
.gl-dl{display:flex;justify-content:center;margin-top:12px;font-size:15px;padding:13px 16px}.gl-jt{flex:1 1 100%;font-size:11px;letter-spacing:1.5px;text-transform:uppercase;color:var(--mut);margin-top:4px}
@media(max-width:900px){.gl-months,.gl-grid{grid-template-columns:1fr}.glance h2.gl-h{font-size:26px}.glance{padding:16px}}
'''

PRINT_CSS='''
@page{size:Letter;margin:.55in .6in}
*{box-sizing:border-box}body{font:11pt/1.4 Geist,"Helvetica Neue",Arial,sans-serif;color:#111;margin:0}
.top{display:flex;justify-content:space-between;align-items:flex-end;border-bottom:3px solid #c9a200;padding-bottom:8px}
.top b{font-size:10pt;letter-spacing:2px;text-transform:uppercase;color:#7a6200}.top span{font-size:9.5pt;color:#555}
h1{font-size:24pt;line-height:1.1;margin:12px 0 6px}h1 span{color:#9a7b00}
p{margin:0 0 6px}.sum{font-size:11.5pt}
.goal{border:1.5px solid #c9a200;background:#fff9dc;border-radius:8px;padding:7px 12px;margin:10px 0;font-weight:700}.goal b{font-size:18pt;color:#7a6200;margin-right:8px}
.months{display:grid;grid-template-columns:repeat(3,1fr);gap:9px;margin-top:8px}
.mo{border:1px solid #bbb;border-radius:8px;padding:9px 10px;break-inside:avoid}.mo .n{font-size:8.5pt;letter-spacing:1.5px;text-transform:uppercase;color:#7a6200;font-weight:700}.mo h3{margin:1px 0 0;font-size:11.5pt}.mo .p{font-size:16pt;font-weight:800;color:#7a6200;margin:2px 0 5px}
ul{margin:0;padding:0;list-style:none}.mo li{position:relative;padding-left:15px;margin-bottom:4px;font-size:10pt}.mo li:before{content:"\\2713";position:absolute;left:0;color:#1b7a43;font-weight:800}
.opt{font-size:9.5pt;border-top:1px dashed #aaa;padding-top:5px;margin-top:5px}.opt i{font-style:normal;font-size:7.5pt;font-weight:800;letter-spacing:1px;background:#fff1b8;border:1px solid #c9a200;border-radius:3px;padding:0 4px;margin-right:3px}
.total{display:flex;justify-content:space-between;border:1.5px solid #c9a200;background:#fff9dc;border-radius:8px;padding:7px 12px;margin-top:9px;font-weight:700}.total b{font-size:15pt;color:#7a6200}
h2{font-size:10pt;letter-spacing:1.5px;text-transform:uppercase;color:#7a6200;margin:12px 0 4px}
.grid{display:grid;grid-template-columns:1fr 1fr;gap:4px 18px}.grid>div{break-inside:avoid}
.q{margin:0 0 4px}.q li{position:relative;padding-left:15px;margin-bottom:3px;font-size:10.5pt}.q li:before{content:"\\2713";position:absolute;left:0;color:#1b7a43;font-weight:800}
.grid li{list-style:disc;margin-left:16px;font-size:10pt;margin-bottom:3px}.small{font-size:9.5pt;color:#444}
.foot{margin-top:12px;border-top:1px solid #bbb;padding-top:6px;font-size:9pt;color:#555;display:flex;justify-content:space-between}
@media screen{body{max-width:8.5in;margin:0 auto;padding:.5in}}
'''

def printpage():
    mo=""
    for n,t,pay,items in MONTHS:
        lis="".join(li(x,y) for x,y in items)
        mo+=f'<div class="mo"><div class="n">{n}</div><h3>{E_(t)}</h3><div class="p">{pay}</div><ul>{lis}</ul></div>'
    own="".join(f"<li>{E_(x)}</li>" for x in OWN)
    opts="".join(f"<li><b>{E_(a)}.</b> {E_(b)}</li>" for a,b in OPTS)
    return f'''<!doctype html><html lang="en"><head><meta charset="utf-8"><title>ALIVE x Infinite AI: 90-day proposal</title><meta name="viewport" content="width=device-width,initial-scale=1"><style>{PRINT_CSS}</style></head><body>
<div class="top"><b>Infinite AI &times; ALIVE Hot Yoga</b><span>The proposal at a glance</span></div>
<h1>{GOALLINE_A} <span>{GOALLINE_B}</span></h1>
<p class="sum">{E_(SUMMARY)}</p>
<div class="goal"><b>300</b>{E_(GOAL)}</div>
<h2>{E_(DELIVER_T)}</h2>
<div class="months">{mo}</div>
<div class="total"><span>{TOTAL[0]}</span><b>{TOTAL[1]}</b></div>
<p class="small">{E_(PILLARS)}</p>
<h2>{E_(OPT_T)}</h2><p class="small">{E_(OPT_N)}</p><ul class="q">{opts}</ul>
<div class="grid">
<div><h2>How we meet</h2><p>{E_(MEET)}</p></div>
<div><h2>Week one</h2><p>{E_(WEEK1)}</p><p><b>{E_(WEEK1_YOU)}</b></p></div>
<div><h2>Who owns what</h2><ul>{own}</ul></div>
<div><h2>The price</h2><p>{E_(PRICE)}</p><p>{E_(DAY90)}</p></div>
</div>
<div class="foot"><span>Chase Fowler &middot; Infinite AI</span><span>Full detail: cryptouprise.github.io/alive-force-multiplier/plan.html</span></div>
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
    if 'href="#glance"' not in s:
        old='<div class="from1"><a class="btn-pack" href="#s-brain">See the engine ↓</a>'
        assert old in s
        s=s.replace(old,'<div class="from1"><a class="btn-pack" href="#glance">See the proposal ↓</a><a class="btn-pack" style="background:transparent;border-color:var(--line);box-shadow:none" href="#s-brain">See the engine ↓</a>',1)
    marker='</section>\n\n<section class="card scene sec" id="s-one">'
    assert marker in s
    s=s.replace(marker,'</section>\n\n'+glance()+'\n<section class="card scene sec" id="s-one">',1)
    s=s.replace('\n</style>','\n/* glance:start */'+CSS+'/* glance:end */\n</style>',1) if '/* glance:start */' not in s else s
    open("plan.html","w").write(s)
