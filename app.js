{
// ---------- helpers ----------
const $ = id => document.getElementById(id);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const arr = x => Array.isArray(x) ? x : [];
const tex = (src, display) => {
  if (!window.katex) return esc(display ? src : "$" + src + "$");
  try { return katex.renderToString(String(src), { throwOnError: false, displayMode: !!display, trust: false, strict: "ignore" }); }
  catch { return esc(src); }
};
// Plain text with inline $math$; everything else escaped.
const rich = s => String(s ?? "").split(/(\$[^$\n]{1,400}\$)/g)
  .map(p => p.length > 2 && p[0] === "$" && p.at(-1) === "$" ? tex(p.slice(1, -1), false) : esc(p)).join("");
const localDate = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const addDays = (iso, n) => { const [y, m, d] = iso.split("-").map(Number); return localDate(new Date(y, m - 1, d + n)); };
const fmtDate = iso => { const [y, m, d] = iso.split("-").map(Number); return new Date(y, m - 1, d).toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" }); };
const words = s => (String(s).match(/\S+/g) || []).length;
const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } },
  del(k) { try { localStorage.removeItem(k); } catch {} }
};

// ---------- state ----------
let G = null;            // current guide
let sample = null;       // Claude sample capability
let ctls = [];           // running AbortControllers
let chat = [];
const MAX_PAPER_BYTES = 200000;

const lib = () => store.get("pg.lib", []);
function saveGuide(g) {
  if (g.example) { store.set("pg.ex.prog", g.prog); return; }
  const l = lib().filter(x => x.id !== g.id);
  l.unshift({ id: g.id, title: g.overview?.title || g.source.name, created: g.created });
  store.set("pg.lib", l);
  const { _text, ...keep } = g;
  if (!store.set("pg.g." + g.id, keep)) setNote("Your browser's storage is full, so this guide won't be kept after you close the page. Delete an old guide from the list to make room.");
}
function loadGuide(id) {
  if (id === "example" || !id) { const g = structuredClone(EXAMPLE); g.prog = store.get("pg.ex.prog", {}) || {}; return g; }
  const g = store.get("pg.g." + id, null);
  if (g) g.prog = g.prog || {};
  return g;
}
function fillLib() {
  const l = lib();
  $("lib").innerHTML = l.map(x => `<option value="${esc(x.id)}">${esc(x.title)}</option>`).join("") +
    `<option value="example">Sample: Attention Is All You Need</option>`;
  $("lib").value = G?.id || "example";
}

// ---------- rendering ----------
function show(g) {
  G = g; chat = [];
  store.set("pg.cur", g.id);
  fillLib();
  $("sample").classList.toggle("hide", !g.example);
  renderOverview(); renderWalk(); renderCons(); renderReview();
  $("chat").innerHTML = ""; $("askstate").textContent = "";
  $("recfb").innerHTML = "";
}
const pend = (what) => `<p class="pending">${esc(what)}</p>`;

function renderOverview() {
  const o = G.overview;
  if (!o) {
    $("title").textContent = G.source.name;
    $("meta").textContent = ""; $("gist").innerHTML = pend(G.err?.overview || "Writing the overview, map and glossary..."); $("eli").textContent = "";
    $("stats").innerHTML = ""; $("facts").innerHTML = "";
    $("map").innerHTML = ""; $("mapdet").innerHTML = ""; $("links").innerHTML = "";
    $("pq").innerHTML = pend(G.err?.overview || "Writing questions..."); $("gloss").innerHTML = pend(G.err?.overview || "Writing the glossary...");
    retryBtn("overview", ["gist", "pq", "gloss"]);
    return;
  }
  $("title").textContent = o.title || G.source.name;
  $("meta").textContent = [o.authors, o.venue || o.year].filter(Boolean).join(" · ");
  $("gist").innerHTML = rich(o.gist);
  $("eli").innerHTML = rich(o.eli12);
  renderStats();
  const f = (h, body) => body ? `<div><h3>${h}</h3>${body}</div>` : "";
  $("facts").innerHTML =
    f("What kind of paper", `<p>${rich(o.category)}</p>`) +
    f("The problem", `<p>${rich(o.problem)}</p>`) +
    f("What earlier work could not do", `<p>${rich(o.gap)}</p>`) +
    f("How it works, in order", `<ol class="steps">${arr(o.approach_steps).map(s => `<li><span>${rich(s)}</span></li>`).join("")}</ol>`) +
    f("Why it matters", `<p>${rich(o.why_it_matters)}</p>`) +
    f("What they contribute", `<ul class="plain">${arr(o.contributions).map(s => `<li>${rich(s)}</li>`).join("")}</ul>`) +
    (arr(o.assumptions).length ? f("Holds only if", `<ul class="plain">${arr(o.assumptions).map(s => `<li>${rich(s)}</li>`).join("")}</ul>`) : "");
  drawMap();
  $("links").innerHTML = arr(o.links).length ? `<h3>How the parts connect</h3>` + arr(o.links).map(l => `<div>${rich(l.from)} <em>${rich(l.rel)}</em> ${rich(l.to)}</div>`).join("") : "";
  $("pq").innerHTML = arr(o.prequestions).map((q, i) => qa("pq" + i, q.q, q.a, q.where ? "Answered in: " + q.where : "")).join("");
  $("gloss").innerHTML = arr(o.glossary).map(t => `<div class="card"><h3>${rich(t.term)}</h3><p>${rich(t.plain)}</p>` +
    (t.analogy ? `<p class="an">${rich(t.analogy)}</p>` : "") + (t.formal ? `<div class="fx">${rich(t.formal)}</div>` : "") +
    (arr(t.needs).length ? `<div class="needs">Builds on: ${arr(t.needs).map(rich).join(", ")}</div>` : "") + `</div>`).join("");
}
function renderStats() {
  const pw = G.source.words || 0;
  const gw = words(JSON.stringify([G.overview, G.walk]).replace(/"[a-z_]+":/g, " ").replace(/[{}\[\]",]/g, " "));
  const segs = arr(G.walk?.segments).length;
  $("stats").innerHTML = (pw ? `<div><b>${pw.toLocaleString()}</b>words in the paper</div>` : "") +
    (G.walk ? `<div><b>${gw.toLocaleString()}</b>words in this guide</div><div><b>${segs}</b>parts to learn</div>` : "") +
    (G.walk && pw ? `<div><b>${Math.max(1, Math.round(gw / 200))} min</b>to read actively</div>` : "");
}
function qa(id, q, a, foot) {
  return `<div class="qa" data-qa="${id}"><div class="q">${rich(q)}</div><div class="row"><input id="g-${id}" placeholder="Your answer or best guess" aria-label="Your answer"><button data-reveal="${id}">Reveal</button></div>` +
    `<div class="ans hide">${rich(a)}${foot ? `<div class="small mute" style="margin-top:4px">${rich(foot)}</div>` : ""}</div></div>`;
}

// ---- mind map ----
const HUES = ["#1d2bd8", "#c2362b", "#0f7a6c", "#8a4fd1", "#a86b00", "#2f6fa3", "#b0306d"];
const clip = (s, n) => { s = String(s ?? "").replace(/\$/g, ""); return s.length > n ? s.slice(0, n - 1) + "…" : s; };
function drawMap() {
  const svg = $("map"), m = G.overview?.map;
  if (!m) { svg.innerHTML = ""; return; }
  const NS = "http://www.w3.org/2000/svg";
  const box = $("mapbox");
  const W = Math.max(box.clientWidth || 900, 940);
  const br = arr(m.branches).map((b, i) => ({ ...b, hue: HUES[i % HUES.length], kids: arr(b.children) }));
  const sides = [[], []], load = [0, 0];
  br.forEach(b => { const s = load[0] <= load[1] ? 0 : 1; sides[s].push(b); load[s] += Math.max(1, b.kids.length) + 0.6; });
  const ROW = 34, H = Math.max(260, Math.max(load[0], load[1]) * ROW + 40);
  svg.setAttribute("width", W); svg.setAttribute("height", H); svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
  svg.innerHTML = "";
  const cx = W / 2, cy = H / 2, d1 = Math.min(150, W * 0.15), d2 = Math.min(300, W * 0.3);
  const el = (tag, at, parent = svg) => { const e = document.createElementNS(NS, tag); for (const k in at) e.setAttribute(k, at[k]); parent.append(e); return e; };
  const edges = el("g", {}), nodes = el("g", {});
  const curve = (x1, y1, x2, y2, c, w) => el("path", { d: `M${x1},${y1} C${(x1 + x2) / 2},${y1} ${(x1 + x2) / 2},${y2} ${x2},${y2}`, fill: "none", stroke: c, "stroke-width": w, "stroke-opacity": .55 }, edges);
  const pill = (x, y, label, hue, dir, strong, onPick) => {
    const g = el("g", { class: "node", tabindex: 0, role: "button" }, nodes);
    g.setAttribute("aria-label", label);
    const t = el("text", { x, y: y + 4.5, "text-anchor": dir > 0 ? "start" : "end", "font-weight": strong ? 600 : 400 }, g);
    t.textContent = label;
    const bb = t.getBBox(), pad = 9;
    const r = el("rect", { x: bb.x - pad, y: y - 13, width: bb.width + pad * 2, height: 26, rx: 13, fill: strong ? hue : "var(--bg)", "fill-opacity": strong ? .14 : 1, stroke: hue, "stroke-width": strong ? 1.6 : 1 }, g);
    g.insertBefore(r, t);
    g.addEventListener("click", onPick);
    g.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onPick(); } });
    return { x0: bb.x - pad, x1: bb.x + bb.width + pad };
  };
  sides.forEach((list, s) => {
    const dir = s === 0 ? 1 : -1;
    const total = list.reduce((a, b) => a + Math.max(1, b.kids.length) + 0.6, 0) - 0.6;
    let y = cy - (total * ROW) / 2 + ROW / 2;
    list.forEach(b => {
      const n = Math.max(1, b.kids.length);
      const by = y + ((n - 1) * ROW) / 2;
      const bp = pill(cx + dir * d1, by, clip(b.label, 26), b.hue, dir, true, () => pickBranch(b));
      const bOut = dir > 0 ? bp.x1 : bp.x0, bIn = dir > 0 ? bp.x0 : bp.x1;
      curve(cx + dir * 70, cy, bIn, by, b.hue, 3);
      b.kids.forEach((k, j) => {
        const ky = y + j * ROW;
        const kp = pill(cx + dir * d2, ky, clip(k.label, 36), b.hue, dir, false, () => pickNode(b, k));
        curve(bOut, by, dir > 0 ? kp.x0 : kp.x1, ky, b.hue, 1.6);
      });
      y += (n + 0.6) * ROW;
    });
  });
  // centre
  const cg = el("g", { class: "ctr" }, nodes);
  const words2 = clip(m.center, 60).split(" "); const lines = [""];
  words2.forEach(w => { if ((lines.at(-1) + " " + w).trim().length > 20) lines.push(w); else lines[lines.length - 1] = (lines.at(-1) + " " + w).trim(); });
  const ch = lines.length * 21 + 20;
  el("rect", { x: cx - 82, y: cy - ch / 2, width: 164, height: ch, rx: 14, fill: "#1d2bd8" }, cg);
  lines.forEach((l, i) => { const t = el("text", { x: cx, y: cy - ch / 2 + 27 + i * 21, "text-anchor": "middle" }, cg); t.textContent = l; });
  const bb = svg.getBBox(), vw = Math.max(bb.width + 32, box.clientWidth - 2), vx = bb.x + bb.width / 2 - vw / 2;
  svg.setAttribute("viewBox", `${vx} ${bb.y - 16} ${vw} ${bb.height + 32}`);
  svg.setAttribute("width", vw); svg.setAttribute("height", bb.height + 32);
  mapW = box.clientWidth;
  $("mapdet").innerHTML = `<span class="mute">Tap any node to see its specifics here.</span>`;
}
function pickBranch(b) {
  $("mapdet").innerHTML = `<h3 style="color:${b.hue}">${rich(b.label)}</h3><ul class="plain">${b.kids.map(k => `<li><b>${rich(k.label)}</b>: ${rich(k.detail)}</li>`).join("")}</ul>`;
}
function pickNode(b, k) {
  $("mapdet").innerHTML = `<div class="small mute">${rich(b.label)}</div><h3 style="color:${b.hue}">${rich(k.label)}</h3><p>${rich(k.detail)}</p>` +
    (arr(k.children).length ? `<ul class="plain">${arr(k.children).map(c => `<li><b>${rich(c.label)}</b>${c.detail ? ": " + rich(c.detail) : ""}</li>`).join("")}</ul>` : "");
}
let mapW = 0;
const mapRO = new ResizeObserver(() => { if (G?.overview && Math.abs(($("mapbox").clientWidth || 0) - mapW) > 40) drawMap(); });
mapRO.observe($("mapbox"));

// ---- walkthrough + evidence ----
function renderWalk() {
  const w = G.walk;
  if (!w) {
    const m = G.err?.walk || "Writing the walkthrough...";
    $("segs").innerHTML = pend(m); $("results").innerHTML = pend(m); $("abl").innerHTML = ""; $("lims").innerHTML = "";
    $("ledger").tBodies[0].innerHTML = ""; $("trimmed").textContent = ""; $("walkprog").textContent = ""; $("walkbar").firstElementChild.style.width = "0";
    retryBtn("walk", ["segs"]);
    return;
  }
  const done = G.prog.seg || {};
  $("segs").innerHTML = arr(w.segments).map((s, i) => `<article class="seg" id="seg-${i}">
    <div>
      <div class="where">${rich(s.where || "")}</div>
      <h3>${rich(s.title)}</h3>
      <p class="big">${rich(s.big_idea)}</p>
      <p>${rich(s.explain)}</p>
      ${arr(s.technical).length ? `<div class="tech">${arr(s.technical).map(t => `<div><div class="k">${esc(t.kind || "detail")}</div>${t.latex ? `<div>${rich(t.text)}</div><div class="eq">${tex(t.latex, true)}</div>` : `<div>${rich(t.text)}</div>`}</div>`).join("")}</div>` : ""}
      ${s.check ? qa("c" + i, s.check.q, s.check.a, "") : ""}
    </div>
    <div class="side">
      ${s.why ? `<div class="box"><b>Why this works</b>${rich(s.why)}</div>` : ""}
      ${s.analogy ? `<div class="box"><b>Think of it like</b>${rich(s.analogy)}</div>` : ""}
      <label class="got"><input type="checkbox" data-seg="${i}" ${done[i] ? "checked" : ""}> I can explain this without looking</label>
    </div></article>`).join("");
  $("trimmed").innerHTML = w.trimmed ? "Left out as repetition: " + rich(w.trimmed) : "";
  walkProgress();
  $("results").innerHTML = arr(w.results).map(r => `<div class="r"><div><b>${rich(r.setting)}</b><div class="small mute">${rich(r.metric)}</div></div><div class="v">${rich(r.value)}</div><div>${rich(r.takeaway)}<div class="small mute">Compared with: ${rich(r.baseline)}</div></div></div>`).join("") || `<p class="mute">The paper reports no quantitative results.</p>`;
  $("abl").innerHTML = arr(w.ablations).length ? `<table><tbody>${arr(w.ablations).map(a => `<tr><td>${rich(a.change)}</td><td>${rich(a.effect)}</td></tr>`).join("")}</tbody></table>` : `<p class="mute">No ablations reported.</p>`;
  const lims = [...arr(w.limitations)];
  $("lims").innerHTML = lims.length ? `<ul class="plain">${lims.map(l => `<li>${rich(l)}</li>`).join("")}</ul>` : `<p class="mute">None stated.</p>`;
  renderLedger();
  renderStats();
}
function renderLedger() {
  const q = $("ledq").value.trim().toLowerCase();
  const rows = arr(G.walk?.ledger).filter(r => !q || [r.item, r.value, r.where].join(" ").toLowerCase().includes(q));
  $("ledger").tBodies[0].innerHTML = rows.map(r => `<tr><td>${rich(r.item)}</td><td>${rich(r.value)}</td><td>${rich(r.where)}</td></tr>`).join("");
}
function walkProgress() {
  const n = arr(G.walk?.segments).length, d = Object.values(G.prog.seg || {}).filter(Boolean).length;
  $("walkbar").firstElementChild.style.width = n ? (100 * d / n) + "%" : "0";
  $("walkprog").textContent = n ? `${d} of ${n} parts mastered` : "";
}

// ---- recall ----
let fi = 0, fback = false;
function renderCons() {
  const c = G.cons;
  if (!c) {
    const m = G.err?.cons || "Writing the quiz and flashcards...";
    $("quiz").innerHTML = pend(m); $("fcard").textContent = ""; $("fpos").textContent = ""; $("explainback").textContent = "";
    $("conn").innerHTML = ""; $("openq").innerHTML = ""; $("qscore").textContent = "";
    retryBtn("cons", ["quiz"]);
    return;
  }
  $("explainback").innerHTML = c.explain_back ? "Prompt: " + rich(c.explain_back) : "";
  $("quiz").innerHTML = arr(c.quiz).map((q, i) => `<div class="qa" data-quiz="${i}"><div class="lvl">${esc(q.level || "")}</div><div class="q">${rich(q.q)}</div>
    <div class="opts">${arr(q.options).map((o, j) => `<button data-opt="${i}:${j}">${rich(o)}</button>`).join("")}</div><div class="ans hide">${rich(q.why)}</div></div>`).join("");
  $("qscore").textContent = "";
  fi = 0; fback = false; drawCard();
  $("conn").innerHTML = arr(c.connections).map(s => `<li>${rich(s)}</li>`).join("");
  $("openq").innerHTML = arr(c.open_questions).map(s => `<li>${rich(s)}</li>`).join("");
}
function drawCard() {
  const fc = arr(G.cons?.flashcards);
  if (!fc.length) { $("fcard").textContent = "No flashcards yet."; $("fpos").textContent = ""; return; }
  fi = (fi + fc.length) % fc.length;
  const c = fc[fi];
  $("fcard").innerHTML = rich(fback ? c.back : c.front);
  $("fcard").classList.toggle("back", fback);
  $("fpos").textContent = `Card ${fi + 1} of ${fc.length}${fback ? " · answer" : ""}`;
}
function renderReview() {
  const base = G.created || localDate(), today = localDate();
  const done = G.prog.rev || {};
  const plan = [[0, "Today", "Free recall, quiz, flashcards"], [1, "Tomorrow", "Free recall, then flashcards"], [3, "In 3 days", "Flashcards, then re-check the map"], [7, "In a week", "Free recall from the map only"], [21, "In 3 weeks", "Flashcards and explain it to someone"]];
  $("sched").innerHTML = plan.map(([d, lab, what]) => {
    const day = addDays(base, d), isDone = !!done[d], due = !isDone && day <= today;
    return `<div class="${isDone ? "done" : due ? "due" : ""}"><b>${esc(fmtDate(day))}</b><div class="small mute">${lab}${due ? " · due" : ""}</div><p class="small" style="margin:6px 0 8px">${what}</p><label class="got"><input type="checkbox" data-rev="${d}" ${isDone ? "checked" : ""}> Done</label></div>`;
  }).join("");
}
function retryBtn(part, ids) {
  if (!G.err?.[part]) return;
  const el = $(ids[0]);
  el.insertAdjacentHTML("beforeend", `<button data-retry="${part}" class="pri" style="margin-top:8px">Try this part again</button>`);
}

// ---------- events (delegated) ----------
document.addEventListener("click", e => {
  const t = e.target.closest("button");
  if (!t) return;
  if (t.dataset.reveal) { const box = t.closest(".qa"); box.querySelector(".ans").classList.remove("hide"); t.disabled = true; }
  if (t.dataset.opt) {
    const [i, j] = t.dataset.opt.split(":").map(Number), q = G.cons.quiz[i], box = t.closest(".qa");
    if (box.dataset.answered) return;
    box.dataset.answered = j === Number(q.answer) ? "1" : "0";
    box.querySelectorAll("button").forEach((b, k) => { if (k === Number(q.answer)) b.classList.add("right"); else if (k === j) b.classList.add("wrong"); });
    box.querySelector(".ans").classList.remove("hide");
    const all = [...document.querySelectorAll("[data-quiz]")], ans = all.filter(b => b.dataset.answered);
    $("qscore").textContent = `${ans.filter(b => b.dataset.answered === "1").length} of ${ans.length} right so far (${all.length} questions)`;
  }
  if (t.dataset.retry) { e.preventDefault(); runPart(G, t.dataset.retry); }
});
document.addEventListener("change", e => {
  const t = e.target;
  if (t.dataset.seg != null) { G.prog.seg = G.prog.seg || {}; G.prog.seg[t.dataset.seg] = t.checked; saveGuide(G); walkProgress(); }
  if (t.dataset.rev != null) { G.prog.rev = G.prog.rev || {}; G.prog.rev[t.dataset.rev] = t.checked; saveGuide(G); renderReview(); }
});
$("ledq").addEventListener("input", renderLedger);
$("fcard").addEventListener("click", () => { fback = !fback; drawCard(); });
$("fcard").addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); fback = !fback; drawCard(); } if (e.key === "ArrowRight") { fi++; fback = false; drawCard(); } if (e.key === "ArrowLeft") { fi--; fback = false; drawCard(); } });
$("fflip").onclick = () => { fback = !fback; drawCard(); };
$("fnext").onclick = () => { fi++; fback = false; drawCard(); };
$("fprev").onclick = () => { fi--; fback = false; drawCard(); };
$("fcopy").onclick = async () => {
  const toAnki = s => String(s ?? "").replace(/\$([^$]+)\$/g, "\\($1\\)").replace(/[\t\n]/g, " ");
  const txt = arr(G.cons?.flashcards).map(c => toAnki(c.front) + "\t" + toAnki(c.back)).join("\n");
  try { await navigator.clipboard.writeText(txt); $("fcopied").textContent = "Copied. In Anki: File, Import, paste into a .txt, fields separated by tab."; }
  catch { $("fcopied").textContent = "Copy was blocked by the browser."; }
};
$("showkp").onclick = () => {
  $("recfb").innerHTML = `<h3>Key points to remember</h3><ul class="plain">${arr(G.cons?.key_points).map(k => `<li>${rich(k)}</li>`).join("")}</ul>`;
};
$("lib").onchange = () => { const g = loadGuide($("lib").value); if (g) { show(g); scrollTo(0, 0); } };
$("newbtn").onclick = () => { $("new").classList.remove("hide"); $("new").scrollIntoView({ behavior: "smooth" }); };
$("cancelnew").onclick = () => $("new").classList.add("hide");

// nav highlight
const navIO = new IntersectionObserver(es => es.forEach(en => { if (en.isIntersecting) document.querySelectorAll("#nav a").forEach(a => a.classList.toggle("on", a.getAttribute("href") === "#" + en.target.id)); }), { rootMargin: "-40% 0px -55% 0px" });
document.querySelectorAll("main section[id]").forEach(s => navIO.observe(s));

// ---------- input: PDF / text ----------
let picked = null; // {name, text, words, pages}
const drop = $("drop");
["dragenter", "dragover"].forEach(ev => drop.addEventListener(ev, e => { e.preventDefault(); drop.classList.add("over"); }));
["dragleave", "drop"].forEach(ev => drop.addEventListener(ev, e => { e.preventDefault(); drop.classList.remove("over"); }));
drop.addEventListener("drop", e => { const f = e.dataTransfer.files[0]; if (f) readFile(f); });
$("file").addEventListener("change", e => { const f = e.target.files[0]; if (f) readFile(f); });

async function readFile(f) {
  picked = null;
  $("fname").textContent = "Reading " + f.name + "...";
  try {
    let text, pages = 0;
    if (/\.pdf$/i.test(f.name) || f.type === "application/pdf") {
      ({ text, pages } = await pdfText(f, (i, n) => { $("fname").textContent = `Reading ${f.name}: page ${i} of ${n}`; }));
    } else text = await f.text();
    if (words(text) < 150) throw new Error("Found almost no text. If this is a scanned PDF, it needs OCR first; you can also paste the text.");
    picked = { name: f.name.replace(/\.[^.]+$/, ""), text, words: words(text), pages };
    $("fname").textContent = `${f.name}: ${picked.words.toLocaleString()} words${pages ? ` from ${pages} pages` : ""}. Ready.`;
  } catch (err) {
    $("fname").innerHTML = `<span class="err">${esc(err.message || "Could not read this file.")}</span>`;
  }
}
async function pdfText(file, onPage) {
  if (!window.pdfjsLib) throw new Error("The PDF reader did not load. Paste the text instead.");
  pdfjsLib.GlobalWorkerOptions.workerSrc = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";
  const pdf = await pdfjsLib.getDocument({ data: await file.arrayBuffer(), isEvalSupported: false }).promise;
  const pages = [];
  for (let i = 1; i <= pdf.numPages; i++) {
    onPage(i, pdf.numPages);
    const tc = await (await pdf.getPage(i)).getTextContent();
    let s = "";
    for (const it of tc.items) { s += it.str; s += it.hasEOL ? "\n" : (it.str && !/\s$/.test(it.str) ? " " : ""); }
    pages.push(s.split("\n").map(l => l.replace(/\s+/g, " ").trim()).filter(Boolean));
  }
  // drop running headers/footers: short lines repeated on many pages (digits ignored)
  const norm = l => l.replace(/\d+/g, "#").toLowerCase();
  const cnt = new Map();
  pages.forEach(p => new Set(p.map(norm)).forEach(k => cnt.set(k, (cnt.get(k) || 0) + 1)));
  const lim = Math.max(3, pages.length * 0.4);
  const text = pages.map(p => p.filter(l => !(l.length < 120 && cnt.get(norm(l)) >= lim) && !/^\d{1,3}$/.test(l)).join("\n")).join("\n\n")
    .replace(/(\w)-\n(\w)/g, "$1$2");
  return { text, pages: pdf.numPages };
}
function fitPaper(text, MAX_PAPER_BYTES = paperLimit()) {
  const bytes = s => new TextEncoder().encode(s).length;
  let t = text, cut = "";
  if (bytes(t) > MAX_PAPER_BYTES) {
    const m = [...t.matchAll(/\n\s*(references|bibliography)\s*\n/gi)].pop();
    if (m && m.index > t.length * 0.5) { t = t.slice(0, m.index); cut = "references"; }
  }
  if (bytes(t) > MAX_PAPER_BYTES) { while (bytes(t) > MAX_PAPER_BYTES) t = t.slice(0, Math.floor(t.length * 0.95)); cut = "end"; }
  return { t, cut };
}

// ---------- Claude prompts ----------
const RULES = `You are a cognitive psychologist and expert teacher who turns research papers into study guides. The reader will study your guide INSTEAD of reading the paper, in one focused pass, and must come away knowing every technical idea.
Rules:
- Fidelity: keep every technical detail that matters (equations, numbers, hyperparameters, dataset names, algorithm steps, conditions) exactly as the paper states them. Never invent or round numbers. If something is not stated, say "not stated".
- No redundancy: say each idea once, in its most useful place. Drop repeated motivation, filler and restatements.
- Plain words first, then the precise technical form. Short sentences.
- Inline math: LaTeX between single dollar signs, like $O(n^2)$. Escape backslashes properly for JSON.
- Plain text only inside strings: no Markdown, no HTML.
- Reply with only the JSON object described, nothing before or after it.`;
const paperBlock = (g, text) => `\n\n<paper name="${g.source.name.replace(/[<>"]/g, "")}">\n${text}\n</paper>`;
const PROMPTS = {
  overview: `${RULES}

Produce the ORIENTATION part of the guide as JSON:
{"title": string, "authors": string (short list), "year": string, "venue": string or "",
 "category": "what kind of paper this is (new method, benchmark, analysis, survey, theory...) and the field",
 "gist": "one sentence of at most 35 words: what they did and what it achieved, with the headline number if any",
 "eli12": "2-3 sentences explaining the idea to a bright 12-year-old, using an everyday analogy",
 "problem": string, "why_it_matters": string, "gap": "what earlier work could not do",
 "contributions": [string, 3-6 items, specific],
 "approach_steps": [string, 3-5 steps of how the method works, in order],
 "assumptions": [string, the conditions the claims depend on],
 "prequestions": [{"q": string, "a": string (1-2 sentences), "where": "which part of the paper answers it"}] exactly 4-5 questions whose answers are the heart of the paper,
 "glossary": [{"term": string, "plain": "one-sentence plain definition", "analogy": "everyday analogy", "formal": "precise definition, notation or formula", "needs": [earlier terms it builds on]}] 8-16 terms, ORDERED so each term only needs terms listed before it,
 "map": {"center": "the core idea in at most 6 words", "branches": [{"label": "at most 3 words, e.g. Problem, Core idea, Method, Training, Results, Why it works, Limits", "children": [{"label": "at most 6 words", "detail": "1-2 sentences with the specifics (numbers, formulas)", "children": [{"label": string, "detail": string}] (optional, 0-3)}] (2-4 children)}] (5-6 branches)},
 "links": [{"from": a map label, "rel": "short verb phrase", "to": another map label}] 4-7 cross-links between different branches}`,
  walk: `${RULES}

Produce the WALKTHROUGH and EVIDENCE parts of the guide as JSON:
{"segments": [{"title": "at most 6 words", "where": "section numbers, e.g. §3.2", "big_idea": "one sentence", "explain": "2-5 plain sentences",
   "technical": [{"kind": "equation" | "number" | "algorithm" | "design" | "definition", "text": string, "latex": "display equation in LaTeX, only for kind equation"}],
   "why": "why this works or why the authors chose it (1-3 sentences)", "analogy": "one everyday analogy", "check": {"q": "a question answerable from memory after reading this segment", "a": string}}]
   6-12 segments that follow the paper's logic from motivation to method to results; merge repeated material,
 "results": [{"setting": "dataset or task", "metric": string, "value": string, "baseline": "best compared method and its value", "takeaway": "what this number means"}],
 "ablations": [{"change": string, "effect": string}],
 "limitations": [string],
 "ledger": [{"item": string, "value": string, "where": "section, table or figure"}] EVERY concrete number, hyperparameter, dataset, model size, compute cost and setting in the paper,
 "trimmed": "one sentence on what repeated material was merged or left out"}`,
  cons: `${RULES}

Produce the CONSOLIDATION part of the guide (for retrieval practice and spaced review) as JSON:
{"key_points": [string, 8-15 full sentences with specifics: the things a reader must remember],
 "quiz": [{"q": string, "options": [4 strings], "answer": index 0-3 of the correct option, "why": "one-sentence explanation", "level": "remember" | "understand" | "apply" | "analyze"}] 8-10 questions, mixed levels, plausible wrong options, correct answer position varied,
 "flashcards": [{"front": "a cue or question", "back": "short exact answer"}] 12-25 cards covering terms, formulas, key numbers and the why of design choices,
 "explain_back": "one prompt asking the reader to explain the core mechanism in their own words",
 "connections": [string, 3-5 links to ideas a typical reader in this field already knows],
 "open_questions": [string, 2-4 things the paper leaves open]}`
};
const LABEL = { overview: "Overview, mind map and glossary", walk: "Walkthrough, evidence and detail ledger", cons: "Quiz, flashcards and key points" };

// ---------- Gemini free tier (website only: pages inside Claude can only reach Claude) ----------
// The API key is typed in by the person and kept in their browser's localStorage; it is never part of this code.
const IN_CLAUDE = !!window.claude;
const cfg = () => ({ gkey: "", gmodel: "", ...store.get("pg.cfg", {}) });
const parseJSON = txt => {
  const t = String(txt || "").trim();
  const tries = [t, (t.match(/```(?:json)?\s*([\s\S]*?)```/) || [])[1], (() => { const a = t.search(/[{[]/), b = Math.max(t.lastIndexOf("}"), t.lastIndexOf("]")); return a >= 0 && b > a ? t.slice(a, b + 1) : ""; })()];
  for (const x of tries) { if (!x) continue; try { return JSON.parse(x); } catch {} }
  throw { code: "invalid_json", text: t };
};
const toTurns = input => typeof input === "string" ? [{ role: "user", content: input }] : input;
async function callGemini(input, json, signal, model) {
  const c = cfg();
  const turns = toTurns(input).map(m => ({ role: m.role === "assistant" ? "model" : "user", parts: [{ text: m.content }] }));
  const send = jsonMode => fetch(`https://generativelanguage.googleapis.com/v1beta/${model}:generateContent`, {
    method: "POST", signal, headers: { "Content-Type": "application/json", "x-goog-api-key": c.gkey },
    body: JSON.stringify({ contents: turns, ...(jsonMode ? { generationConfig: { responseMimeType: "application/json" } } : {}) })
  });
  let r = await send(json), d = await r.json().catch(() => ({}));
  // Some models (e.g. Gemma) have no JSON mode: ask again without it; the prompt already demands JSON.
  if (json && r.status === 400 && /json mode|response_?mime_?type|mime type/i.test(d.error?.message || "")) { r = await send(false); d = await r.json().catch(() => ({})); }
  if (!r.ok) throw { code: r.status === 429 ? "rate_limited" : "provider", status: r.status, message: d.error?.message || "Gemini returned " + r.status };
  const cand = d.candidates?.[0];
  const text = (cand?.content?.parts || []).map(p => p.text || "").join("");
  if (!text) throw { code: cand?.finishReason === "SAFETY" ? "refused" : "empty_completion" };
  return { text, truncated: cand?.finishReason === "MAX_TOKENS" };
}
// Only general text models can build a guide: Gemini and Gemma chat models, not agents, image, audio or embedding models.
const goodModel = m => /^models\/(gemini|gemma)-\d/i.test(m.name) && arr(m.supportedGenerationMethods).includes("generateContent") &&
  !/embed|image|imagen|vision-only|tts|audio|native|live|robotics|computer|aqa|agent|antigravity|research|veo|lyria|banana|learnlm|thinking-exp/i.test(m.name);
// Prefer the newest stable Flash model: fast, generous free quota, long context.
const score = m => {
  const n = m.name.replace("models/", ""), v = parseFloat((n.match(/^(?:gemini|gemma)-(\d+(?:\.\d+)?)/i) || [])[1] || 0);
  return v * 10 + (/^gemini/i.test(n) ? 5 : 0) + (/flash/i.test(n) && !/lite/i.test(n) ? 4 : /lite/i.test(n) ? 1 : /pro/i.test(n) ? 2 : 0)
    - (/preview|exp/i.test(n) ? 3 : 0) - (/-\d{3}$|latest/i.test(n) ? 0.5 : 0);
};
// ---- recovering from a busy or rate-limited model ----
const nap = (ms, signal) => new Promise((ok, no) => {
  const t = setTimeout(ok, ms);
  signal?.addEventListener("abort", () => { clearTimeout(t); no(Object.assign(new Error("aborted"), { name: "AbortError" })); }, { once: true });
});
const isBusy = e => [500, 502, 503, 504].includes(e?.status) || /high demand|overloaded|unavailable|try again later|internal error/i.test(e?.message || "");
const isPerMinute = e => e?.status === 429 && /per.?minute|retry in|rpm|tpm/i.test(e?.message || "") && !/per.?day|daily|rpd/i.test(e?.message || "");
const niceName = m => String(m).replace("models/", "");
async function fallbackModels(signal) {
  let list = store.get("pg.gmodels", null);
  if (!Array.isArray(list)) {
    try {
      const r = await fetch("https://generativelanguage.googleapis.com/v1beta/models?pageSize=200", { signal, headers: { "x-goog-api-key": cfg().gkey } });
      const ok = arr((await r.json()).models).filter(goodModel).sort((a, b) => score(b) - score(a));
      list = ok.map(m => m.name).slice(0, 6); store.set("pg.gmodels", list);
    } catch (e) { if (e?.name === "AbortError") throw e; list = []; }
  }
  return list;
}
// Try the chosen model; if Google says it is busy, wait and retry, then move on to the next best free model.
async function geminiWithRetry(input, json, signal, onRetry) {
  const c = cfg();
  if (!c.gkey) throw { code: "no_key" };
  if (!c.gmodel) throw { code: "no_model" };
  const models = [c.gmodel, ...(await fallbackModels(signal)).filter(m => m !== c.gmodel && !/pro/i.test(m))].slice(0, 4);
  let last;
  for (let i = 0; i < models.length; i++) {
    const m = models[i];
    if (i) onRetry?.(`${niceName(models[i - 1])} is busy, switching to ${niceName(m)}...`);
    for (const wait of [0, 6000, 15000]) {
      if (wait) { onRetry?.(`${niceName(m)} is busy, trying again in ${wait / 1000} s...`); await nap(wait, signal); }
      try { const res = await callGemini(input, json, signal, m); res.model = m; return res; }
      catch (e) {
        if (e?.name === "AbortError") throw e;
        last = e;
        if (isPerMinute(e) && wait === 0) { onRetry?.("Hit the per-minute limit, waiting 30 s..."); await nap(30000, signal); continue; }
        if (!isBusy(e)) break; // daily quota or model-specific error: go to the next model
      }
    }
    if (last && !isBusy(last) && last.status !== 429 && last.status !== 404 && last.status !== 403) throw last; // e.g. bad key or refused text
  }
  throw last?.status === 429 || isBusy(last) ? { code: "rate_limited", message: last.message } : last;
}
function freeSample() {
  const run = async (input, opts = {}, json) => {
    try {
      const res = await geminiWithRetry(input, json, opts.signal, opts.onRetry);
      opts.onText?.({ text: res.text, delta: res.text });
      return res;
    } catch (e) { if (e?.name === "AbortError") throw { code: "cancelled" }; throw e; }
  };
  const f = (input, opts) => run(input, opts, false);
  f.json = async (input, opts) => { const r = await run(input, opts, true); if (r.truncated) throw { code: "invalid_json", text: r.text }; return parseJSON(r.text); };
  return f;
}
async function getSample() {
  if (sample) return sample;
  if (IN_CLAUDE) { try { sample = await window.claude.use("sample"); } catch { sample = null; } }
  else sample = freeSample();
  return sample;
}
const paperLimit = () => MAX_PAPER_BYTES;

// settings panel (standalone only)
function initSettings() {
  if (IN_CLAUDE) return;
  $("free").classList.remove("hide");
  $("depth").classList.add("hide"); document.querySelector('label[for=depth]').classList.add("hide");
  if (!cfg().gkey || !cfg().gmodel) $("new").classList.remove("hide");
  const c = cfg();
  $("gkey").value = c.gkey;
  const opt = (sel, list, cur) => { $(sel).innerHTML = list.map(m => `<option value="${esc(m.id)}">${esc(m.name)}</option>`).join(""); if (cur && list.some(m => m.id === cur)) $(sel).value = cur; };
  if (c.gmodel && goodModel({ name: c.gmodel, supportedGenerationMethods: ["generateContent"] })) opt("gmodel", [{ id: c.gmodel, name: c.gmodel.replace("models/", "") }], c.gmodel);
  else if (c.gmodel) { store.set("pg.cfg", { ...c, gmodel: "" }); $("new").classList.remove("hide"); $("gstate").textContent = "Press Load models to pick a model that can build guides."; }
  const save = () => store.set("pg.cfg", { gkey: $("gkey").value.trim(), gmodel: $("gmodel").value });
  ["gkey", "gmodel"].forEach(id => $(id).addEventListener("change", save));
  $("gforget").onclick = () => { $("gkey").value = ""; save(); $("gstate").textContent = "Key removed from this browser."; };
  $("gload").onclick = async () => {
    save(); $("gstate").textContent = "Loading models...";
    try {
      const r = await fetch("https://generativelanguage.googleapis.com/v1beta/models?pageSize=200", { headers: { "x-goog-api-key": cfg().gkey } });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error?.message || "Key not accepted");
      const ok = arr(d.models).filter(goodModel);
      ok.sort((a, b) => score(b) - score(a));
      store.set("pg.gmodels", ok.map(m => m.name).slice(0, 6));
      opt("gmodel", ok.map(m => ({ id: m.name, name: (m.displayName || m.name) + (m.inputTokenLimit ? ` (${Math.round(m.inputTokenLimit / 1000)}k context)` : "") })), cfg().gmodel || ok[0]?.name);
      save();
      $("gstate").textContent = ok.length ? `Key works. Picked ${ok[0].displayName || ok[0].name.replace("models/", "")}, the newest Flash model, which suits this best. If a build says you're over the free quota, pick another Flash model.` : "Your key works, but no suitable text model was found for it.";
    } catch (e) { $("gstate").textContent = "Couldn't load models: " + e.message; }
  };

}
const FAIL = {
  not_granted: "Claude access wasn't allowed for this page, so a guide can't be built here.",
  sampling_disabled: "Claude isn't available for this account.",
  rate_limited: IN_CLAUDE ? "You've hit a usage limit. Wait a little, then press Try again." : "All the free Gemini models are busy or at today's free limit. Wait a few minutes, then press Try this part again; the finished parts are kept.",
  prompt_too_large: "The paper is too long for one request. Try pasting the main sections only.",
  invalid_json: "The answer came back incomplete. Press Try again; Deep mode can help for long papers.",
  refused: "The model declined this text.",
  session_expired: "Your Claude session expired. Sign in again, then retry.",
  no_key: "Add your free Gemini key under Gemini settings first.",
  no_model: "Press Load models under Gemini settings first.",
};

function setStep(part, cls, msg) {
  let el = $("st-" + part);
  if (!el) { $("status").insertAdjacentHTML("beforeend", `<div class="step" id="st-${part}"><i></i><span></span></div>`); el = $("st-" + part); }
  el.className = "step " + cls; el.querySelector("span").textContent = msg;
}

async function runPart(g, part) {
  const s = await getSample();
  if (!s) { setNote("Building guides needs this page open inside Claude. The sample guide still works here."); return; }
  const text = store.get("pg.t." + g.id, null) || g._text;
  if (!text) { setNote("The paper's text for this guide wasn't saved, so this part can't be retried. Build the guide again from the PDF."); return; }
  g.err = g.err || {}; delete g.err[part];
  if (G === g) ({ overview: renderOverview, walk: renderWalk, cons: renderCons })[part]();
  const ctl = new AbortController(); ctls.push(ctl);
  setStep(part, "run", LABEL[part] + ": thinking...");
  try {
    const val = await s.json(PROMPTS[part] + paperBlock(g, text), {
      modelTier: g.depth || "default", signal: ctl.signal,
      onText: ({ text: t }) => setStep(part, "run", `${LABEL[part]}: writing (${(t.length / 1000).toFixed(1)}k characters)`),
      onRetry: msg => setStep(part, "run", `${LABEL[part]}: ${msg}`)
    });
    if (!val || typeof val !== "object") throw { code: "invalid_json" };
    g[part] = val;
    setStep(part, "done", LABEL[part] + ": done");
  } catch (e) {
    const msg = e?.code === "cancelled" ? "Stopped." : (FAIL[e?.code] || (e?.message ? "The model said: " + e.message : "Something went wrong reaching the model. Press Try again."));
    g.err[part] = msg;
    setStep(part, "err", LABEL[part] + ": " + msg);
  } finally {
    ctls = ctls.filter(c => c !== ctl);
    saveGuide(g);
    if (G === g) { ({ overview: renderOverview, walk: renderWalk, cons: renderCons })[part](); }
    if (!ctls.length) { $("go").disabled = false; $("stop").classList.add("hide"); }
  }
}

$("go").onclick = async () => {
  setNote("");
  const pasted = $("paste").value.trim();
  let src = picked;
  if (pasted && words(pasted) >= 150) src = { name: (pasted.split("\n").find(l => l.trim().length > 8) || "Pasted paper").trim().slice(0, 80), text: pasted, words: words(pasted) };
  if (!src) { setNote("Add a PDF or paste the paper's text first (at least a few paragraphs)."); return; }
  const s = await getSample();
  if (!s) { setNote("Building guides needs this page open inside Claude. The sample guide still works here."); return; }
  const { t, cut } = fitPaper(src.text);
  const g = { id: Date.now().toString(36), created: localDate(), depth: $("depth").value, source: { name: src.name, words: src.words, truncated: cut }, overview: null, walk: null, cons: null, prog: {}, err: {}, _text: t };
  if (cut === "end") setNote("This paper is very long, so only its first part could be sent. The guide covers that part.");
  store.set("pg.t." + g.id, t);
  saveGuide(g);
  $("status").innerHTML = "";
  $("go").disabled = true; $("stop").classList.remove("hide");
  show(g);
  $("new").scrollIntoView({ behavior: "smooth" });
  // two run at once; the third waits its turn on the platform
  await Promise.all(["overview", "walk", "cons"].map(p => runPart(g, p)));
};
$("stop").onclick = () => { ctls.forEach(c => c.abort()); };
function setNote(m) { $("note").textContent = m; $("note").classList.toggle("hide", !m); if (m) $("new").classList.remove("hide"); }

// ---- recall check + ask ----
$("checkrec").onclick = async () => {
  const mine = $("recalltxt").value.trim();
  if (words(mine) < 5) { $("recfb").innerHTML = `<p class="mute">Write down what you remember first, even a few lines.</p>`; return; }
  const s = await getSample();
  if (!s) { $("recfb").innerHTML = `<p class="mute">Checking needs this page open inside Claude. Use "Show the key points instead" to compare yourself.</p>`; return; }
  $("checkrec").disabled = true; $("recfb").innerHTML = `<p class="pending">Comparing with the paper's key points...</p>`;
  try {
    const kp = arr(G.cons?.key_points).join("\n- ");
    const led = arr(G.walk?.ledger).map(r => `${r.item}: ${r.value}`).join("; ");
    const r = await s.json(`You are a supportive tutor giving feedback on a free-recall exercise about a research paper.
Key points of the paper:
- ${kp}
Key details: ${led}

The learner wrote, from memory:
<recall>
${mine.slice(0, 20000)}
</recall>

Reply with only JSON: {"score": 0-100 (share of key points recalled correctly), "got": [key points they recalled, short], "missed": [important key points they left out, short, with the specific fact], "wrong": [{"said": what they wrote, "actually": the correct version}], "next": "one sentence on what to focus on in the next review"}. Use $...$ for math. Plain text in strings.`, { cache: false });
    $("recfb").innerHTML = `<div class="stats" style="margin:0 0 6px"><div><b>${esc(Math.round(Number(r.score) || 0))}%</b>of the key points recalled</div></div>` +
      (arr(r.got).length ? `<h3>You remembered</h3><ul class="plain got-list">${arr(r.got).map(x => `<li>${rich(x)}</li>`).join("")}</ul>` : "") +
      (arr(r.missed).length ? `<h3>Missing</h3><ul class="plain">${arr(r.missed).map(x => `<li>${rich(x)}</li>`).join("")}</ul>` : "") +
      (arr(r.wrong).length ? `<h3>To correct</h3><ul class="plain">${arr(r.wrong).map(x => `<li><s>${rich(x.said)}</s>: ${rich(x.actually)}</li>`).join("")}</ul>` : "") +
      (r.next ? `<p style="margin-top:10px"><b>Next time:</b> ${rich(r.next)}</p>` : "");
  } catch (e) {
    $("recfb").innerHTML = `<p class="err">${esc(FAIL[e?.code] || "Couldn't check right now. Try again in a moment.")}</p>`;
  } finally { $("checkrec").disabled = false; }
};
$("askq").addEventListener("keydown", e => { if (e.key === "Enter") { e.preventDefault(); $("askgo").click(); } });
$("askgo").onclick = async () => {
  const q = $("askq").value.trim(); if (!q) return;
  const s = await getSample();
  if (!s) { $("askstate").textContent = "Asking needs this page open inside Claude."; return; }
  const text = G.example ? null : (store.get("pg.t." + G.id, null) || G._text);
  const ctx = text ? `<paper>\n${text}\n</paper>` : `<guide>\n${JSON.stringify({ o: G.overview, w: G.walk }).slice(0, 150000)}\n</guide>`;
  const intro = `You are a patient expert tutor helping someone understand this research paper. Answer from the paper; say clearly when the paper does not say something, and label any outside knowledge as such. Be concise and concrete, use an analogy when it helps, plain text, math as $...$.\n\n${ctx}`;
  chat.push({ role: "user", content: q });
  $("askq").value = "";
  const turns = [{ role: "user", content: intro }, { role: "assistant", content: "Understood. What would you like to know?" }, ...chat.slice(-10)];
  $("chat").insertAdjacentHTML("beforeend", `<div class="msg u">${esc(q)}</div><div class="msg a"><span class="pending">Thinking...</span></div>`);
  const out = $("chat").lastElementChild;
  $("askgo").disabled = true;
  try {
    const { text: ans } = await s(turns, { cache: false, onText: ({ text: t }) => { out.innerHTML = rich(t); } });
    out.innerHTML = rich(ans);
    chat.push({ role: "assistant", content: ans });
  } catch (e) {
    out.innerHTML = e?.text ? rich(e.text) : `<span class="err">${esc(FAIL[e?.code] || "Couldn't get an answer. Try again.")}</span>`;
    chat.pop();
  } finally { $("askgo").disabled = false; }
};

// ---------- boot ----------
const first = loadGuide(store.get("pg.cur", "example")) || loadGuide("example");
show(first);
initSettings();
}
