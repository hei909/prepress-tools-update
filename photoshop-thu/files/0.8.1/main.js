const { entrypoints } = require("uxp");
const psd = require("photoshop");
const DEFAULTS = { dpi: 300, sizeMode: "print", cmyk: true, merge: true, copy: true, mm: 3, inset: 0.7, guides: true,
  ratio: "keep", unit: "mm", unitD: "in", rs: true, m: "auto", scale: 2, model: "nhanh", tab: "bleed" };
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
  ["mm", "inset", "sizeMode", "scale", "model"].forEach((k) => seg(k, o[k]));
  all("[data-key]").forEach((t) => onoff(t, "on", !!o[t.getAttribute("data-key")]));
  all("[data-card]").forEach((c) => onoff(c, "hide", !!batch || c.getAttribute("data-card") !== o.tab));
  onoff($("head"), "hide", !!batch); $("batch").className = `card k-${o.tab}${batch ? "" : " hide"}`;
  all(".tab").forEach((t) => {
    const k = t.getAttribute("data-tab"), on = k === o.tab;
    onoff(t, "on", on); t.querySelector("img").setAttribute("src", `icons/n-${k}${on ? "-on" : ""}.png`);
  });
  $("prog").className = `prog p-${o.tab}`;
  if (document.activeElement !== $("dpi")) $("dpi").value = String(o.dpi);
  show(o);
}
function label(o) {
  const t = plan(o);
  btnText("bleed", `Thêm bleed ${num(o.mm)} mm`);
  btnText("run", "Chuẩn file in");
  btnText("resize", !t || t.same ? "Đổi kích thước" : Math.abs(t.w - cur.w) <= 1 && Math.abs(t.h - cur.h) <= 1 && how.by === "dpi" ? `Đổi sang ${num2(t.dpi)} dpi` : `Đổi sang ${size2(t.cw, t.ch)}`);
  btnText("ai", `Làm nét ${o.scale}x`);
  btnText("play1", "Chạy file này");
  const n = files.length;
  all(".many").forEach((b) => { onoff(b, "off", n < 1 || (b.id === "playAll" && !chain.steps.length)); const c = b.querySelector(".cnt"); if (c) c.textContent = n ? `${n} file` : ""; });
}

// ---- Thong so cua file dang mo, theo tung cong cu ----
let cur = null, pic = null, files = [];   // pic: { id, url } hinh thu nho; files: moi file dang mo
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
  Object.assign(q.style, { left: `${x}px`, top: `${y}px`, width: `${w}px`, height: `${h}px` }, css);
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

// ---- Doi kho, lam theo hop Image Size cua Photoshop ----
const UNITS = { mm: ["mm", 25.4], cm: ["cm", 2.54], in: ["inch", 1], px: ["pixel", 0], pct: ["%", 0] };
const UNITS_D = { in: ["dpi", 1, "pixel/inch"], cm: ["px/cm", 2.54, "pixel/cm"] };
const PAPER = { A6: [10.5, 14.8], A5: [14.8, 21], A4: [21, 29.7], A3: [29.7, 42], A2: [42, 59.4], A1: [59.4, 84.1], A0: [84.1, 118.9] };
const PCT = [50, 75, 150, 200];
const RS = { auto: ["Automatic", ""], details: ["Preserve Details", "phóng to"], details2: ["Preserve Details 2.0", "phóng to"], smoother: ["Bicubic Smoother", "phóng to"],
  sharper: ["Bicubic Sharper", "thu nhỏ"], bicubic: ["Bicubic", "chuyển màu mịn"], nearest: ["Nearest Neighbor", "giữ cạnh cứng"], bilinear: ["Bilinear", ""] };
// how: cach dang doi. by nhu sizePlan, null la chua doi gi. w, h: cm, hoac % khi by = "pct". dpi: null la giu nguyen.
let how = { by: null, w: 0, h: 0, dpi: null, preset: "goc" };
const val = (id) => { const t = String($(id).value).replace(",", ".").replace(/[^\d.]/g, ""); return t ? Number(t) : NaN; };
const sizeArgs = (o) => ({ by: how.by || "dpi", w: how.w, h: how.h, dpi: how.dpi || null, rs: o.rs, m: o.m });
function plan(o) {
  if (!cur) return null;
  try { return PTCore.sizePlan({ width: cur.w, height: cur.h, resolution: cur.dpi }, sizeArgs(o)); } catch (e) { return null; }
}
const unitOf = (o) => (o.rs || UNITS[o.unit][1] ? o.unit : "mm");   // khong resample thi khong co pixel, %
const locked = (o) => o.ratio === "keep" || !o.rs;
const inUnit = (u, p, side) => {
  const c = side === "w" ? p.cw : p.ch, k = toCm(side === "w" ? cur.w : cur.h, cur.dpi);
  return u === "px" ? String(side === "w" ? p.w : p.h) : num2(u === "pct" ? (c / k) * 100 : (c / 2.54) * UNITS[u][1]);
};
// Ghi lai cac o nhap theo kho moi, tru o dang go
function writeSize(o, skip) {
  const p = plan(o), u = unitOf(o);
  if (!cur) { ["rw", "rh", "rd"].forEach((id) => { $(id).value = ""; }); return; }
  if (!p) return;
  if (skip !== "rw") $("rw").value = inUnit(u, p, "w");
  if (skip !== "rh") $("rh").value = inUnit(u, p, "h");
  if (skip !== "rd") $("rd").value = num2(p.dpi / UNITS_D[o.unitD][1]);
}
function fillSize() { how = { by: null, w: 0, h: 0, dpi: null, preset: "goc" }; writeSize(load()); }
function typed(id) {
  if (!cur) return;
  const o = load(), v = val(id), u = unitOf(o);
  if (id === "rd") {
    how.dpi = v > 0 ? v * UNITS_D[o.unitD][1] : 0.1;
    if (!o.rs) Object.assign(how, { by: "dpi", preset: null });
  } else {
    // doi so vua go ra cm (hoac %)
    const dpi = o.rs && how.dpi ? how.dpi : cur.dpi, conv = (x) => (u === "pct" ? x : u === "px" ? (x / dpi) * 2.54 : (x / UNITS[u][1]) * 2.54);
    const w = conv(val("rw")), h = conv(val("rh"));
    how.preset = null;
    if (!o.rs) how.dpi = null;
    if (u === "pct") Object.assign(how, { by: "pct", w: locked(o) ? conv(v) : w, h: locked(o) ? conv(v) : h });
    else Object.assign(how, { by: locked(o) ? id[1] : "both", w: w || 0, h: h || 0 });
  }
  said = null; writeSize(o, id); show(o);
}
function preset(k) {
  const o = load();
  if (!cur || busy) return;
  if (k === "goc") return fillSize(), show(o);
  how.preset = k; if (!o.rs) how.dpi = null;
  if (PAPER[k]) {
    const [a, b] = PAPER[k], wide = cur.w > cur.h;
    Object.assign(how, { by: locked(o) ? "fit" : "both", w: wide ? b : a, h: wide ? a : b });
  } else Object.assign(how, { by: "pct", w: Number(k), h: Number(k) });
  writeSize(o); show(o);
}
function setLock(on) {
  save({ ratio: on ? "keep" : "free" });
  if (on && how.by === "both") { how.by = "w"; how.preset = null; }
  if (on && how.by === "pct") how.h = how.w;
  const o = load(); writeSize(o); show(o);
}
function setResample(on) {
  const o = load();
  if (!on && !UNITS[o.unit][1]) save({ rs: on, unit: "mm" }); else save({ rs: on });
  fillSize(); show(load());
}

// Hop chon tu ve: bam vao thi danh sach mo ngay ben duoi, day phan con lai xuong (o nhap cua Photoshop luon noi len tren nen khong che duoc)
const DROPS = {
  Fit: { boxes: ["ddFit"], items: () => [["goc", "Khổ gốc", ""], ...PCT.map((p) => [String(p), `${p}%`, ""]), ...Object.keys(PAPER).map((k) => [k, k, PAPER[k].map((n) => num(n)).join(" × ") + " cm"])],
    get: () => how.preset, text: () => (!how.preset ? "Tùy chỉnh" : how.preset === "goc" ? "Khổ gốc" : PAPER[how.preset] ? how.preset : `${how.preset}%`), set: preset },
  Unit: { boxes: ["ddUw", "ddUh"], items: (o) => Object.keys(UNITS).filter((k) => o.rs || UNITS[k][1]).map((k) => [k, UNITS[k][0], ""]),
    get: unitOf, text: (o) => UNITS[unitOf(o)][0], set: (k) => { save({ unit: k }); writeSize(load()); } },
  Res: { boxes: ["ddUd"], items: () => Object.keys(UNITS_D).map((k) => [k, UNITS_D[k][2], ""]), get: (o) => o.unitD, text: (o) => UNITS_D[o.unitD][0], set: (k) => { save({ unitD: k }); writeSize(load()); } },
  M: { boxes: ["ddM"], items: () => Object.keys(RS).map((k) => [k, RS[k][0], RS[k][1]]), get: (o) => o.m, text: (o) => (o.rs ? RS[o.m][0] : "Giữ nguyên pixel"), set: (k) => save({ m: k }) }
};
let opened = null;
function openDrop(k) {
  opened = k && k !== opened && !(k === "M" && !load().rs) && !busy ? k : null;
  const o = load();
  Object.keys(DROPS).forEach((n) => {
    const d = DROPS[n], list = $("dl" + n), on = n === opened;
    clear(list); onoff(list, "hide", !on); d.boxes.forEach((b) => onoff($(b), "open", on));
    if (on) d.items(o).forEach(([v, a, b]) => {
      const i = el("di" + (v === d.get(o) ? " on" : "")); i.appendChild(el("a", a)); if (b) i.appendChild(el("b", b));
      i.addEventListener("click", () => { say(); openDrop(null); d.set(v); });
      list.appendChild(i);
    });
  });
}
const mb = (n) => { const v = n / 1048576; return v >= 1024 ? `${num2(v / 1024)} GB` : `${num(v)} MB`; };

function showSize(o) {
  const p = plan(o), pc = (f) => String(Math.round(f * 100)), moved = p && !p.same;
  const w0 = cur ? toCm(cur.w, cur.dpi) : 3, h0 = cur ? toCm(cur.h, cur.dpi) : 4, w1 = p ? p.cw : w0, h1 = p ? p.ch : h0, fw = w1 / w0, fh = h1 / h0;
  text("rsFrom", cur ? size2(w0, h0) : "–");
  text("rsTo", p ? size2(w1, h1) : "–");
  text("rsPct", !p ? "–" : Math.abs(fw - fh) < 0.01 ? `${pc(fw)}%` : `${pc(fw)} × ${pc(fh)}%`);
  const m0 = cur ? mb(cur.w * cur.h * cur.bpp) : "", m1 = p ? mb(p.w * p.h * cur.bpp) : "";
  text("rsMb", !cur ? "–" : moved && m1 !== m0 ? `${m0} → ${m1}` : m0);
  text("rsPx", !cur ? "–" : px(p ? p.w : cur.w, p ? p.h : cur.h));
  Object.keys(DROPS).forEach((n) => DROPS[n].boxes.forEach((b) => { $(b).querySelector(".dt").textContent = DROPS[n].text(o); }));
  onoff($("ddM"), "no", !o.rs); onoff($("rsOn"), "on", !!o.rs);
  const lock = locked(o); onoff($("chain"), "off", !lock); onoff($("chain"), "no", !o.rs); $("lk").setAttribute("src", `icons/${lock ? "link" : "link-off"}.png`);

  const box = $("artSize"), W = artW(); clear(box);
  const s = Math.min((W - 26) / Math.max(w0, w1), (ART_H - 30) / Math.max(h0, h1)), d = (v) => Math.max(4, Math.round(v * s));
  const x = Math.round((W - Math.max(d(w0), d(w1))) / 2), y = Math.round((ART_H + Math.max(d(h0), d(h1))) / 2);
  page(box, x, y - d(h1), d(w1), d(h1));
  put(box, x, y - d(h1), d(w1), d(h1), { border: `1px solid ${cur ? "#62c493" : "#555555"}` });
  if (moved) put(box, x, y - d(h0), d(w0), d(h0), { border: "1px dashed #c8c8c8" });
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
  try { files = PTCore.docs(); } catch (e) { files = []; }
  const changed = !d || !cur || ["id", "w", "h", "dpi", "mode", "layers"].some((k) => d[k] !== cur[k]);
  const resized = !d || !cur || ["id", "w", "h", "dpi"].some((k) => d[k] !== cur[k]);
  cur = d;
  text("docName", d ? d.name : "Chưa mở file");
  text("docMeta", d ? `${d.size.replace(" x ", " × ")}  ·  ${num(d.dpi)} dpi` : "Mở một file để bắt đầu");
  seg("colour", d ? d.mode.replace(/ \(.*/, "") : "");
  ["undo", "redo"].forEach((k) => onoff($(k), "dim", !d));
  if (resized) { openDrop(null); fillSize(); }
  show(load());
  if (batch && !busy) drawBatch();
  if (!busy && (changed || Date.now() - shotAt > 3000)) takePic();
}
let timer = null;
function refreshSoon() { clearTimeout(timer); timer = setTimeout(refresh, 150); }

const dpiVal = () => Number(String($("dpi").value).replace(",", "."));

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
  if (batch) return state("", "Bấm vào file để chọn, bỏ chọn.");
  if (!cur) return state("", "Chưa mở file");
  const t = plan(o);
  if (o.tab === "bleed" && cur.dpi < 200) return state("warn", `Ảnh chỉ ${num(cur.dpi)} dpi, in có thể không nét.`);
  if (o.tab === "size") {
    if (!t) return state("warn", "Số nhập chưa hợp lệ.");
    if (t.up > 1.3) return state("warn", "Phóng to nhiều, nên làm nét trước.");
    if (Math.abs(t.w / cur.w - t.h / cur.h) > 0.01) return state("warn", "Hai cạnh đổi khác tỷ lệ, hình sẽ méo.");
    if (!t.same && t.dpi < 199.5) return state("warn", `Chỉ còn ${num(t.dpi)} dpi, in có thể không nét.`);
  }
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
// Nho viec vua lam xong tren tung file, de hang loat khong chon san file do nua. Undo roi thi hist khac nen tu het hieu luc.
const madeOn = new Map();   // id file -> { key, args, hist }
const keyOf = (steps) => JSON.stringify(plain(steps));
function mark(steps, id) { const d = PTCore.docs().find((x) => x.id === id); if (d) madeOn.set(id, { key: keyOf(steps), args: steps[steps.length - 1], hist: d.hist }); }
const madeStep = (d) => { const m = madeOn.get(d.id); return m && m.hist === d.hist ? m : null; };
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
    r.appendChild(hit("play", () => replay(a.steps)));
    r.appendChild(t); r.appendChild(el("c", `${a.steps.length} bước`));
    r.appendChild(hit("many", () => openBatch(a.steps, a.name)));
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
  all(".btn").forEach((b) => { if (b.id !== btn || !["Hủy", "Dừng"].includes(wait)) onoff(b, "busy", true); });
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
  mark([step], r.changed ? r.docId : PTCore.info().id);
  if (r.changed) { remember(step, r); PTCore.recordNative(step); }
});
const replay = (steps) => {
  if (busy) { PTCore.dung(); return; }
  if (!steps.length) return;
  return work("play1", "Đang chạy...", async () => {
    const list = plain(steps), r = await PTCore.runSteps(list, load().copy, (t) => say("wait", t));
    if (r.changed) { mark(list, r.docId); chain = { docs: [r.srcId, r.docId], steps: list, redo: [] }; drawSteps(); }
    done(r);
  });
};

// ---- Ap dung hang loat: thay cho bang dang mo, liet ke file dang mo de chon roi chay cung mot viec ----
let batch = null;   // { steps, name, key, on: { id: true | false }, st: { id: [kieu, chu] } }
const pics = new Map();   // id file -> { hist, url }
const VERB = { themBleed: "Thêm bleed", doiKichThuoc: "Đổi khổ", lamNet: "Làm nét", chuanFileIn: "Chuẩn" };
function toolSteps(o) {
  if (o.tab === "act") return plain(chain.steps);
  if (o.tab === "bleed") return [PTCore.makeStep("themBleed", o)];
  if (o.tab === "ai") return [PTCore.makeStep("lamNet", o)];
  if (o.tab === "prep") return [PTCore.makeStep("chuanFileIn", Object.assign(o, { dpi: dpiVal() }))];
  if (how.by || how.dpi) { PTCore.sizePlan({ width: cur.w, height: cur.h, resolution: cur.dpi }, sizeArgs(o)); return [PTCore.makeStep("doiKichThuoc", sizeArgs(o))]; }   // so nhap sai thi bao loi luon
  // Chua go gi: lay dung lan doi vua xong, khong co thi dua cac file khac ve bang kho file nay (dpi file nao giu file do)
  const d = files.find((x) => x.active), m = d && madeStep(d);
  if (m && m.args.fn === "doiKichThuoc") return [m.args];
  const c = (v) => Math.round(toCm(v, cur.dpi) * 100) / 100;
  return [PTCore.makeStep("doiKichThuoc", { by: locked(o) ? "w" : "both", w: c(cur.w), h: c(cur.h), rs: o.rs, m: o.m })];
}
function openBatch(steps, name) {
  if (busy) return;
  say(); openDrop(null);
  try {
    if (!cur) throw new Error("Chưa mở file nào trong Photoshop.");
    const list = steps ? plain(steps) : toolSteps(load());
    if (!list.length) return;
    batch = { steps: list, name, key: keyOf(list), on: {}, st: {} };
  } catch (e) { say("bad", errText(e)); return show(load()); }
  const w = $("batchWhat"); clear(w);
  if (name) w.appendChild(el("w", name));
  stepLines(batch.steps).forEach((t) => w.appendChild(el(name ? "fs" : "w", t)));
  files = PTCore.docs(); fill(load()); drawBatch();
}
const stepLines = (steps) => steps.map((s, i) => (steps.length > 1 ? `${i + 1}. ` : "") + PTCore.stepLabel(s));
function closeBatch() { if (busy || !batch) return; batch = null; say(); fill(load()); refreshSoon(); }

// File nao chon san: moi file dang mo, tru file da lam viec nay roi va file goc da co ban sao (lam tiep tren ban sao)
function preselect(d) {
  const m = madeStep(d), s = batch.steps;
  if (m && m.key === batch.key) return [false, "đã làm"];
  if (s.length === 1 && s[0].fn === "themBleed" && d.bleed) return [false, `đã bleed ${num(d.bleed)} mm`];
  if (load().tab === "act" && !batch.name && chain.docs.includes(d.id)) return [false, "đã làm"];
  if (d.hasCopy) return [false, "đã có bản sao"];
  return [true, ""];
}
// Ban sao vua sinh ra tu chinh viec nay thi khong liet ke, tranh lam chong
const shown = () => files.filter((d) => { const m = madeStep(d); return !(d.copy && m && m.key === batch.key); });
const picked = () => shown().filter((d) => batch.on[d.id]).map((d) => d.id);
// Cat giua ten cho vua be ngang bang, giu phan duoi vi ten file hay giong nhau phan dau
function short(n) {
  const w = (window.innerWidth || HEP) - ($("app").className.includes("hep") ? 132 : 154), k = Math.max(16, Math.floor(w / 6.9)), a = Math.floor(k * 0.42);
  return n.length > k ? `${n.slice(0, a).trim()}…${n.slice(a + 1 - k).trim()}` : n;
}

function drawBatch() {
  const box = $("batchList"), list = shown(); clear(box);
  list.forEach((d) => { if (!(d.id in batch.on)) { const [on, t] = preselect(d); batch.on[d.id] = on; if (t) batch.st[d.id] = ["", t]; } });
  const n = picked().length, tick = (on) => { const c = el("cx" + (on ? " on" : "")), i = document.createElement("img"); i.setAttribute("src", "icons/tick.png"); c.appendChild(i); return c; };
  const head = el("fi all"); head.appendChild(tick(n > 0 && n === list.length)); head.appendChild(el("fn", "Chọn tất cả"));
  head.addEventListener("click", () => { if (busy) return; const on = picked().length < shown().length; shown().forEach((d) => { batch.on[d.id] = on; }); say(); drawBatch(); idleNow(); });
  box.appendChild(head);
  list.forEach((d) => {
    const r = el("fi"), p = el("fp"), x = el("fx"), t = el("fn", short(d.name)), k = pics.get(d.id);
    r.setAttribute("id", `f${d.id}`); r.setAttribute("title", d.name);
    if (k && k.url) { const i = document.createElement("img"); i.setAttribute("src", k.url); Object.assign(i.style, { width: `${k.w}px`, height: `${k.h}px` }); p.appendChild(i); } else p.appendChild(el("no"));
    x.appendChild(t); x.appendChild(el("fs"));
    r.appendChild(tick(batch.on[d.id])); r.appendChild(p); r.appendChild(x);
    r.addEventListener("click", () => { if (busy) return; batch.on[d.id] = !batch.on[d.id]; say(); drawBatch(); idleNow(); });
    box.appendChild(r); note(d);
  });
  countBatch(); loadPics(list);
}
const idleNow = () => show(load());
function note(d) {
  const r = $(`f${d.id}`); if (!r) return;
  const [k, t] = batch.st[d.id] || ["", ""], s = r.querySelector(".fs");
  s.className = `fs ${k}`; s.textContent = k === "bad" ? t : [d.size.replace(" x ", " × "), t].filter(Boolean).join(" · ");
}
function countBatch() {
  const n = picked().length, s = batch.steps;
  text("batchN", `chọn ${n}/${shown().length}`);
  if (!busy) { btnText("batchGo", n ? `${(s.length === 1 && VERB[s[0].fn]) || "Chạy"} ${n} file` : "Chọn file để chạy"); onoff($("batchGo"), "off", !n); }
}
let picRun = 0;
async function loadPics(list) {
  const run = ++picRun;
  for (const d of list) {
    const k = pics.get(d.id); if (k && k.hist === d.hist) continue;
    if (busy || !batch || run !== picRun) return;
    const url = await PTCore.thumb(96, d.id), q = /([\d,]+) x ([\d,]+)/.exec(d.size) || [0, "3", "4"], w = parseFloat(q[1].replace(",", ".")), h = parseFloat(q[2].replace(",", ".")), f = 30 / Math.max(w, h, 0.1);
    pics.set(d.id, { hist: d.hist, url, w: Math.max(4, Math.round(w * f)), h: Math.max(4, Math.round(h * f)) });
    const r = batch && $(`f${d.id}`);
    if (r && url) { const p = r.querySelector(".fp"), i = document.createElement("img"), v = pics.get(d.id); clear(p); i.setAttribute("src", url); Object.assign(i.style, { width: `${v.w}px`, height: `${v.h}px` }); p.appendChild(i); }
  }
}
function runBatch() {
  if (busy) { PTCore.dung(); say("wait", "Đang dừng..."); return; }
  const ids = batch ? picked() : [], b = batch, act = cur && cur.id;
  if (!ids.length) return;
  return work("batchGo", "Dừng", async () => {
    const r = await PTCore.runMany(b.steps, ids, load().copy, (t) => say("wait", t), (id, k, x) => {
      if (k === "ok") {
        b.on[id] = false; b.st[id] = x.changed ? ["ok", "xong"] : ["ok", "không cần đổi"];
        mark(b.steps, x.changed ? x.docId : id);
        if (id === act && x.changed && b.steps.length === 1 && !b.name) remember(b.steps[0], x);
      } else b.st[id] = k === "run" ? ["run", "đang chạy"] : k === "bad" ? ["bad", errText(x)] : ["", "chưa chạy"];
      const d = files.find((y) => y.id === id); if (d) note(d);
    });
    say(r.bad.length || r.stopped ? "warn" : "ok", [r.stopped ? `Đã dừng, xong ${r.n} file.` : `Xong ${r.n} file.`, r.bad.length ? `${r.bad.length} file lỗi, xem trong danh sách.` : "", r.n && load().copy ? "Bản sao chưa lưu." : ""].filter(Boolean).join(" "));
  });
}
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

// Enter trong o nhap. Nghe ca keydown lan keyup vi co ban Photoshop chi gui mot trong hai
function enter(id, fn) {
  let at = 0;
  const on = (e) => { if (e.key !== "Enter" && e.keyCode !== 13) return; const t = Date.now(), again = t - at < 700; at = t; if (!again) fn(); };
  $(id).addEventListener("keydown", on); $(id).addEventListener("keyup", on);
}

// Co ban moi da nam san tren may thi hien mot dong nhac mo lai Photoshop
let newVer = "", hidVer = "";
async function news() {
  let now = ""; try { now = require("uxp").versions.plugin; } catch (e) {}
  newVer = now ? await PTCore.banMoi(now) : "";
  text("newsText", `Đã có bản ${newVer}. Mở lại Photoshop để dùng.`); onoff($("news"), "hide", !newVer || newVer === hidVer);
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
    if (busy) return; const v = x.getAttribute("data-v"); set({ [id]: n ? Number(v) : v });
  }));
  pick("mm", true); pick("inset", true); pick("scale", true); pick("sizeMode"); pick("model");
  all("#colour .opt").forEach((x) => x.addEventListener("click", () => one("doiMau", { to: x.getAttribute("data-v") }, null)));
  all("[data-key]").forEach((t) => t.addEventListener("click", () => { const k = t.getAttribute("data-key"); if (busy) return; set({ [k]: !load()[k] }); }));
  all(".tab").forEach((t) => t.addEventListener("click", () => { if (batch && busy) return; if (!busy) say(); batch = null; save({ tab: t.getAttribute("data-tab") }); openDrop(null); refreshSoon(); }));
  Object.keys(DROPS).forEach((n) => DROPS[n].boxes.forEach((b) => $(b).addEventListener("click", () => openDrop(n))));
  $("chain").addEventListener("click", () => { const o = load(); if (busy || !o.rs) return; say(); setLock(o.ratio !== "keep"); });
  $("rsOn").addEventListener("click", () => { if (busy) return; say(); openDrop(null); setResample(!load().rs); });
  $("dpi").addEventListener("change", () => { const v = dpiVal(); if (v >= 50 && v <= 1200) save({ dpi: v }); });
  ["rw", "rh", "rd"].forEach((id) => { $(id).addEventListener("input", () => typed(id)); $(id).addEventListener("change", () => { if (!busy) writeSize(load()); }); });
  $("undo").addEventListener("click", () => step1(-1));
  $("redo").addEventListener("click", () => step1(1));
  $("bleed").addEventListener("click", () => one("themBleed", {}, "bleed"));
  $("run").addEventListener("click", () => one("chuanFileIn", {}, "run"));
  const resize = () => { openDrop(null); one("doiKichThuoc", sizeArgs(load()), "resize"); };
  $("resize").addEventListener("click", resize);
  ["rw", "rh", "rd"].forEach((id) => enter(id, () => { if (!busy && cur) resize(); }));
  enter("actName", saveAct);
  all("input").forEach((i) => {
    const w = i.parentNode; w.addEventListener("click", (e) => { if (e.target === w) i.focus(); });
    i.addEventListener("focus", () => onoff(w, "foc", true)); i.addEventListener("blur", () => onoff(w, "foc", false));
  });
  all(".many").forEach((b) => b.addEventListener("click", () => openBatch()));
  $("batchBack").addEventListener("click", closeBatch);
  $("batchGo").addEventListener("click", runBatch);
  $("ai").addEventListener("click", () => { if (busy) { PTCore.dung(); return; } one("lamNet", {}, "ai"); });
  $("play1").addEventListener("click", () => replay(chain.steps));
  $("saveAct").addEventListener("click", saveAct);
  $("news").addEventListener("click", () => { hidVer = newVer; onoff($("news"), "hide", true); });
  news(); setInterval(news, 60000);
  psd.action.addNotificationListener(["open", "close", "select", "make", "imageSize", "canvasSize", "crop", "convertMode", "save"], refreshSoon);
  refresh();
}
document.addEventListener("DOMContentLoaded", init);
if (document.readyState !== "loading") init();
setTimeout(init, 300);
