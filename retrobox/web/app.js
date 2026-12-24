/* RetroBox — tela inicial (biblioteca, ajustes, configuração de controle). */
"use strict";

const N = window.Native || mockNative();
const $ = (s, el) => (el || document).querySelector(s);
const $$ = (s, el) => Array.from((el || document).querySelectorAll(s));
const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

const SYS_LOOK = {
  nes:  ["NES", "#c4283c", "#3a0d1a"], snes: ["SUPER NINTENDO", "#7a5cff", "#1d1150"], n64: ["NINTENDO 64", "#1fa34a", "#07331a"],
  gb:   ["GAME BOY", "#8bac0f", "#1f2c05"], gbc: ["GAME BOY COLOR", "#ffb000", "#3d2300"], gba: ["GAME BOY ADVANCE", "#5a3fd8", "#170c4a"],
  nds:  ["NINTENDO DS", "#9aa3b5", "#1d2230"], "3ds": ["NINTENDO 3DS", "#e0242f", "#3a0a0e"], md: ["MEGA DRIVE", "#2f6cff", "#081a4d"],
  sms:  ["MASTER SYSTEM", "#e53935", "#2e0909"], gg: ["GAME GEAR", "#3a3f4a", "#101216"], "32x": ["SEGA 32X", "#ff6a00", "#3a1700"],
  psx:  ["PLAYSTATION", "#8f9bb3", "#1a1f2b"], pce: ["PC ENGINE", "#ff7043", "#3a160a"], a2600: ["ATARI 2600", "#b5651d", "#2e1906"],
  a7800: ["ATARI 7800", "#d84315", "#2e0f05"], ngp: ["NEO GEO POCKET", "#00acc1", "#002a30"], ws: ["WONDERSWAN", "#43a047", "#0d260f"],
};

const store = {
  get(k, d) { try { const v = localStorage.getItem("rb." + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { localStorage.setItem("rb." + k, JSON.stringify(v)); },
};

let games = [], systems = [], tab = store.get("tab", "all"), query = "";

function cleanName(id) {
  let n = id.replace(/\.[^.]+$/, "");
  n = n.replace(/[_]+/g, " ").replace(/\s*[\[(][^\])]*[\])]/g, "").replace(/\s{2,}/g, " ").trim();
  return n || id;
}
function sysName(id) { const s = systems.find(x => x.id === id); return s ? s.name : id; }
function fmtSize(b) { return b > 1 << 30 ? (b / (1 << 30)).toFixed(1) + " GB" : b > 1 << 20 ? Math.round(b / (1 << 20)) + " MB" : Math.max(1, Math.round(b / 1024)) + " KB"; }

function load() {
  try { systems = JSON.parse(N.systems()); } catch (e) { systems = []; }
  try { games = JSON.parse(N.games()); } catch (e) { games = []; }
  const meta = store.get("meta", {});
  games.forEach(g => { const m = meta[g.id] || {}; g.name = m.name || cleanName(g.id); g.fav = !!m.fav; g.last = m.last || 0; });
  games.sort((a, b) => a.name.localeCompare(b.name, "pt"));
}
function setMeta(id, patch) { const m = store.get("meta", {}); m[id] = Object.assign(m[id] || {}, patch); store.set("meta", m); }

/* ------------------------------------------------------------------ capa */
function coverHtml(g) {
  const look = SYS_LOOK[g.sys] || [g.sys.toUpperCase(), "#555", "#111"];
  if (g.cover) return `<div class="cover"><img src="${esc(g.cover)}" loading="lazy" alt=""><span class="badge">${esc(look[0])}</span></div>`;
  return `<div class="cover" style="background:linear-gradient(160deg,${look[1]} 0%,${look[2]} 75%)">
    <div class="art"><span class="sys">${esc(look[0])}</span><span class="ttl">${esc(g.name)}</span></div></div>`;
}
function cardHtml(g, i) {
  return `<button class="card nav" data-id="${esc(g.id)}" data-i="${i}">
    ${coverHtml(g)}${g.fav ? '<span class="fav">★</span>' : ""}
    <div class="meta"><div class="n">${esc(g.name)}</div><div class="s">${esc(sysName(g.sys))}${g.auto ? " · salvo" : ""}</div></div></button>`;
}

/* ------------------------------------------------------------------ biblioteca */
function render() {
  load();
  const counts = {};
  games.forEach(g => { counts[g.sys] = (counts[g.sys] || 0) + 1; });
  const tabs = [["all", "Todos", games.length]];
  if (games.some(g => g.fav)) tabs.push(["fav", "Favoritos", games.filter(g => g.fav).length]);
  systems.forEach(s => { if (counts[s.id]) tabs.push([s.id, s.name, counts[s.id]]); });
  if (!tabs.some(t => t[0] === tab)) tab = "all";
  $("#tabs").innerHTML = tabs.map(t => `<button class="tab nav ${t[0] === tab ? "on" : ""}" data-tab="${t[0]}">${esc(t[1])}<small>${t[2]}</small></button>`).join("");
  $("#tabs").classList.toggle("hidden", games.length === 0);

  const main = $("#main");
  if (!games.length) {
    main.innerHTML = `<div class="empty"><img src="img/icon.png" alt="">
      <div class="big">Nenhum jogo ainda</div>
      <div>Adicione seus jogos direto do celular — sem limite de tamanho.</div>
      <ol><li>Toque no botão <b>+</b> lá embaixo.</li>
      <li>Escolha os arquivos dos jogos (pode marcar vários; .zip também vale).</li>
      <li>Na primeira vez de cada console o app baixa o emulador (precisa de internet só nessa hora).</li></ol>
      <button class="btn main nav" id="emptyAdd">Adicionar jogos</button></div>`;
    $("#emptyAdd").onclick = () => N.importGames();
    return;
  }
  let list = games;
  if (tab === "fav") list = list.filter(g => g.fav);
  else if (tab !== "all") list = list.filter(g => g.sys === tab);
  if (query) { const q = norm(query); list = list.filter(g => norm(g.name).includes(q)); }

  let html = "";
  const recent = games.filter(g => g.last).sort((a, b) => b.last - a.last).slice(0, 8);
  if (!query && tab === "all" && recent.length) {
    html += `<h2>Continuar jogando</h2><div class="recent">${recent.map(g => cardHtml(g, games.indexOf(g))).join("")}</div>`;
  }
  html += `<h2>${tab === "all" ? "Todos os jogos" : tab === "fav" ? "Favoritos" : esc(sysName(tab))}</h2>`;
  html += list.length ? `<div class="grid">${list.map(g => cardHtml(g, games.indexOf(g))).join("")}</div>`
    : `<div class="empty">Nenhum jogo encontrado.</div>`;
  main.innerHTML = html;
}
function norm(s) { return s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, ""); }

document.addEventListener("click", e => {
  const t = e.target.closest("[data-tab]");
  if (t) { tab = t.dataset.tab; store.set("tab", tab); render(); focusFirst("#tabs .tab.on"); return; }
  const c = e.target.closest(".card[data-id]");
  if (c) openGame(c.dataset.id);
});

$("#btnAdd").onclick = () => N.importGames();
$("#btnSearch").onclick = () => {
  const sb = $("#searchbar"); sb.classList.toggle("hidden");
  if (!sb.classList.contains("hidden")) $("#search").focus(); else { query = ""; $("#search").value = ""; render(); }
};
$("#search").oninput = e => { query = e.target.value; render(); };
$("#btnSettings").onclick = () => openSettings();

/* ------------------------------------------------------------------ jogo */
function openGame(id) {
  const g = games.find(x => x.id === id); if (!g) return;
  const sheet = $("#sheet");
  sheet.innerHTML = `${coverHtml(g)}<h3>${esc(g.name)}</h3>
    <div class="sub">${esc(sysName(g.sys))} · ${fmtSize(g.size)}</div>
    <button class="btn main nav" id="gPlay">${g.auto ? "Continuar de onde parou" : "Jogar"}</button>
    ${g.auto ? '<button class="btn nav" id="gFresh">Começar do início</button>' : ""}
    <div class="row2"><button class="btn nav" id="gFav">${g.fav ? "★ Favorito" : "☆ Favoritar"}</button>
    <button class="btn nav" id="gRen">Renomear</button></div>
    <button class="btn danger nav" id="gDel">Apagar do celular</button>`;
  showSheet();
  $("#gPlay").onclick = () => play(g, false);
  if (g.auto) $("#gFresh").onclick = () => play(g, true);
  $("#gFav").onclick = () => { setMeta(g.id, { fav: !g.fav }); hideSheet(); render(); };
  $("#gRen").onclick = () => {
    const n = prompt("Nome do jogo:", g.name);
    if (n && n.trim()) { setMeta(g.id, { name: n.trim() }); hideSheet(); render(); }
  };
  $("#gDel").onclick = () => confirmBox("Apagar jogo?", `"${esc(g.name)}" e os saves dele serão apagados do celular.`, "Apagar", () => {
    N.deleteGame(g.id); hideSheet(); render(); toast("Jogo apagado");
  });
  focusFirst("#gPlay");
}
function play(g, fresh) {
  setMeta(g.id, { last: Date.now() });
  hideSheet();
  N.play(g.id, !!fresh);
}

function showSheet() { $("#sheetBg").classList.remove("hidden"); }
function hideSheet() { $("#sheetBg").classList.add("hidden"); }
$("#sheetBg").addEventListener("click", e => { if (e.target.id === "sheetBg") hideSheet(); });

function modal(html) { $("#modal").innerHTML = html; $("#modalBg").classList.remove("hidden"); }
function hideModal() { $("#modalBg").classList.add("hidden"); }
function confirmBox(title, text, ok, fn) {
  modal(`<h3>${title}</h3><p>${text}</p><div class="row2"><button class="btn nav" id="mNo">Cancelar</button><button class="btn main nav" id="mYes">${ok}</button></div>`);
  $("#mNo").onclick = hideModal; $("#mYes").onclick = () => { hideModal(); fn(); };
  focusFirst("#mNo");
}
function alertBox(title, text) {
  modal(`<h3>${title}</h3><p>${text}</p><button class="btn main nav" id="mOk">Ok</button>`);
  $("#mOk").onclick = hideModal; focusFirst("#mOk");
}

let toastT;
function toast(s, ms) {
  const t = $("#toast"); t.textContent = s; t.classList.remove("hidden");
  clearTimeout(toastT); toastT = setTimeout(() => t.classList.add("hidden"), ms || 2600);
}

/* ------------------------------------------------------------------ chamadas do Java */
const RB = window.RB = {
  refresh() {
    if (!$("#settings").classList.contains("hidden")) return;
    render();
    const crashed = N.crashed();
    if (crashed) alertBox("O jogo fechou sozinho", `"${esc(cleanName(crashed))}" fechou de repente. O salvamento automático dele foi descartado por segurança (os saves do próprio jogo continuam).<br><br>Se acontecer de novo: feche outros apps e tente "Começar do início".`);
  },
  toast,
  importProgress(i, n, name) { toast(`Copiando ${i}/${n}: ${name}`, 60000); },
  importDone(ok, bad) {
    $("#toast").classList.add("hidden");
    render();
    if (bad.length) alertBox(ok.length ? `${ok.length} jogo(s) adicionado(s)` : "Nada foi adicionado", (ok.length ? "Mas alguns arquivos ficaram de fora:<br>" : "") + bad.map(esc).join("<br>"));
    else if (ok.length) toast(ok.length === 1 ? "Jogo adicionado!" : ok.length + " jogos adicionados!");
  },
  coreProgress(name, pct, msg) {
    if (pct >= 100) { hideModal(); return; }
    if ($("#coreBox")) {
      $("#coreBar").classList.toggle("indet", pct < 0);
      $("#coreBar i").style.width = Math.max(0, pct) + "%";
      $("#coreMsg").textContent = msg ? msg + (pct >= 0 ? ` · ${pct}%` : "") : "";
      return;
    }
    modal(`<div id="coreBox"><h3>Baixando o emulador</h3><p>${esc(name)} — só na primeira vez.</p>
      <div class="bar indet" id="coreBar"><i></i></div><p id="coreMsg"></p></div>`);
  },
  coreError(msg) { alertBox("Não deu para baixar o emulador", esc(msg)); },
  padConnected(name, on) {
    updatePadBar();
    if (on) toast("Controle conectado: " + name);
    if (padUi.refresh) padUi.refresh();
  },
  raw(ev) { if (padUi.onRaw) padUi.onRaw(ev); },
  nav(a) { navigate(a); },
  back() {
    if (!$("#modalBg").classList.contains("hidden")) { if (!$("#coreBox")) hideModal(); return true; }
    if (!$("#sheetBg").classList.contains("hidden")) { hideSheet(); return true; }
    if (padUi.close) { padUi.close(); return true; }
    if (!$("#settings").classList.contains("hidden")) { closeSettings(); return true; }
    if (!$("#searchbar").classList.contains("hidden")) { $("#btnSearch").click(); return true; }
    return false;
  },
};

function updatePadBar() {
  let list = [];
  try { list = JSON.parse(N.controllers()).filter(c => c.type === "controle"); } catch (e) { }
  const bar = $("#padbar");
  if (list.length) {
    bar.innerHTML = `<svg viewBox="0 0 24 24"><rect x="2" y="7" width="20" height="10" rx="5"/><path d="M7 10v4M5 12h4"/><circle cx="16" cy="11" r="1"/><circle cx="18" cy="13" r="1"/></svg>
      <span>${esc(list[0].name)} conectado · use o direcional e o botão de baixo para escolher</span>`;
    bar.classList.remove("hidden");
  } else bar.classList.add("hidden");
}

/* ------------------------------------------------------------------ navegação pelo controle */
function visibleNav() {
  let root = document;
  if (!$("#modalBg").classList.contains("hidden")) root = $("#modal");
  else if (!$("#sheetBg").classList.contains("hidden")) root = $("#sheet");
  else if (!$("#settings").classList.contains("hidden")) root = $("#settings");
  return $$(".nav", root).filter(el => el.offsetParent !== null || el.classList.contains("fab"));
}
function focusEl(el) {
  $$(".nav.focus").forEach(x => x.classList.remove("focus"));
  if (!el) return;
  el.classList.add("focus"); el.focus({ preventScroll: true });
  el.scrollIntoView({ block: "nearest", inline: "nearest", behavior: "smooth" });
}
function focusFirst(sel) { const el = $(sel); if (el && document.body.classList.contains("padmode")) focusEl(el); }
function current() { const f = $(".nav.focus"); return f && visibleNav().includes(f) ? f : null; }

function navigate(a) {
  document.body.classList.add("padmode");
  const items = visibleNav();
  let cur = current();
  if (!cur) { focusEl(items.find(x => x.classList.contains("card")) || items[0]); return; }
  if (a === "ok") { cur.click(); setTimeout(() => { if (!current()) focusEl(visibleNav()[0]); }, 60); return; }
  if (a === "back") { if (!RB.back()) toast("Use o botão Início do celular para sair"); return; }
  if (a === "opt") { $("#btnSettings").click(); return; }
  if (a === "fav") { if (cur.dataset.id) { const g = games.find(x => x.id === cur.dataset.id); setMeta(g.id, { fav: !g.fav }); render(); toast(g.fav ? "Removido dos favoritos" : "Favoritado"); } return; }
  if (a === "prevtab" || a === "nexttab") {
    const tabs = $$("#tabs .tab"); const i = tabs.findIndex(t => t.classList.contains("on"));
    const n = tabs[(i + (a === "nexttab" ? 1 : tabs.length - 1)) % tabs.length]; if (n) n.click(); return;
  }
  if (a === "menu") return;
  // movimento espacial: o item mais perto na direção
  const r = cur.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
  let best = null, bd = 1e9;
  items.forEach(el => {
    if (el === cur) return;
    const q = el.getBoundingClientRect(), x = q.left + q.width / 2, y = q.top + q.height / 2;
    const dx = x - cx, dy = y - cy;
    let main, side;
    if (a === "up") { if (dy >= -4) return; main = -dy; side = Math.abs(dx); }
    else if (a === "down") { if (dy <= 4) return; main = dy; side = Math.abs(dx); }
    else if (a === "left") { if (dx >= -4) return; main = -dx; side = Math.abs(dy); }
    else { if (dx <= 4) return; main = dx; side = Math.abs(dy); }
    const d = main + side * 2.2;
    if (d < bd) { bd = d; best = el; }
  });
  if (best) focusEl(best);
  else if (cur.type === "range") { cur.value = +cur.value + (a === "right" ? 5 : a === "left" ? -5 : 0); cur.dispatchEvent(new Event("input")); }
}
document.addEventListener("touchstart", () => { document.body.classList.remove("padmode"); $$(".nav.focus").forEach(x => x.classList.remove("focus")); }, { passive: true });

/* ------------------------------------------------------------------ ajustes */
function openSettings() {
  const p = $("#settings");
  let st = {}; try { st = JSON.parse(N.storage()); } catch (e) { }
  const sc = N.getInt("touchScale", 100), al = N.getInt("touchAlpha", 55);
  p.innerHTML = `<header class="top"><button class="icon nav" id="sBack"><svg viewBox="0 0 24 24"><path d="M15 18l-6-6 6-6"/></svg></button>
    <div class="brand" style="font-size:21px">Ajustes</div></header>
    <div class="sec"><h4>Controle físico (USB / Bluetooth)</h4>
      <div id="devList"></div>
      <button class="item nav" id="sPadCfg"><div class="t">Configurar botões<small>Aperte cada botão do seu controle para ensinar o app</small></div><span class="pill" id="padState"></span></button>
      <button class="item nav" id="sPadTest"><div class="t">Testar controle<small>Mostra o que o celular recebe de cada botão</small></div></button>
      <button class="item nav" id="sStick"><div class="t">Analógico também move o direcional<small>Em consoles sem analógico (NES, SNES, Mega...)</small></div><span class="switch ${N.stickAsDpad() ? "on" : ""}"></span></button>
      <button class="item nav" id="sPadReset"><div class="t">Voltar os botões ao padrão</div></button>
      <p style="color:var(--dim);font-size:12.5px;margin:8px 0 2px">No jogo: botão Menu/Home do controle, Start+Select juntos ou "voltar" do celular abrem o menu.</p>
    </div>
    <div class="sec"><h4>Controles de toque</h4>
      <div class="item"><div class="t">Tamanho <small id="scV">${sc}%</small><input class="nav" type="range" id="sScale" min="70" max="150" step="5" value="${sc}"></div></div>
      <div class="item"><div class="t">Transparência <small id="alV">${al}%</small><input class="nav" type="range" id="sAlpha" min="20" max="100" step="5" value="${al}"></div></div>
    </div>
    <div class="sec"><h4>Jogo</h4>
      <button class="item nav" id="sSound"><div class="t">Som dos jogos</div><span class="switch ${N.getBool("sound", true) ? "on" : ""}"></span></button>
    </div>
    <div class="sec"><h4>Emuladores</h4>
      <p style="color:var(--dim);font-size:12.5px;margin:8px 0">Baixados automaticamente na primeira vez de cada console.</p>
      ${systems.map(s => `<div class="item"><div class="t">${esc(s.name)}<small>${esc(s.exts.split(" ").map(x => "." + x).join(" "))}</small></div>
        <span class="pill ${s.installed ? "ok" : ""}">${!s.ok ? "só 64 bits" : s.installed ? "instalado" : "baixa ao jogar"}</span></div>`).join("")}
      <button class="item nav" id="sDelCores"><div class="t">Apagar emuladores baixados<small>${fmtSize(st.cores || 0)} · baixam de novo quando precisar</small></div></button>
    </div>
    <div class="sec"><h4>Sobre</h4>
      <div class="item"><div class="t">RetroBox ${esc(N.version())}<small>Jogos: ${fmtSize(st.games || 0)} · livre no celular: ${fmtSize(st.free || 0)} · ${esc(N.abi())}</small></div></div>
    </div>`;
  p.classList.remove("hidden");
  renderDevices();
  $("#sBack").onclick = closeSettings;
  $("#sPadCfg").onclick = padWizard;
  $("#sPadTest").onclick = padTest;
  $("#sStick").onclick = e => { const on = !N.stickAsDpad(); N.setStickAsDpad(on); $(".switch", e.currentTarget).classList.toggle("on", on); };
  $("#sPadReset").onclick = () => confirmBox("Voltar ao padrão?", "Os botões que você configurou serão esquecidos.", "Voltar ao padrão", () => { N.setPadMap(""); renderDevices(); toast("Botões no padrão"); });
  $("#sSound").onclick = e => { const on = !N.getBool("sound", true); N.setBool("sound", on); $(".switch", e.currentTarget).classList.toggle("on", on); };
  $("#sScale").oninput = e => { N.setInt("touchScale", +e.target.value); $("#scV").textContent = e.target.value + "%"; };
  $("#sAlpha").oninput = e => { N.setInt("touchAlpha", +e.target.value); $("#alV").textContent = e.target.value + "%"; };
  $("#sDelCores").onclick = () => confirmBox("Apagar emuladores?", "Eles serão baixados de novo quando você abrir um jogo.", "Apagar", () => { N.deleteCores(); closeSettings(); openSettings(); });
  padUi.refresh = renderDevices;
  focusFirst("#sPadCfg");
}
function closeSettings() { $("#settings").classList.add("hidden"); padUi.refresh = null; render(); }
function renderDevices() {
  const el = $("#devList"); if (!el) return;
  let list = []; try { list = JSON.parse(N.controllers()); } catch (e) { }
  el.innerHTML = list.length ? list.map(c => `<div class="dev"><span class="dot"></span><div><b>${esc(c.name)}</b><br><small style="color:var(--dim)">${esc(c.type)}</small></div></div>`).join("")
    : `<p style="color:var(--dim);font-size:13.5px">Nenhum controle conectado. Ligue o controle pelo USB (com adaptador OTG) ou pareie pelo Bluetooth do celular.</p>`;
  const custom = N.padMap() !== N.padDefaults();
  const ps = $("#padState"); if (ps) ps.textContent = custom ? "personalizado" : "padrão";
}

/* ------------------------------------------------------------------ desenho do controle */
const PAD_SVG = `<svg class="padpic" viewBox="0 0 380 200">
  <rect x="10" y="40" width="360" height="140" rx="70" fill="#17123a" stroke="#3a3180" stroke-width="2"/>
  <rect class="k" data-b="10" x="40" y="8" width="90" height="26" rx="12"/><text x="85" y="26">L</text>
  <rect class="k" data-b="12" x="140" y="8" width="40" height="26" rx="10"/><text x="160" y="26">L2</text>
  <rect class="k" data-b="13" x="200" y="8" width="40" height="26" rx="10"/><text x="220" y="26">R2</text>
  <rect class="k" data-b="11" x="250" y="8" width="90" height="26" rx="12"/><text x="295" y="26">R</text>
  <rect class="k" data-b="4" x="76" y="70" width="28" height="30" rx="5"/>
  <rect class="k" data-b="5" x="76" y="126" width="28" height="30" rx="5"/>
  <rect class="k" data-b="6" x="46" y="99" width="32" height="28" rx="5"/>
  <rect class="k" data-b="7" x="102" y="99" width="32" height="28" rx="5"/>
  <rect class="k" data-b="2" x="150" y="104" width="34" height="16" rx="8"/><text x="167" y="138" style="font-size:10px">SELECT</text>
  <rect class="k" data-b="3" x="196" y="104" width="34" height="16" rx="8"/><text x="213" y="138" style="font-size:10px">START</text>
  <circle class="k" data-b="16" cx="190" cy="74" r="12"/><text x="190" y="78" style="font-size:10px">≡</text>
  <circle class="k" data-b="9" cx="300" cy="78" r="17"/><text x="300" y="83">X</text>
  <circle class="k" data-b="1" cx="266" cy="112" r="17"/><text x="266" y="117">Y</text>
  <circle class="k" data-b="8" cx="334" cy="112" r="17"/><text x="334" y="117">A</text>
  <circle class="k" data-b="0" cx="300" cy="146" r="17"/><text x="300" y="151">B</text>
  <circle class="k" data-b="14" cx="150" cy="160" r="12"/><text x="150" y="164" style="font-size:10px">L3</text>
  <circle class="k" data-b="15" cx="230" cy="160" r="12"/><text x="230" y="164" style="font-size:10px">R3</text>
</svg>`;

const padUi = { onRaw: null, close: null, refresh: null };
const BIT_NAMES = ["B", "Y", "Select", "Start", "Cima", "Baixo", "Esquerda", "Direita", "A", "X", "L", "R", "L2", "R2", "L3", "R3", "Menu"];
const WIZ_ORDER = [
  [4, "CIMA no direcional"], [5, "BAIXO no direcional"], [6, "ESQUERDA no direcional"], [7, "DIREITA no direcional"],
  [8, "o botão <b>A</b> (o da direita)"], [0, "o botão <b>B</b> (o de baixo)"], [9, "o botão <b>X</b> (o de cima)"], [1, "o botão <b>Y</b> (o da esquerda)"],
  [10, "o botão <b>L</b> (ombro esquerdo)"], [11, "o botão <b>R</b> (ombro direito)"], [12, "o gatilho <b>L2</b>"], [13, "o gatilho <b>R2</b>"],
  [3, "o botão <b>START</b>"], [2, "o botão <b>SELECT</b>"], [14, "o <b>L3</b> (apertar o analógico esquerdo)"], [15, "o <b>R3</b> (apertar o analógico direito)"],
  [16, "o botão que abre o <b>MENU</b> (ex.: Home/Guia)"],
];
function rawKey(ev) { return ev.t === "k" ? "k" + ev.code : "a" + ev.axis + ev.dir; }
function rawLabel(ev) { return ev.t === "k" ? ev.name + " (" + ev.code + ")" : "eixo " + ev.name + ev.dir; }

function padWizard() {
  const defaults = JSON.parse(N.padDefaults());
  const result = {};
  let step = 0, lastAt = 0;
  N.padRaw(true);
  modal(`<h3>Configurar botões</h3><div id="wzPic">${PAD_SVG}</div>
    <div class="ask-big" id="wzAsk"></div><p id="wzInfo" style="text-align:center;min-height:22px"></p>
    <div class="row2"><button class="btn" id="wzSkip">Pular</button><button class="btn" id="wzCancel">Cancelar</button></div>
    <p style="font-size:12px;text-align:center">Toque em "Pular" para manter o padrão daquele botão.</p>`);
  const show = () => {
    if (step >= WIZ_ORDER.length) return finish();
    const [bit, txt] = WIZ_ORDER[step];
    $("#wzAsk").innerHTML = `Aperte ${txt}`;
    $$("#wzPic .k").forEach(k => k.classList.toggle("ask", +k.dataset.b === bit));
    $("#wzInfo").textContent = `${step + 1} de ${WIZ_ORDER.length}`;
  };
  const assign = key => {
    const bit = WIZ_ORDER[step][0];
    Object.keys(result).forEach(k => { if (k === key) delete result[k]; });
    result[key] = bit;
    step++; show();
  };
  const skip = () => {
    const bit = WIZ_ORDER[step][0];
    Object.keys(defaults).forEach(k => { if (defaults[k] === bit && !(k in result)) result[k] = bit; });
    step++; show();
  };
  const finish = () => {
    // eixos do chapéu continuam valendo para o direcional, se não foram usados para outra coisa
    ["a15-", "a15+", "a16-", "a16+"].forEach(k => { if (!(k in result) && defaults[k] != null) result[k] = defaults[k]; });
    N.setPadMap(JSON.stringify(result));
    close();
    toast("Controle configurado!");
    renderDevices();
  };
  const close = () => { N.padRaw(false); padUi.onRaw = null; padUi.close = null; hideModal(); };
  padUi.onRaw = ev => {
    if (!ev.down) return;
    const now = Date.now(); if (now - lastAt < 250) return; lastAt = now;
    $("#wzInfo").textContent = "Recebido: " + rawLabel(ev);
    setTimeout(() => assign(rawKey(ev)), 150);
  };
  padUi.close = close;
  $("#wzSkip").onclick = skip;
  $("#wzCancel").onclick = close;
  show();
}

function padTest() {
  const map = JSON.parse(N.padMap());
  N.padRaw(true);
  modal(`<h3>Testar controle</h3>${PAD_SVG}<div class="log" id="tLog">Aperte os botões do controle...\n</div>
    <button class="btn main" id="tClose">Fechar</button>
    <p style="font-size:12px">Se nada aparecer ao apertar, o celular não está recebendo o controle: confira o cabo/adaptador OTG (alguns celulares pedem para ligar "OTG" nas configurações).</p>`);
  const held = {};
  padUi.onRaw = ev => {
    const key = rawKey(ev);
    let bit = map[key];
    if (bit == null && ev.t === "k" && ev.code === 4 && ev.gp) bit = 0;
    const log = $("#tLog");
    log.textContent += `${ev.down ? "▼" : "▲"} ${rawLabel(ev)}  →  ${bit != null ? BIT_NAMES[bit] : "(sem função)"}   [${ev.dev}]\n`;
    log.scrollTop = 1e9;
    if (bit != null) { held[bit] = ev.down; $$("#modal .k").forEach(k => { if (+k.dataset.b === bit) k.classList.toggle("on", !!ev.down); }); }
  };
  const close = () => { N.padRaw(false); padUi.onRaw = null; padUi.close = null; hideModal(); };
  padUi.close = close;
  $("#tClose").onclick = close;
}

/* ------------------------------------------------------------------ início */
updatePadBar();
RB.refresh();

/* Simulação para abrir no navegador do PC (testes). */
function mockNative() {
  const mem = { map: "", cfg: {} };
  const defs = '{"k96":0,"k97":8}';
  const fake = [
    { id: "Super Mario World (USA).sfc", sys: "snes", size: 524288, mtime: 0, cover: "", auto: true },
    { id: "Super Mario 64 (U) [!].z64", sys: "n64", size: 8388608, mtime: 0, cover: "", auto: false },
    { id: "New Super Mario Bros.nds", sys: "nds", size: 33554432, mtime: 0, cover: "", auto: false },
    { id: "Sonic_the_Hedgehog.md", sys: "md", size: 524288, mtime: 0, cover: "", auto: false },
    { id: "Pokemon Emerald.gba", sys: "gba", size: 16777216, mtime: 0, cover: "", auto: false },
  ];
  const sys = [["nes", "Nintendo (NES)", "nes"], ["snes", "Super Nintendo", "sfc smc"], ["n64", "Nintendo 64", "n64 z64 v64"], ["gba", "Game Boy Advance", "gba"],
    ["nds", "Nintendo DS", "nds"], ["3ds", "Nintendo 3DS", "3ds cci"], ["md", "Mega Drive", "md gen bin"], ["psx", "PlayStation", "cue chd pbp"]];
  return {
    systems: () => JSON.stringify(sys.map(s => ({ id: s[0], name: s[1], exts: s[2], installed: s[0] === "snes", ok: true }))),
    games: () => JSON.stringify(location.hash === "#vazio" ? [] : fake),
    importGames() { RB.importDone(["teste.nes"], ["foto.jpg: formato não reconhecido"]); },
    deleteGame: () => true, play(id) { RB.coreProgress("Nintendo 64", 42, "3 MB"); },
    crashed: () => "", padMap: () => mem.map || defs, padDefaults: () => defs, setPadMap(j) { mem.map = j; },
    stickAsDpad: () => true, setStickAsDpad() { }, padRaw() { },
    controllers: () => JSON.stringify(location.hash === "#pad" ? [{ name: "USB Gamepad", type: "controle" }] : []),
    getInt: (k, d) => mem.cfg[k] ?? d, setInt(k, v) { mem.cfg[k] = v; }, getBool: (k, d) => mem.cfg[k] ?? d, setBool(k, v) { mem.cfg[k] = v; },
    storage: () => '{"games":123456789,"cores":23456789,"free":9876543210}', deleteCores() { }, version: () => "4.0", abi: () => "arm64-v8a",
  };
}
