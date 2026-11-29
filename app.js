(() => {
  "use strict";

  /* ---------------- constants ---------------- */
  const KEY = "scholarship-garage:v1";
  const PREF = "scholarship-garage:prefs";
  const NAME = "Johnny";

  const STATUSES = [
    { id: "idea", label: "Not started" },
    { id: "progress", label: "In progress" },
    { id: "submitted", label: "Submitted" },
    { id: "awarded", label: "Awarded" },
    { id: "rejected", label: "Not selected" },
    { id: "skipped", label: "Skipped" },
  ];
  const STATUS = Object.fromEntries(STATUSES.map(s => [s.id, s]));

  const ACCESS = {
    "": { label: "Website not checked", cls: "" },
    ok: { label: "Website works fine", cls: "ok" },
    account: { label: "Needs a login", cls: "account" },
    hard: { label: "Website is confusing", cls: "hard" },
    broken: { label: "Website broken / down", cls: "broken" },
  };

  const QUICK_REQS = ["Essay", "Transcript", "Recommendation letter", "Resume", "FAFSA / SAR", "Photo", "Proof of enrollment", "Interview", "Community service hours"];

  // Original paint colors inspired by the classic hypercar palettes.
  const PAINTS = [
    { id: "rosso", name: "Rosso red", body: ["#ff4d4d", "#d10f1f", "#5c0008"], accent: "#e3102b", accent2: "#ff5a5a", glow: "rgba(227,16,43,.45)", on: "#fff" },
    { id: "verde", name: "Verde lime", body: ["#d4ff6a", "#6fd114", "#1c4600"], accent: "#6fd114", accent2: "#a8ff4d", glow: "rgba(111,209,20,.42)", on: "#0b1300" },
    { id: "giallo", name: "Giallo yellow", body: ["#fff07a", "#f5bd00", "#5c4300"], accent: "#f5bd00", accent2: "#ffd94d", glow: "rgba(245,189,0,.42)", on: "#1a1200" },
    { id: "arancio", name: "Arancio orange", body: ["#ffb36b", "#ff6a00", "#5c2000"], accent: "#ff6a00", accent2: "#ff9a4d", glow: "rgba(255,106,0,.45)", on: "#fff" },
    { id: "bleu", name: "French racing blue", body: ["#7fb4ff", "#1450d1", "#04163d"], accent: "#2d6cff", accent2: "#6aa0ff", glow: "rgba(45,108,255,.45)", on: "#fff" },
    { id: "ghost", name: "Ghost silver", body: ["#ffffff", "#b9bec7", "#3d4148"], accent: "#aeb6c4", accent2: "#e3e7ee", glow: "rgba(200,206,216,.35)", on: "#111" },
    { id: "carbon", name: "Carbon black & gold", body: ["#55555e", "#1a1a1f", "#000000"], accent: "#d8b56a", accent2: "#f0d595", glow: "rgba(216,181,106,.38)", on: "#1a1200" },
  ];

  const TIERS = [
    [1000, "Porsche class"], [2500, "Ferrari class"], [5000, "Lamborghini class"],
    [10000, "Pagani class"], [25000, "Koenigsegg class"], [Infinity, "Bugatti class"],
  ];

  /* ---------------- helpers ---------------- */
  const $ = s => document.querySelector(s);
  const $$ = s => Array.from(document.querySelectorAll(s));
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  const money = n => "$" + Math.round(Number(n) || 0).toLocaleString();
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;

  function parseDate(s) {
    if (!s || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return null;
    const [y, m, d] = s.split("-").map(Number);
    return new Date(y, m - 1, d);
  }
  function today() { const t = new Date(); return new Date(t.getFullYear(), t.getMonth(), t.getDate()); }
  function daysUntil(s) { const d = parseDate(s); return d ? Math.round((d - today()) / 86400000) : null; }
  function fmtDate(s, opts = { month: "short", day: "numeric", year: "numeric" }) { const d = parseDate(s); return d ? d.toLocaleDateString(undefined, opts) : "—"; }
  function isoOffset(days) { const d = today(); d.setDate(d.getDate() + days); return d.toISOString().slice(0, 10).replace(/^(\d{4}-\d{2}-\d{2}).*$/, "$1") && `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; }
  function tier(amount) { const a = Number(amount) || 0; if (!a) return ""; return TIERS.find(([max]) => a < max)[1]; }
  function isOpen(s) { return s.status === "idea" || s.status === "progress"; }

  function dueText(s) {
    if (!s.deadline) return { text: "No deadline", cls: "due-ok" };
    const n = daysUntil(s.deadline);
    if (!isOpen(s)) return { text: fmtDate(s.deadline), cls: "due-ok" };
    if (n < 0) return { text: `Passed ${-n}d ago`, cls: "due-over" };
    if (n === 0) return { text: "Due today!", cls: "due-over" };
    if (n === 1) return { text: "Due tomorrow", cls: "due-soon" };
    if (n <= 14) return { text: `${n} days left`, cls: "due-soon" };
    return { text: fmtDate(s.deadline), cls: "due-ok" };
  }

  /* ---------------- storage ---------------- */
  function load() {
    try { const v = JSON.parse(localStorage.getItem(KEY)); return Array.isArray(v) ? v : []; } catch { return []; }
  }
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(items)); }
    catch { toast("Couldn't save in this browser. Download a backup to be safe."); }
  }
  function loadPrefs() { try { return JSON.parse(localStorage.getItem(PREF)) || {}; } catch { return {}; } }
  function savePrefs() { try { localStorage.setItem(PREF, JSON.stringify(prefs)); } catch {} }

  let items = load().map(normalize);
  const prefs = Object.assign({ paint: "rosso", view: "cards", sort: "deadline" }, loadPrefs());

  function normalize(x) {
    return {
      id: x.id || uid(),
      name: String(x.name || "Untitled scholarship"),
      org: x.org || "", amount: x.amount === "" || x.amount == null ? "" : Number(x.amount) || 0,
      status: STATUS[x.status] ? x.status : "idea",
      deadline: x.deadline || "", url: x.url || "", access: ACCESS[x.access] ? x.access : "", accessNotes: x.accessNotes || "",
      reqs: Array.isArray(x.reqs) ? x.reqs.filter(r => r && r.text).map(r => ({ text: String(r.text), done: !!r.done })) : [],
      submitted: x.submitted || "", decisionDate: x.decisionDate || "", decision: x.decision || "", notes: x.notes || "",
      created: x.created || Date.now(), updated: x.updated || Date.now(),
    };
  }

  /* ---------------- paint / theme ---------------- */
  function applyPaint(id) {
    const p = PAINTS.find(p => p.id === id) || PAINTS[0];
    prefs.paint = p.id; savePrefs();
    const r = document.documentElement.style;
    r.setProperty("--accent", p.accent); r.setProperty("--accent2", p.accent2);
    r.setProperty("--accent-glow", p.glow); r.setProperty("--on-accent", p.on);
    const stops = document.querySelectorAll("#paint stop");
    p.body.forEach((c, i) => stops[i] && stops[i].setAttribute("stop-color", c));
    $$(".swatch").forEach(b => b.setAttribute("aria-checked", String(b.dataset.id === p.id)));
    window.GARAGE_PAINT = p.body[1];
    window.Car3D?.setPaint(p.body[1]);
    document.querySelector('meta[name="theme-color"]').setAttribute("content", "#0a0a0c");
  }
  function buildSwatches() {
    $("#swatches").innerHTML = PAINTS.map(p =>
      `<button class="swatch" role="radio" data-id="${p.id}" title="${esc(p.name)}" aria-label="${esc(p.name)}"
        style="background: radial-gradient(circle at 35% 30%, ${p.body[0]}, ${p.body[1]} 55%, ${p.body[2]})"></button>`).join("");
    $("#swatches").addEventListener("click", e => {
      const b = e.target.closest(".swatch"); if (!b) return;
      applyPaint(b.dataset.id);
      const wrap = $("#carWrap");
      wrap.animate?.([{ transform: "translateY(0)" }, { transform: "translateY(-10px) rotate(-1deg)" }, { transform: "translateY(0)" }], { duration: 450, easing: "cubic-bezier(.22,1,.36,1)" });
    });
  }

  /* ---------------- intro ---------------- */
  function greeting() {
    const h = new Date().getHours();
    const part = h < 5 ? "Burning the midnight oil" : h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
    $("#greeting").textContent = `${part}, ${NAME}. Welcome to your garage`;
    const open = items.filter(isOpen);
    const soon = open.filter(s => { const n = daysUntil(s.deadline); return n !== null && n >= 0 && n <= 14; })
      .sort((a, b) => parseDate(a.deadline) - parseDate(b.deadline));
    const won = items.filter(s => s.status === "awarded").reduce((t, s) => t + (Number(s.amount) || 0), 0);
    let html;
    if (!items.length) html = `Your garage is empty and ready. Hit <b>Engine start</b> to add your first scholarship.`;
    else if (soon.length) {
      const n = daysUntil(soon[0].deadline);
      html = `<b>${soon.length}</b> deadline${soon.length > 1 ? "s" : ""} in the next two weeks. Next up: <b>${esc(soon[0].name)}</b> ${n === 0 ? "today" : n === 1 ? "tomorrow" : `in ${n} days`}.`;
    } else html = `<b>${items.length}</b> scholarship${items.length > 1 ? "s" : ""} in your garage, <b>${open.length}</b> still in progress.`;
    if (won) html += ` You've won <b>${money(won)}</b> so far. 🏆`;
    $("#introStat").innerHTML = html;
  }

  function buildSpeedlines() {
    const el = $("#speedlines");
    el.innerHTML = Array.from({ length: 28 }, () => {
      const top = Math.random() * 100, w = 80 + Math.random() * 260, d = (Math.random() * .5).toFixed(2), op = (.25 + Math.random() * .6).toFixed(2);
      return `<i style="top:${top}%;width:${w}px;animation-delay:-${d}s;opacity:${op}"></i>`;
    }).join("");
  }

  let audioCtx;
  function engineSound() {
    try {
      audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
      const t = audioCtx.currentTime;
      const osc = audioCtx.createOscillator(), osc2 = audioCtx.createOscillator();
      const filt = audioCtx.createBiquadFilter(), gain = audioCtx.createGain();
      osc.type = "sawtooth"; osc2.type = "square";
      filt.type = "lowpass"; filt.frequency.setValueAtTime(600, t); filt.frequency.linearRampToValueAtTime(1800, t + 1.1);
      osc.frequency.setValueAtTime(45, t); osc.frequency.exponentialRampToValueAtTime(140, t + .35);
      osc.frequency.exponentialRampToValueAtTime(90, t + .6); osc.frequency.exponentialRampToValueAtTime(260, t + 1.3);
      osc2.frequency.setValueAtTime(22.5, t); osc2.frequency.exponentialRampToValueAtTime(130, t + 1.3);
      gain.gain.setValueAtTime(0.0001, t); gain.gain.exponentialRampToValueAtTime(.07, t + .08);
      gain.gain.setValueAtTime(.07, t + 1.1); gain.gain.exponentialRampToValueAtTime(.0001, t + 1.6);
      osc.connect(filt); osc2.connect(filt); filt.connect(gain); gain.connect(audioCtx.destination);
      osc.start(t); osc2.start(t); osc.stop(t + 1.7); osc2.stop(t + 1.7);
    } catch {}
  }

  let busy = false;
  function switchScene(fromId, toId, back) {
    const from = $("#" + fromId), to = $("#" + toId);
    if (reduced) { from.classList.remove("active"); to.classList.add("active"); return; }
    from.classList.add("leaving"); if (back) from.classList.add("back");
    to.classList.add("entering"); if (back) to.classList.add("back");
    from.classList.remove("active"); to.classList.add("active");
    scrollTo(0, 0);
    setTimeout(() => {
      from.classList.remove("leaving", "back"); to.classList.remove("entering", "back");
    }, 1080);
  }

  function enterApp() {
    if (busy) return; busy = true;
    render();
    if (reduced) { switchScene("intro", "app"); document.body.classList.add("in-app"); window.Car3D?.pause(); busy = false; return; }
    engineSound();
    document.body.classList.add("revving");
    window.Car3D?.rev();
    setTimeout(() => { document.body.classList.remove("revving"); document.body.classList.add("launching"); window.Car3D?.launch(); }, 650);
    setTimeout(() => {
      switchScene("intro", "app");
      document.body.classList.add("in-app");
    }, 1150);
    setTimeout(() => { document.body.classList.remove("launching"); window.Car3D?.pause(); busy = false; }, 2100);
  }
  function backToIntro() {
    if (busy) return; busy = true;
    greeting();
    document.body.classList.remove("in-app");
    switchScene("app", "intro", true);
    // replay the car's entrance
    const w = $("#carWrap"); w.style.animation = "none"; void w.offsetWidth; w.style.animation = "";
    window.Car3D?.reset();
    setTimeout(() => { busy = false; }, 1100);
  }

  /* ---------------- rendering ---------------- */
  const ARC = "M18.43 84 A48 48 0 1 1 101.57 84";
  function gauge(label, valueText, frac, color) {
    const f = Math.max(0, Math.min(1, frac || 0));
    return `<div class="gauge">
      <svg viewBox="0 0 120 96" aria-hidden="true">
        <path class="track" d="${ARC}" pathLength="100"/>
        <path class="val" d="${ARC}" pathLength="100" stroke="${color}" stroke-dasharray="100" stroke-dashoffset="100" data-off="${100 - f * 100}"
          style="filter:drop-shadow(0 0 6px ${color})"/>
        ${Array.from({ length: 9 }, (_, i) => { const a = (150 + i * 30) * Math.PI / 180; return `<line x1="${60 + 38 * Math.cos(a)}" y1="${60 + 38 * Math.sin(a)}" x2="${60 + 33 * Math.cos(a)}" y2="${60 + 33 * Math.sin(a)}" stroke="rgba(255,255,255,.3)" stroke-width="1.5"/>`; }).join("")}
        <g class="needle" style="transform:rotate(-120deg)" data-rot="${-120 + f * 240}">
          <line x1="60" y1="60" x2="60" y2="26" stroke="${color}" stroke-width="3" stroke-linecap="round"/>
        </g>
        <circle cx="60" cy="60" r="6" fill="#222" stroke="${color}" stroke-width="2"/>
      </svg>
      <div class="num">${valueText}</div>
      <div class="lbl">${label}</div>
    </div>`;
  }

  function renderStats() {
    const total = items.length;
    const open = items.filter(isOpen);
    const due30 = open.filter(s => { const n = daysUntil(s.deadline); return n !== null && n >= 0 && n <= 30; }).length;
    const sent = items.filter(s => ["submitted", "awarded", "rejected"].includes(s.status)).length;
    const wonItems = items.filter(s => s.status === "awarded");
    const won = wonItems.reduce((t, s) => t + (Number(s.amount) || 0), 0);
    const potential = items.filter(s => s.status !== "rejected" && s.status !== "skipped").reduce((t, s) => t + (Number(s.amount) || 0), 0);
    const cs = getComputedStyle(document.documentElement);
    const acc = cs.getPropertyValue("--accent").trim() || "#e3102b";
    $("#stats").innerHTML =
      gauge("In the garage", total, total / Math.max(10, total), acc) +
      gauge("Due in 30 days", due30, open.length ? due30 / open.length : 0, "#ffb020") +
      gauge("Submitted", sent, total ? sent / total : 0, "#4da3ff") +
      gauge("Won", money(won), potential ? won / potential : 0, "#3ddc84") +
      gauge("Still in play", money(potential - won), potential ? (potential - won) / potential : 0, "#d8b56a");
    requestAnimationFrame(() => requestAnimationFrame(() => {
      $$("#stats .val").forEach(p => p.style.strokeDashoffset = p.dataset.off);
      $$("#stats .needle").forEach(g => g.style.transform = `rotate(${g.dataset.rot}deg)`);
    }));
  }

  function filtered() {
    const q = $("#search").value.trim().toLowerCase();
    const st = $("#filterStatus").value;
    let list = items.filter(s => (!st || s.status === st) &&
      (!q || [s.name, s.org, s.notes, s.decision, s.accessNotes, ...s.reqs.map(r => r.text)].join(" ").toLowerCase().includes(q)));
    const sort = $("#sortBy").value;
    const far = 8.64e15;
    list.sort((a, b) => {
      if (sort === "amount") return (Number(b.amount) || 0) - (Number(a.amount) || 0);
      if (sort === "name") return a.name.localeCompare(b.name);
      if (sort === "updated") return b.updated - a.updated;
      // deadline: open ones first by date, then the rest
      const ao = isOpen(a) ? 0 : 1, bo = isOpen(b) ? 0 : 1;
      if (ao !== bo) return ao - bo;
      return (parseDate(a.deadline)?.getTime() ?? far) - (parseDate(b.deadline)?.getTime() ?? far);
    });
    return list;
  }

  const STRIPE = { idea: "#b9b9c6", progress: "#ffb020", submitted: "#4da3ff", awarded: "#3ddc84", rejected: "#ff4d5e", skipped: "#666" };

  function renderCards(list) {
    $("#cards").innerHTML = list.map((s, i) => {
      const due = dueText(s), done = s.reqs.filter(r => r.done).length, pct = s.reqs.length ? Math.round(done / s.reqs.length * 100) : 0;
      const acc = ACCESS[s.access];
      const host = s.url ? safeHost(s.url) : "";
      return `<article class="card" data-id="${s.id}" tabindex="0" style="animation-delay:${Math.min(i, 12) * 55}ms">
        <span class="stripe" style="background:${STRIPE[s.status]};box-shadow:0 0 12px ${STRIPE[s.status]}"></span>
        <div class="card-top">
          <div><h3>${esc(s.name)}</h3>${s.org ? `<div class="org">${esc(s.org)}</div>` : ""}</div>
          <span class="pill s-${s.status}">${STATUS[s.status].label}</span>
        </div>
        <div class="amount">${s.amount !== "" ? money(s.amount) : "Amount TBD"}${tier(s.amount) ? `<span class="tier">${tier(s.amount)}</span>` : ""}</div>
        <div class="meta">
          <div><small>Deadline</small><span class="${due.cls}">${due.text}</span></div>
          <div><small>${s.status === "awarded" || s.status === "rejected" ? "Decision" : "Submitted"}</small><span>${
            s.status === "awarded" || s.status === "rejected" ? esc(s.decision || fmtDate(s.decisionDate)) : (s.submitted ? fmtDate(s.submitted) : "Not yet")}</span></div>
        </div>
        ${s.reqs.length ? `<div class="progress"><div class="bar"><div class="fill" style="width:${pct}%"></div></div>
          <div class="ptxt"><span>Requirements</span><span>${done}/${s.reqs.length} done</span></div></div>` : ""}
        <div class="card-foot">
          <span class="acc ${acc.cls}">● ${acc.label}</span>
          ${s.url ? `<a href="${esc(s.url)}" target="_blank" rel="noopener" data-link>${esc(host || "Website")} ↗</a>` : ""}
        </div>
      </article>`;
    }).join("");
  }

  function safeHost(u) { try { return new URL(u).hostname.replace(/^www\./, ""); } catch { return ""; } }

  function renderTable(list) {
    $("#table").innerHTML = `<thead><tr><th>Scholarship</th><th>Amount</th><th>Status</th><th>Deadline</th><th>Requirements</th><th>Website</th><th>Submitted</th><th>Decision</th></tr></thead>
      <tbody>${list.map((s, i) => {
        const due = dueText(s), done = s.reqs.filter(r => r.done).length, acc = ACCESS[s.access];
        return `<tr data-id="${s.id}" style="animation-delay:${Math.min(i, 15) * 35}ms">
          <td><b>${esc(s.name)}</b>${s.org ? `<br><span class="acc">${esc(s.org)}</span>` : ""}</td>
          <td>${s.amount !== "" ? money(s.amount) : "—"}</td>
          <td><span class="pill s-${s.status}">${STATUS[s.status].label}</span></td>
          <td class="${due.cls}">${s.deadline ? fmtDate(s.deadline) : "—"}${due.cls !== "due-ok" ? `<br><small>${due.text}</small>` : ""}</td>
          <td>${s.reqs.length ? `${done}/${s.reqs.length}` : "—"}</td>
          <td>${s.url ? `<a href="${esc(s.url)}" target="_blank" rel="noopener" data-link>Open ↗</a><br>` : ""}<span class="acc ${acc.cls}">${acc.label}</span></td>
          <td>${s.submitted ? fmtDate(s.submitted) : "—"}</td>
          <td>${s.decision ? esc(s.decision) : ""}${s.decisionDate ? `<br><span class="acc">${fmtDate(s.decisionDate)}</span>` : (s.decision ? "" : "—")}</td>
        </tr>`;
      }).join("")}</tbody>`;
  }

  function renderTimeline(list) {
    const ev = [];
    list.forEach(s => {
      if (s.deadline) ev.push({ date: s.deadline, kind: "deadline", s, text: "Deadline" });
      if (s.submitted) ev.push({ date: s.submitted, kind: "submitted", s, text: "Submitted" });
      if (s.decisionDate) ev.push({ date: s.decisionDate, kind: "decision", s, text: s.decision ? "Decision: " + s.decision : "Decision" });
    });
    ev.sort((a, b) => parseDate(a.date) - parseDate(b.date));
    if (!ev.length) { $("#timeline").innerHTML = `<p class="acc">Add deadlines or dates to see your race calendar.</p>`; return; }
    let html = "", month = "", todayShown = false, i = 0;
    const t = today();
    for (const e of ev) {
      const d = parseDate(e.date);
      if (!todayShown && d >= t) { html += `<div class="tl-today">▶ TODAY · ${t.toLocaleDateString(undefined, { month: "short", day: "numeric" })}</div>`; todayShown = true; }
      const m = d.toLocaleDateString(undefined, { month: "long", year: "numeric" });
      if (m !== month) { html += `<div class="tl-month">${m}</div>`; month = m; }
      const n = Math.round((d - t) / 86400000);
      const rel = e.kind === "deadline" && isOpen(e.s) ? (n < 0 ? ` · passed` : n === 0 ? " · today!" : ` · in ${n} day${n > 1 ? "s" : ""}`) : "";
      html += `<div class="tl-item kind-${e.kind}" data-id="${e.s.id}" style="animation-delay:${Math.min(i++, 15) * 40}ms">
        <div class="tl-date">${d.getDate()}<small>${d.toLocaleDateString(undefined, { weekday: "short" }).toUpperCase()}</small></div>
        <div class="tl-body"><b>${esc(e.s.name)}</b><span>${esc(e.text)}${rel}${e.s.amount !== "" ? " · " + money(e.s.amount) : ""}</span></div>
        <span class="pill s-${e.s.status}">${STATUS[e.s.status].label}</span>
      </div>`;
    }
    if (!todayShown) html += `<div class="tl-today">▶ TODAY · ${t.toLocaleDateString(undefined, { month: "short", day: "numeric" })}</div>`;
    $("#timeline").innerHTML = html;
  }

  function render() {
    renderStats();
    const list = filtered();
    const none = items.length === 0;
    $("#empty").hidden = !none;
    $("#views").hidden = none;
    $(".toolbar").hidden = none;
    if (!none && !list.length) {
      $("#cards").innerHTML = `<p class="acc">Nothing matches your search.</p>`;
      $("#table").innerHTML = ""; $("#timeline").innerHTML = `<p class="acc">Nothing matches your search.</p>`;
      return;
    }
    renderCards(list); renderTable(list); renderTimeline(list);
  }

  /* ---------------- views / tabs ---------------- */
  const VIEW_ORDER = ["cards", "table", "timeline"];
  function setView(v, animate = true) {
    const cur = prefs.view;
    prefs.view = v; savePrefs();
    $$(".tab").forEach(t => t.classList.toggle("active", t.dataset.view === v));
    $$(".view").forEach(el => el.classList.remove("active", "flip-in", "rev"));
    const el = $("#view-" + v);
    el.classList.add("active");
    if (animate && !reduced) { void el.offsetWidth; el.classList.add("flip-in"); if (VIEW_ORDER.indexOf(v) < VIEW_ORDER.indexOf(cur)) el.classList.add("rev"); }
  }

  /* ---------------- card tilt ---------------- */
  function bindTilt() {
    const box = $("#cards");
    box.addEventListener("pointermove", e => {
      const c = e.target.closest(".card"); if (!c || reduced || e.pointerType === "touch") return;
      const r = c.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
      c.style.transform = `perspective(900px) rotateX(${(.5 - y) * 12}deg) rotateY(${(x - .5) * 14}deg) translateZ(10px)`;
      c.style.setProperty("--mx", x * 100 + "%"); c.style.setProperty("--my", y * 100 + "%");
    });
    box.addEventListener("pointerout", e => {
      const c = e.target.closest(".card"); if (c && !c.contains(e.relatedTarget)) c.style.transform = "";
    });
    // intro car tilt
    const intro = $("#intro"), car = $("#car");
    intro.addEventListener("pointermove", e => {
      if (reduced || document.body.classList.contains("launching") || document.body.classList.contains("has3d")) return;
      const x = e.clientX / innerWidth - .5, y = e.clientY / innerHeight - .5;
      car.style.transform = `rotateY(${x * 16}deg) rotateX(${-y * 8}deg)`;
    });
  }

  /* ---------------- editor ---------------- */
  const form = $("#form");
  let editing = null, reqs = [];

  function fillStatusOptions() {
    const opts = STATUSES.map(s => `<option value="${s.id}">${s.label}</option>`).join("");
    form.status.innerHTML = opts;
    $("#filterStatus").insertAdjacentHTML("beforeend", opts);
  }

  function renderReqs() {
    $("#reqList").innerHTML = reqs.map((r, i) => `<div class="req ${r.done ? "done" : ""}">
      <input type="checkbox" data-i="${i}" ${r.done ? "checked" : ""} aria-label="Done: ${esc(r.text)}">
      <span>${esc(r.text)}</span><button type="button" data-del="${i}" aria-label="Remove ${esc(r.text)}">×</button></div>`).join("");
    const done = reqs.filter(r => r.done).length;
    $("#reqCount").textContent = reqs.length ? `· ${done} of ${reqs.length} done` : "";
    const have = new Set(reqs.map(r => r.text.toLowerCase()));
    $("#reqChips").innerHTML = QUICK_REQS.filter(q => !have.has(q.toLowerCase())).map(q => `<button type="button" class="chip" data-q="${esc(q)}">+ ${esc(q)}</button>`).join("");
  }

  function openEditor(id) {
    editing = id ? items.find(s => s.id === id) : null;
    const s = editing || normalize({ status: "idea" });
    $("#formTitle").textContent = editing ? "Edit scholarship" : "Add scholarship";
    ["name", "org", "amount", "status", "deadline", "url", "access", "accessNotes", "submitted", "decisionDate", "decision", "notes"]
      .forEach(k => form[k].value = s[k] ?? "");
    reqs = s.reqs.map(r => ({ ...r }));
    renderReqs();
    $("#deleteBtn").hidden = !editing;
    $("#modalBack").hidden = false;
    $("#modalBack").classList.remove("closing");
    setTimeout(() => form.name.focus(), 50);
  }
  function closeEditor() {
    const back = $("#modalBack");
    if (back.hidden) return;
    if (reduced) { back.hidden = true; return; }
    back.classList.add("closing");
    setTimeout(() => { back.hidden = true; back.classList.remove("closing"); }, 300);
  }
  function addReq(text) {
    text = text.trim(); if (!text) return;
    reqs.push({ text, done: false }); renderReqs();
  }

  form.addEventListener("submit", e => {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(form).entries());
    let url = (data.url || "").trim();
    if (url && !/^https?:\/\//i.test(url)) url = "https://" + url;
    // submitting a date nudges status forward if still "not started/in progress"
    let status = data.status;
    if (data.submitted && (status === "idea" || status === "progress")) status = "submitted";
    const rec = normalize({ ...(editing || {}), ...data, url, status, amount: data.amount, reqs, updated: Date.now() });
    if (editing) items[items.findIndex(s => s.id === editing.id)] = rec; else items.push(rec);
    save(); closeEditor(); render();
    toast(rec.status === "awarded" ? `🏆 ${rec.name} awarded. Nice work, ${NAME}!` : editing ? "Saved" : `${rec.name} added to your garage 🏁`);
    if (rec.status === "awarded" && (!editing || editing.status !== "awarded")) celebrate();
  });

  /* ---------------- celebrate (checkered confetti) ---------------- */
  function celebrate() {
    if (reduced) return;
    const n = 60, frag = document.createDocumentFragment();
    for (let i = 0; i < n; i++) {
      const p = document.createElement("i");
      const size = 6 + Math.random() * 8;
      Object.assign(p.style, {
        position: "fixed", left: 50 + (Math.random() - .5) * 20 + "vw", top: "-20px", width: size + "px", height: size + "px", zIndex: 70, pointerEvents: "none",
        background: i % 3 === 0 ? "#fff" : i % 3 === 1 ? "#111" : getComputedStyle(document.documentElement).getPropertyValue("--accent"),
        border: "1px solid rgba(255,255,255,.3)",
      });
      frag.appendChild(p);
      const dx = (Math.random() - .5) * innerWidth, rot = Math.random() * 1080;
      p.animate([{ transform: "translate(0,0) rotate(0)", opacity: 1 }, { transform: `translate(${dx}px, ${innerHeight + 40}px) rotate(${rot}deg)`, opacity: .8 }],
        { duration: 1600 + Math.random() * 1400, easing: "cubic-bezier(.2,.6,.4,1)" }).onfinish = () => p.remove();
    }
    document.body.appendChild(frag);
  }

  /* ---------------- toast ---------------- */
  let toastT;
  function toast(msg) {
    const t = $("#toast"); t.textContent = msg; t.classList.add("show");
    clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove("show"), 2800);
  }

  /* ---------------- backup ---------------- */
  function download(name, text, type) {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([text], { type }));
    a.download = name; document.body.appendChild(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }
  const stamp = () => new Date().toISOString().slice(0, 10);
  function exportJson() {
    download(`scholarships-backup-${stamp()}.json`, JSON.stringify({ app: "scholarship-garage", version: 1, exported: new Date().toISOString(), items }, null, 2), "application/json");
    toast("Backup downloaded. Keep it somewhere safe.");
  }
  function exportCsv() {
    const cols = [["Name", s => s.name], ["Organization", s => s.org], ["Amount", s => s.amount], ["Status", s => STATUS[s.status].label],
      ["Deadline", s => s.deadline], ["Website", s => s.url], ["Website accessibility", s => ACCESS[s.access].label], ["Website notes", s => s.accessNotes],
      ["Requirements", s => s.reqs.map(r => (r.done ? "[x] " : "[ ] ") + r.text).join("; ")], ["Date submitted", s => s.submitted],
      ["Decision date", s => s.decisionDate], ["Decision", s => s.decision], ["Notes", s => s.notes]];
    const q = v => { v = String(v ?? ""); return /[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v; };
    const csv = [cols.map(c => c[0]).join(","), ...items.map(s => cols.map(c => q(c[1](s))).join(","))].join("\r\n");
    download(`scholarships-${stamp()}.csv`, "﻿" + csv, "text/csv");
    toast("Spreadsheet downloaded. It opens in Excel or Google Sheets.");
  }
  function importJson(file) {
    const r = new FileReader();
    r.onload = () => {
      try {
        const data = JSON.parse(r.result);
        const list = Array.isArray(data) ? data : data.items;
        if (!Array.isArray(list)) throw new Error();
        const incoming = list.map(normalize);
        if (items.length && !confirm(`Replace your current ${items.length} scholarship(s) with the ${incoming.length} in this backup?`)) return;
        items = incoming; save(); render(); toast(`Restored ${items.length} scholarship${items.length === 1 ? "" : "s"}`);
      } catch { toast("That file doesn't look like a scholarship backup."); }
    };
    r.readAsText(file);
  }
  function loadSamples() {
    const ex = [
      { name: "Future Engineers Award", org: "Regional Engineering Society", amount: 5000, status: "progress", deadline: isoOffset(9), url: "https://example.org/engineers",
        access: "account", accessNotes: "Create a portal account first", reqs: [{ text: "Essay (650 words)", done: true }, { text: "Transcript", done: false }, { text: "Recommendation letter", done: false }] },
      { name: "Community Leaders Scholarship", org: "City Community Foundation", amount: 2500, status: "submitted", deadline: isoOffset(-12), submitted: isoOffset(-15),
        url: "https://example.org/leaders", access: "ok", reqs: [{ text: "Resume", done: true }, { text: "Community service hours", done: true }] },
      { name: "Automotive Design Grant", org: "Motor Heritage Fund", amount: 12000, status: "idea", deadline: isoOffset(34), url: "https://example.org/auto", access: "hard",
        accessNotes: "Application page loads slowly", reqs: [{ text: "Portfolio", done: false }, { text: "Essay", done: false }, { text: "Interview", done: false }] },
      { name: "Hometown Achievers Award", org: "Local Rotary", amount: 1000, status: "awarded", deadline: isoOffset(-40), submitted: isoOffset(-45), decisionDate: isoOffset(-5),
        decision: "Won $1,000", access: "ok", reqs: [{ text: "Essay", done: true }] },
      { name: "STEM Futures Scholarship", org: "Tech Alliance", amount: 30000, status: "progress", deadline: isoOffset(3), url: "https://example.org/stem", access: "ok",
        reqs: [{ text: "FAFSA / SAR", done: true }, { text: "Two recommendation letters", done: false }, { text: "Essay", done: true }, { text: "Transcript", done: true }] },
    ].map(normalize);
    items = items.concat(ex); save(); render(); toast("Example scholarships loaded. Edit or delete them anytime.");
  }

  /* ---------------- events ---------------- */
  function bind() {
    $("#enterBtn").addEventListener("click", enterApp);
    $("#homeBtn").addEventListener("click", backToIntro);
    document.addEventListener("keydown", e => {
      if (e.key === "Escape") { closeEditor(); $("#menu").hidden = true; }
      if (e.key === "Enter" && $("#intro").classList.contains("active") && !$("#intro").classList.contains("leaving") && document.activeElement.tagName !== "BUTTON") enterApp();
    });

    $$(".tab").forEach(t => t.addEventListener("click", () => setView(t.dataset.view)));
    ["search", "filterStatus"].forEach(id => $("#" + id).addEventListener("input", render));
    $("#sortBy").addEventListener("change", () => { prefs.sort = $("#sortBy").value; savePrefs(); render(); });

    $("#addBtn").addEventListener("click", () => openEditor());
    $("#emptyAdd").addEventListener("click", () => openEditor());
    $("#emptySample").addEventListener("click", loadSamples);

    const openFromList = e => {
      if (e.target.closest("[data-link]")) return;
      const el = e.target.closest("[data-id]"); if (el) openEditor(el.dataset.id);
    };
    ["#cards", "#table", "#timeline"].forEach(s => $(s).addEventListener("click", openFromList));
    $("#cards").addEventListener("keydown", e => { if (e.key === "Enter" && e.target.matches(".card")) openEditor(e.target.dataset.id); });

    $("#closeModal").addEventListener("click", closeEditor);
    $("#cancelBtn").addEventListener("click", closeEditor);
    $("#modalBack").addEventListener("mousedown", e => { if (e.target.id === "modalBack") closeEditor(); });
    $("#deleteBtn").addEventListener("click", () => {
      if (!editing || !confirm(`Delete "${editing.name}"? This can't be undone.`)) return;
      items = items.filter(s => s.id !== editing.id); save(); closeEditor(); render(); toast("Deleted");
    });
    $("#reqAddBtn").addEventListener("click", () => { addReq($("#reqInput").value); $("#reqInput").value = ""; $("#reqInput").focus(); });
    $("#reqInput").addEventListener("keydown", e => { if (e.key === "Enter") { e.preventDefault(); addReq(e.target.value); e.target.value = ""; } });
    $("#reqChips").addEventListener("click", e => { const c = e.target.closest(".chip"); if (c) addReq(c.dataset.q); });
    $("#reqList").addEventListener("click", e => {
      const d = e.target.closest("[data-del]"); if (d) { reqs.splice(+d.dataset.del, 1); renderReqs(); }
    });
    $("#reqList").addEventListener("change", e => {
      const c = e.target.closest("[data-i]"); if (c) { reqs[+c.dataset.i].done = c.checked; renderReqs(); }
    });

    const menu = $("#menu");
    $("#menuBtn").addEventListener("click", e => { e.stopPropagation(); menu.hidden = !menu.hidden; $("#menuBtn").setAttribute("aria-expanded", String(!menu.hidden)); });
    document.addEventListener("click", e => { if (!menu.hidden && !e.target.closest(".menu-wrap")) { menu.hidden = true; $("#menuBtn").setAttribute("aria-expanded", "false"); } });
    menu.addEventListener("click", e => { if (e.target.closest("button")) menu.hidden = true; });
    $("#exportJson").addEventListener("click", exportJson);
    $("#exportCsv").addEventListener("click", exportCsv);
    $("#importBtn").addEventListener("click", () => $("#importFile").click());
    $("#importFile").addEventListener("change", e => { const f = e.target.files[0]; if (f) importJson(f); e.target.value = ""; });
    $("#sampleBtn").addEventListener("click", loadSamples);
    $("#clearBtn").addEventListener("click", () => {
      if (!items.length) return toast("Nothing to delete.");
      if (!confirm(`Delete all ${items.length} scholarships? Download a backup first if you might want them back.`)) return;
      items = []; save(); render(); toast("Garage cleared");
    });

    // keep other tabs in sync
    addEventListener("storage", e => { if (e.key === KEY) { items = load().map(normalize); render(); greeting(); } });
  }

  /* ---------------- API for the spreadsheet importer ---------------- */
  window.Garage = {
    STATUSES, ACCESS,
    names: () => items.map(s => s.name.trim().toLowerCase()),
    addItems(list) {
      const recs = list.map(x => normalize({ ...x, id: uid(), created: Date.now(), updated: Date.now() }));
      items = items.concat(recs); save(); render(); greeting();
      if (!$("#app").classList.contains("active")) enterApp();
      return recs.length;
    },
    toast,
  };

  /* ---------------- init ---------------- */
  buildSwatches();
  applyPaint(prefs.paint);
  fillStatusOptions();
  $("#sortBy").value = prefs.sort;
  buildSpeedlines();
  greeting();
  bind();
  bindTilt();
  setView(prefs.view, false);
  render();
})();
