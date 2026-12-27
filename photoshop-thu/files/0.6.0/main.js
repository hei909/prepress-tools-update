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

const onoff = (el, cls, on) => { el.className = el.className.split(" ").filter((c) => c && c !== cls).join(" ") + (on ? " " + cls : ""); };
const seg = (id, v) => all(`#${id} .opt`).forEach((x) => onoff(x, "on", x.getAttribute("data-v") === String(v)));
const text = (id, t) => { $(id).textContent = t; };
const btnText = (id, t) => { $(id).querySelector(".bl").textContent = t; };
const { num, num2, toCm, size2 } = PTCore;
const px = (w, h) => [w, h].map((n) => String(Math.round(n)).replace(/\B(?=(\d{3})+$)/g, ".")).join(" × ") + " px";

function fill(o) {
  ["mm", "inset", "sizeMode", "ratio", "scale", "model"].forEach((k) => seg(k, o[k]));
  all("[data-key]").forEach((t) => onoff(t, "on", !!o[t.getAttribute("data-key")]));
  all(".card").forEach((c) => onoff(c, "hide", c.getAttribute("data-card") !== o.tab));
  all(".tab").forEach((t) => {
    const k = t.getAttribute("data-tab"), on = k === o.tab;
    onoff(t, "on", on); t.querySelector("img").setAttribute("src", `icons/n-${k}${on ? "-on" : ""}.png`);
  });
  $("prog").className = `prog p-${o.tab}`;
  $("lk").setAttribute("src", `icons/${o.ratio === "keep" ? "link" : "link-off"}.png`);
  if (document.activeElement !== $("dpi")) $("dpi").value = String(o.dpi);
  show(o);
}
function label(o) {
  const t = target();
  btnText("bleed", `Thêm bleed ${num(o.mm)} mm`);
  btnText("run", "Chuẩn file in");
  btnText("resize", t && !t.same ? `Đổi sang ${size2(t.w, t.h)}` : "Đổi kích thước");
  btnText("ai", `Làm nét ${o.scale}x`);
  btnText("play1", "Chạy file này");
  btnText("playAll", "Mọi file mở");
}

// ---- Thong so cua file dang mo, theo tung cong cu ----
let cur = null, pic = null;   // pic: { id, url } hinh thu nho
function show(o) {
  let b = null;
  try { b = PTCore.bleedSize(Number(o.mm)); } catch (e) {}
  text("szFrom", b ? b.from : "–");
  text("szTo", b ? b.to : "–");
  text("szCap", b && b.done ? `Đã bleed ${num(b.mm)} mm` : "Sau bleed");
  text("szIn", `${num(o.inset)} mm`);

  text("aiFrom", cur ? px(cur.w, cur.h) : "–");
  text("aiTo", cur ? px(cur.w * o.scale, cur.h * o.scale) : "–");
  text("aiDpi", cur ? `${num(cur.dpi)} → ${num(cur.dpi * o.scale)} dpi` : "–");

  const c = check(o, b);
  [["Dpi", c.dpi], ["Mode", c.mode], ["Layer", c.layer], ["Bleed", c.bleed]].forEach(([k, v]) => { $("st" + k).setAttribute("src", `icons/ck-${v[0]}.png`); text("ck" + k, v[1]); });

  drawBleed(o, b); showSize(o);
  if (!busy) label(o);
  idle(o, b, c);
}
// Soi file: ok | warn | none (khong biet) va dong chu di kem
function check(o, b) {
  const no = ["none", "–"];
  if (!cur) return { dpi: no, mode: no, layer: no, bleed: no, n: 0 };
  const r = {
    dpi: [cur.dpi >= Number(o.dpi) - 0.5 ? "ok" : "warn", `Đang ${num(cur.dpi)} dpi`],
    mode: [/^(CMYK|Xám|Bitmap)/.test(cur.mode) ? "ok" : "warn", `Đang ${cur.mode.replace(/ \(.*/, "")}`],
    layer: [cur.layers > 1 ? "warn" : "ok", cur.layers > 1 ? `Đang có ${cur.layers} layer` : "1 layer"],
    bleed: b && b.done ? ["ok", `Đã thêm ${num(b.mm)} mm`] : ["none", "Chưa thêm trong bảng này"]
  };
  r.n = [r.dpi, r.mode, r.layer].filter((x) => x[0] === "warn").length;
  return r;
}

// ---- Hinh minh hoa ----
const HEP = 300, ART_H = 142;
const artW = () => ($("app").className.includes("hep") ? 88 : 122);
function put(box, x, y, w, h, css, src) {
  const q = document.createElement(src ? "img" : "div"); q.className = "q";
  const e = css.border ? 2 : 0;   // vien 1 px moi ben, tinh vao trong kho
  Object.assign(q.style, { left: `${x}px`, top: `${y}px`, width: `${w - e}px`, height: `${h - e}px` }, css);
  if (src) q.setAttribute("src", src);
  box.appendChild(q);
}
const page = (box, x, y, w, h) => (pic && cur && pic.id === cur.id && pic.url ? put(box, x, y, w, h, {}, pic.url) : put(box, x, y, w, h, { backgroundColor: cur ? "#6a6a6a" : "#3a3a3a" }));

function drawBleed(o, b) {
  const box = $("artBleed"), W = artW(); clear(box);
  const mm = b ? b.mm : Number(o.mm), band = mm <= 1.5 ? 5 : mm <= 2 ? 7 : mm <= 3 ? 9 : 12, hep = W < 100, room = band + (hep ? 8 : 11);
  const dw = b ? b.w : 3, dh = b ? b.h : 4, s = Math.min((W - 2 * room) / dw, (ART_H - 2 * room) / dh);
  const w = Math.max(8, Math.round(dw * s)), h = Math.max(8, Math.round(dh * s)), x = Math.round((W - w) / 2), y = Math.round((ART_H - h) / 2);
  page(box, x - band, y - band, w + 2 * band, h + 2 * band);
  const tint = { backgroundColor: "rgba(242, 153, 74, 0.6)" };
  put(box, x - band, y - band, w + 2 * band, band, tint); put(box, x - band, y + h, w + 2 * band, band, tint);
  put(box, x - band, y, band, h, tint); put(box, x + w, y, band, h, tint);
  if (!(b && b.done)) page(box, x, y, w, h);
  put(box, x, y, w, h, { border: "1px solid #ffffff" });
  const e = o.inset <= 0.3 ? 3 : o.inset <= 0.6 ? 4 : 5;
  if (w > 4 * e && h > 4 * e) put(box, x + e, y + e, w - 2 * e, h - 2 * e, { border: "1px dashed rgba(255, 255, 255, 0.75)" });
  const m = { backgroundColor: "#cfcfcf" }, g = band + 2, l = hep ? 5 : 7;
  [x, x + w - 1].forEach((a) => { put(box, a, y - g - l, 1, l, m); put(box, a, y + h + g, 1, l, m); });
  [y, y + h - 1].forEach((a) => { put(box, x - g - l, a, l, 1, m); put(box, x + w + g, a, l, 1, m); });
}

// Kho se doi sang, tinh bang cm. null khi chua go du so.
function target() {
  const w = cmVal("rw"), h = cmVal("rh");
  if (!cur || !(w > 0) || !(h > 0)) return null;
  const w0 = toCm(cur.w, cur.dpi), h0 = toCm(cur.h, cur.dpi);
  return { w, h, w0, h0, fw: w / w0, fh: h / h0, same: Math.abs(w - w0) < 0.006 && Math.abs(h - h0) < 0.006 };
}
function showSize(o) {
  const t = target(), pc = (f) => String(Math.round(f * 100));
  text("rsFrom", cur ? size2(toCm(cur.w, cur.dpi), toCm(cur.h, cur.dpi)) : "–");
  text("rsTo", t ? size2(t.w, t.h) : "–");
  text("rsPct", !t ? "–" : Math.abs(t.fw - t.fh) < 0.01 ? `${pc(t.fw)}%` : `${pc(t.fw)} × ${pc(t.fh)}%`);
  all("#pct .chip").forEach((x) => { const f = Number(x.getAttribute("data-v")) / 100; onoff(x, "on", !!t && Math.abs(t.fw - f) < 0.003 && Math.abs(t.fh - f) < 0.003); });
  const box = $("artSize"), W = artW(); clear(box);
  const w0 = t ? t.w0 : cur ? toCm(cur.w, cur.dpi) : 3, h0 = t ? t.h0 : cur ? toCm(cur.h, cur.dpi) : 4, w1 = t ? t.w : w0, h1 = t ? t.h : h0;
  const s = Math.min((W - 26) / Math.max(w0, w1), (ART_H - 30) / Math.max(h0, h1)), d = (v) => Math.max(4, Math.round(v * s));
  const x = Math.round((W - Math.max(d(w0), d(w1))) / 2), y = Math.round((ART_H + Math.max(d(h0), d(h1))) / 2);
  page(box, x, y - d(h1), d(w1), d(h1));
  put(box, x, y - d(h1), d(w1), d(h1), { border: `1px solid ${cur ? "#62c493" : "#555555"}` });
  if (t && !t.same) put(box, x, y - d(h0), d(w0), d(h0), { border: "1px dashed #c8c8c8" });
}

let shot = 0, shotAt = 0;
async function takePic() {
  const n = ++shot, id = cur && cur.id; shotAt = Date.now();
  if (!id) { pic = null; return; }
  const url = await PTCore.thumb(320);
  if (n !== shot || !cur || cur.id !== id) return;
  if (url) pic = { id, url }; else if (pic && pic.id !== id) pic = null;
  const o = load(); let b = null; try { b = PTCore.bleedSize(Number(o.mm)); } catch (e) {}
  drawBleed(o, b); showSize(o);
}

function refresh() {
  let d = null;
  try { d = PTCore.info(); } catch (e) {}
  const changed = !d || !cur || ["id", "w", "h", "dpi", "mode", "layers"].some((k) => d[k] !== cur[k]);
  const resized = !d || !cur || ["id", "w", "h", "dpi"].some((k) => d[k] !== cur[k]);
  cur = d;
  text("docName", d ? d.name : "Chưa mở file");
  text("docMeta", d ? `${d.size.replace(" x ", " × ")}  ·  ${num(d.dpi)} dpi` : "Mở một file để bắt đầu");
  seg("colour", d ? d.mode.replace(/ \(.*/, "") : "");
  ["undo", "redo"].forEach((k) => onoff($(k), "dim", !d));
  if (resized) fillSize();
  show(load());
  if (!busy && (changed || Date.now() - shotAt > 3000)) takePic();
}
let timer = null;
function refreshSoon() { clearTimeout(timer); timer = setTimeout(refresh, 150); }

// ---- Doi kich thuoc: go 1 canh, canh kia tu nhay theo ty le ----
let by = "w";
const dpiVal = () => Number(String($("dpi").value).replace(",", "."));
const cmVal = (id) => Number(String($(id).value).replace(",", ".").replace(/[^\d.]/g, ""));
function fillSize() {
  by = "w";
  $("rw").value = cur ? num2(toCm(cur.w, cur.dpi)) : "";
  $("rh").value = cur ? num2(toCm(cur.h, cur.dpi)) : "";
}
function typed(side) {
  by = side;
  const v = cmVal(side === "w" ? "rw" : "rh");
  if (cur && load().ratio === "keep" && v > 0) {
    if (side === "w") $("rh").value = num2((v * cur.h) / cur.w); else $("rw").value = num2((v * cur.w) / cur.h);
  }
  show(load());
}
function percent(p) {
  if (!cur || busy) return;
  by = "w";
  $("rw").value = num2((toCm(cur.w, cur.dpi) * p) / 100);
  $("rh").value = num2((toCm(cur.h, cur.dpi) * p) / 100);
  show(load());
}

// ---- Dong trang thai o cuoi bang ----
let said = null;   // { icon, text } ket qua vua chay, giu lai toi khi doi cong cu hoac doi lua chon
function state(icon, t) {
  $("dot").className = `dot ${icon}`; text("msg", t);
  const m = /(\d{1,3})\s*%/.exec(t);
  $("pb").style.width = icon === "wait" && m ? `${Math.min(100, Number(m[1]))}%` : "0";
}
function say(icon, t) { said = t ? { icon, text: t } : null; if (said) state(icon, t); }
function idle(o, b, c) {
  if (said) return state(said.icon, said.text);
  if (!cur) return state("", "Chưa mở file");
  const t = target();
  if (o.tab === "bleed" && cur.dpi < 200) return state("warn", `Ảnh chỉ ${num(cur.dpi)} dpi, in có thể không nét.`);
  if (o.tab === "size" && t && Math.max(t.fw, t.fh) > 1.3) return state("warn", "Phóng to nhiều, nên làm nét trước.");
  if (o.tab === "ai") return cur.dpi < 299.5 ? state("warn", "Ảnh dưới 300 dpi, nên làm nét.") : state("ok", "Ảnh đã đủ 300 dpi.");
  if (o.tab === "prep") return c.n ? state("warn", `${c.n} mục cần sửa`) : state("ok", "File đã chuẩn");
  state("ok", "Sẵn sàng");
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
    const r = el("row");
    if (i) r.appendChild(el("up")); if (i < chain.steps.length - 1) r.appendChild(el("dn"));
    const n = el("n"); n.appendChild(el("", String(i + 1))); r.appendChild(n); r.appendChild(el("t", PTCore.stepLabel(s)));
    r.appendChild(hit("x", () => { if (busy) return; chain.steps.splice(i, 1); chain.redo = []; drawSteps(); }));
    box.appendChild(r);
  });
  text("nStep", chain.steps.length ? `${chain.steps.length} bước` : "");
  ["play1", "playAll", "saveAct"].forEach((id) => onoff($(id), "off", !chain.steps.length));
}
const loadActs = () => { const a = read(KEY_ACT, { list: [] }).list; return Array.isArray(a) ? a : []; };
function storeActs(list) { try { localStorage.setItem(KEY_ACT, JSON.stringify({ list })); } catch (e) {} drawSaved(); }
function drawSaved() {
  const box = $("saved"), list = loadActs(); clear(box);
  onoff($("savedLab"), "hide", !list.length); text("nSaved", `${list.length} action`);
  list.forEach((a, i) => {
    const r = el("row sv"), t = el("t", a.name);
    r.appendChild(hit("play", () => replay(a.steps, false)));
    r.appendChild(t); r.appendChild(el("c", `${a.steps.length} bước`));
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
  say("ok", k >= 0 ? "Đã lưu đè." : "Đã lưu.");
}

// ---- Chay ----
let busy = false;
async function work(btn, wait, fn) {
  if (busy) return;
  busy = true;
  say();
  if (btn) btnText(btn, wait);
  all(".btn").forEach((b) => { if (b.id !== btn || wait !== "Hủy") onoff(b, "busy", true); });
  try { await fn(); }
  catch (e) { say("bad", errText(e)); }
  finally {
    busy = false;
    all(".btn").forEach((b) => onoff(b, "busy", false));
    show(load());
    shotAt = 0; refreshSoon();
  }
}
function done(r) {
  if (!r.changed) say("ok", r.warn || "File đã chuẩn, không cần đổi.");
  else say(r.warn ? "warn" : "ok", [r.copy ? "Xong, bản sao chưa lưu." : "Xong.", r.warn].filter(Boolean).join(" "));
}
const one = (fn, more, btn) => work(btn, fn === "lamNet" ? "Hủy" : "Đang xử lý...", async () => {
  const o = Object.assign(load(), { dpi: dpiVal() }, more), step = PTCore.makeStep(fn, o);
  const r = await PTCore.runStep(step, o.copy, (t) => say("wait", t));
  done(r);
  if (r.changed) { remember(step, r); PTCore.recordNative(step); }
});
const replay = (steps, every) => {
  if (busy) { PTCore.huyNet(); return; }
  if (!steps.length) return;
  return work(every ? "playAll" : "play1", "Đang chạy...", async () => {
    const o = load(), tell = (t) => say("wait", t), list = plain(steps);
    if (every) {
      const r = await PTCore.runAll(list, o.copy, tell);
      say(r.bad.length ? "warn" : "ok", `Xong ${r.n} file.` + (r.bad.length ? ` Lỗi: ${r.bad.join(", ")}` : ""));
    } else {
      const r = await PTCore.runSteps(list, o.copy, tell);
      if (r.changed) { chain = { docs: [r.srcId, r.docId], steps: list, redo: [] }; drawSteps(); }
      done(r);
    }
  });
};
const step1 = (d) => work(null, "", async () => {
  const r = await PTCore.buoc(d);
  if (!r.moved) return say("warn", r.warn);
  const last = chain.steps[chain.steps.length - 1], next = chain.redo[chain.redo.length - 1];
  if (d < 0 && last && last.hist === r.from) chain.redo.push(chain.steps.pop());
  if (d > 0 && next && next.hist === r.to) chain.steps.push(chain.redo.pop());
  drawSteps();
  say("ok", (d < 0 ? "Đã undo: " : "Đã redo: ") + r.name);
});

entrypoints.setup({ panels: { mainPanel: { show() { fit(); refreshSoon(); } } } });

// Bang hep thi cot trai chi con icon
function fit() {
  const w = window.innerWidth || document.body.clientWidth || HEP, hep = w > 0 && w < HEP;
  if (hep === $("app").className.includes("hep")) return;
  onoff($("app"), "hep", hep);
  if (ready) show(load());
}

let ready = false;
function init() {
  if (ready || !$("run")) return;
  ready = true;
  try { $("ver").textContent = "v" + require("uxp").versions.plugin; } catch (e) {}
  if (DEFAULTS.inset && ![0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 1].includes(Number(load().inset))) save({ inset: DEFAULTS.inset });
  fit(); fill(load()); drawSteps(); drawSaved();
  window.addEventListener("resize", fit);
  const set = (c) => { say(); save(c); };
  const pick = (id, n) => all(`#${id} .opt`).forEach((x) => x.addEventListener("click", () => {
    if (busy) return; const v = x.getAttribute("data-v"); if (id === "ratio") fillSize(); set({ [id]: n ? Number(v) : v });
  }));
  pick("mm", true); pick("inset", true); pick("scale", true); pick("sizeMode"); pick("ratio"); pick("model");
  all("#colour .opt").forEach((x) => x.addEventListener("click", () => one("doiMau", { to: x.getAttribute("data-v") }, null)));
  all("[data-key]").forEach((t) => t.addEventListener("click", () => { const k = t.getAttribute("data-key"); if (busy) return; set({ [k]: !load()[k] }); }));
  all(".tab").forEach((t) => t.addEventListener("click", () => { if (!busy) say(); save({ tab: t.getAttribute("data-tab") }); refreshSoon(); }));
  all("#pct .chip").forEach((x) => x.addEventListener("click", () => percent(Number(x.getAttribute("data-v")))));
  $("dpi").addEventListener("change", () => { const v = dpiVal(); if (v >= 50 && v <= 1200) save({ dpi: v }); });
  $("rw").addEventListener("input", () => typed("w"));
  $("rh").addEventListener("input", () => typed("h"));
  $("undo").addEventListener("click", () => step1(-1));
  $("redo").addEventListener("click", () => step1(1));
  $("bleed").addEventListener("click", () => one("themBleed", {}, "bleed"));
  $("run").addEventListener("click", () => one("chuanFileIn", {}, "run"));
  $("resize").addEventListener("click", () => one("doiKichThuoc", { by: load().ratio === "keep" ? by : "both", w: cmVal("rw"), h: cmVal("rh") }, "resize"));
  $("ai").addEventListener("click", () => { if (busy) { PTCore.huyNet(); return; } one("lamNet", {}, "ai"); });
  $("play1").addEventListener("click", () => replay(chain.steps, false));
  $("playAll").addEventListener("click", () => replay(chain.steps, true));
  $("saveAct").addEventListener("click", saveAct);
  psd.action.addNotificationListener(["open", "close", "select", "make", "imageSize", "canvasSize", "crop", "convertMode", "save"], refreshSoon);
  refresh();
}
document.addEventListener("DOMContentLoaded", init);
if (document.readyState !== "loading") init();
setTimeout(init, 300);
