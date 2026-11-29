// Import scholarships from a spreadsheet (.csv / .tsv) — everything happens in this browser.
(() => {
  "use strict";
  const $ = s => document.querySelector(s);
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  // tracker fields and the header words that usually mean them
  const FIELDS = [
    { key: "name", label: "Scholarship name *", words: ["scholarship", "name", "title", "award name", "program"] },
    { key: "org", label: "Organization", words: ["organization", "organisation", "org", "sponsor", "provider", "offered by", "company", "foundation", "from"] },
    { key: "amount", label: "Award amount", words: ["amount", "award", "value", "money", "$", "prize", "worth", "how much"] },
    { key: "status", label: "Status", words: ["status", "stage", "progress", "state", "applied"] },
    { key: "deadline", label: "Deadline", words: ["deadline", "due", "due date", "close", "closing"] },
    { key: "url", label: "Website link", words: ["link", "url", "website", "site", "web", "apply"] },
    { key: "access", label: "Website accessibility", words: ["accessib", "access", "site works", "website status", "portal"] },
    { key: "reqs", label: "Requirements", words: ["requirement", "require", "materials", "documents", "needs", "eligib", "what i need"] },
    { key: "submitted", label: "Date submitted", words: ["submitted", "date submitted", "submit", "applied on", "date applied", "sent"] },
    { key: "decisionDate", label: "Decision date", words: ["decision date", "notified", "notification", "result date", "announce"] },
    { key: "decision", label: "Decision / result", words: ["decision", "result", "outcome", "won", "accepted", "response"] },
    { key: "notes", label: "Notes", words: ["note", "notes", "comment", "essay", "prompt", "other", "details"] },
  ];

  /* ---------- CSV parsing (handles quotes, commas and line breaks inside cells) ---------- */
  function parseCSV(text) {
    text = text.replace(/^﻿/, "");
    const firstLine = text.split(/\r?\n/)[0] || "";
    const delim = (firstLine.match(/\t/g) || []).length > (firstLine.match(/,/g) || []).length ? "\t"
      : (firstLine.match(/;/g) || []).length > (firstLine.match(/,/g) || []).length ? ";" : ",";
    const rows = []; let row = [], cell = "", q = false;
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (q) {
        if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; }
        else cell += c;
      } else if (c === '"') q = true;
      else if (c === delim) { row.push(cell); cell = ""; }
      else if (c === "\n" || c === "\r") {
        if (c === "\r" && text[i + 1] === "\n") i++;
        row.push(cell); rows.push(row); row = []; cell = "";
      } else cell += c;
    }
    if (cell !== "" || row.length) { row.push(cell); rows.push(row); }
    return rows.map(r => r.map(c => c.trim())).filter(r => r.some(c => c !== ""));
  }

  /* ---------- value cleanup ---------- */
  const MONTHS = { jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5, jul: 6, aug: 7, sep: 8, sept: 8, oct: 9, nov: 10, dec: 11 };
  const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  function toDate(v) {
    v = String(v || "").trim(); if (!v) return "";
    let m;
    if ((m = v.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/))) return iso(new Date(+m[1], m[2] - 1, +m[3]));
    if ((m = v.match(/^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{2,4})/))) { let y = +m[3]; if (y < 100) y += 2000; return iso(new Date(y, m[1] - 1, +m[2])); } // US month/day/year
    if ((m = v.match(/^(\d{1,2})[\/.-](\d{1,2})$/))) { const t = new Date(); let d = new Date(t.getFullYear(), m[1] - 1, +m[2]); return iso(d); }
    if ((m = v.match(/([a-z]{3,9})\.?\s+(\d{1,2})(?:st|nd|rd|th)?,?\s*(\d{4})?/i))) {
      const w = m[1].toLowerCase(), mo = MONTHS[w.slice(0, 4)] ?? MONTHS[w.slice(0, 3)];
      if (mo !== undefined) return iso(new Date(m[3] ? +m[3] : new Date().getFullYear(), mo, +m[2]));
    }
    if ((m = v.match(/(\d{1,2})(?:st|nd|rd|th)?\s+([a-z]{3,9})\.?,?\s*(\d{4})?/i)) && MONTHS[m[2].slice(0, 3).toLowerCase()] !== undefined) {
      return iso(new Date(m[3] ? +m[3] : new Date().getFullYear(), MONTHS[m[2].slice(0, 3).toLowerCase()], +m[1]));
    }
    if (/^\d{5}$/.test(v)) { const d = new Date(Date.UTC(1899, 11, 30) + +v * 86400000); return iso(new Date(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate())); } // spreadsheet serial
    const d = new Date(v); return isNaN(d) ? "" : iso(d);
  }
  function toAmount(v) {
    const s = String(v || "").replace(/,/g, "");
    const m = s.match(/(\d+(?:\.\d+)?)\s*(k)?/i);
    if (!m) return "";
    return Math.round(parseFloat(m[1]) * (m[2] ? 1000 : 1));
  }
  function toStatus(v, row) {
    const s = String(v || "").toLowerCase().trim();
    const fallback = row && row.submitted ? "submitted" : "idea";
    if (!s) return fallback;
    if (/(not started|haven.?t started|to ?do|planned|plan to|interested|idea)/.test(s)) return fallback;
    if (/(not selected|reject|denied|declin|unsuccess|lost|didn.?t win|not awarded|^no$)/.test(s)) return "rejected";
    if (/(award|won|winner|accept|granted|recipient|selected|^yes$)/.test(s)) return "awarded";
    if (/(skip|pass|not eligible|ineligible|won.?t apply)/.test(s)) return "skipped";
    if (/(submit|applied|sent|complete|turned in|waiting|pending|under review)/.test(s)) return "submitted";
    if (/(progress|working|started|draft|writing)/.test(s)) return "progress";
    return fallback;
  }
  function toAccess(v) {
    const s = String(v || "").toLowerCase(); if (!s) return "";
    if (/(broken|down|404|dead|error|doesn.?t work|not work)/.test(s)) return "broken";
    if (/(login|account|sign ?in|sign ?up|register|portal)/.test(s)) return "account";
    if (/(hard|confus|difficult|slow|bad|clunky)/.test(s)) return "hard";
    if (/(ok|good|fine|easy|works|yes|accessible|great)/.test(s)) return "ok";
    return "";
  }
  function toUrl(v) {
    const s = String(v || "").trim(); if (!s) return "";
    const m = s.match(/https?:\/\/\S+/i); if (m) return m[0];
    return /^[\w-]+(\.[\w-]+)+(\/\S*)?$/.test(s) ? "https://" + s : "";
  }
  function toReqs(v) {
    return String(v || "").split(/\n|;|•|\s\|\s|,(?![^()]*\))/).map(t => t.replace(/^[\s\-–*·]+/, "").trim()).filter(Boolean)
      .map(text => { const done = /^\[x\]|✓|✔|\(done\)/i.test(text); return { text: text.replace(/^\[[x ]\]\s*|✓|✔|\(done\)/gi, "").trim(), done }; })
      .filter(r => r.text);
  }

  /* ---------- guessing which column is which ---------- */
  function guess(headers) {
    const used = new Set(), map = {};
    const norm = h => h.toLowerCase().replace(/[_\-]+/g, " ").trim();
    // exact-ish matches first, then partial
    for (const pass of [0, 1]) {
      for (const f of FIELDS) {
        if (map[f.key] !== undefined) continue;
        for (const w of f.words) {
          const i = headers.findIndex((h, idx) => !used.has(idx) && (pass === 0 ? norm(h) === w : norm(h).includes(w)));
          if (i >= 0) { map[f.key] = i; used.add(i); break; }
        }
      }
    }
    if (map.name === undefined) { const i = headers.findIndex((_, idx) => !used.has(idx)); if (i >= 0) { map.name = i; used.add(i); } }
    return map;
  }

  /* ---------- UI ---------- */
  let headers = [], rows = [], map = {}, fileName = "";
  const back = $("#sheetBack");

  function open() {
    reset();
    document.getElementById("menu").hidden = true;
    back.hidden = false; back.classList.remove("closing");
  }
  function close() {
    if (back.hidden) return;
    back.classList.add("closing");
    setTimeout(() => { back.hidden = true; back.classList.remove("closing"); }, 280);
  }
  function reset() {
    headers = []; rows = []; map = {};
    $("#sheetStep1").hidden = false; $("#sheetStep2").hidden = true;
    $("#sheetBack2").hidden = true; $("#sheetGo").disabled = true; $("#sheetGo").textContent = "Import";
    $("#sheetFile").value = "";
  }

  function readFile(file) {
    if (!file) return;
    if (/\.(xlsx|xls|numbers|ods)$/i.test(file.name)) {
      window.Garage.toast("Please save it as a .csv first: File → Download → Comma-separated values.");
      return;
    }
    fileName = file.name;
    const r = new FileReader();
    r.onload = () => {
      const all = parseCSV(String(r.result));
      if (all.length < 2) { window.Garage.toast("That file looks empty. Make sure the first row has column names."); return; }
      // use the first row that has 2+ filled cells as the header row
      const hi = Math.max(0, all.findIndex(rw => rw.filter(Boolean).length >= 2));
      headers = all[hi].map((h, i) => h || `Column ${i + 1}`);
      rows = all.slice(hi + 1);
      map = guess(headers);
      showMapping();
    };
    r.readAsText(file);
  }

  function showMapping() {
    $("#sheetStep1").hidden = true; $("#sheetStep2").hidden = false; $("#sheetBack2").hidden = false;
    $("#sheetInfo").innerHTML = `Found <b>${rows.length}</b> row${rows.length === 1 ? "" : "s"} and <b>${headers.length}</b> columns in <b>${esc(fileName)}</b>.`;
    const opts = `<option value="">(none)</option>` + headers.map((h, i) => `<option value="${i}">${esc(h)}</option>`).join("");
    $("#mapGrid").innerHTML = FIELDS.map(f => `<label>${f.label}<select data-key="${f.key}">${opts}</select></label>`).join("");
    document.querySelectorAll("#mapGrid select").forEach(sel => {
      const v = map[sel.dataset.key]; sel.value = v === undefined ? "" : String(v);
      sel.classList.toggle("set", sel.value !== "");
    });
    preview();
  }

  function convert() {
    const get = (row, key) => map[key] === undefined || map[key] === "" ? "" : (row[+map[key]] ?? "");
    const mapped = new Set(Object.values(map).filter(v => v !== "" && v !== undefined).map(Number));
    const existing = new Set(window.Garage.names());
    const seen = new Set();
    return rows.map(row => {
      const name = String(get(row, "name")).trim();
      const rec = {
        name, org: get(row, "org"), amount: toAmount(get(row, "amount")),
        deadline: toDate(get(row, "deadline")), url: toUrl(get(row, "url")),
        access: toAccess(get(row, "access")), accessNotes: map.access !== undefined && map.access !== "" ? get(row, "access") : "",
        reqs: toReqs(get(row, "reqs")), submitted: toDate(get(row, "submitted")),
        decisionDate: toDate(get(row, "decisionDate")), decision: get(row, "decision"), notes: get(row, "notes"),
      };
      rec.status = toStatus(map.status !== undefined && map.status !== "" ? get(row, "status") : (rec.decision || ""), rec);
      if (rec.status === "idea" && rec.submitted) rec.status = "submitted";
      if (["submitted", "awarded", "rejected"].includes(rec.status)) rec.reqs.forEach(r => { r.done = true; }); // already sent in
      if ($("#extraNotes").checked) {
        const extra = headers.map((h, i) => (!mapped.has(i) && row[i]) ? `${h}: ${row[i]}` : "").filter(Boolean);
        if (extra.length) rec.notes = [rec.notes, ...extra].filter(Boolean).join("\n");
      }
      const k = name.toLowerCase();
      rec._skip = !name ? "no name" : ($("#skipDupes").checked && (existing.has(k) || seen.has(k))) ? "already in tracker" : "";
      seen.add(k);
      return rec;
    });
  }

  function preview() {
    const list = convert();
    const ok = list.filter(r => !r._skip);
    const S = Object.fromEntries(window.Garage.STATUSES.map(s => [s.id, s.label]));
    const fmt = d => d ? new Date(d + "T00:00").toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" }) : "—";
    $("#sheetPreview").innerHTML = `<thead><tr><th>Name</th><th>Amount</th><th>Status</th><th>Deadline</th><th>Requirements</th><th>Submitted</th><th>Link</th></tr></thead><tbody>` +
      list.slice(0, 50).map(r => `<tr class="${r._skip ? "dupe" : ""}">
        <td><b>${esc(r.name || "(no name)")}</b>${r._skip ? `<br><small>Skipped: ${r._skip}</small>` : r.org ? `<br><small>${esc(r.org)}</small>` : ""}</td>
        <td>${r.amount !== "" ? "$" + Number(r.amount).toLocaleString() : "—"}</td>
        <td><span class="pill s-${r.status}">${S[r.status]}</span></td>
        <td>${fmt(r.deadline)}</td><td>${r.reqs.length || "—"}</td><td>${fmt(r.submitted)}</td>
        <td>${r.url ? "✓" : "—"}</td></tr>`).join("") +
      (list.length > 50 ? `<tr><td colspan="7" class="muted">…and ${list.length - 50} more</td></tr>` : "") + `</tbody>`;
    const btn = $("#sheetGo");
    btn.disabled = !ok.length;
    btn.textContent = ok.length ? `Import ${ok.length} scholarship${ok.length === 1 ? "" : "s"}` : "Nothing to import";
  }

  function doImport() {
    const list = convert().filter(r => !r._skip).map(({ _skip, ...r }) => r);
    if (!list.length) return;
    const n = window.Garage.addItems(list);
    close();
    window.Garage.toast(`🏁 Imported ${n} scholarship${n === 1 ? "" : "s"}. Check the dates and statuses look right.`);
  }

  /* ---------- wiring ---------- */
  ["#sheetBtn", "#emptySheet"].forEach(s => $(s)?.addEventListener("click", open));
  $("#sheetClose").addEventListener("click", close);
  $("#sheetCancel").addEventListener("click", close);
  back.addEventListener("mousedown", e => { if (e.target === back) close(); });
  document.addEventListener("keydown", e => { if (e.key === "Escape") close(); });
  $("#sheetBack2").addEventListener("click", reset);
  $("#sheetFile").addEventListener("change", e => readFile(e.target.files[0]));
  const drop = $("#sheetDrop");
  ["dragenter", "dragover"].forEach(ev => drop.addEventListener(ev, e => { e.preventDefault(); drop.classList.add("over"); }));
  ["dragleave", "drop"].forEach(ev => drop.addEventListener(ev, e => { e.preventDefault(); drop.classList.remove("over"); }));
  drop.addEventListener("drop", e => readFile(e.dataTransfer.files[0]));
  $("#mapGrid").addEventListener("change", e => {
    const sel = e.target.closest("select"); if (!sel) return;
    map[sel.dataset.key] = sel.value === "" ? undefined : +sel.value;
    sel.classList.toggle("set", sel.value !== "");
    preview();
  });
  ["#extraNotes", "#skipDupes"].forEach(s => $(s).addEventListener("change", preview));
  $("#sheetGo").addEventListener("click", doImport);

  window.SheetImport = { parseCSV, toDate, toAmount, toStatus }; // handy for testing
})();
