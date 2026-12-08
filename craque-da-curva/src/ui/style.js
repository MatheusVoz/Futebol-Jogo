// Estilos da interface (injetados no <head>).
const CSS = `
:root { --lime: #9be15d; --lime2: #5fbf2a; --cyan: #22d3ee; --gold: #facc15; --red: #ef4444; --panel: rgba(8, 22, 16, 0.86); --panel2: rgba(16, 40, 28, 0.92); --line: rgba(155, 225, 93, 0.28); --text: #f1f7ee; --muted: #a7b9ad;
  --font: 'Roboto Condensed', 'sans-serif-condensed', 'Arial Narrow', 'Roboto', sans-serif; --st: env(safe-area-inset-top, 0px); --sb: env(safe-area-inset-bottom, 0px); }
#ui { position: fixed; inset: 0; z-index: 10; pointer-events: none; font-family: var(--font); color: var(--text); -webkit-font-smoothing: antialiased; }
#ui * { box-sizing: border-box; }
#ui .layer { position: absolute; inset: 0; pointer-events: none; }
#ui .screen { position: absolute; inset: 0; display: flex; flex-direction: column; pointer-events: auto; padding: calc(10px + var(--st)) 14px calc(12px + var(--sb)); animation: fadeIn .25s ease; }
#ui .screen.passthrough { pointer-events: none; }
#ui .screen.passthrough * { pointer-events: none !important; }
#ui .screen.passthrough .iconbtn, #ui .screen.passthrough .iconbtn * { pointer-events: auto !important; }
#ui .scrim { background: linear-gradient(180deg, rgba(3,10,7,0.35) 0%, rgba(3,10,7,0.15) 35%, rgba(3,10,7,0.85) 100%); }
#ui .dark { background: radial-gradient(120% 80% at 50% 0%, #12361f 0%, #07150e 60%, #040b07 100%); }
@keyframes fadeIn { from { opacity: 0; transform: translateY(8px); } to { opacity: 1; transform: none; } }
@keyframes pop { 0% { transform: scale(.4); opacity: 0; } 60% { transform: scale(1.12); opacity: 1; } 100% { transform: scale(1); } }
@keyframes slideUp { from { transform: translateY(40px); opacity: 0; } to { transform: none; opacity: 1; } }
@keyframes pulse { 0%,100% { transform: scale(1); } 50% { transform: scale(1.05); } }
@keyframes shine { 0% { background-position: -200% 0; } 100% { background-position: 200% 0; } }
.h1 { font-weight: 900; font-style: italic; text-transform: uppercase; letter-spacing: .5px; line-height: .95; }
.title-xl { font-size: 46px; } .title-l { font-size: 30px; } .title-m { font-size: 22px; } .title-s { font-size: 16px; }
.muted { color: var(--muted); }
.row { display: flex; align-items: center; gap: 8px; } .col { display: flex; flex-direction: column; gap: 8px; } .grow { flex: 1; } .center { justify-content: center; align-items: center; text-align: center; }
.btn { pointer-events: auto; border: 0; outline: 0; cursor: pointer; font-family: var(--font); font-weight: 900; font-style: italic; text-transform: uppercase; letter-spacing: .5px; color: #0b1a10;
  background: linear-gradient(180deg, #c6f78f 0%, var(--lime) 45%, var(--lime2) 100%); border-radius: 14px; padding: 14px 18px; font-size: 20px;
  box-shadow: 0 4px 0 #3a7d16, 0 8px 18px rgba(0,0,0,.35), inset 0 1px 0 rgba(255,255,255,.6); transition: transform .08s; display: flex; align-items: center; justify-content: center; gap: 8px; }
.btn:active { transform: translateY(3px); box-shadow: 0 1px 0 #3a7d16, 0 4px 10px rgba(0,0,0,.35); }
.btn.big { font-size: 28px; padding: 18px 20px; border-radius: 18px; }
.btn.sec { color: var(--text); background: linear-gradient(180deg, #2b4d39 0%, #1b3427 100%); box-shadow: 0 4px 0 #0c1b13, 0 8px 18px rgba(0,0,0,.35), inset 0 1px 0 rgba(255,255,255,.12); }
.btn.gold { background: linear-gradient(180deg, #fff1a8 0%, var(--gold) 45%, #d99a06 100%); box-shadow: 0 4px 0 #9a6a00, 0 8px 18px rgba(0,0,0,.35), inset 0 1px 0 rgba(255,255,255,.6); }
.btn.red { color: #fff; background: linear-gradient(180deg, #f87171 0%, #dc2626 100%); box-shadow: 0 4px 0 #7f1d1d, 0 8px 18px rgba(0,0,0,.35); }
.btn.small { font-size: 15px; padding: 9px 12px; border-radius: 11px; }
.btn:disabled { filter: grayscale(.8) brightness(.7); }
.iconbtn { pointer-events: auto; width: 46px; height: 46px; border-radius: 14px; border: 1px solid var(--line); background: var(--panel); display: flex; align-items: center; justify-content: center; cursor: pointer; }
.iconbtn svg { width: 26px; height: 26px; }
.panel { background: var(--panel); border: 1px solid var(--line); border-radius: 18px; padding: 14px; box-shadow: 0 10px 30px rgba(0,0,0,.35); backdrop-filter: blur(6px); }
.pill { display: inline-flex; align-items: center; gap: 6px; background: rgba(0,0,0,.45); border: 1px solid rgba(255,255,255,.12); border-radius: 999px; padding: 5px 12px 5px 6px; font-weight: 800; font-size: 18px; }
.pill svg { width: 24px; height: 24px; }
.topbar { display: flex; align-items: center; gap: 10px; }
.topbar .h1, .topbar .muted { text-shadow: 0 2px 6px rgba(0,0,0,.85); }
.lvl { position: relative; width: 54px; height: 54px; flex: none; }
.lvl svg { position: absolute; inset: 0; }
.lvl b { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; font-size: 22px; font-weight: 900; font-style: italic; }
.xpbar { height: 10px; border-radius: 6px; background: rgba(255,255,255,.12); overflow: hidden; }
.xpbar > i { display: block; height: 100%; background: linear-gradient(90deg, var(--cyan), var(--lime)); border-radius: 6px; transition: width .8s ease; }
.tabs { display: flex; gap: 6px; overflow-x: auto; padding-bottom: 4px; scrollbar-width: none; }
.tabs::-webkit-scrollbar { display: none; }
.tab { flex: none; padding: 9px 14px; border-radius: 12px; background: rgba(0,0,0,.4); border: 1px solid rgba(255,255,255,.1); font-weight: 900; font-style: italic; text-transform: uppercase; font-size: 15px; cursor: pointer; pointer-events: auto; }
.tab.on { background: var(--lime); color: #0b1a10; border-color: var(--lime); }
.grid { display: grid; gap: 10px; }
.card { position: relative; background: var(--panel2); border: 1px solid rgba(255,255,255,.08); border-radius: 14px; padding: 8px; display: flex; flex-direction: column; align-items: center; gap: 4px; cursor: pointer; pointer-events: auto; transition: transform .08s; }
.card:active { transform: scale(.97); }
.card.sel { border-color: var(--lime); box-shadow: 0 0 0 2px var(--lime) inset, 0 0 18px rgba(155,225,93,.35); }
.card img.thumb { width: 100%; aspect-ratio: 1; object-fit: cover; border-radius: 10px; background: radial-gradient(circle at 50% 35%, #2d5a3e, #10261a); }
.card .nm { font-weight: 800; font-size: 13px; text-align: center; line-height: 1.05; min-height: 28px; display: flex; align-items: center; }
.price { display: flex; align-items: center; gap: 4px; font-weight: 900; font-size: 15px; color: var(--gold); }
.price svg { width: 18px; height: 18px; }
.tag { font-size: 12px; font-weight: 900; font-style: italic; text-transform: uppercase; padding: 3px 8px; border-radius: 8px; background: var(--lime); color: #0b1a10; }
.tag.gray { background: rgba(255,255,255,.15); color: var(--text); }
.lock { position: absolute; inset: 0; border-radius: 14px; background: rgba(0,0,0,.6); display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 4px; font-weight: 900; font-size: 13px; }
.lock svg { width: 26px; height: 26px; }
.scroll { overflow-y: auto; -webkit-overflow-scrolling: touch; pointer-events: auto; }
.crest { width: 56px; height: 56px; object-fit: contain; filter: drop-shadow(0 3px 6px rgba(0,0,0,.4)); }
.modal { position: absolute; inset: 0; background: rgba(0,0,0,.6); display: flex; align-items: center; justify-content: center; padding: 22px; pointer-events: auto; animation: fadeIn .2s; z-index: 30; }
.modal .panel { width: 100%; max-width: 420px; animation: pop .3s ease; }
.toast { position: absolute; left: 50%; top: calc(80px + var(--st)); transform: translateX(-50%); background: var(--panel); border: 1px solid var(--line); padding: 10px 16px; border-radius: 12px; font-weight: 800; z-index: 40; animation: slideUp .25s; white-space: nowrap; }
.stars { display: flex; gap: 4px; justify-content: center; }
.stars svg { width: 22px; height: 22px; }
.stars.big svg { width: 54px; height: 54px; }
.star-anim { animation: pop .45s ease both; }
/* HUD */
.hud-top { display: flex; align-items: flex-start; gap: 8px; }
.dots { display: flex; gap: 5px; flex-wrap: wrap; max-width: 150px; }
.dot { width: 20px; height: 20px; border-radius: 50%; background: rgba(255,255,255,.18); border: 2px solid rgba(255,255,255,.35); }
.dot.g { background: var(--lime); border-color: #dfffbf; } .dot.m { background: var(--red); border-color: #fecaca; } .dot.cur { border-color: #fff; box-shadow: 0 0 0 2px rgba(255,255,255,.35); }
.score { text-align: center; }
.score .pts { font-size: 30px; font-weight: 900; font-style: italic; text-shadow: 0 2px 6px rgba(0,0,0,.6); }
.scoreboard { display: flex; align-items: center; gap: 8px; background: rgba(0,0,0,.6); border-radius: 12px; padding: 4px 10px; font-weight: 900; font-size: 22px; font-style: italic; }
.scoreboard img { width: 30px; height: 30px; }
.banner { position: absolute; left: 0; right: 0; top: 30%; display: flex; flex-direction: column; align-items: center; gap: 6px; pointer-events: none; }
.banner .big { font-size: 74px; font-weight: 900; font-style: italic; text-transform: uppercase; letter-spacing: 1px; color: #fff; text-shadow: 0 4px 0 rgba(0,0,0,.35), 0 0 28px rgba(155,225,93,.9); -webkit-text-stroke: 2px #0b1a10; animation: pop .45s ease; }
.banner .big.bad { text-shadow: 0 4px 0 rgba(0,0,0,.35), 0 0 24px rgba(239,68,68,.8); font-size: 56px; }
.banner .bonus { font-size: 20px; font-weight: 900; font-style: italic; background: rgba(0,0,0,.55); border-left: 4px solid var(--lime); padding: 4px 12px; border-radius: 6px; animation: slideUp .3s ease both; }
.banner .total { font-size: 34px; font-weight: 900; font-style: italic; color: var(--gold); text-shadow: 0 2px 6px rgba(0,0,0,.6); animation: pop .4s ease both; }
.intro { position: absolute; left: 0; right: 0; top: 18%; text-align: center; pointer-events: none; }
.intro .k { display: inline-block; font-size: 30px; font-weight: 900; font-style: italic; background: rgba(0,0,0,.55); padding: 6px 16px; border-radius: 10px; border-bottom: 3px solid var(--lime); animation: pop .35s ease; }
.intro .n { margin-top: 6px; font-size: 16px; font-weight: 800; color: #e7ffd6; text-shadow: 0 1px 4px #000; }
.hint { position: absolute; left: 16px; right: 16px; bottom: calc(26px + var(--sb)); text-align: center; font-size: 17px; font-weight: 800; text-shadow: 0 2px 6px rgba(0,0,0,.85); pointer-events: none; }
.hint .hand { display: block; margin: 0 auto 6px; width: 46px; height: 46px; animation: pulse 1.2s infinite; }
.timer { font-size: 26px; font-weight: 900; font-style: italic; background: rgba(0,0,0,.55); border-radius: 10px; padding: 2px 10px; }
.timer.low { color: var(--red); }
.logo { text-align: center; }
.logo .a { font-size: 58px; font-weight: 900; font-style: italic; line-height: .9; color: #fff; -webkit-text-stroke: 2px #0b1a10; text-shadow: 0 5px 0 #0b1a10, 0 0 30px rgba(155,225,93,.6); }
.logo .b { font-size: 70px; font-weight: 900; font-style: italic; line-height: .9; background: linear-gradient(90deg, var(--lime), #e6ff9e, var(--lime)); background-size: 200% 100%; -webkit-background-clip: text; background-clip: text; color: transparent; animation: shine 4s linear infinite; filter: drop-shadow(0 5px 0 #0b1a10); }
.logo .c { margin-top: 8px; font-size: 18px; font-weight: 800; letter-spacing: 3px; text-transform: uppercase; color: #dff5d0; }
input.inp { pointer-events: auto; width: 100%; font-family: var(--font); font-size: 22px; font-weight: 800; padding: 12px 14px; border-radius: 12px; border: 2px solid var(--line); background: rgba(0,0,0,.45); color: #fff; outline: none; }
input.inp:focus { border-color: var(--lime); }
.swatch { width: 38px; height: 38px; border-radius: 50%; border: 3px solid rgba(255,255,255,.2); cursor: pointer; pointer-events: auto; flex: none; }
.swatch.sel { border-color: #fff; box-shadow: 0 0 0 2px var(--lime); }
.skill { display: flex; align-items: center; gap: 10px; }
.skill .bar { flex: 1; display: grid; grid-template-columns: repeat(10, 1fr); gap: 3px; }
.skill .bar i { height: 12px; border-radius: 3px; background: rgba(255,255,255,.12); }
.skill .bar i.on { background: linear-gradient(180deg, #d4ff9e, var(--lime)); }
.bracket { display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 6px; align-items: center; }
.match { background: var(--panel2); border-radius: 10px; padding: 5px 6px; font-size: 13px; font-weight: 800; border: 1px solid rgba(255,255,255,.08); }
.match .tm { display: flex; align-items: center; gap: 5px; justify-content: space-between; }
.match .tm img { width: 20px; height: 20px; }
.match .tm.me { color: var(--lime); }
.match .tm.lost { opacity: .45; }
.trophy { width: 160px; height: 160px; filter: drop-shadow(0 10px 25px rgba(250,204,21,.45)); animation: pop .6s ease; }
.lvlgrid { grid-template-columns: repeat(5, 1fr); }
.lvlcell { aspect-ratio: 1; border-radius: 14px; background: var(--panel2); border: 2px solid rgba(255,255,255,.1); display: flex; flex-direction: column; align-items: center; justify-content: center; font-weight: 900; font-style: italic; font-size: 24px; cursor: pointer; pointer-events: auto; position: relative; }
.lvlcell .stars svg { width: 13px; height: 13px; }
.lvlcell.locked { opacity: .45; }
.lvlcell.next { border-color: var(--lime); animation: pulse 1.6s infinite; }
/* complementos */
.btn svg { width: 22px; height: 22px; flex: none; }
.btn.big svg { width: 26px; height: 26px; }
.btn.tall { flex-direction: column; gap: 3px; padding: 10px 6px; font-size: 15px; }
.btn.tall svg { width: 26px; height: 26px; }
svg.mini { width: 14px !important; height: 14px !important; }
svg.mid { width: 20px !important; height: 20px !important; }
.tab svg { width: 14px; height: 14px; }
.btn.gold svg.mid, .btn.gold svg { filter: drop-shadow(0 1px 0 rgba(0,0,0,.25)); }
.sect { font-weight: 900; font-style: italic; font-size: 14px; letter-spacing: 1px; color: var(--lime); text-transform: uppercase; }
.daycell { border-radius: 10px; background: rgba(0,0,0,.35); border: 1px solid rgba(255,255,255,.1); padding: 5px 2px; display: flex; flex-direction: column; align-items: center; gap: 2px; font-size: 10px; font-weight: 900; }
.daycell svg { width: 20px; height: 20px; }
.daycell b { font-size: 12px; color: var(--gold); }
.daycell.got { opacity: .5; }
.daycell.today { border-color: var(--lime); box-shadow: 0 0 0 2px var(--lime) inset; background: rgba(155,225,93,.15); }
.diagram { width: 100%; display: flex; justify-content: center; }
.diagram svg { width: 100%; max-width: 300px; height: auto; border-radius: 10px; box-shadow: 0 4px 14px rgba(0,0,0,.35); }
.diagram.small { width: 112px; flex: none; }
.diagram.small svg { width: 112px; }
.trophy-s { width: 54px; height: 54px; flex: none; }
.trophy-s svg { width: 100%; height: 100%; filter: drop-shadow(0 4px 8px rgba(250,204,21,.35)); }
.trophy-s.off svg { filter: grayscale(1) brightness(.55); opacity: .7; }
.trophy svg { width: 100%; height: 100%; }
.statbox { background: rgba(0,0,0,.3); border-radius: 10px; padding: 7px 4px; gap: 1px !important; }
.card .foot { min-height: 22px; display: flex; align-items: center; }
.hint svg.hand { display: block; margin: 0 auto 6px; width: 46px; height: 46px; animation: pulse 1.2s infinite; }
#boot { position: fixed; inset: 0; z-index: 50; display: flex; flex-direction: column; align-items: center; justify-content: center; background: radial-gradient(120% 80% at 50% 0%, #12361f 0%, #07150e 60%, #040b07 100%); transition: opacity .4s; }
`;
export function injectStyles() {
  const s = document.createElement('style'); s.textContent = CSS; document.head.appendChild(s);
}
