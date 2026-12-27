const { entrypoints } = require("uxp");
const psd = require("photoshop");
const DEFAULTS = { dpi: 300, sizeMode: "print", cmyk: true, merge: true, copy: true, mm: 3, inset: 0.7, guides: true,
  ratio: "keep", scale: 2, model: "nhanh", tab: "bleed" };
const KEY = "prepresstools.chuan", KEY_ACT = "prepresstools.action";
const $ = (id) => document.getElementById(id);
const all = (q) => Array.from(document.querySelectorAll(q));

function read(key, base) {
  try { return Object.assign({}, base, JSON.parse(localStorage.getItem(key) || "{}")); }
  catch (e) { return Object.assign({}, base); }
}
const load = () => read(KEY, DEFAULTS);
function save(change) {
  const o = Object.assign(load(), change);
  try { localStorage.setItem(KEY, JSON.stringify(o)); } catch (e) {}
  fill(o);
}

function seg(id, v) {
  all(`#${id} .opt`).forEach((x) => {
    x.className = "opt" + (x.className.includes("last") ? " last" : "") + (x.getAttribute("data-v") === String(v) ? " on" : "");
  });
}
const onoff = (el, cls, on) => { el.className = el.className.split(" ").filter((c) => c && c !== cls).join(" ") + (on ? " " + cls : ""); };

function fill(o) {
  ["mm", "inset", "sizeMode", "ratio", "scale", "model"].forEach((k) => seg(k, o[k]));
  all(".tog").forEach((t) => {
    const k = t.getAttribute("data-key"), on = !!o[k];
    onoff(t, "on", on);
    t.querySelector("img").setAttribute("src", `icons/${{ guides: "guide", cmyk: "cmyk", merge: "layers", copy: "copy" }[k]}-${on ? "on" : "off"}.png`);
  });
  all(".card").forEach((c) => {
    onoff(c, "hide", c.getAttribute("data-card") !== o.tab);
  });
  all(".tab").forEach((t) => onoff(t, "on", t.getAttribute("data-tab") === o.tab));
  if (document.activeElement !== $("dpi")) $("dpi").value = String(o.dpi);
  if (!busy) label(o);
  sizes(o);
}
function label(o) {
  $("bleed").textContent = `Thêm bleed ${PTCore.num(o.mm)} mm`;
  $("run").textContent = "Chuẩn file in";
  $("resize").textContent = "Đổi kích thước";
  $("ai").textContent = `Làm nét ${o.scale}x`;
  $("play1").textContent = "File này";
  $("playAll").textContent = "Mọi file mở";
}

let cur = null;
function sizes(o) {
  let b = null;
  try { b = PTCore.bleedSize(Number(o.mm)); } catch (e) {}
  $("szFrom").textContent = b ? b.from : "–";
  $("szTo").textContent = b ? b.to : "–";
  $("szCap").textContent = b && b.done ? `Đã bleed ${PTCore.num(b.mm)} mm` : "Sau bleed";
  onoff($("szBox"), "done", !!(b && b.done));
  $("aiDpi").textContent = cur ? `→ ${PTCore.num(cur.dpi * o.scale)} dpi` : "";
}
function refresh() {
  let d = null;
  try { d = PTCore.info(); } catch (e) {}
  const changed = !d || !cur || d.id !== cur.id || d.w !== cur.w || d.h !== cur.h || d.dpi !== cur.dpi;
  cur = d;
  $("docName").textContent = d ? d.name : "Chưa mở file";
  $("docMeta").textContent = d ? `${d.size}  ·  ${PTCore.num(d.dpi)} dpi` : "Prepress Tools";
  const mode = d ? d.mode.replace(/ \(.*/, "") : "";
  $("docMode").textContent = mode;
  $("docMode").className = !d ? "pill none" : mode === "CMYK" ? "pill" : "pill other";
  seg("colour", mode);
  if (changed) fillSize();
  sizes(load());
}
let timer = null;
function refreshSoon() { clearTimeout(timer); timer = setTimeout(refresh, 150); }

// ---- Doi kich thuoc: go 1 canh, canh kia tu nhay theo ty le ----
let by = "w";
const cmVal = (id) => Number(String($(id).value).replace(",", ".").replace(/[^\d.]/g, ""));
function fillSize() {
  by = "w";
  $("rw").value = cur ? PTCore.num2(PTCore.toCm(cur.w, cur.dpi)) : "";
  $("rh").value = cur ? PTCore.num2(PTCore.toCm(cur.h, cur.dpi)) : "";
}
function typed(side) {
  by = side;
  if (!cur || load().ratio !== "keep") return;
  const v = cmVal(side === "w" ? "rw" : "rh");
  if (!(v > 0)) return;
  if (side === "w") $("rh").value = PTCore.num2((v * cur.h) / cur.w); else $("rw").value = PTCore.num2((v * cur.w) / cur.h);
}

const RES = ["resBar", "resBleed", "resSize", "resAi", "resRun", "resAct"];
function say(id, icon, text) {
  const box = $(id);
  while (box.firstChild) box.removeChild(box.firstChild);
  box.className = text ? "res show" : "res";
  if (!text) return;
  const i = document.createElement("img"), t = document.createElement("div");
  i.className = "mini"; i.setAttribute("src", `icons/${icon}.png`);
  t.className = "txt"; t.textContent = text;
  box.appendChild(i); box.appendChild(t);
}
function errText(e) {
  if (e && e.number === 9) return "Photoshop đang bận hoặc đang mở hộp thoại. Đóng lại rồi thử.";
  return String((e && e.message) || e);
}

// ---- Cac buoc vua lam ----
let chain = { docs: [], steps: [], redo: [] };
function remember(step, r) {
  const s = Object.assign({}, step, { hist: PTCore.histId() });
  if (!chain.docs.includes(r.srcId)) chain = { docs: [r.srcId], steps: [], redo: [] };
  if (!chain.docs.includes(r.docId)) chain.docs.push(r.docId);
  chain.steps.push(s); chain.redo = [];
  drawSteps();
}
const plain = (steps) => steps.map((s) => ({ fn: s.fn, args: s.args }));
function el(cls, text) { const d = document.createElement("div"); d.className = cls; if (text != null) d.textContent = text; return d; }
function hit(icon, fn) { const h = el("hit"), i = document.createElement("img"); i.setAttribute("src", `icons/${icon}.png`); h.appendChild(i); h.addEventListener("click", fn); return h; }
function clear(box) { while (box.firstChild) box.removeChild(box.firstChild); }

function drawSteps() {
  const box = $("steps"); clear(box);
  if (!chain.steps.length) box.appendChild(el("hint", "Các bước bạn làm trong bảng này sẽ hiện ở đây để chạy lại cho file khác."));
  chain.steps.forEach((s, i) => {
    const r = el("row"); r.appendChild(el("n", String(i + 1))); r.appendChild(el("t", PTCore.stepLabel(s)));
    r.appendChild(hit("x", () => { if (busy) return; chain.steps.splice(i, 1); chain.redo = []; drawSteps(); }));
    box.appendChild(r);
  });
  ["play1", "playAll", "saveAct"].forEach((id) => onoff($(id), "off", !chain.steps.length));
}
const loadActs = () => { const a = read(KEY_ACT, { list: [] }).list; return Array.isArray(a) ? a : []; };
function storeActs(list) { try { localStorage.setItem(KEY_ACT, JSON.stringify({ list })); } catch (e) {} drawSaved(); }
function drawSaved() {
  const box = $("saved"); clear(box);
  loadActs().forEach((a, i) => {
    const r = el("row"), t = el("t", a.name);
    r.appendChild(hit("play", () => replay(a.steps, false)));
    r.appendChild(t);
    r.appendChild(hit("x", () => { if (!busy) storeActs(loadActs().filter((_, k) => k !== i)); }));
    box.appendChild(r);
  });
}
function saveAct() {
  if (busy || !chain.steps.length) return;
  const list = loadActs(), name = String($("actName").value || "").trim() || chain.steps.map((s) => PTCore.stepLabel(s)).join(" + ");
  const k = list.findIndex((a) => a.name === name), item = { name, steps: plain(chain.steps) };
  if (k >= 0) list[k] = item; else list.push(item);
  $("actName").value = "";
  storeActs(list);
  say("resAct", "ok", k >= 0 ? "Đã lưu đè." : "Đã lưu.");
}

// ---- Chay ----
let busy = false;
async function work(btn, res, wait, fn) {
  if (busy) return;
  busy = true;
  RES.forEach((id) => say(id));
  if (btn) $(btn).textContent = wait;
  all(".btn").forEach((b) => { if (b.id !== btn || wait !== "Hủy") onoff(b, "busy", true); });
  try { await fn(); }
  catch (e) { say(res, "warn", errText(e)); }
  finally {
    busy = false;
    all(".btn").forEach((b) => onoff(b, "busy", false));
    label(load());
    refreshSoon();
  }
}
function done(res, r) {
  if (!r.changed) say(res, "ok", r.warn || "File đã chuẩn, không cần đổi.");
  else say(res, r.warn ? "warn" : "ok", [r.copy ? "Xong, bản sao chưa lưu." : "Xong.", r.warn].filter(Boolean).join(" "));
}
const one = (fn, more, btn, res) => work(btn, res, fn === "lamNet" ? "Hủy" : "Đang xử lý...", async () => {
  const o = Object.assign(load(), { dpi: Number($("dpi").value) }, more), step = PTCore.makeStep(fn, o);
  const r = await PTCore.runStep(step, o.copy, (t) => say(res, "wait", t));
  done(res, r);
  if (r.changed) { remember(step, r); PTCore.recordNative(step); }
});
const replay = (steps, every) => {
  if (busy) { PTCore.huyNet(); return; }
  if (!steps.length) return;
  return work(every ? "playAll" : "play1", "resAct", "Đang chạy...", async () => {
    const o = load(), tell = (t) => say("resAct", "wait", t), list = plain(steps);
    if (every) {
      const r = await PTCore.runAll(list, o.copy, tell);
      say("resAct", r.bad.length ? "warn" : "ok", `Xong ${r.n} file.` + (r.bad.length ? ` Lỗi: ${r.bad.join(", ")}` : ""));
    } else {
      const r = await PTCore.runSteps(list, o.copy, tell);
      if (r.changed) { chain = { docs: [r.srcId, r.docId], steps: list, redo: [] }; drawSteps(); }
      done("resAct", r);
    }
  });
};
const step1 = (d) => work(null, "resBar", "", async () => {
  const r = await PTCore.buoc(d);
  if (!r.moved) return say("resBar", "warn", r.warn);
  const last = chain.steps[chain.steps.length - 1], next = chain.redo[chain.redo.length - 1];
  if (d < 0 && last && last.hist === r.from) chain.redo.push(chain.steps.pop());
  if (d > 0 && next && next.hist === r.to) chain.steps.push(chain.redo.pop());
  drawSteps();
  say("resBar", "ok", (d < 0 ? "Đã undo: " : "Đã redo: ") + r.name);
});

entrypoints.setup({ panels: { mainPanel: { show() { refreshSoon(); } } } });

let ready = false;
function init() {
  if (ready || !$("run")) return;
  ready = true;
  try { $("ver").textContent = "v" + require("uxp").versions.plugin; } catch (e) {}
  if (DEFAULTS.inset && ![0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 1].includes(Number(load().inset))) save({ inset: DEFAULTS.inset });
  fill(load()); drawSteps(); drawSaved();
  const pick = (id, num) => all(`#${id} .opt`).forEach((x) => x.addEventListener("click", () => {
    if (busy) return; const v = x.getAttribute("data-v"); save({ [id]: num ? Number(v) : v }); if (id === "ratio") fillSize();
  }));
  pick("mm", true); pick("inset", true); pick("scale", true); pick("sizeMode"); pick("ratio"); pick("model");
  all("#colour .opt").forEach((x) => x.addEventListener("click", () => one("doiMau", { to: x.getAttribute("data-v") }, null, "resBar")));
  all(".tog").forEach((t) => t.addEventListener("click", () => { const k = t.getAttribute("data-key"); save({ [k]: !load()[k] }); }));
  all(".tab").forEach((t) => t.addEventListener("click", () => save({ tab: t.getAttribute("data-tab") })));
  $("dpi").addEventListener("change", () => { const v = Number($("dpi").value); if (v >= 50 && v <= 1200) save({ dpi: v }); });
  $("rw").addEventListener("input", () => typed("w"));
  $("rh").addEventListener("input", () => typed("h"));
  $("undo").addEventListener("click", () => step1(-1));
  $("redo").addEventListener("click", () => step1(1));
  $("bleed").addEventListener("click", () => one("themBleed", {}, "bleed", "resBleed"));
  $("run").addEventListener("click", () => one("chuanFileIn", {}, "run", "resRun"));
  $("resize").addEventListener("click", () => one("doiKichThuoc", { by: load().ratio === "keep" ? by : "both", w: cmVal("rw"), h: cmVal("rh") }, "resize", "resSize"));
  $("ai").addEventListener("click", () => { if (busy) { PTCore.huyNet(); return; } one("lamNet", {}, "ai", "resAi"); });
  $("play1").addEventListener("click", () => replay(chain.steps, false));
  $("playAll").addEventListener("click", () => replay(chain.steps, true));
  $("saveAct").addEventListener("click", saveAct);
  psd.action.addNotificationListener(["open", "close", "select", "make", "imageSize", "canvasSize", "crop", "convertMode", "save"], refreshSoon);
  refresh();
}
document.addEventListener("DOMContentLoaded", init);
if (document.readyState !== "loading") init();
setTimeout(init, 300);
