// Estilos da interface (injetados no <head>).
import { PHOTO } from './photos.js';
import { installFonts } from './fonts.js';
const CSS = `
:root { --lime: #3ee06b; --lime2: #1fb24b; --cyan: #38bdf8; --gold: #ffc61a; --red: #ff3b4f; --panel: rgba(14, 42, 120, 0.92); --panel2: #1a4bb8; --line: rgba(255, 255, 255, 0.22); --text: #ffffff; --muted: #c4d6ff;
  --font: 'Barlow Condensed', 'Roboto Condensed', 'Arial Narrow', sans-serif; --body: 'Barlow', 'Roboto', sans-serif; --st: env(safe-area-inset-top, 0px); --sb: env(safe-area-inset-bottom, 0px); }
#ui { position: fixed; inset: 0; z-index: 10; pointer-events: none; font-family: var(--font); font-weight: 600; color: var(--text); -webkit-font-smoothing: antialiased; }
#ui * { box-sizing: border-box; }
#ui .layer { position: absolute; inset: 0; pointer-events: none; }
#ui .screen { position: absolute; inset: 0; display: flex; flex-direction: column; pointer-events: auto; padding: calc(10px + var(--st)) 14px calc(12px + var(--sb)); animation: fadeIn .2s ease; }
#ui .screen.passthrough { pointer-events: none; }
.fitpanel { min-height: 0; overflow: hidden; } .fitpanel > :not(.scroll) { flex-shrink: 0; }
#ui .screen.passthrough * { pointer-events: none !important; }
#ui .screen.passthrough .iconbtn, #ui .screen.passthrough .iconbtn * { pointer-events: auto !important; }
#ui .screen.passthrough .celeb, #ui .screen.passthrough .celeb * { pointer-events: auto !important; }
#ui .scrim { background: linear-gradient(180deg, rgba(8,30,100,0.55) 0%, rgba(8,30,100,0) 22%, rgba(8,30,100,0) 50%, rgba(6,24,90,0.85) 100%); }
#ui .dark { background: linear-gradient(180deg, rgba(16,60,190,.78), rgba(10,36,130,.93) 55%, #071d6b), url(${PHOTO.bg}) center / cover no-repeat, #0b2a8a; }
@keyframes fadeIn { from { opacity: 0; } to { opacity: 1; } }
@keyframes pop { 0% { transform: scale(.85); opacity: 0; } 100% { transform: scale(1); opacity: 1; } }
@keyframes slideUp { from { transform: translateY(16px); opacity: 0; } to { transform: none; opacity: 1; } }
@keyframes pulse { 0%,100% { transform: scale(1); } 50% { transform: scale(1.05); } }
@keyframes shine { 0% { opacity: 1; } 100% { opacity: 1; } }
.h1 { font-weight: 800; text-transform: uppercase; letter-spacing: .02em; line-height: .95; }
.title-xl { font-size: 46px; } .title-l { font-size: 30px; } .title-m { font-size: 22px; } .title-s { font-size: 17px; }
.muted { color: var(--muted); font-family: var(--body); font-weight: 500; }
.row { display: flex; align-items: center; gap: 8px; } .col { display: flex; flex-direction: column; gap: 8px; } .grow { flex: 1; } .center { justify-content: center; align-items: center; text-align: center; }
.btn { pointer-events: auto; border: 0; outline: 0; cursor: pointer; font-family: var(--font); font-weight: 700; text-transform: uppercase; letter-spacing: .06em; color: #0b2a6b;
  background: linear-gradient(180deg, #ffe45c 0%, #ffc61a 55%, #ffa400 100%); border-radius: 12px; padding: 14px 18px; font-size: 20px; box-shadow: 0 4px 0 #c46d00, 0 6px 14px rgba(0,0,0,.3); transition: transform .08s; display: flex; align-items: center; justify-content: center; gap: 8px; }
.btn:active { transform: translateY(3px); box-shadow: 0 1px 0 #c46d00; }
.btn.big { font-size: 26px; padding: 17px 20px; }
.btn.sec { color: #fff; background: linear-gradient(180deg, #4d8bff 0%, #2563eb 100%); box-shadow: 0 4px 0 #173f9e, 0 6px 14px rgba(0,0,0,.3); }
.btn.sec:active { box-shadow: 0 1px 0 #173f9e; }
.btn.gold { background: linear-gradient(180deg, #6df58f 0%, #22c55e 100%); color: #06341a; box-shadow: 0 4px 0 #15803d, 0 6px 14px rgba(0,0,0,.3); }
.btn.gold:active { box-shadow: 0 1px 0 #15803d; }
.btn.red { color: #fff; background: linear-gradient(180deg, #ff6b7a, #e11d48); box-shadow: 0 4px 0 #9f1239; }
.btn.small { font-size: 16px; padding: 10px 12px; }
.btn:disabled { opacity: .45; }
.iconbtn { pointer-events: auto; width: 44px; height: 44px; border-radius: 12px; background: linear-gradient(180deg, #3b7bff, #1d4ed8); box-shadow: 0 3px 0 #173f9e; display: flex; align-items: center; justify-content: center; cursor: pointer; }
.iconbtn svg { width: 24px; height: 24px; }
.panel { background: linear-gradient(180deg, rgba(30,80,210,.95), rgba(14,42,130,.96)); border-radius: 16px; padding: 14px; box-shadow: inset 0 0 0 2px rgba(255,255,255,.18), 0 8px 24px rgba(0,0,0,.3); }
.pill { display: inline-flex; align-items: center; gap: 6px; background: rgba(8,30,100,.8); border-radius: 999px; padding: 5px 10px 5px 6px; font-weight: 700; font-size: 18px; box-shadow: inset 0 0 0 1px var(--line); }
.pill svg { width: 22px; height: 22px; }
.topbar { display: flex; align-items: center; gap: 10px; }
.topbar .h1, .topbar .muted { text-shadow: 0 1px 3px rgba(0,0,0,.8); }
.lvl { position: relative; width: 50px; height: 50px; flex: none; }
.lvl svg { position: absolute; inset: 0; }
.lvl b { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; font-size: 22px; font-weight: 800; }
.xpbar { height: 8px; border-radius: 4px; background: rgba(255,255,255,.16); overflow: hidden; }
.xpbar > i { display: block; height: 100%; background: var(--lime); transition: width .8s ease; }
.tabs { display: flex; gap: 0; overflow-x: auto; scrollbar-width: none; box-shadow: inset 0 -1px 0 var(--line); }
.tabs::-webkit-scrollbar { display: none; }
.tab { flex: none; padding: 10px 13px 9px; background: transparent; border-bottom: 3px solid transparent; font-weight: 700; text-transform: uppercase; letter-spacing: .05em; font-size: 16px; color: var(--muted); cursor: pointer; pointer-events: auto; }
.tab.on { color: #fff; border-bottom-color: var(--gold); }
.grid { display: grid; gap: 8px; }
.card { position: relative; background: linear-gradient(180deg, #2f6bff, #1a44b0); border-radius: 12px; padding: 6px; display: flex; flex-direction: column; align-items: center; gap: 4px; cursor: pointer; pointer-events: auto; box-shadow: inset 0 0 0 1px rgba(255,255,255,.07); }
.card:active { transform: scale(.98); }
.card.sel { box-shadow: inset 0 0 0 3px var(--gold), 0 0 14px rgba(255,198,26,.5); }
.card img.thumb { width: 100%; aspect-ratio: 1; object-fit: cover; border-radius: 4px; background: radial-gradient(circle at 50% 35%, #7fb2ff, #1e4fc4); }
.card .nm { font-weight: 700; font-size: 14px; text-align: center; line-height: 1.05; min-height: 28px; display: flex; align-items: center; }
.price { display: flex; align-items: center; gap: 4px; font-weight: 700; font-size: 16px; color: var(--gold); }
.price svg { width: 18px; height: 18px; }
.tag { font-size: 13px; font-weight: 700; text-transform: uppercase; letter-spacing: .05em; padding: 3px 7px; border-radius: 3px; background: var(--lime); color: #08130c; }
.tag.gray { background: rgba(255,255,255,.14); color: var(--text); }
.lock { position: absolute; inset: 0; border-radius: 6px; background: rgba(8,10,12,.68); display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 4px; font-weight: 700; font-size: 14px; }
.lock svg { width: 24px; height: 24px; }
.scroll { overflow-y: auto; -webkit-overflow-scrolling: touch; pointer-events: auto; }
.crest { width: 56px; height: 56px; object-fit: contain; }
.modal { position: absolute; inset: 0; background: rgba(0,0,0,.66); display: flex; align-items: center; justify-content: center; padding: 22px; pointer-events: auto; animation: fadeIn .15s; z-index: 30; }
.modal .panel { width: 100%; max-width: 420px; animation: pop .22s ease; }
.pop { position: absolute; left: 50%; top: 34%; transform: translateX(-50%); font-size: 34px; color: #38e1ff; text-shadow: 0 3px 0 #0b2a6b, 0 0 14px rgba(56,225,255,.6); animation: popIn 1.1s ease-out forwards; pointer-events: none; white-space: nowrap; }
@keyframes popIn { 0% { transform: translate(-50%, 10px) scale(.6); opacity: 0; } 15% { transform: translate(-50%, 0) scale(1.15); opacity: 1; } 70% { opacity: 1; } 100% { transform: translate(-50%, -30px) scale(1); opacity: 0; } }
.toast { position: absolute; left: 50%; top: calc(80px + var(--st)); transform: translateX(-50%); background: #1d4ed8; box-shadow: inset 0 0 0 1px var(--line), 0 6px 20px rgba(0,0,0,.4); padding: 10px 16px; border-radius: 6px; font-weight: 700; z-index: 40; animation: slideUp .2s; white-space: nowrap; }
.stars { display: flex; gap: 4px; justify-content: center; }
.stars svg { width: 22px; height: 22px; }
.stars.big svg { width: 50px; height: 50px; }
.star-anim { animation: pop .3s ease both; }
/* HUD */
.hud-top { display: flex; align-items: flex-start; gap: 8px; }
.dots { display: flex; gap: 4px; flex-wrap: wrap; max-width: 150px; }
.dot { width: 16px; height: 16px; border-radius: 50%; background: rgba(0,0,0,.35); border: 2px solid rgba(255,255,255,.55); }
.dot.g { background: var(--lime); border-color: var(--lime); } .dot.m { background: var(--red); border-color: var(--red); } .dot.cur { border-color: #fff; background: rgba(255,255,255,.3); }
.score { text-align: center; }
.score .pts { font-size: 34px; font-weight: 800; text-shadow: 0 1px 4px rgba(0,0,0,.7); }
.scoreboard { display: flex; align-items: center; gap: 8px; background: rgba(10,12,15,.85); border-radius: 4px; padding: 3px 10px; font-weight: 800; font-size: 22px; }
.scoreboard img { width: 28px; height: 28px; }
.banner { position: absolute; left: 0; right: 0; top: 30%; display: flex; flex-direction: column; align-items: center; gap: 6px; pointer-events: none; }
.banner .big { font-size: 84px; font-weight: 800; text-transform: uppercase; letter-spacing: .02em; color: #fff; line-height: .9; text-shadow: 0 4px 0 #0b2a6b, 0 0 24px rgba(255,198,26,.8); -webkit-text-stroke: 2px #0b2a6b; color: #ffe45c; animation: pop .3s ease; padding: 2px 18px 0; }
.banner .big.bad { color: #fff; text-shadow: 0 4px 0 #7f1d1d, 0 0 20px rgba(255,59,79,.8); -webkit-text-stroke: 2px #7f1d1d; font-size: 60px; }
.banner .bonus { font-size: 19px; font-weight: 700; text-transform: uppercase; letter-spacing: .04em; background: linear-gradient(90deg, #1d4ed8, #7c3aed); padding: 4px 14px; border-radius: 999px; animation: slideUp .25s ease both; }
.banner .total { font-size: 34px; font-weight: 800; color: var(--gold); text-shadow: 0 1px 6px rgba(0,0,0,.7); animation: pop .3s ease both; }
.intro { position: absolute; left: 0; right: 0; top: 18%; text-align: center; pointer-events: none; }
.intro .k { display: inline-block; font-size: 28px; font-weight: 800; text-transform: uppercase; letter-spacing: .04em; background: rgba(10,12,15,.85); padding: 6px 16px 4px; border-radius: 3px; border-left: 5px solid var(--lime); animation: slideUp .25s ease; }
.intro .n { margin-top: 6px; font-size: 16px; font-family: var(--body); font-weight: 600; color: #fff; text-shadow: 0 1px 4px #000; }
.hint { position: absolute; left: 16px; right: 16px; bottom: calc(26px + var(--sb)); text-align: center; font-size: 18px; font-weight: 700; text-transform: uppercase; letter-spacing: .04em; text-shadow: 0 1px 4px rgba(0,0,0,.9); pointer-events: none; }
.hint .hand { display: block; margin: 0 auto 6px; width: 42px; height: 42px; animation: pulse 1.4s infinite; }
.timer { font-size: 26px; font-weight: 800; background: rgba(10,12,15,.85); border-radius: 3px; padding: 2px 10px; }
.timer.low { color: var(--red); }
.celeb { position: absolute; left: 10px; right: 10px; bottom: calc(14px + var(--sb)); background: rgba(8,16,40,.86); border-radius: 14px; padding: 10px 10px 8px; animation: slideUp .25s ease both; }
.celeb .ct { text-align: center; font-weight: 800; font-size: 16px; letter-spacing: .06em; margin-bottom: 8px; color: #ffe45c; }
.celeb .cg { display: grid; grid-template-columns: repeat(4, 1fr); gap: 6px; }
.celeb .cb { display: flex; flex-direction: column; align-items: center; gap: 2px; padding: 6px 2px 5px; border-radius: 10px; background: linear-gradient(180deg, #1d4ed8, #1e3a8a); font-weight: 800; font-size: 13px; text-transform: uppercase; letter-spacing: .02em; cursor: pointer; }
.celeb .cb svg { width: 34px; height: 34px; }
.celeb .cg.two { grid-template-columns: 1fr 1fr; }
.celeb .cb.big { font-size: 17px; padding: 10px 4px 8px; }
.celeb .cb.big svg { width: 54px; height: 54px; }
.celeb .cb.fav { background: linear-gradient(180deg, #16a34a, #166534); box-shadow: 0 0 0 2px #ffe45c inset; }
.celeb .cb:active { transform: scale(.94); }
.celeb .ctrack { height: 4px; border-radius: 2px; background: rgba(255,255,255,.15); margin-top: 8px; overflow: hidden; }
.celeb .cbar { display: block; height: 100%; background: #ffe45c; animation: cbar linear forwards; }
@keyframes cbar { from { width: 100%; } to { width: 0%; } }
.logo { text-align: center; color: #fff; text-shadow: 0 2px 18px rgba(0,0,0,.55); }
.logo .art { display: block; width: min(56vw, 250px); aspect-ratio: 1; margin: 0 auto 10px; border-radius: 22%; box-shadow: 0 0 0 4px #fff, 0 10px 30px rgba(0,0,0,.45); }
.logo .a { font-size: 30px; font-weight: 700; letter-spacing: .32em; line-height: 1; padding-left: .32em; }
.logo .b { font-size: 84px; font-weight: 800; line-height: .82; letter-spacing: .01em; color: #ffe45c; -webkit-text-stroke: 3px #0b2a6b; text-shadow: 0 6px 0 #0b2a6b; }
.logo.fx .artwrap { position: relative; width: min(56vw, 250px); aspect-ratio: 1; margin: 0 auto 12px; animation: logoIn .7s cubic-bezier(.2,1.6,.4,1) both, logoFloat 3.2s ease-in-out .8s infinite; }
.logo.fx .art { position: relative; width: 100%; height: 100%; margin: 0; z-index: 1; box-shadow: 0 0 0 4px #fff, 0 0 0 8px #ffc61a, 0 0 34px rgba(255,198,26,.65), 0 14px 30px rgba(0,0,0,.45); }
.logo.fx .rays { position: absolute; left: -45%; top: -45%; width: 190%; height: 190%; z-index: 0; border-radius: 50%;
  background: repeating-conic-gradient(from 0deg, rgba(255,228,92,.42) 0deg 9deg, rgba(255,228,92,0) 9deg 22deg);
  -webkit-mask: radial-gradient(circle, #000 30%, transparent 68%); mask: radial-gradient(circle, #000 30%, transparent 68%); animation: logoSpin 14s linear infinite; }
.logo.fx .shine { position: absolute; inset: 0; z-index: 2; border-radius: 22%; overflow: hidden; pointer-events: none;
  background: linear-gradient(115deg, transparent 35%, rgba(255,255,255,.65) 47%, rgba(255,255,255,.1) 53%, transparent 62%) no-repeat; background-size: 250% 100%; animation: logoShine 3.4s ease-in-out 1s infinite; }
.logo.fx .spark { position: absolute; z-index: 3; width: 18px; height: 18px; margin: -9px; pointer-events: none;
  background: radial-gradient(circle, #fff 0 18%, transparent 20%), conic-gradient(from 45deg, transparent 0 20deg, #fff6c2 22deg 26deg, transparent 28deg 110deg, #fff6c2 112deg 116deg, transparent 118deg 200deg, #fff6c2 202deg 206deg, transparent 208deg 290deg, #fff6c2 292deg 296deg, transparent 298deg);
  border-radius: 50%; animation: twinkle 1.9s ease-in-out infinite; }
.logo.fx .ballpop { position: absolute; z-index: 4; right: -8%; bottom: -6%; width: 22%; aspect-ratio: 1; animation: logoBounce 1.1s cubic-bezier(.3,0,.6,1) infinite alternate; filter: drop-shadow(0 4px 4px rgba(0,0,0,.45)); }
.logo.fx .ballpop svg { width: 100%; height: 100%; animation: logoSpin 1.6s linear infinite; }
.logo.fx .a span, .logo.fx .b span { display: inline-block; animation: letterIn .5s cubic-bezier(.2,1.8,.4,1) both; }
.logo.fx .b span { background: linear-gradient(180deg, #fff7b0 0%, #ffe45c 45%, #ff9f1a 100%); -webkit-background-clip: text; background-clip: text; color: transparent; -webkit-text-stroke: 3px #0b2a6b; text-shadow: none; filter: drop-shadow(0 6px 0 #0b2a6b) drop-shadow(0 0 14px rgba(255,180,40,.55)); }
.logo.fx .b span:nth-child(odd) { animation: letterIn .5s cubic-bezier(.2,1.8,.4,1) both, wiggle 2.6s ease-in-out 1.4s infinite; }
.logo.fx .b span:nth-child(even) { animation: letterIn .5s cubic-bezier(.2,1.8,.4,1) both, wiggle 2.6s ease-in-out 1.7s infinite reverse; }
.logo.fx .b { transform: rotate(-4deg); }
@keyframes logoIn { 0% { transform: scale(.2) rotate(-20deg); opacity: 0; } 100% { transform: scale(1) rotate(0); opacity: 1; } }
@keyframes logoFloat { 0%, 100% { transform: translateY(0) rotate(-1.5deg); } 50% { transform: translateY(-8px) rotate(1.5deg); } }
@keyframes logoSpin { to { transform: rotate(360deg); } }
@keyframes logoShine { 0% { background-position: 130% 0; } 60%, 100% { background-position: -40% 0; } }
@keyframes twinkle { 0%, 100% { transform: scale(.2) rotate(0); opacity: 0; } 50% { transform: scale(1.15) rotate(45deg); opacity: 1; } }
@keyframes logoBounce { from { transform: translateY(0) scale(1.06, .94); } to { transform: translateY(-26px) scale(1); } }
@keyframes letterIn { 0% { transform: translateY(40px) scale(.3); opacity: 0; } 100% { transform: none; opacity: 1; } }
@keyframes wiggle { 0%, 80%, 100% { transform: translateY(0) rotate(0); } 88% { transform: translateY(-6px) rotate(-5deg); } 94% { transform: translateY(0) rotate(4deg); } }
.logo .bar { width: 120px; height: 6px; border-radius: 3px; margin: 14px auto 0; background: linear-gradient(90deg, #22c55e, #ffc61a, #ff3b4f); }
.logo .c { margin-top: 12px; font-size: 15px; font-weight: 600; letter-spacing: .28em; text-transform: uppercase; color: #e8ecef; }
input.inp { pointer-events: auto; width: 100%; font-family: var(--font); font-size: 22px; font-weight: 700; padding: 11px 13px; border-radius: 6px; border: 0; box-shadow: inset 0 0 0 1px var(--line); background: rgba(0,0,0,.45); color: #fff; outline: none; }
input.inp:focus { box-shadow: inset 0 0 0 2px var(--lime); }
.swatch { width: 36px; height: 36px; border-radius: 50%; border: 2px solid rgba(255,255,255,.18); cursor: pointer; pointer-events: auto; flex: none; }
.swatch.sel { border-color: #fff; box-shadow: 0 0 0 2px var(--lime); }
.skill { display: flex; align-items: center; gap: 10px; }
.skill .bar { flex: 1; display: grid; grid-template-columns: repeat(10, 1fr); gap: 2px; }
.skill .bar i { height: 10px; border-radius: 1px; background: rgba(255,255,255,.12); }
.skill .bar i.on { background: var(--lime); }
.bracket { display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 6px; align-items: center; }
.match { background: var(--panel2); border-radius: 4px; padding: 5px 6px; font-size: 14px; font-weight: 700; box-shadow: inset 0 0 0 1px rgba(255,255,255,.07); }
.match .tm { display: flex; align-items: center; gap: 5px; justify-content: space-between; }
.match .tm img { width: 20px; height: 20px; }
.match .tm.me { color: var(--lime); }
.match .tm.lost { opacity: .45; }
.trophy { width: 150px; height: 150px; animation: pop .35s ease; }
.lvlgrid { grid-template-columns: repeat(5, 1fr); }
.lvlcell { aspect-ratio: 1; border-radius: 12px; background: linear-gradient(180deg, #3b7bff, #1d4ed8); box-shadow: inset 0 0 0 1px rgba(255,255,255,.08); display: flex; flex-direction: column; align-items: center; justify-content: center; font-weight: 800; font-size: 24px; cursor: pointer; pointer-events: auto; position: relative; }
.lvlcell .stars svg { width: 12px; height: 12px; }
.lvlcell.locked { opacity: .4; }
.lvlcell.next { box-shadow: inset 0 0 0 3px var(--gold); animation: pulse 1.4s infinite; }
/* complementos */
.btn svg { width: 22px; height: 22px; flex: none; }
.btn.big svg { width: 24px; height: 24px; }
.btn.tall { flex-direction: column; gap: 3px; padding: 10px 6px; font-size: 16px; }
.btn.tall svg { width: 24px; height: 24px; }
svg.mini { width: 14px !important; height: 14px !important; }
svg.mid { width: 20px !important; height: 20px !important; }
.tab svg { width: 14px; height: 14px; }
.sect { font-weight: 700; font-size: 14px; letter-spacing: .12em; color: var(--muted); text-transform: uppercase; }
.daycell { border-radius: 4px; background: rgba(255,255,255,.05); padding: 5px 2px; display: flex; flex-direction: column; align-items: center; gap: 2px; font-size: 11px; font-weight: 700; }
.daycell svg { width: 20px; height: 20px; }
.daycell b { font-size: 13px; color: var(--gold); }
.daycell.got { opacity: .45; }
.daycell.today { box-shadow: inset 0 0 0 2px var(--lime); background: rgba(63,207,110,.12); }
.diagram { width: 100%; display: flex; justify-content: center; }
.diagram svg { width: 100%; max-width: 300px; height: auto; border-radius: 4px; }
.diagram.small { width: 112px; flex: none; }
.diagram.small svg { width: 112px; }
.trophy-s { width: 50px; height: 50px; flex: none; }
.trophy-s svg { width: 100%; height: 100%; }
.trophy-s.off svg { filter: grayscale(1) brightness(.55); opacity: .7; }
.trophy svg { width: 100%; height: 100%; }
.statbox { background: rgba(255,255,255,.05); border-radius: 4px; padding: 7px 4px; gap: 1px !important; }
.card .foot { min-height: 22px; display: flex; align-items: center; }
.hint svg.hand { display: block; margin: 0 auto 6px; width: 42px; height: 42px; animation: pulse 1.4s infinite; }
/* cartões com foto real no menu */
.photocard { position: relative; overflow: hidden; border-radius: 16px; box-shadow: 0 4px 0 rgba(0,0,0,.25); min-height: 92px; display: flex; flex-direction: column; justify-content: flex-end; padding: 10px 12px; cursor: pointer; pointer-events: auto; background-size: cover; background-position: center; box-shadow: inset 0 0 0 1px var(--line); text-align: left; }
.photocard::before { content: ''; position: absolute; inset: 0; background: linear-gradient(90deg, rgba(20,70,220,.9) 0%, rgba(20,70,220,.5) 55%, rgba(20,70,220,.05) 100%); }
.photocard > * { position: relative; }
.photocard .t { font-size: 28px; font-weight: 800; text-transform: uppercase; letter-spacing: .02em; line-height: .95; }
.photocard .s { font-family: var(--body); font-size: 13px; font-weight: 600; color: #d6dbe0; margin-top: 3px; display: flex; align-items: center; gap: 5px; }
.photocard .s svg { width: 14px; height: 14px; }
.photocard .edge { position: absolute; left: 0; top: 0; bottom: 0; width: 5px; background: var(--lime); }
.photocard.gold::before { background: linear-gradient(90deg, rgba(230,90,10,.92) 0%, rgba(240,120,20,.5) 55%, rgba(240,120,20,.05) 100%); }
.photocard .edge { display: none; }
.photocard:active { transform: scale(.99); }
.credits p { margin: 0 0 10px; font-family: var(--body); font-size: 14px; line-height: 1.35; color: #d6dbe0; }
.credits b { color: #fff; font-family: var(--font); font-size: 16px; letter-spacing: .03em; }
#boot { position: fixed; inset: 0; z-index: 50; display: flex; flex-direction: column; align-items: center; justify-content: center; background: #0b2a8a; transition: opacity .4s; }
`;
export function injectStyles() {
  const fonts = installFonts();
  const s = document.createElement('style'); s.textContent = CSS; document.head.appendChild(s);
  return fonts;
}
