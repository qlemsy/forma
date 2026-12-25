export interface Site {
  id: string;
  title: string;
  cat: "Services" | "Business" | "Pricing" | "Personal";
  desc: string;
  colors: [string, string];
  cover?: string;
  html: string;
}

interface Plan {
  name: string;
  price: string;
  period?: string;
  items: string[];
  hot?: boolean;
}

interface Theme {
  bg: string;
  ink: string;
  acc: string;
  on: string;
  soft: string;
  card: string;
  line: string;
}

interface Cfg {
  id: string;
  title: string;
  cat: Site["cat"];
  desc: string;
  name: string;
  mark: string;
  kicker: string;
  tag: string;
  lead: string;
  cta: string;
  theme: Theme;
  font: { head: string; body: string; q: string; upper?: boolean; h1?: string };
  radius: number;
  layout: "split" | "full" | "stack";
  photos: string[];
  badges: [string, string][];
  stats: [number, string, string][];
  featuresTitle: string;
  featuresLead: string;
  features: [string, string, string][];
  aboutTitle: string;
  aboutText: string;
  points: string[];
  galleryTitle: string;
  plansTitle: string;
  plans: Plan[];
  reviews: [string, string, string][];
  ctaTitle: string;
  contact: { phone: string; email: string; address: string; hours: string };
}

const U = (id: string, w = 1200) => `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=${w}&q=75`;

const AV = [
  "1494790108377-be9c29b29330",
  "1507003211169-0a1dd7228f2d",
  "1438761681033-6461ffad8d80",
  "1500648767791-00dcc994a43e",
  "1544005313-94ddf0286df2",
  "1472099645785-5658abf4ff4e",
];

const ph = (id: string, cls = "", w = 1200) =>
  `<div class="ph ${cls}"><img src="${U(id, w)}" alt="" loading="lazy" onerror="this.remove()"></div>`;

const fontLink = (q: string) =>
  `<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link href="https://fonts.googleapis.com/css2?family=${q}&display=swap" rel="stylesheet">`;

const SCRIPT = `var rv=new IntersectionObserver(function(es){es.forEach(function(e){if(e.isIntersecting){e.target.classList.add('in');rv.unobserve(e.target)}})},{threshold:.12});
document.querySelectorAll('.rv').forEach(function(el){rv.observe(el)});
document.querySelectorAll('[data-to]').forEach(function(el){var to=+el.dataset.to,sf=el.dataset.s||'';el.textContent='0'+sf;var o=new IntersectionObserver(function(es){if(!es[0].isIntersecting)return;o.disconnect();var t0=performance.now();(function f(n){var p=Math.min(1,(n-t0)/1400);var v=to*(1-Math.pow(1-p,3));el.textContent=(to%1?v.toFixed(1).replace('.',','):Math.round(v).toLocaleString('ru-RU'))+sf;if(p<1)requestAnimationFrame(f)})(t0)},{threshold:.4});o.observe(el)});
document.querySelectorAll('form').forEach(function(f){f.addEventListener('submit',function(e){e.preventDefault();f.innerHTML='<h3 style="padding:24px 0">Thank you! We will contact you soon.</h3>'})});`;

const planCss = (head: string, body: string) =>
  `.plans{display:grid;grid-template-columns:repeat(auto-fit,minmax(250px,1fr));gap:22px;align-items:stretch}
.plan{position:relative;background:var(--card);border:1px solid var(--line);border-radius:calc(var(--r)*1.6);padding:34px 28px 28px;display:flex;flex-direction:column;transition:transform .3s,border-color .3s,box-shadow .3s}
.plan:hover{transform:translateY(-6px);border-color:var(--acc)}
.plan.hot{border-color:var(--acc);box-shadow:0 30px 70px -34px var(--acc);background:linear-gradient(180deg,color-mix(in srgb,var(--acc) 10%,var(--card)),var(--card))}
.plan.hot:before{content:"Popular";position:absolute;top:-12px;left:28px;background:var(--acc);color:var(--on);font:700 12px ${body};padding:4px 12px;border-radius:999px}
.plan h3{font-size:19px}.price{font:800 44px ${head};letter-spacing:-.03em;margin:12px 0}.price small{font:500 14px ${body};color:var(--mute);letter-spacing:0;text-transform:none}
.plan ul{list-style:none;padding:0;margin:8px 0 28px;display:grid;gap:11px;flex:1;color:var(--mute);font-size:15px}
.plan li:before{content:"✓";color:var(--acc);font-weight:800;margin-right:10px}`;

const plansHtml = (plans: Plan[]) =>
  plans
    .map(
      (p) =>
        `<div class="plan rv${p.hot ? " hot" : ""}"><h3>${p.name}</h3><div class="price">${p.price}<small>${p.period ?? ""}</small></div><ul>${p.items
          .map((i) => `<li>${i}</li>`)
          .join("")}</ul><a class="btn${p.hot ? "" : " o"}" href="#contact">Choose</a></div>`,
    )
    .join("");

function build(c: Cfg): Site {
  const t = c.theme;
  const { head, body } = c.font;
  const P = (i: number) => c.photos[i % c.photos.length];
  const css = `:root{--bg:${t.bg};--ink:${t.ink};--acc:${t.acc};--on:${t.on};--soft:${t.soft};--card:${t.card};--line:${t.line};--mute:color-mix(in srgb,var(--ink) 62%,transparent);--r:${c.radius}px}
*{box-sizing:border-box;margin:0}html{scroll-behavior:smooth}
body{font-family:${body};background:var(--bg);color:var(--ink);line-height:1.6;overflow-x:hidden;-webkit-font-smoothing:antialiased}
h1,h2,h3{font-family:${head};line-height:1.08;letter-spacing:-.02em;font-weight:700${c.font.upper ? ";text-transform:uppercase" : ""}}
a{color:inherit;text-decoration:none}.w{max-width:1160px;margin:0 auto;padding:0 24px}
.ph{position:relative;overflow:hidden;background:radial-gradient(circle at 28% 18%,rgba(255,255,255,.38),transparent 52%),radial-gradient(circle at 80% 90%,rgba(0,0,0,.28),transparent 55%),linear-gradient(135deg,var(--acc),var(--soft))}
.ph img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;transition:transform .9s cubic-bezier(.2,.7,.2,1)}
nav{position:sticky;top:0;z-index:30;backdrop-filter:blur(16px);-webkit-backdrop-filter:blur(16px);background:color-mix(in srgb,var(--bg) 80%,transparent);border-bottom:1px solid var(--line)}
nav .w{display:flex;align-items:center;justify-content:space-between;height:70px;gap:20px}
.logo{display:flex;align-items:center;gap:10px;font:700 20px ${head};letter-spacing:-.01em${c.font.upper ? ";text-transform:uppercase" : ""}}
.logo i{font-style:normal;width:36px;height:36px;border-radius:calc(var(--r)*.8);background:var(--acc);color:var(--on);display:grid;place-items:center;font-size:18px}
.menu{display:flex;gap:30px;font-size:14px;color:var(--mute)}.menu a{transition:color .2s}.menu a:hover{color:var(--ink)}
.btn{display:inline-flex;align-items:center;gap:8px;background:var(--acc);color:var(--on);padding:13px 26px;border-radius:calc(var(--r)*1.2);font-weight:700;font-size:15px;border:0;cursor:pointer;font-family:inherit;transition:transform .25s,box-shadow .25s,filter .25s;box-shadow:0 14px 34px -14px var(--acc);justify-content:center}
.btn:hover{transform:translateY(-2px);filter:brightness(1.08);box-shadow:0 20px 40px -14px var(--acc)}
.btn.o{background:transparent;color:inherit;border:1px solid color-mix(in srgb,currentColor 30%,transparent);box-shadow:none}
nav .btn{padding:10px 20px;font-size:14px}
.hero{position:relative;isolation:isolate;overflow:hidden}
.blob{position:absolute;z-index:-1;width:560px;height:560px;border-radius:50%;background:var(--acc);filter:blur(110px);opacity:.26;animation:bl 14s ease-in-out infinite}
.blob.a{left:-160px;top:-120px}.blob.b{right:-200px;bottom:-200px;background:var(--soft);animation-delay:-7s}
@keyframes bl{50%{transform:translate(40px,30px) scale(1.12)}}
.kick{display:inline-flex;align-items:center;gap:8px;padding:6px 14px;border-radius:999px;border:1px solid var(--line);background:color-mix(in srgb,var(--card) 70%,transparent);font-size:13px;color:var(--mute);margin-bottom:20px}
.kick:before{content:"";width:7px;height:7px;border-radius:50%;background:var(--acc);box-shadow:0 0 0 4px color-mix(in srgb,var(--acc) 25%,transparent)}
h1{font-size:${c.font.h1 ?? "clamp(38px,6.2vw,72px)"}}
.lead{font-size:18px;color:var(--mute);max-width:540px;margin:20px 0 32px}.row{display:flex;gap:12px;flex-wrap:wrap}
.pic{position:relative}.pic>.ph{aspect-ratio:4/5;border-radius:calc(var(--r)*2.2);box-shadow:0 50px 100px -40px rgba(0,0,0,.55)}
.pic:hover>.ph img{transform:scale(1.04)}
.fb{position:absolute;background:color-mix(in srgb,var(--card) 84%,transparent);backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px);border:1px solid var(--line);padding:12px 18px;border-radius:var(--r);box-shadow:0 24px 50px -20px rgba(0,0,0,.5);animation:fl 6s ease-in-out infinite;color:var(--ink)}
.fb b{display:block;font:700 22px ${head};letter-spacing:-.01em;text-transform:none}.fb small{color:var(--mute);font-size:12px}
.b1{left:-28px;bottom:56px}.b2{right:-20px;top:40px;animation-delay:-3s}@keyframes fl{50%{transform:translateY(-10px)}}
.split .w{display:grid;grid-template-columns:1.05fr .95fr;gap:56px;align-items:center;padding-top:64px;padding-bottom:88px}
.split .pic>.ph.sm{position:absolute;width:42%;aspect-ratio:1;left:-48px;bottom:-32px;border:6px solid var(--bg);border-radius:calc(var(--r)*1.6);box-shadow:0 30px 60px -30px rgba(0,0,0,.5);z-index:2}
.split .b1{left:auto;right:-20px;bottom:48px}.split .b2{left:-22px;top:44px;right:auto}
.full{min-height:min(86vh,800px);display:grid;align-items:center;color:#fff}
.full>.bg{position:absolute;inset:0;z-index:-2}
.full .shade{position:absolute;inset:0;z-index:-1;background:linear-gradient(90deg,rgba(0,0,0,.84) 0%,rgba(0,0,0,.5) 55%,rgba(0,0,0,.15) 100%),linear-gradient(0deg,rgba(0,0,0,.55),transparent 45%)}
.full .w{padding-top:90px;padding-bottom:120px}.full .lead,.full .kick{color:rgba(255,255,255,.82)}.full .kick{background:rgba(255,255,255,.1);border-color:rgba(255,255,255,.25)}
.full .btn.o{color:#fff}.full .fbs{position:absolute;right:24px;bottom:32px;display:flex;gap:14px}.full .fb{position:relative;animation:none;color:#fff;background:rgba(0,0,0,.4);border-color:rgba(255,255,255,.2)}.full .fb small{color:rgba(255,255,255,.7)}
.stack .top{text-align:center;padding-top:72px}.stack .lead{margin-inline:auto}.stack .row{justify-content:center}
.stack .pic{margin:56px 0 88px}.stack .pic>.ph{aspect-ratio:21/9}.stack .b1{left:28px;bottom:-24px;right:auto}.stack .b2{right:28px;top:-24px;left:auto}
.stats{border-block:1px solid var(--line);background:color-mix(in srgb,var(--card) 55%,transparent)}
.stats .w{display:grid;grid-template-columns:repeat(4,1fr);gap:24px;padding-block:38px}
.stat b{display:block;font:800 clamp(30px,4vw,46px) ${head};letter-spacing:-.02em;color:var(--acc);text-transform:none}.stat span{color:var(--mute);font-size:14px}
section.pad{padding:88px 0}.sh{display:flex;justify-content:space-between;align-items:flex-end;gap:24px;margin-bottom:38px}
.sh h2{font-size:clamp(28px,4vw,46px)}.sh p{max-width:420px;color:var(--mute)}
.cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:22px}
.card{border-radius:calc(var(--r)*1.5);background:var(--card);border:1px solid var(--line);overflow:hidden;transition:transform .35s,box-shadow .35s,border-color .35s}
.card:hover{transform:translateY(-6px);box-shadow:0 34px 60px -34px rgba(0,0,0,.55);border-color:color-mix(in srgb,var(--acc) 50%,var(--line))}
.card:hover img{transform:scale(1.08)}.card .ph{aspect-ratio:4/3}.cb{padding:22px}.cb h3{font-size:20px}.cb p{color:var(--mute);font-size:15px;margin:8px 0 14px}.pt{font-weight:700;color:var(--acc)}
.about .w{display:grid;grid-template-columns:1fr 1fr;gap:72px;align-items:center}
.pics{position:relative;aspect-ratio:1/1.05}.pics .p1{position:absolute;left:0;top:0;width:78%;height:82%;border-radius:calc(var(--r)*2)}
.pics .p2{position:absolute;right:0;bottom:0;width:52%;height:48%;border:7px solid var(--bg);border-radius:calc(var(--r)*1.8)}
.about h2{font-size:clamp(28px,4vw,44px);margin-bottom:16px}.about p{color:var(--mute);margin-bottom:22px}
.pts{list-style:none;padding:0;display:grid;gap:12px;margin-bottom:30px}.pts li{display:flex;gap:12px;align-items:flex-start}
.pts li:before{content:"✓";flex:none;width:24px;height:24px;border-radius:50%;background:color-mix(in srgb,var(--acc) 18%,transparent);color:var(--acc);display:grid;place-items:center;font-size:13px;font-weight:800;margin-top:1px}
.gal{display:grid;grid-template-columns:repeat(4,1fr);grid-auto-rows:190px;gap:14px}
.gal .ph{border-radius:calc(var(--r)*1.3)}.gal .ph:hover img{transform:scale(1.08)}.gal .g0{grid-column:span 2;grid-row:span 2}.gal .g3{grid-column:span 2}
${planCss(head, body)}
.revs{display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:22px}
.rev{background:var(--card);border:1px solid var(--line);border-radius:calc(var(--r)*1.5);padding:28px}.stars{color:#f5b301;letter-spacing:2px;margin-bottom:12px}
.rev p{color:var(--mute);margin-bottom:22px}.who{display:flex;align-items:center;gap:12px}.who .ph{width:46px;height:46px;border-radius:50%;flex:none}.who b{display:block;font-size:15px}.who small{color:var(--mute);font-size:13px}
.cta{position:relative;isolation:isolate;overflow:hidden;border-radius:calc(var(--r)*2.4);color:#fff;text-align:center;padding:88px 24px}
.cta>.ph{position:absolute;inset:0;z-index:-2}.cta:after{content:"";position:absolute;inset:0;z-index:-1;background:linear-gradient(135deg,rgba(0,0,0,.72),color-mix(in srgb,var(--acc) 50%,rgba(0,0,0,.55)))}
.cta h2{font-size:clamp(28px,4.4vw,50px);max-width:720px;margin:0 auto 28px}.cta .btn{background:#fff;color:#111;box-shadow:0 20px 50px -20px #000}
.contact{display:grid;grid-template-columns:1fr 1fr;gap:48px;align-items:start}.contact h2{font-size:clamp(28px,4vw,44px);margin-bottom:24px}
.info{display:grid;gap:14px}.info div{display:flex;gap:14px;align-items:center;padding:16px 18px;border:1px solid var(--line);border-radius:var(--r);background:var(--card)}.info i{font-style:normal;font-size:20px}
form{display:grid;gap:12px;background:var(--card);border:1px solid var(--line);border-radius:calc(var(--r)*1.6);padding:28px}
input,textarea{background:var(--bg);border:1px solid var(--line);color:var(--ink);padding:14px 16px;border-radius:var(--r);font:inherit;width:100%;outline:0;transition:border-color .2s}input:focus,textarea:focus{border-color:var(--acc)}
footer{border-top:1px solid var(--line);padding:30px 0;color:var(--mute);font-size:14px}footer .w{display:flex;justify-content:space-between;flex-wrap:wrap;gap:12px}
.rv{opacity:0;transform:translateY(22px);transition:opacity .8s,transform .8s cubic-bezier(.2,.7,.2,1)}.rv.in{opacity:1;transform:none}
@media(max-width:860px){.split .w,.about .w,.contact{grid-template-columns:1fr}.menu{display:none}.stats .w{grid-template-columns:repeat(2,1fr)}.gal{grid-template-columns:repeat(2,1fr)}.split .pic>.ph.sm{display:none}.fb.b1{right:12px}.fb.b2{left:12px}.full .fbs{display:none}.sh{flex-direction:column;align-items:flex-start}section.pad{padding:60px 0}.stack .b1{left:12px}.stack .b2{right:12px}}`;

  const heroText = `<div class="hero-t"><span class="kick">${c.kicker}</span><h1>${c.tag}</h1><p class="lead">${c.lead}</p><div class="row"><a class="btn" href="#contact">${c.cta} →</a><a class="btn o" href="#f">Learn more</a></div></div>`;
  const fb = c.badges.map(([b, s], i) => `<div class="fb b${i + 1}"><b>${b}</b><small>${s}</small></div>`).join("");
  const blobs = `<i class="blob a"></i><i class="blob b"></i>`;

  const hero =
    c.layout === "split"
      ? `<header class="hero split">${blobs}<div class="w">${heroText}<div class="pic">${ph(P(0), "", 1000)}${ph(P(1), "sm", 500)}${fb}</div></div></header>`
      : c.layout === "full"
        ? `<header class="hero full">${ph(P(0), "bg", 1800)}<div class="shade"></div><div class="w">${heroText}</div><div class="fbs">${fb}</div></header>`
        : `<header class="hero stack">${blobs}<div class="w top">${heroText}</div><div class="w"><div class="pic">${ph(P(0), "", 1600)}${fb}</div></div></header>`;

  const doc = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${c.name}</title>
${fontLink(c.font.q)}
<style>${css}</style>
</head>
<body>
<nav><div class="w"><a class="logo" href="#"><i>${c.mark}</i>${c.name}</a><div class="menu"><a href="#f">Services</a><a href="#a">About</a><a href="#p">Pricing</a><a href="#r">Reviews</a><a href="#contact">Contact</a></div><a class="btn" href="#contact">${c.cta}</a></div></nav>
${hero}
<div class="stats"><div class="w">${c.stats.map(([n, s, l]) => `<div class="stat rv"><b data-to="${n}" data-s="${s}">${n.toLocaleString("en-US")}${s}</b><span>${l}</span></div>`).join("")}</div></div>
<section class="pad" id="f"><div class="w"><div class="sh rv"><h2>${c.featuresTitle}</h2><p>${c.featuresLead}</p></div><div class="cards">${c.features
    .map(([ti, d, pr], i) => `<article class="card rv">${ph(P(i + 1), "", 800)}<div class="cb"><h3>${ti}</h3><p>${d}</p><span class="pt">${pr}</span></div></article>`)
    .join("")}</div></div></section>
<section class="pad about" id="a"><div class="w"><div class="pics rv">${ph(P(5), "p1", 900)}${ph(P(6), "p2", 600)}</div><div class="rv"><h2>${c.aboutTitle}</h2><p>${c.aboutText}</p><ul class="pts">${c.points.map((x) => `<li>${x}</li>`).join("")}</ul><a class="btn" href="#contact">${c.cta} →</a></div></div></section>
<section class="pad" style="padding-top:0"><div class="w"><div class="sh rv"><h2>${c.galleryTitle}</h2></div><div class="gal">${Array.from({ length: 8 }, (_, i) => ph(P(i + 2), `g${i} rv`, 700)).join("")}</div></div></section>
<section class="pad" id="p"><div class="w"><div class="sh rv"><h2>${c.plansTitle}</h2></div><div class="plans">${plansHtml(c.plans)}</div></div></section>
<section class="pad" id="r" style="padding-top:0"><div class="w"><div class="sh rv"><h2>Customer reviews</h2></div><div class="revs">${c.reviews
    .map(([n, r, tx], i) => `<div class="rev rv"><div class="stars">★★★★★</div><p>${tx}</p><div class="who">${ph(AV[i % AV.length], "", 120)}<div><b>${n}</b><small>${r}</small></div></div></div>`)
    .join("")}</div></div></section>
<section class="pad" style="padding-top:0"><div class="w"><div class="cta rv">${ph(P(7), "", 1600)}<h2>${c.ctaTitle}</h2><a class="btn" href="#contact">${c.cta} →</a></div></div></section>
<section class="pad" id="contact" style="padding-top:0"><div class="w"><div class="contact rv"><div><h2>Contact</h2><div class="info"><div><i>📍</i>${c.contact.address}</div><div><i>📞</i>${c.contact.phone}</div><div><i>✉️</i>${c.contact.email}</div><div><i>🕒</i>${c.contact.hours}</div></div></div>
<form><input required placeholder="Your name"><input required placeholder="Phone or email"><textarea rows="4" placeholder="Message"></textarea><button class="btn">${c.cta}</button></form></div></div></section>
<footer><div class="w"><span>© ${new Date().getFullYear()} ${c.name}</span><span>All rights reserved</span></div></footer>
<script>${SCRIPT}</script>
</body>
</html>`;

  return { id: c.id, title: c.title, cat: c.cat, desc: c.desc, colors: [t.acc, t.soft], cover: U(c.photos[0], 600), html: doc };
}

const MAN = { head: "'Manrope',system-ui,sans-serif", body: "'Manrope',system-ui,sans-serif", q: "Manrope:wght@400;500;700;800" };

const dental = build({
  id: "dental",
  title: "Dental clinic",
  cat: "Services",
  desc: "A light clinic site: doctors, prices, booking and reviews.",
  name: "White Smile",
  mark: "🦷",
  kicker: "Full-service dentistry",
  tag: "Healthy teeth without fear or pain",
  lead: "Treatment, implants and whitening on modern equipment. Your first consultation and X-ray are free.",
  cta: "Book an appointment",
  theme: { bg: "#f4fbfb", ink: "#0b2a2f", acc: "#0ea5a4", on: "#ffffff", soft: "#a7f3d0", card: "#ffffff", line: "#d8ecec" },
  font: MAN,
  radius: 14,
  layout: "split",
  photos: ["1606811841689-23dfddce3e95", "1629909613654-28e377c37b09", "1588776814546-1ffcf47267a5", "1609840114035-3c981b782dfe", "1598256989800-fe5f95da9787", "1570172619644-dfd03ed5d881", "1606265752439-1f18756aa5fc", "1600170311833-c2cf5280ce49"],
  badges: [["4.9 ★", "1,200 reviews"], ["10 years", "warranty on implants"]],
  stats: [[15, "+", "years of experience"], [12000, "+", "happy patients"], [18, "", "specialist doctors"], [98, "%", "painless treatment"]],
  featuresTitle: "Our services",
  featuresLead: "Everything for a healthy smile in one clinic: from hygiene to complex implants.",
  features: [
    ["Cavity treatment", "Modern anesthesia and fillings that last for years.", "from $44"],
    ["Professional cleaning", "Ultrasound, Air Flow and polishing in a single visit.", "from $56"],
    ["Implants", "Premium implants with lifetime support.", "from $475"],
    ["Braces and aligners", "We will fix your bite at any age.", "from $1,125"],
  ],
  aboutTitle: "We care for your teeth like our own",
  aboutText: "We work under a microscope, treat without pain and explain every step. You know the cost and treatment plan in advance.",
  points: ["Hospital-grade sterilization", "Digital 3D diagnostics", "0% installment plan for treatment", "Warranty on all types of work"],
  galleryTitle: "Inside the clinic",
  plansTitle: "Prices for popular services",
  plans: [
    { name: "Consultation", price: "$0", items: ["Doctor's examination", "Treatment plan", "X-ray as a gift"] },
    { name: "Hygiene", price: "$56", period: " / visit", items: ["Ultrasound", "Air Flow", "Polishing and fluoridation"], hot: true },
    { name: "Whitening", price: "$150", items: ["One session", "Up to 8 shades lighter", "1-year warranty"] },
  ],
  reviews: [
    ["Anna Melnik", "patient since 2021", "I have been afraid of dentists since childhood, and here I finally had treatment calmly. The doctor explained everything and never once hurt me."],
    ["Igor Saveliev", "got an implant", "The implant took two visits. A week later I forgot it was not my own tooth. The price matched the plan to the dollar."],
    ["Maria Orlova", "braces", "I wore aligners for 9 months. The result is better than I expected, and the front desk is always reachable."],
  ],
  ctaTitle: "Book a free consultation today",
  contact: { phone: "+1 (555) 000-00-00", email: "hello@smile.example", address: "12 Central Street", hours: "Mon–Sat 9:00 AM–8:00 PM" },
});

const restaurant = build({
  id: "restaurant",
  title: "Restaurant",
  cat: "Business",
  desc: "A dark restaurant site: dish photos, menu and booking.",
  name: "Fire & Salt",
  mark: "🔥",
  kicker: "Charcoal kitchen · New York",
  tag: "Live fire. Real flavor.",
  lead: "Charcoal-grilled dishes, seasonal produce and the chef's signature cuisine. We recommend booking a table in advance.",
  cta: "Book a table",
  theme: { bg: "#120e0b", ink: "#f5ece1", acc: "#e8793a", on: "#1a0f08", soft: "#7a2e12", card: "#1c1611", line: "#33281e" },
  font: { head: "'Playfair Display',Georgia,serif", body: "'Inter',system-ui,sans-serif", q: "Playfair+Display:wght@500;700&family=Inter:wght@400;500;600" },
  radius: 8,
  layout: "full",
  photos: ["1517248135467-4c7edcad34c4", "1414235077428-338989a2e8c0", "1544025162-d76694265947", "1555939594-58d7cb561ad1", "1504674900247-0877df9cc836", "1559339352-11d035aa65de", "1482049016688-2d3e1b311543", "1540189549336-e6e99c3679fe"],
  badges: [["4.8 ★", "on maps"], ["12 years", "in business"]],
  stats: [[60, "+", "dishes on the menu"], [12, "", "years in business"], [40000, "+", "guests a year"], [3, "", "dining rooms and a terrace"]],
  featuresTitle: "From our menu",
  featuresLead: "Farm-sourced produce, a grill over apple-wood coals and desserts from our own pastry kitchen.",
  features: [
    ["Ribeye steak", "Marbled beef aged 45 days with roasted pepper sauce.", "$30"],
    ["Grilled sea bream", "With lemon butter and herbs from our own garden.", "$21"],
    ["Warm salad", "Grilled vegetables, goat cheese, honey and nuts.", "$9"],
    ["Crème brûlée", "Vanilla cream and caramelized pear.", "$5"],
  ],
  aboutTitle: "The chef at the fire every evening",
  aboutText: "We cook over an open flame and show it to our guests: an open kitchen, a live grill and wine chosen for every dish.",
  points: ["Meat and fish from trusted farmers", "A wine list of 120 labels", "Live music on Fridays", "Banquet hall for 40 guests"],
  galleryTitle: "Atmosphere and dishes",
  plansTitle: "Sets and banquets",
  plans: [
    { name: "Business lunch", price: "$9", items: ["Soup", "Main course", "Drink"] },
    { name: "Tasting menu", price: "$49", items: ["5 courses from the chef", "Glass of wine", "Dessert"], hot: true },
    { name: "Banquet", price: "from $31", period: " / person", items: ["Private room", "Menu of your choice", "Personal waiter"] },
  ],
  reviews: [
    ["Dmitry Volkov", "dinner with friends", "The best ribeye in town. Beautiful presentation, and the atmosphere by the fire is a treat of its own."],
    ["Elena Krylova", "celebrated an anniversary", "The hall, menu and service were excellent. The chef came out to greet the guests himself, which won us over."],
    ["Sergey Vlasov", "business lunch", "The business lunch is quick and tasty. Now we bring all our partners here."],
  ],
  ctaTitle: "A table is still free tonight. Book it now",
  contact: { phone: "+1 (555) 111-22-33", email: "table@fire-salt.example", address: "4 River Embankment", hours: "Daily 12:00 PM–12:00 AM" },
});

const saas = build({
  id: "saas",
  title: "SaaS landing",
  cat: "Business",
  desc: "A dark product landing: interface, metrics and pricing.",
  name: "Flowly",
  mark: "⚡",
  kicker: "New: AI steps in workflows",
  tag: "Automate routine work in minutes",
  lead: "Connect services, run workflows and save hours of work every week. No code and no developers.",
  cta: "Try for free",
  theme: { bg: "#0a0a14", ink: "#ececff", acc: "#7c6cff", on: "#ffffff", soft: "#2dd4bf", card: "#12121f", line: "#25253a" },
  font: { head: "'Manrope',system-ui,sans-serif", body: "'Inter',system-ui,sans-serif", q: "Manrope:wght@600;800&family=Inter:wght@400;500;600" },
  radius: 14,
  layout: "stack",
  photos: ["1551434678-e076c223a692", "1460925895917-afdab827c52f", "1519389950473-47ba0277781c", "1551288049-bebda4e38f71", "1556761175-5973dc0f32e7", "1531403009284-440f080d1e12", "1498050108023-c5249f4df085", "1517694712202-14dd9538aa97"],
  badges: [["−12 h", "of routine work a week"], ["200+", "integrations"]],
  stats: [[200, "+", "integrations"], [18000, "+", "teams on the product"], [4, " M", "workflows a month"], [99.9 as number, "%", "uptime"]],
  featuresTitle: "Why teams choose Flowly",
  featuresLead: "Everything to build an automation in an evening and forget about it.",
  features: [
    ["200+ integrations", "Email, CRM, spreadsheets and messengers work as one.", "No code"],
    ["AI steps", "Classification, replies and summaries right inside a workflow.", "New"],
    ["Analytics", "See how much time and money you saved.", "In real time"],
    ["Security", "Encryption, roles and an activity log for your team.", "SOC 2"],
  ],
  aboutTitle: "Anyone on the team can build workflows",
  aboutText: "A visual editor, ready-made templates and AI hints. Launch automations without developers and change them in minutes.",
  points: ["300+ ready-made templates", "Workflow versions and rollback", "Team roles and comments", "Chat support within 5 minutes"],
  galleryTitle: "Teams that have already automated their work",
  plansTitle: "Pricing",
  plans: [
    { name: "Free", price: "$0", items: ["3 workflows", "100 runs per month", "Email support"] },
    { name: "Pro", price: "$19", period: " / mo", items: ["Unlimited workflows", "10,000 runs", "AI steps"], hot: true },
    { name: "Team", price: "$49", period: " / mo", items: ["Everything in Pro", "Roles and audit log", "Priority support"] },
  ],
  reviews: [
    ["Paul Ershov", "COO, online store", "We cut manual order processing from 3 hours a day to 10 minutes. It paid for itself in the first week."],
    ["Olga Danilova", "head of marketing", "I built an automated funnel myself, without developers. The integrations work reliably."],
    ["Kirill Rogov", "startup founder", "The best balance of price and features. The team answered in chat within a couple of minutes."],
  ],
  ctaTitle: "Start for free. Build your first workflow in 5 minutes",
  contact: { phone: "+1,000,000 0000", email: "team@flowly.example", address: "Online, worldwide", hours: "24/7 support" },
});

const barber = build({
  id: "barber",
  title: "Barbershop",
  cat: "Services",
  desc: "A black and gold barbershop: services, masters, price list.",
  name: "Cutline",
  mark: "💈",
  kicker: "Barbershop · since 2016",
  tag: "A haircut that makes you want to smile",
  lead: "Men's haircuts, beard care and classic straight-razor shaves. Coffee and whiskey on the house.",
  cta: "Book now",
  theme: { bg: "#0c0c0c", ink: "#f2eee4", acc: "#d4af37", on: "#111111", soft: "#5c4a12", card: "#161616", line: "#2c2a22" },
  font: { head: "'Oswald',Impact,sans-serif", body: "'Inter',system-ui,sans-serif", q: "Oswald:wght@500;700&family=Inter:wght@400;500;600", upper: true },
  radius: 3,
  layout: "full",
  photos: ["1503951914875-452162b0f3f1", "1585747860715-2ba37e788b70", "1599351431202-1e0f0137899a", "1621605815971-fbc98d665033", "1622286342621-4bd786c2447c", "1605497788044-5a32c7078486", "1517832606299-7ae9b720a186", "1560869713-7d0a29430803"],
  badges: [["5.0 ★", "rating"], ["8 years", "in town"]],
  stats: [[8, "", "years in town"], [9, "", "barbers"], [25000, "+", "haircuts"], [4.9 as number, "", "average rating"]],
  featuresTitle: "Services",
  featuresLead: "We work without rushing: every client gets a separate chair and an hour of attention.",
  features: [
    ["Haircut", "Classic, fade, undercut. A shape chosen for your face type.", "$22"],
    ["Beard", "Shaping and care with hot towels.", "$15"],
    ["Royal shave", "Straight razor, foam and a soothing treatment.", "$19"],
    ["Father + son", "Two haircuts back to back with 20% off.", "$36"],
  ],
  aboutTitle: "A place where men relax",
  aboutText: "Leather chairs, vinyl records and barbers who know how to listen. Come for a haircut, leave in a good mood.",
  points: ["Professional products only", "Barbers with 5+ years of experience", "Online booking, no queues", "Bar: coffee, tea and whiskey"],
  galleryTitle: "Our barbers' work",
  plansTitle: "Price list",
  plans: [
    { name: "Haircut", price: "$22", items: ["Hair wash", "Styling", "Coffee"] },
    { name: "Haircut + beard", price: "$34", items: ["Everything in “Haircut”", "Beard shaping", "Hot towel"], hot: true },
    { name: "Shave", price: "$19", items: ["Straight razor", "Aftershave care"] },
  ],
  reviews: [
    ["Artem K.", "regular client", "I have been coming here for five years. My barber remembers my preferences and always nails the shape."],
    ["Michael P.", "first visit", "I never thought a haircut could be such a pleasant ritual. The shave is simply wow."],
    ["Dennis L.", "with his son", "I brought my son for his first grown-up haircut. The barber found the right approach, and both of us are happy."],
  ],
  ctaTitle: "Open slots this week. Take your chair",
  contact: { phone: "+1 (555) 222-33-44", email: "book@cutline.example", address: "7 Masters Street", hours: "Daily 10:00 AM–10:00 PM" },
});

const gym = build({
  id: "gym",
  title: "Fitness club",
  cat: "Services",
  desc: "An energetic club: programs, memberships, trainers.",
  name: "Pulse",
  mark: "🏋️",
  kicker: "First workout free",
  tag: "Train so that the results show",
  lead: "A modern gym, group programs and personal trainers. Open around the clock, without pointless restrictions.",
  cta: "Free trial workout",
  theme: { bg: "#0a0d0a", ink: "#eef6ee", acc: "#b6f23a", on: "#0a0d0a", soft: "#1f7a3a", card: "#121712", line: "#243024" },
  font: { head: "'Unbounded','Oswald',sans-serif", body: "'Inter',system-ui,sans-serif", q: "Unbounded:wght@600;700&family=Inter:wght@400;500;600", upper: true, h1: "clamp(30px,5vw,58px)" },
  radius: 10,
  layout: "full",
  photos: ["1534438327276-14e5300c3a48", "1517836357463-d25dfeac3438", "1571019613454-1cb2f99b2d8b", "1540497077202-7c8a3999166f", "1581009146145-b5ef050c2e1e", "1571902943202-507ec2618e8f", "1599058917212-d750089bc07e", "1544367567-0f2fcb009e0b"],
  badges: [["24/7", "open 24/7"], ["1,800 m²", "gym and studios"]],
  stats: [[1800, " m²", "club area"], [40, "+", "group classes"], [24, " h", "access, no days off"], [30, "", "trainers"]],
  featuresTitle: "Programs",
  featuresLead: "Strength, cardio, yoga and martial arts: we will find a program for your goal.",
  features: [
    ["Strength", "Free weights and latest-generation machines.", "included in membership"],
    ["Yoga and stretching", "Groups for every fitness level.", "included in membership"],
    ["Cardio zone", "Treadmills and bikes with a city view.", "included in membership"],
    ["Martial arts", "Boxing and kickboxing with a coach.", "from $28"],
  ],
  aboutTitle: "Train next to people who push you forward",
  aboutText: "We have built a strong team of trainers and an honest approach: no pushy upsells, a clear plan and progress tracking.",
  points: ["Personal plan and monthly measurements", "Sauna and spacious locker rooms", "App for booking classes", "Membership freeze for 30 days"],
  galleryTitle: "Club life",
  plansTitle: "Memberships",
  plans: [
    { name: "Month", price: "$44", items: ["Gym floor access", "Locker rooms and showers"] },
    { name: "Year", price: "$300", period: " / 12 mo", items: ["Gym and group classes", "2 personal training sessions", "30-day freeze"], hot: true },
    { name: "Personal", price: "$28", period: " / session", items: ["Individual plan", "Nutrition tracking"] },
  ],
  reviews: [
    ["Nick S.", "down 14 kg in six months", "My trainer made a plan and the club team supported me. It became genuinely fun to come."],
    ["Alina R.", "group classes", "Very strong yoga trainers. I like that the halls are never crowded."],
    ["Vlad T.", "night workouts", "I work late, so 24/7 access was decisive. The gym is always clean."],
  ],
  ctaTitle: "Come for a trial workout. The first one is on us",
  contact: { phone: "+1 (555) 333-44-55", email: "join@pulse.example", address: "21 Sports Avenue", hours: "Daily 24/7" },
});

const portfolio = build({
  id: "portfolio",
  title: "Designer portfolio",
  cat: "Personal",
  desc: "A light portfolio: cases, process, work packages.",
  name: "Alina North",
  mark: "A",
  kicker: "Available for new projects",
  tag: "Design that sells the idea",
  lead: "Product and web designer. I make interfaces, branding and presentations for startups and small teams.",
  cta: "Discuss a project",
  theme: { bg: "#faf8f5", ink: "#181818", acc: "#181818", on: "#ffffff", soft: "#f3c6a5", card: "#ffffff", line: "#e8e3dc" },
  font: { head: "'Montserrat',system-ui,sans-serif", body: "'Inter',system-ui,sans-serif", q: "Montserrat:wght@600;800&family=Inter:wght@400;500;600" },
  radius: 16,
  layout: "stack",
  photos: ["1558655146-9f40138edfeb", "1561070791-2526d30994b5", "1545235617-9465d2a55698", "1467232004584-a241de8bcf5d", "1498050108023-c5249f4df085", "1626785774573-4b799315345d", "1611162617213-7d7a39e9b1d7", "1494790108377-be9c29b29330"],
  badges: [["60+", "projects"], ["7 years", "in design"]],
  stats: [[60, "+", "completed projects"], [7, "", "years of experience"], [24, "", "startups in the portfolio"], [100, "%", "clients come back"]],
  featuresTitle: "What I do",
  featuresLead: "From research to developer handoff: I take a whole project or a single stage.",
  features: [
    ["Web design", "Landing pages and websites that load quickly and convert well.", "from $750"],
    ["Mobile apps", "Prototypes, design systems and developer handoff.", "from $1,500"],
    ["Brand identity", "Logo, palette, typography and guidelines.", "from $1,125"],
    ["Presentations", "Pitch decks for investors and clients.", "from $500"],
  ],
  aboutTitle: "Design with a clear purpose",
  aboutText: "I start with questions about the business and audience, and only then open Figma. That is why the result works for the numbers and does not just look good.",
  points: ["Transparent process with pay-per-stage", "Figma source files and a design system", "Revisions included in every stage", "I work with development teams"],
  galleryTitle: "Selected work",
  plansTitle: "Work packages",
  plans: [
    { name: "Landing page", price: "$750", items: ["Up to 6 blocks", "Responsive", "Figma source files"] },
    { name: "Website", price: "$1,750", items: ["Up to 10 pages", "Design system", "Animations"], hot: true },
    { name: "Branding", price: "$1,125", items: ["Logo", "Brand identity", "Guidelines"] },
  ],
  reviews: [
    ["Roman Belov", "startup founder", "Alina understood the product better than we did. Our landing page conversion almost doubled."],
    ["Natalie Frolova", "marketer", "Fast, neat and very much to the point. All the work is in Figma, and the developers were thrilled."],
    ["Andrew Kuznetsov", "studio owner", "She made us a brand identity and a presentation. Clients regularly ask who drew it."],
  ],
  ctaTitle: "Tell me about your project. I will reply within a day",
  contact: { phone: "+1 (555) 444-55-66", email: "alina@north.example", address: "Working remotely", hours: "Mon–Fri 10:00 AM–6:00 PM" },
});

const realty = build({
  id: "realty",
  title: "Real estate",
  cat: "Business",
  desc: "A real estate agency: listings, deal steps, prices.",
  name: "Homely",
  mark: "🏡",
  kicker: "Buy · sell · rent",
  tag: "We will find a home you want to live in",
  lead: "Buying, selling and renting apartments and houses. Legal support for the deal is included in the price.",
  cta: "Find an apartment",
  theme: { bg: "#f3f6fc", ink: "#14203a", acc: "#2f5bea", on: "#ffffff", soft: "#9ec5ff", card: "#ffffff", line: "#dde3f2" },
  font: { head: "'Raleway',system-ui,sans-serif", body: "'Inter',system-ui,sans-serif", q: "Raleway:wght@700;800&family=Inter:wght@400;500;600" },
  radius: 12,
  layout: "split",
  photos: ["1564013799919-ab600027ffc6", "1600596542815-ffad4c1539a9", "1568605114967-8130f3a36994", "1512917774080-9991f1c4c750", "1600585154340-be6161a56a0c", "1613490493576-7fde63acd811", "1560448204-e02f11c3d0e2", "1502672260266-1c1ef2d93688"],
  badges: [["1,400+", "deals closed"], ["$0", "for the first consultation"]],
  stats: [[1400, "+", "successful deals"], [11, "", "years in business"], [320, "+", "listings in our database"], [100, "%", "legal clarity"]],
  featuresTitle: "How we work",
  featuresLead: "We guide you from the first viewing to getting the keys and take care of the paperwork.",
  features: [
    ["Search", "We will show the best options for your budget and area.", "free"],
    ["Lawyers", "We will check documents and risks before the deal.", "included"],
    ["Negotiation", "We will lower the price wherever possible.", "on average −4%"],
    ["Keys", "We will accompany the deal until the keys are handed over.", "turnkey"],
  ],
  aboutTitle: "Buying a home without stress",
  aboutText: "We check the property, the seller and the documents ourselves, and you see only the options that truly fit.",
  points: ["40-point check before every viewing", "Secure payments through a bank", "Mortgages with partners' best rates", "Fixed commission with no surprises"],
  galleryTitle: "Properties for sale",
  plansTitle: "Pricing of services",
  plans: [
    { name: "Search", price: "$375", items: ["Property search", "Viewings", "Consultations"] },
    { name: "Deal", price: "1.5%", period: " of price", items: ["Legal check", "Support", "Registration"], hot: true },
    { name: "Rental", price: "50%", period: " of monthly rent", items: ["Tenant search", "Contract", "Handover certificate"] },
  ],
  reviews: [
    ["Catherine N.", "bought an apartment", "We found and closed it in three weeks. The lawyer noticed a problem in the documents that we would have missed."],
    ["Victor A.", "sold a house", "We sold it in a month at a price above expectations. The photos and description were magazine quality."],
    ["Irina and Oleg", "rented an apartment", "They found the right place at the first viewing. The contract and handover took one day."],
  ],
  ctaTitle: "Tell us what home you are looking for. We will find options in 2 days",
  contact: { phone: "+1 (555) 555-66-77", email: "info@domovik.example", address: "3 New Street, Office 5", hours: "Mon–Sat 9:00 AM–7:00 PM" },
});

const flowers = build({
  id: "flowers",
  title: "Flower shop",
  cat: "Business",
  desc: "A gentle flower shop: bouquets, subscription, delivery.",
  name: "Flora",
  mark: "🌷",
  kicker: "60-minute delivery",
  tag: "Fresh flowers delivered the same day",
  lead: "Signature bouquets for any occasion, from compact to lavish. Hand-assembled and delivered on the day of your order.",
  cta: "Order a bouquet",
  theme: { bg: "#fff7f8", ink: "#3b1c26", acc: "#e0457b", on: "#ffffff", soft: "#ffd1dc", card: "#ffffff", line: "#f6dce3" },
  font: { head: "'Cormorant Garamond',Georgia,serif", body: "'Nunito',system-ui,sans-serif", q: "Cormorant+Garamond:wght@600;700&family=Nunito:wght@400;600;700", h1: "clamp(42px,6.8vw,80px)" },
  radius: 22,
  layout: "split",
  photos: ["1490750967868-88aa4486c946", "1487530811176-3780de880c2d", "1561181286-d3fee7d55364", "1455659817273-f96807779a8a", "1526047932273-341f2a7631f9", "1468327768560-75b778cbb551", "1508610048659-a06b669e3321", "1519378058457-4c29a0a2efac"],
  badges: [["60 min", "citywide delivery"], ["4.9 ★", "on maps"]],
  stats: [[6000, "+", "bouquets a year"], [60, " min", "delivery"], [150, "+", "flower varieties"], [9, "", "florists"]],
  featuresTitle: "Popular bouquets",
  featuresLead: "Fresh flowers every day: we assemble to your budget and occasion.",
  features: [
    ["“Tenderness” bouquet", "Peony-style roses, eustoma and eucalyptus.", "$49"],
    ["Red roses", "Ecuadorian roses 60 cm, from 15 stems.", "from $68"],
    ["Spring mix", "Tulips, daffodils and mimosa.", "$35"],
    ["Houseplants", "Orchids and succulents in gift packaging.", "from $24"],
  ],
  aboutTitle: "Flowers that last longer",
  aboutText: "We work directly with farms, store flowers at the right temperature and give a 5-day freshness guarantee.",
  points: ["5-day freshness guarantee", "Photo of the bouquet before dispatch", "Greeting card with your text for free", "15% off with a subscription"],
  galleryTitle: "From our workshop",
  plansTitle: "Flower subscription",
  plans: [
    { name: "Once a month", price: "$36", items: ["Bouquet picked by the florist", "Free delivery"] },
    { name: "Once a week", price: "$31", period: " / bouquet", items: ["A fresh bouquet every week", "15% off"], hot: true },
    { name: "For the office", price: "from $75", items: ["Arrangements for reception", "Refreshed weekly"] },
  ],
  reviews: [
    ["Svetlana R.", "birthday order", "The courier arrived in 40 minutes and the bouquet was even more beautiful than in the photo. My friend cried with joy."],
    ["Alexander M.", "flower subscription", "My wife gets a fresh bouquet every Friday. The best gift I ever came up with."],
    ["Tatiana Z.", "for the office", "They refresh the reception arrangements every week. Clients constantly give compliments."],
  ],
  ctaTitle: "Make someone's day better. The bouquet arrives in an hour",
  contact: { phone: "+1 (555) 666-77-88", email: "order@flora.example", address: "9 Flower Street", hours: "Daily 8:00 AM–9:00 PM" },
});

const school = build({
  id: "school",
  title: "Online school",
  cat: "Business",
  desc: "A warm landing for online courses: tracks, formats, reviews.",
  name: "Skillup",
  mark: "🎓",
  kicker: "Enrollment for the new cohort is open",
  tag: "Learn a new profession in 6 months",
  lead: "Hands-on courses with mentors and job placement help. Installments with no extra cost.",
  cta: "Choose a course",
  theme: { bg: "#fffaf0", ink: "#221a0a", acc: "#ff7a1a", on: "#ffffff", soft: "#ffd98a", card: "#ffffff", line: "#f1e3c8" },
  font: { head: "'Nunito',system-ui,sans-serif", body: "'Nunito',system-ui,sans-serif", q: "Nunito:wght@400;600;700;800" },
  radius: 18,
  layout: "split",
  photos: ["1522202176988-66273c2fd55f", "1503676260728-1c00da094a0b", "1434030216411-0b793f4b4173", "1517694712202-14dd9538aa97", "1498050108023-c5249f4df085", "1531482615713-2afd69097998", "1523240795612-9a054b0db644", "1522202176988-66273c2fd55f"],
  badges: [["92%", "find jobs"], ["8,000+", "graduates"]],
  stats: [[8000, "+", "graduates"], [92, "%", "employed"], [40, "+", "mentors"], [6, "", "tracks"]],
  featuresTitle: "Learning tracks",
  featuresLead: "Choose a profession and we will help you go from zero to your first job.",
  features: [
    ["Web development", "HTML, CSS, JavaScript, React and working with APIs.", "6 months"],
    ["Data analytics", "SQL, Python and dashboards for business.", "5 months"],
    ["UX/UI design", "Figma, research and design systems.", "5 months"],
    ["Marketing", "Advertising, content and analytics.", "4 months"],
  ],
  aboutTitle: "We teach what you need at work",
  aboutText: "Every course is built around real projects. By graduation you have a ready portfolio, a résumé and experience working in a team.",
  points: ["A mentor reviews all assignments", "Live sessions and tutors in chat", "The career center helps with résumés and interviews", "12-month interest-free installments"],
  galleryTitle: "Our students",
  plansTitle: "Learning formats",
  plans: [
    { name: "Self-paced", price: "$249", items: ["Lesson recordings", "Student chat"] },
    { name: "With a mentor", price: "$624", items: ["Assignment review", "Weekly calls", "Career help"], hot: true },
    { name: "Intensive", price: "$999", items: ["Live classes", "Portfolio project", "Job placement help"] },
  ],
  reviews: [
    ["Daria K.", "from accounting to development", "In 7 months I changed my profession. My mentor went through every mistake I made, and the career center helped me get an offer."],
    ["Max L.", "UX/UI designer", "The course gave me not just theory but three portfolio projects. I started working a month after graduating."],
    ["Julia T.", "data analyst", "A very clear program. Chat support answers quickly, even at night."],
  ],
  ctaTitle: "Try a free intro lesson and choose your path",
  contact: { phone: "+1 (555) 777-88-99", email: "study@skillup.example", address: "Online", hours: "Support 9:00 AM–9:00 PM" },
});

const cafe = build({
  id: "cafe",
  title: "Coffee shop",
  cat: "Business",
  desc: "A cozy specialty coffee shop: menu, beans, visit info.",
  name: "Bean & Bloom",
  mark: "☕",
  kicker: "Specialty coffee · Roasted weekly",
  tag: "Coffee worth slowing down for",
  lead: "Single-origin beans roasted in small batches, fresh pastries every morning and a corner table with your name on it.",
  cta: "Visit us today",
  theme: { bg: "#fbf6ef", ink: "#2b1d14", acc: "#a8582b", on: "#ffffff", soft: "#e8c9a6", card: "#ffffff", line: "#eadcc9" },
  font: { head: "'Playfair Display',Georgia,serif", body: "'Inter',system-ui,sans-serif", q: "Playfair+Display:wght@600;700&family=Inter:wght@400;500;600" },
  radius: 14,
  layout: "split",
  photos: ["1495474472287-4d71bcdd2085", "1509042239860-f550ce710b93", "1442512595331-e89e73853f31", "1511920170033-f8396924c348", "1447933601403-0c6688de566e", "1501339847302-ac426a4a7cbb", "1554118811-1e0d58224f24", "1453614512568-c4024d13c247"],
  badges: [["4.9 ★", "from 2,300 guests"], ["Fresh", "roasted every week"]],
  stats: [[12, "", "origins on the shelf"], [30, "+", "drinks on the menu"], [9, "", "years of roasting"], [5000, "+", "cups a month"]],
  featuresTitle: "On the menu",
  featuresLead: "Espresso classics, slow brews and a short list of seasonal specials.",
  features: [
    ["Flat white", "Double espresso with silky microfoam.", "$4.20"],
    ["V60 pour-over", "A clean cup from the origin of the week.", "$5.00"],
    ["Cold brew", "Steeped for 18 hours, served over ice.", "$4.80"],
    ["Almond croissant", "Baked every morning in our kitchen.", "$3.90"],
  ],
  aboutTitle: "From the farm to your cup",
  aboutText: "We buy directly from growers, roast in small batches and train our baristas for months before they pour for you.",
  points: ["Direct-trade beans", "Oat, almond and soy milk", "Free Wi-Fi and power outlets", "Beans and brewing gear to take home"],
  galleryTitle: "A day at Bean & Bloom",
  plansTitle: "Beans and subscriptions",
  plans: [
    { name: "One bag", price: "$16", items: ["250 g of fresh beans", "Choose espresso or filter"] },
    { name: "Monthly", price: "$14", period: " / bag", items: ["A new origin every month", "Free shipping", "Skip any time"], hot: true },
    { name: "Office", price: "$65", period: " / month", items: ["1 kg of beans", "Grinder setup", "Monthly tasting"] },
  ],
  reviews: [
    ["Emma Collins", "regular since 2019", "The best flat white in town, and the staff remember my order. This is my second living room."],
    ["Noah Bennett", "works remotely", "Great Wi-Fi, quiet mornings and coffee that is never burnt. I bring clients here."],
    ["Sofia Alvarez", "bought a subscription", "The monthly beans are always a surprise, and every bag came with brewing notes."],
  ],
  ctaTitle: "Your table and a fresh cup are waiting",
  contact: { phone: "+1 (555) 301-22-10", email: "hello@beanbloom.example", address: "18 Maple Street", hours: "Daily 7:00 AM–7:00 PM" },
});

const travel = build({
  id: "travel",
  title: "Travel agency",
  cat: "Business",
  desc: "A bright travel agency: destinations, tour packages, bookings.",
  name: "Wanderly",
  mark: "✈️",
  kicker: "Tours in 60+ countries",
  tag: "Your next adventure starts here",
  lead: "Hand-built trips with flights, stays and local guides included. Tell us your dream and we will do the planning.",
  cta: "Plan my trip",
  theme: { bg: "#f2f9ff", ink: "#0d2238", acc: "#0b84f3", on: "#ffffff", soft: "#a5e3ff", card: "#ffffff", line: "#d6e8f6" },
  font: { head: "'Montserrat',system-ui,sans-serif", body: "'Inter',system-ui,sans-serif", q: "Montserrat:wght@700;800&family=Inter:wght@400;500;600" },
  radius: 18,
  layout: "full",
  photos: ["1507525428034-b723cf961d3e", "1476514525535-07fb3b4ae5f1", "1469854523086-cc02fe5d8800", "1488646953014-85cb44e25828", "1502602898657-3e91760cbb34", "1493976040374-85c8e12f0c0e", "1506744038136-46273834b3fb", "1530789253388-582c481c54b0"],
  badges: [["60+", "countries"], ["4.9 ★", "traveler rating"]],
  stats: [[60, "+", "countries covered"], [25000, "+", "happy travelers"], [14, "", "years of experience"], [24, "/7", "support on the trip"]],
  featuresTitle: "Popular destinations",
  featuresLead: "Beaches, mountains, cities and road trips, with every detail handled for you.",
  features: [
    ["Bali, Indonesia", "Temples, rice terraces and surf for 9 days.", "from $1,290"],
    ["Tokyo and Kyoto", "Neon nights, tea houses and bullet trains.", "from $2,150"],
    ["Paris weekend", "Museums, bakeries and the Seine at sunset.", "from $890"],
    ["Iceland road trip", "Waterfalls, glaciers and northern lights.", "from $1,790"],
  ],
  aboutTitle: "Travel without the planning stress",
  aboutText: "Your personal travel designer builds the route, books everything and stays on call while you are away.",
  points: ["Flights, hotels and transfers in one price", "Local guides in every destination", "Free changes up to 14 days before departure", "Travel insurance included"],
  galleryTitle: "Moments from our trips",
  plansTitle: "Trip packages",
  plans: [
    { name: "Weekend", price: "$690", items: ["3 nights", "Flights included", "City guide"] },
    { name: "Classic", price: "$1,490", items: ["7 nights", "Flights and hotels", "Two guided tours"], hot: true },
    { name: "Premium", price: "$3,200", items: ["10 nights", "Private transfers", "Personal concierge"] },
  ],
  reviews: [
    ["Olivia Hart", "Bali, 9 days", "Everything ran like clockwork. We just showed up and enjoyed the trip of a lifetime."],
    ["Liam Foster", "Iceland road trip", "The route was perfect, and the support team helped when we got a flat tire at midnight."],
    ["Ava Mitchell", "Paris with family", "Kid-friendly plans, great hotels and zero stress. We are booking Italy next."],
  ],
  ctaTitle: "Tell us where you dream of going",
  contact: { phone: "+1 (555) 410-77-30", email: "trips@wanderly.example", address: "5 Harbor Avenue", hours: "Mon–Sat 9:00 AM–7:00 PM" },
});

const photo = build({
  id: "photographer",
  title: "Photographer",
  cat: "Personal",
  desc: "A moody photography portfolio: series, sessions, booking.",
  name: "Mara Lane Photo",
  mark: "◉",
  kicker: "Portraits · Weddings · Travel",
  tag: "Moments you will want to keep forever",
  lead: "Natural light, honest emotion and a calm shoot where you can simply be yourself.",
  cta: "Book a session",
  theme: { bg: "#0e0e10", ink: "#f4f1ec", acc: "#e9d8b4", on: "#17130c", soft: "#4a3f2a", card: "#17171a", line: "#2a2a2f" },
  font: { head: "'Cormorant Garamond',Georgia,serif", body: "'Inter',system-ui,sans-serif", q: "Cormorant+Garamond:wght@600;700&family=Inter:wght@400;500;600", h1: "clamp(42px,7vw,84px)" },
  radius: 4,
  layout: "full",
  photos: ["1452587925148-ce544e77e70d", "1519741497674-611481863552", "1471341971476-ae15ff5dd4ea", "1500051638674-ff996a0ec29e", "1492684223066-81342ee5ff30", "1454391304352-2bf4678b25e7", "1470071459604-3b5ec3a7fe05", "1516035069371-29a1b244cc32"],
  badges: [["300+", "sessions shot"], ["48 h", "sneak peek"]],
  stats: [[300, "+", "sessions a year"], [12, "", "years behind the lens"], [80, "+", "weddings"], [48, " h", "first photos delivered"]],
  featuresTitle: "Sessions",
  featuresLead: "Choose a format, and I will take care of location, styling advice and retouching.",
  features: [
    ["Portrait", "A relaxed 90-minute shoot in the city or studio.", "from $220"],
    ["Wedding", "Full-day coverage from getting ready to the first dance.", "from $2,400"],
    ["Family", "Natural moments with kids, parents and pets.", "from $260"],
    ["Travel and brand", "Stories and content for creators and hotels.", "from $480"],
  ],
  aboutTitle: "Quiet, honest, natural",
  aboutText: "I direct only when needed and let real moments happen. You get a gallery that feels like you, not like a pose.",
  points: ["Online gallery for every session", "Retouching included", "Print and album options", "Sneak peek within 48 hours"],
  galleryTitle: "Selected series",
  plansTitle: "Packages",
  plans: [
    { name: "Mini", price: "$220", items: ["45 minutes", "15 retouched photos"] },
    { name: "Classic", price: "$420", items: ["90 minutes", "40 retouched photos", "Online gallery"], hot: true },
    { name: "Wedding day", price: "$2,400", items: ["8 hours", "400+ photos", "Printed album"] },
  ],
  reviews: [
    ["Hannah Reed", "wedding in June", "Mara caught moments we did not even notice. Every time we open the album, we cry a little."],
    ["Ethan Brooks", "portrait session", "I hate being photographed, and still had a great time. The results look like me on my best day."],
    ["Zoe Carter", "family session", "She made the kids laugh, and the photos are pure joy."],
  ],
  ctaTitle: "Let us make something beautiful together",
  contact: { phone: "+1 (555) 220-18-45", email: "mara@maralane.example", address: "Studio on 9 Gallery Row", hours: "Tue–Sun by appointment" },
});

const law = build({
  id: "law",
  title: "Law firm",
  cat: "Services",
  desc: "A confident law firm: practice areas, attorneys, consultation.",
  name: "Hale & Ward",
  mark: "⚖️",
  kicker: "Attorneys at law · Since 2004",
  tag: "Clear advice. Strong representation.",
  lead: "Business, family and property law handled by attorneys who explain every step and fight for your outcome.",
  cta: "Book a consultation",
  theme: { bg: "#f6f7f9", ink: "#101826", acc: "#1d3a6b", on: "#ffffff", soft: "#b9c8e6", card: "#ffffff", line: "#dde2ec" },
  font: { head: "'Playfair Display',Georgia,serif", body: "'Inter',system-ui,sans-serif", q: "Playfair+Display:wght@600;700&family=Inter:wght@400;500;600" },
  radius: 6,
  layout: "split",
  photos: ["1589829545856-d10d557cf95f", "1505664194779-8beaceb93744", "1450101499163-c8848c66ca85", "1521791055366-0d553872125f", "1573497019940-1c28c88b4f3e", "1560250097-0b93528c311a", "1507679799987-c73779587ccf", "1556761175-5973dc0f32e7"],
  badges: [["20+", "years in practice"], ["95%", "cases resolved in favor"]],
  stats: [[20, "+", "years of practice"], [2400, "+", "cases handled"], [95, "%", "successful outcomes"], [12, "", "attorneys"]],
  featuresTitle: "Practice areas",
  featuresLead: "Focused expertise in the areas where people and companies need it most.",
  features: [
    ["Business law", "Contracts, incorporation and disputes.", "from $250 / hour"],
    ["Family law", "Divorce, custody and agreements.", "from $200 / hour"],
    ["Real estate", "Purchase, sale and landlord disputes.", "from $1,200"],
    ["Employment", "Contracts, terminations and claims.", "from $180 / hour"],
  ],
  aboutTitle: "Law explained in plain language",
  aboutText: "You will always know the plan, the cost and the risks. We reply within one business day and keep you informed at every stage.",
  points: ["Free 20-minute first call", "Fixed fees for standard cases", "Confidential and secure client portal", "Court representation in all regions"],
  galleryTitle: "Our office and team",
  plansTitle: "Ways to work with us",
  plans: [
    { name: "Consultation", price: "$90", period: " / hour", items: ["Written summary", "Next-step plan"] },
    { name: "Fixed fee", price: "$1,200", items: ["Contract drafting", "One round of edits", "Filing support"], hot: true },
    { name: "Retainer", price: "$800", period: " / month", items: ["Unlimited calls", "Priority replies", "Document review"] },
  ],
  reviews: [
    ["Daniel Price", "small business owner", "They untangled a supplier dispute in three weeks and saved us a year in court."],
    ["Grace Turner", "family matter", "Calm, kind and incredibly well prepared. I always knew what was happening."],
    ["Marcus Lee", "property purchase", "Spotted a clause that would have cost me thousands. Worth every dollar."],
  ],
  ctaTitle: "Get a clear plan in your first call",
  contact: { phone: "+1 (555) 880-14-00", email: "office@halewar.example", address: "200 Court Street, Suite 12", hours: "Mon–Fri 8:30 AM–6:00 PM" },
});

const auto = build({
  id: "auto",
  title: "Auto service",
  cat: "Services",
  desc: "A bold car service: repairs, diagnostics, booking.",
  name: "Torque Garage",
  mark: "🔧",
  kicker: "Repair · Diagnostics · Tires",
  tag: "Fixed right the first time",
  lead: "Computer diagnostics, honest estimates and repairs with a 12-month warranty. Most jobs are done the same day.",
  cta: "Book a service",
  theme: { bg: "#101114", ink: "#f2f3f5", acc: "#ff5a1f", on: "#ffffff", soft: "#7a2a0b", card: "#191b20", line: "#2b2e36" },
  font: { head: "'Oswald',Impact,sans-serif", body: "'Inter',system-ui,sans-serif", q: "Oswald:wght@500;700&family=Inter:wght@400;500;600", upper: true },
  radius: 6,
  layout: "full",
  photos: ["1486262715619-67b85e0b08d3", "1503376780353-7e6692767b70", "1492144534655-ae79c964c9d7", "1530046339160-ce3e530c7d2f", "1558618666-fcd25c85cd64", "1486006920555-c77dcf18193c", "1619642751034-765dfdf7c58e", "1517524008697-84bbe3c3fd98"],
  badges: [["12 mo", "warranty"], ["Same day", "for most repairs"]],
  stats: [[15, "", "years in business"], [18000, "+", "cars repaired"], [12, " mo", "warranty on work"], [4.9 as number, "", "average rating"]],
  featuresTitle: "Services",
  featuresLead: "From routine maintenance to complex engine work, under one roof.",
  features: [
    ["Diagnostics", "Full computer scan with a written report.", "$40"],
    ["Oil and service", "Oil, filters and a 30-point inspection.", "from $85"],
    ["Brakes", "Pads, discs and fluid, tested on the road.", "from $140"],
    ["Tires and wheels", "Fitting, balancing and seasonal storage.", "from $60"],
  ],
  aboutTitle: "Honest mechanics, clear prices",
  aboutText: "We show you the problem, send photos before any extra work and never start without your approval.",
  points: ["Original and certified parts", "Waiting lounge with free coffee", "Courtesy car on longer repairs", "Online status for your car"],
  galleryTitle: "Inside the garage",
  plansTitle: "Service packages",
  plans: [
    { name: "Basic", price: "$85", items: ["Oil and filter", "Fluid top-up", "Visual check"] },
    { name: "Full service", price: "$260", items: ["Everything in Basic", "Brake inspection", "30-point report"], hot: true },
    { name: "Seasonal", price: "$120", items: ["Tire swap", "Balancing", "Storage for 6 months"] },
  ],
  reviews: [
    ["Ryan Cooper", "BMW 3 series", "They found a leak two other garages missed. Fair price and done in one day."],
    ["Natalie Cruz", "family SUV", "Photos of every step and no surprises on the bill. I will not go anywhere else."],
    ["Tom Barnes", "delivery van", "They keep my van on the road. Fast, reliable and always on time."],
  ],
  ctaTitle: "Book your slot. Most cars are ready the same day",
  contact: { phone: "+1 (555) 760-33-90", email: "service@torque.example", address: "44 Industrial Road", hours: "Mon–Sat 8:00 AM–7:00 PM" },
});

const hotel = build({
  id: "hotel",
  title: "Boutique hotel",
  cat: "Business",
  desc: "An elegant boutique hotel: rooms, amenities, direct booking.",
  name: "Azure House",
  mark: "🏨",
  kicker: "Boutique hotel · Seaside",
  tag: "A quiet place by the sea",
  lead: "Twenty-four rooms with ocean views, a rooftop pool and breakfast on the terrace. Book direct for the best rate.",
  cta: "Check availability",
  theme: { bg: "#faf8f4", ink: "#1b2a2f", acc: "#1f7a8c", on: "#ffffff", soft: "#cfe8ec", card: "#ffffff", line: "#e6e1d6" },
  font: { head: "'Cormorant Garamond',Georgia,serif", body: "'Nunito',system-ui,sans-serif", q: "Cormorant+Garamond:wght@600;700&family=Nunito:wght@400;600;700", h1: "clamp(42px,6.8vw,80px)" },
  radius: 10,
  layout: "full",
  photos: ["1566073771259-6a8506099945", "1542314831-068cd1dbfeeb", "1551882547-ff40c63fe5fa", "1520250497591-112f2f40a3f4", "1582719478250-c89cae4dc85b", "1564501049412-61c2a3083791", "1445019980597-93fa8acb246c", "1571896349842-33c89424de2d"],
  badges: [["9.4", "guest rating"], ["24", "rooms and suites"]],
  stats: [[24, "", "rooms and suites"], [9.4 as number, "", "guest rating"], [300, "m", "from the beach"], [15, "", "years of hospitality"]],
  featuresTitle: "Rooms and suites",
  featuresLead: "Every room has a balcony, a rain shower and linen that guests tend to ask about.",
  features: [
    ["Classic room", "Garden view, king bed and a work desk.", "from $140"],
    ["Ocean room", "Private balcony facing the sea.", "from $210"],
    ["Family suite", "Two bedrooms and a living area.", "from $320"],
    ["Rooftop suite", "Terrace with a plunge pool and bar.", "from $480"],
  ],
  aboutTitle: "Slow mornings, salty air",
  aboutText: "A small team that remembers your name, a kitchen that cooks with local produce and a rooftop that is perfect at sunset.",
  points: ["Breakfast on the terrace", "Rooftop pool and sauna", "Airport transfer on request", "Pet-friendly rooms"],
  galleryTitle: "Life at Azure House",
  plansTitle: "Stay packages",
  plans: [
    { name: "Room only", price: "$140", period: " / night", items: ["Free Wi-Fi", "Late check-out on request"] },
    { name: "Bed and breakfast", price: "$175", period: " / night", items: ["Terrace breakfast", "Welcome drink", "Pool access"], hot: true },
    { name: "Romantic", price: "$620", period: " / 2 nights", items: ["Ocean room", "Dinner for two", "Spa credit"] },
  ],
  reviews: [
    ["Charlotte Evans", "anniversary trip", "The view from our balcony and the staff attention made it a perfect weekend."],
    ["James Walker", "family holiday", "The kids loved the pool, and we loved the breakfast. We are already planning next summer."],
    ["Isabella Moore", "solo traveler", "Peaceful, safe and beautiful. The best sleep I have had in years."],
  ],
  ctaTitle: "Book direct and get a free welcome drink",
  contact: { phone: "+1 (555) 901-45-67", email: "stay@azurehouse.example", address: "1 Shoreline Drive", hours: "Front desk 24/7" },
});

const yoga = build({
  id: "yoga",
  title: "Yoga studio",
  cat: "Services",
  desc: "A calm yoga studio: classes, schedule, memberships.",
  name: "Still Point",
  mark: "🧘",
  kicker: "Yoga · Pilates · Meditation",
  tag: "Find your balance, one breath at a time",
  lead: "Small classes, experienced teachers and a quiet space in the middle of the city. Your first class is free.",
  cta: "Try a free class",
  theme: { bg: "#f7f5f0", ink: "#26302b", acc: "#6b8f71", on: "#ffffff", soft: "#d6e5d5", card: "#ffffff", line: "#e3e1d7" },
  font: { head: "'Cormorant Garamond',Georgia,serif", body: "'Nunito',system-ui,sans-serif", q: "Cormorant+Garamond:wght@600;700&family=Nunito:wght@400;600;700", h1: "clamp(40px,6.4vw,76px)" },
  radius: 24,
  layout: "split",
  photos: ["1506126613408-eca07ce68773", "1575052814086-f385e2e2ad1b", "1518611012118-696072aa579a", "1510894347713-fc3ed6fdf539", "1545205597-3d9d02c29597", "1599901860904-17e6ed7083a0", "1593164842264-854604db2260", "1544367567-0f2fcb009e0b"],
  badges: [["Max 12", "students per class"], ["4.9 ★", "from 900 reviews"]],
  stats: [[40, "+", "classes a week"], [12, "", "students per class"], [9, "", "certified teachers"], [5000, "+", "students joined"]],
  featuresTitle: "Classes",
  featuresLead: "From gentle flows to strong practice, there is a class for every day.",
  features: [
    ["Vinyasa flow", "A dynamic class linking breath and movement.", "60 min"],
    ["Yin and restore", "Long holds and deep relaxation.", "75 min"],
    ["Reformer Pilates", "Core strength and posture on a reformer.", "50 min"],
    ["Guided meditation", "Calm the mind in a quiet group.", "30 min"],
  ],
  aboutTitle: "A space to slow down",
  aboutText: "Warm light, natural materials and teachers who adapt every pose to your body. No pressure, just practice.",
  points: ["Mats, blocks and towels provided", "Beginner-friendly classes daily", "Showers and tea lounge", "Online classes for rainy days"],
  galleryTitle: "Inside the studio",
  plansTitle: "Memberships",
  plans: [
    { name: "Drop-in", price: "$22", period: " / class", items: ["Any class", "Mat included"] },
    { name: "Unlimited", price: "$119", period: " / month", items: ["All classes", "Guest pass monthly", "Online library"], hot: true },
    { name: "10-class pack", price: "$180", items: ["Valid for 4 months", "Share with a friend"] },
  ],
  reviews: [
    ["Megan Rowe", "member for 2 years", "The only place where I truly switch off. The teachers are wonderful and so are the people."],
    ["Chris Dunn", "started as a beginner", "I was stiff as a board. Six months later I touch my toes and sleep better."],
    ["Priya Shah", "Pilates classes", "Small groups mean real attention. My back pain is gone."],
  ],
  ctaTitle: "Your first class is on us. Come as you are",
  contact: { phone: "+1 (555) 330-60-12", email: "hello@stillpoint.example", address: "12 Willow Lane", hours: "Daily 6:30 AM–9:00 PM" },
});

const pets = build({
  id: "pets",
  title: "Pet care",
  cat: "Services",
  desc: "A friendly pet care site: grooming, vet visits, daycare.",
  name: "Happy Paws",
  mark: "🐾",
  kicker: "Grooming · Daycare · Vet care",
  tag: "Because they are family too",
  lead: "Loving care for dogs and cats: grooming, daycare, boarding and a vet on site. Your pet will wag their way in.",
  cta: "Book a visit",
  theme: { bg: "#fff9f1", ink: "#2d2217", acc: "#f08a24", on: "#ffffff", soft: "#ffe0b5", card: "#ffffff", line: "#f2e3cf" },
  font: { head: "'Nunito',system-ui,sans-serif", body: "'Nunito',system-ui,sans-serif", q: "Nunito:wght@400;600;700;800" },
  radius: 22,
  layout: "split",
  photos: ["1587300003388-59208cc962cb", "1514888286974-6c03e2ca1dba", "1548199973-03cce0bbc87b", "1601758228041-f3b2795255f1", "1543466835-00a7907e9de1", "1450778869180-41d0601e046e", "1537151625747-768eb6cf92b2", "1425082661705-1834bfd09dca"],
  badges: [["4.9 ★", "pet parents love us"], ["Vet", "on site"]],
  stats: [[8000, "+", "pets cared for"], [10, "", "years of care"], [14, "", "groomers and vets"], [24, "/7", "emergency line"]],
  featuresTitle: "Our services",
  featuresLead: "Everything your pet needs, from a fresh haircut to a health check-up.",
  features: [
    ["Grooming", "Bath, trim and a fluffy finish.", "from $45"],
    ["Daycare", "Supervised play and naps while you work.", "$32 / day"],
    ["Boarding", "Cozy rooms and daily photo updates.", "from $40 / night"],
    ["Vet check-up", "Vaccines, tests and friendly advice.", "from $55"],
  ],
  aboutTitle: "Care with patience and treats",
  aboutText: "Every pet gets gentle handling, a calm space and a team that truly loves animals. You get updates and photos all day.",
  points: ["Certified groomers and vets", "Small play groups by size", "Daily photo updates", "Free pickup and drop-off"],
  galleryTitle: "Our happy guests",
  plansTitle: "Care plans",
  plans: [
    { name: "Fresh start", price: "$45", items: ["Bath and dry", "Nail trim", "Ear cleaning"] },
    { name: "Daycare pack", price: "$280", period: " / 10 days", items: ["Supervised play", "Photo updates", "Free pickup"], hot: true },
    { name: "Wellness", price: "$95", period: " / visit", items: ["Vet exam", "Vaccines", "Care plan"] },
  ],
  reviews: [
    ["Jessica Palmer", "Labrador mom", "Buddy comes back happy and tired every time. I trust them completely."],
    ["Andrew Stone", "two cats", "Boarding was stress-free. The photos made our trip so much easier."],
    ["Laura Kim", "puppy owner", "The groomers were so patient with our nervous puppy. She looks adorable."],
  ],
  ctaTitle: "Give your pet a day to remember",
  contact: { phone: "+1 (555) 505-12-34", email: "woof@happypaws.example", address: "27 Garden Road", hours: "Mon–Sun 8:00 AM–8:00 PM" },
});

const pricingDoc = (o: { id: string; title: string; desc: string; theme: Theme; body: string; css?: string; script?: string }): Site => {
  const t = o.theme;
  const head = "'Manrope',system-ui,sans-serif";
  const css = `:root{--bg:${t.bg};--ink:${t.ink};--acc:${t.acc};--on:${t.on};--soft:${t.soft};--card:${t.card};--line:${t.line};--mute:color-mix(in srgb,var(--ink) 62%,transparent);--r:16px}
*{box-sizing:border-box;margin:0}body{font-family:${head};background:var(--bg);color:var(--ink);padding:72px 24px 90px;line-height:1.6;position:relative;overflow-x:hidden;-webkit-font-smoothing:antialiased}
body:before,body:after{content:"";position:fixed;width:520px;height:520px;border-radius:50%;filter:blur(110px);opacity:.25;z-index:-1;animation:bl 14s ease-in-out infinite}
body:before{background:var(--acc);left:-140px;top:-140px}body:after{background:var(--soft);right:-160px;bottom:-160px;animation-delay:-7s}@keyframes bl{50%{transform:translate(40px,30px) scale(1.12)}}
.w{max-width:1040px;margin:0 auto}h1,h2,h3{letter-spacing:-.02em;line-height:1.1}h1{text-align:center;font-size:clamp(30px,5.4vw,54px);font-weight:800}
.sub{text-align:center;color:var(--mute);margin:14px 0 44px;font-size:17px}.badge{display:block;width:max-content;margin:0 auto 18px;padding:6px 14px;border-radius:999px;border:1px solid var(--line);background:var(--card);font-size:13px;color:var(--mute)}
.btn{display:block;text-align:center;background:var(--acc);color:var(--on);padding:13px;border-radius:12px;font-weight:700;text-decoration:none;border:0;cursor:pointer;font:700 15px ${head};transition:transform .2s,filter .2s,box-shadow .2s;box-shadow:0 14px 34px -14px var(--acc)}
.btn:hover{transform:translateY(-2px);filter:brightness(1.08)}.btn.o{background:transparent;color:inherit;border:1px solid var(--line);box-shadow:none}
${planCss(head, head)}
.rv{opacity:0;transform:translateY(22px);transition:opacity .8s,transform .8s cubic-bezier(.2,.7,.2,1)}.rv.in{opacity:1;transform:none}${o.css ?? ""}`;
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${o.title}</title>${fontLink("Manrope:wght@400;500;700;800")}<style>${css}</style></head><body>${o.body}<script>${SCRIPT}${o.script ?? ""}</script></body></html>`;
  return { id: o.id, title: o.title, cat: "Pricing", desc: o.desc, colors: [t.acc, t.soft], html };
};

const cols: Plan[] = [
  { name: "Starter", price: "$9", period: " / mo", items: ["1 project", "5 GB storage", "Email support"] },
  { name: "Pro", price: "$29", period: " / mo", items: ["10 projects", "100 GB storage", "Priority support", "Analytics"], hot: true },
  { name: "Business", price: "$79", period: " / mo", items: ["Unlimited projects", "1 TB storage", "SSO and roles", "Dedicated manager"] },
];

const pricingCols = pricingDoc({
  id: "pricing-cols",
  title: "Pricing: 3 columns",
  desc: "Three plans with a highlighted middle one and a soft glow.",
  theme: { bg: "#0d0e1f", ink: "#eef0ff", acc: "#6366f1", on: "#ffffff", soft: "#22d3ee", card: "#151733", line: "#2b2d52" },
  body: `<div class="w"><span class="badge rv">No hidden fees</span><h1 class="rv">Simple, honest pricing</h1><p class="sub rv">Change or cancel your plan at any time</p><div class="plans">${plansHtml(cols)}</div></div>`,
});

const pricingToggle = pricingDoc({
  id: "pricing-toggle",
  title: "Pricing: monthly / yearly",
  desc: "A billing switch with the yearly savings calculated.",
  theme: { bg: "#f4fbfa", ink: "#0b2b28", acc: "#14b8a6", on: "#ffffff", soft: "#99f6e4", card: "#ffffff", line: "#d3ece9" },
  css: `.tg{display:flex;justify-content:center;gap:6px;background:#e0f3f0;width:max-content;margin:0 auto 40px;padding:5px;border-radius:999px;position:relative}.tg button{border:0;background:none;padding:9px 22px;border-radius:999px;font:700 14px ${"'Manrope',sans-serif"};cursor:pointer;color:#0b2b28;transition:.25s;position:relative}.tg button.on{background:#14b8a6;color:#fff;box-shadow:0 10px 24px -10px #14b8a6}.tg em{font-style:normal;font-size:11px;margin-left:6px;opacity:.85}`,
  body: `<div class="w"><span class="badge rv">Save 2 months when you pay yearly</span><h1 class="rv">Choose your plan</h1><p class="sub rv">Start free, scale as you grow</p>
<div class="tg rv"><button class="on" data-m="m">Monthly</button><button data-m="y">Yearly<em>−17%</em></button></div>
<div class="plans">${[
    ["Basic", 12, ["1 user", "Core features", "Email support"], false],
    ["Team", 32, ["Up to 10 users", "All features", "Integrations"], true],
    ["Scale", 89, ["Unlimited", "Dedicated support", "SLA 99.9%"], false],
  ]
    .map(
      ([n, p, items, hot]) =>
        `<div class="plan rv${hot ? " hot" : ""}"><h3>${n}</h3><div class="price"><span class="pv" data-p="${p}">$${p}</span><small class="pp"> / mo</small></div><ul>${(items as string[]).map((i) => `<li>${i}</li>`).join("")}</ul><a class="btn${hot ? "" : " o"}" href="#">Choose</a></div>`,
    )
    .join("")}</div></div>`,
  script: `document.querySelectorAll('.tg button').forEach(function(b){b.onclick=function(){document.querySelectorAll('.tg button').forEach(function(x){x.classList.toggle('on',x===b)});var y=b.dataset.m==='y';document.querySelectorAll('.pv').forEach(function(e){e.textContent='$'+(y?Math.round(e.dataset.p*10):e.dataset.p)});document.querySelectorAll('.pp').forEach(function(e){e.textContent=y?' / year':' / mo'})}})`,
});

const rows: [string, boolean, boolean, boolean][] = [
  ["Projects", true, true, true],
  ["Team collaboration", false, true, true],
  ["Data export", true, true, true],
  ["API access", false, true, true],
  ["SSO", false, false, true],
  ["Priority support", false, false, true],
];

const pricingTable = pricingDoc({
  id: "pricing-table",
  title: "Pricing: comparison",
  desc: "A plan comparison table with Pro emphasized.",
  theme: { bg: "#fffaf0", ink: "#2a1d05", acc: "#f59e0b", on: "#2a1d05", soft: "#fde68a", card: "#ffffff", line: "#f3e3bf" },
  css: `table{width:100%;border-collapse:separate;border-spacing:0;background:var(--card);border:1px solid var(--line);border-radius:22px;overflow:hidden;box-shadow:0 40px 80px -50px #f59e0b}th,td{padding:18px 20px;text-align:center;border-bottom:1px solid #f7ecd2}th:first-child,td:first-child{text-align:left;font-weight:600}thead th{background:#fff4d6;font-size:19px;font-weight:800}thead th.p{background:#f59e0b;color:#2a1d05}tbody tr{transition:background .2s}tbody tr:hover{background:#fffaf0}.y{color:#d97706;font-weight:800;font-size:18px}.n{opacity:.3}td.b{font-weight:800;font-size:24px}tr:last-child td{border-bottom:0}`,
  body: `<div class="w"><span class="badge rv">Compare and choose</span><h1 class="rv">What each plan includes</h1><p class="sub rv">No fine print, no hidden limits</p><table class="rv"><thead><tr><th></th><th>Free</th><th class="p">Pro</th><th>Business</th></tr></thead><tbody><tr><td>Price</td><td class="b">$0</td><td class="b">$15</td><td class="b">$49</td></tr>${rows
    .map(([n, a, b, c]) => `<tr><td>${n}</td>${[a, b, c].map((v) => `<td class="${v ? "y" : "n"}">${v ? "✓" : "—"}</td>`).join("")}</tr>`)
    .join("")}<tr><td></td><td><a class="btn o" href="#">Get started</a></td><td><a class="btn" href="#">Choose</a></td><td><a class="btn o" href="#">Contact us</a></td></tr></tbody></table></div>`,
});

export const TEMPLATES: Site[] = [dental, restaurant, saas, barber, gym, portfolio, realty, flowers, school, cafe, travel, photo, law, auto, hotel, yoga, pets, pricingCols, pricingToggle, pricingTable];

export const TEMPLATE_CATS = ["All", "Services", "Business", "Pricing", "Personal"] as const;
