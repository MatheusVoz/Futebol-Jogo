// Estilos da interface (injetados no <head>).
import { PHOTO } from './photos.js';
import { installFonts } from './fonts.js';
const CSS = `
:root { --lime: #3fcf6e; --lime2: #2fae58; --cyan: #5cc8ff; --gold: #f2c230; --red: #e5484d; --panel: rgba(13, 16, 20, 0.9); --panel2: #171c22; --line: rgba(255, 255, 255, 0.12); --text: #f3f5f7; --muted: #9aa4ae;
  --font: 'Barlow Condensed', 'Roboto Condensed', 'Arial Narrow', sans-serif; --body: 'Barlow', 'Roboto', sans-serif; --st: env(safe-area-inset-top, 0px); --sb: env(safe-area-inset-bottom, 0px); }
#ui { position: fixed; inset: 0; z-index: 10; pointer-events: none; font-family: var(--font); font-weight: 600; color: var(--text); -webkit-font-smoothing: antialiased; }
#ui * { box-sizing: border-box; }
#ui .layer { position: absolute; inset: 0; pointer-events: none; }
#ui .screen { position: absolute; inset: 0; display: flex; flex-direction: column; pointer-events: auto; padding: calc(10px + var(--st)) 14px calc(12px + var(--sb)); animation: fadeIn .2s ease; }
#ui .screen.passthrough { pointer-events: none; }
#ui .screen.passthrough * { pointer-events: none !important; }
#ui .screen.passthrough .iconbtn, #ui .screen.passthrough .iconbtn * { pointer-events: auto !important; }
#ui .scrim { background: linear-gradient(180deg, rgba(0,0,0,0.45) 0%, rgba(0,0,0,0) 22%, rgba(0,0,0,0) 48%, rgba(0,0,0,0.82) 100%); }
#ui .dark { background: linear-gradient(180deg, rgba(10,12,15,.72), rgba(10,12,15,.9) 55%, #0a0c0f), url(${PHOTO.bg}) center / cover no-repeat, #0a0c0f; }
@keyframes fadeIn { from { opacity: 0; } to { opacity: 1; } }
@keyframes pop { 0% { transform: scale(.85); opacity: 0; } 100% { transform: scale(1); opacity: 1; } }
@keyframes slideUp { from { transform: translateY(16px); opacity: 0; } to { transform: none; opacity: 1; } }
@keyframes pulse { 0%,100% { opacity: 1; } 50% { opacity: .55; } }
@keyframes shine { 0% { opacity: 1; } 100% { opacity: 1; } }
.h1 { font-weight: 800; text-transform: uppercase; letter-spacing: .02em; line-height: .95; }
.title-xl { font-size: 46px; } .title-l { font-size: 30px; } .title-m { font-size: 22px; } .title-s { font-size: 17px; }
.muted { color: var(--muted); font-family: var(--body); font-weight: 500; }
.row { display: flex; align-items: center; gap: 8px; } .col { display: flex; flex-direction: column; gap: 8px; } .grow { flex: 1; } .center { justify-content: center; align-items: center; text-align: center; }
.btn { pointer-events: auto; border: 0; outline: 0; cursor: pointer; font-family: var(--font); font-weight: 700; text-transform: uppercase; letter-spacing: .06em; color: #0c0f13;
  background: #f3f5f7; border-radius: 6px; padding: 14px 18px; font-size: 20px; transition: background .1s, transform .08s; display: flex; align-items: center; justify-content: center; gap: 8px; }
.btn:active { transform: scale(.985); background: #d7dce1; }
.btn.big { font-size: 26px; padding: 17px 20px; }
.btn.sec { color: var(--text); background: rgba(23, 28, 34, .92); box-shadow: inset 0 0 0 1px var(--line); }
.btn.sec:active { background: #222932; }
.btn.gold { background: var(--gold); color: #17130a; }
.btn.gold:active { background: #d9ab22; }
.btn.red { color: #fff; background: var(--red); }
.btn.small { font-size: 16px; padding: 10px 12px; }
.btn:disabled { opacity: .45; }
.iconbtn { pointer-events: auto; width: 44px; height: 44px; border-radius: 6px; background: rgba(13,16,20,.78); box-shadow: inset 0 0 0 1px var(--line); display: flex; align-items: center; justify-content: center; cursor: pointer; }
.iconbtn svg { width: 24px; height: 24px; }
.panel { background: var(--panel); border-radius: 8px; padding: 14px; box-shadow: inset 0 0 0 1px var(--line); }
.pill { display: inline-flex; align-items: center; gap: 6px; background: rgba(13,16,20,.78); border-radius: 6px; padding: 5px 10px 5px 6px; font-weight: 700; font-size: 18px; box-shadow: inset 0 0 0 1px var(--line); }
.pill svg { width: 22px; height: 22px; }
.topbar { display: flex; align-items: center; gap: 10px; }
.topbar .h1, .topbar .muted { text-shadow: 0 1px 3px rgba(0,0,0,.8); }
.lvl { position: relative; width: 50px; height: 50px; flex: none; }
.lvl svg { position: absolute; inset: 0; }
.lvl b { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; font-size: 22px; font-weight: 800; }
.xpbar { height: 6px; border-radius: 1px; background: rgba(255,255,255,.16); overflow: hidden; }
.xpbar > i { display: block; height: 100%; background: var(--lime); transition: width .8s ease; }
.tabs { display: flex; gap: 0; overflow-x: auto; scrollbar-width: none; box-shadow: inset 0 -1px 0 var(--line); }
.tabs::-webkit-scrollbar { display: none; }
.tab { flex: none; padding: 10px 13px 9px; background: transparent; border-bottom: 3px solid transparent; font-weight: 700; text-transform: uppercase; letter-spacing: .05em; font-size: 16px; color: var(--muted); cursor: pointer; pointer-events: auto; }
.tab.on { color: var(--text); border-bottom-color: var(--lime); }
.grid { display: grid; gap: 8px; }
.card { position: relative; background: var(--panel2); border-radius: 6px; padding: 6px; display: flex; flex-direction: column; align-items: center; gap: 4px; cursor: pointer; pointer-events: auto; box-shadow: inset 0 0 0 1px rgba(255,255,255,.07); }
.card:active { transform: scale(.98); }
.card.sel { box-shadow: inset 0 0 0 2px var(--lime); }
.card img.thumb { width: 100%; aspect-ratio: 1; object-fit: cover; border-radius: 4px; background: linear-gradient(180deg, #2a3138, #161a1f); }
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
.modal .panel { width: 100%; max-width: 420px; animation: pop .18s ease; background: #12161b; }
.toast { position: absolute; left: 50%; top: calc(80px + var(--st)); transform: translateX(-50%); background: #12161b; box-shadow: inset 0 0 0 1px var(--line), 0 6px 20px rgba(0,0,0,.4); padding: 10px 16px; border-radius: 6px; font-weight: 700; z-index: 40; animation: slideUp .2s; white-space: nowrap; }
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
.banner .big { font-size: 84px; font-weight: 800; text-transform: uppercase; letter-spacing: .02em; color: #fff; line-height: .9; text-shadow: 0 3px 14px rgba(0,0,0,.55); animation: pop .25s ease; padding: 2px 18px 0; border-bottom: 5px solid var(--lime); }
.banner .big.bad { border-bottom-color: var(--red); font-size: 60px; }
.banner .bonus { font-size: 19px; font-weight: 700; text-transform: uppercase; letter-spacing: .04em; background: rgba(10,12,15,.82); padding: 4px 12px; border-radius: 3px; animation: slideUp .25s ease both; }
.banner .total { font-size: 34px; font-weight: 800; color: var(--gold); text-shadow: 0 1px 6px rgba(0,0,0,.7); animation: pop .3s ease both; }
.intro { position: absolute; left: 0; right: 0; top: 18%; text-align: center; pointer-events: none; }
.intro .k { display: inline-block; font-size: 28px; font-weight: 800; text-transform: uppercase; letter-spacing: .04em; background: rgba(10,12,15,.85); padding: 6px 16px 4px; border-radius: 3px; border-left: 5px solid var(--lime); animation: slideUp .25s ease; }
.intro .n { margin-top: 6px; font-size: 16px; font-family: var(--body); font-weight: 600; color: #fff; text-shadow: 0 1px 4px #000; }
.hint { position: absolute; left: 16px; right: 16px; bottom: calc(26px + var(--sb)); text-align: center; font-size: 18px; font-weight: 700; text-transform: uppercase; letter-spacing: .04em; text-shadow: 0 1px 4px rgba(0,0,0,.9); pointer-events: none; }
.hint .hand { display: block; margin: 0 auto 6px; width: 42px; height: 42px; animation: pulse 1.4s infinite; }
.timer { font-size: 26px; font-weight: 800; background: rgba(10,12,15,.85); border-radius: 3px; padding: 2px 10px; }
.timer.low { color: var(--red); }
.logo { text-align: center; color: #fff; text-shadow: 0 2px 18px rgba(0,0,0,.55); }
.logo .a { font-size: 30px; font-weight: 700; letter-spacing: .32em; line-height: 1; padding-left: .32em; }
.logo .b { font-size: 104px; font-weight: 800; line-height: .82; letter-spacing: .01em; }
.logo .bar { width: 120px; height: 5px; margin: 12px auto 0; background: var(--lime); }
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
.lvlcell { aspect-ratio: 1; border-radius: 6px; background: var(--panel2); box-shadow: inset 0 0 0 1px rgba(255,255,255,.08); display: flex; flex-direction: column; align-items: center; justify-content: center; font-weight: 800; font-size: 24px; cursor: pointer; pointer-events: auto; position: relative; }
.lvlcell .stars svg { width: 12px; height: 12px; }
.lvlcell.locked { opacity: .4; }
.lvlcell.next { box-shadow: inset 0 0 0 2px var(--lime); }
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
.photocard { position: relative; overflow: hidden; border-radius: 6px; min-height: 92px; display: flex; flex-direction: column; justify-content: flex-end; padding: 10px 12px; cursor: pointer; pointer-events: auto; background-size: cover; background-position: center; box-shadow: inset 0 0 0 1px var(--line); text-align: left; }
.photocard::before { content: ''; position: absolute; inset: 0; background: linear-gradient(90deg, rgba(8,10,12,.88) 0%, rgba(8,10,12,.55) 55%, rgba(8,10,12,.15) 100%); }
.photocard > * { position: relative; }
.photocard .t { font-size: 28px; font-weight: 800; text-transform: uppercase; letter-spacing: .02em; line-height: .95; }
.photocard .s { font-family: var(--body); font-size: 13px; font-weight: 600; color: #d6dbe0; margin-top: 3px; display: flex; align-items: center; gap: 5px; }
.photocard .s svg { width: 14px; height: 14px; }
.photocard .edge { position: absolute; left: 0; top: 0; bottom: 0; width: 5px; background: var(--lime); }
.photocard.gold .edge { background: var(--gold); }
.photocard:active { transform: scale(.99); }
.credits p { margin: 0 0 10px; font-family: var(--body); font-size: 14px; line-height: 1.35; color: #d6dbe0; }
.credits b { color: #fff; font-family: var(--font); font-size: 16px; letter-spacing: .03em; }
#boot { position: fixed; inset: 0; z-index: 50; display: flex; flex-direction: column; align-items: center; justify-content: center; background: #0a0c0f; transition: opacity .4s; }
`;
export function injectStyles() {
  const fonts = installFonts();
  const s = document.createElement('style'); s.textContent = CSS; document.head.appendChild(s);
  return fonts;
}
