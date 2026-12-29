const { entrypoints } = require("uxp");
const psd = require("photoshop");
const DEFAULTS = { dpi: 300, sizeMode: "print", cmyk: true, merge: true, copy: true, mm: 3, inset: 0.7, guides: true,
  ratio: "keep", unit: "mm", unitD: "in", rs: true, m: "auto", scale: 2, model: "nhanh", tab: "bleed",
  edit: "ve", edN: 1, tone: "auto", edS: 75, netKind: "giu", pcScratch: true, pcSharp: true, pcColor: true, pcN: 1,
  idSize: "3x4", idBg: "#438edb", idSheet: "0", autoSave: false, ext: "tif", saveTo: "", places: [] };   // places: cac thu muc luu da chon, moi nhat truoc { p: duong dan, t: the }
const ID = "vn.thanhdat.prepresstools.ps";
const KEY = "prepresstools.chuan", KEY_ACT = "prepresstools.action", KEY_LIB = "prepresstools.lib";   // KEY_ACT: danh sach action cua ban 0.8 tro ve truoc
// ---- Khung bang ----
// Bang goc "Prepress Tools" co du bay muc. Moi muc con co mot bang rieng (p-bleed, p-size...) de khi thu gon Photoshop hien du bay icon.
// Moi bang la mot khung (cot icon, dau bang, dong trang thai) giong nhau; phan ruot cua tung muc (card) chi co mot, nam o khung nao dang can.
// Photoshop co the chi bao show mot lan va khong bao hide, nen khong dua vao do de biet bang nao dang hien.
const MUC = ["bleed", "size", "ai", "edit", "id", "prep", "act"];
const KH = [];   // khung: { k: "goc" | muc, tab, app, main, w, q(ten) }
let nay = null, lo = null;   // nay: khung nguoi dung bam gan nhat; lo: khung dang giu danh sach hang loat
const goc = () => KH[0];
const tim = (q) => { for (const f of KH) { const x = f.app.querySelector(q); if (x) return x; } return null; };
const $ = (id) => document.getElementById(id) || tim(`#${id}`);
const all = (q) => (KH.length ? KH.reduce((l, f) => l.concat(Array.from(f.app.querySelectorAll(q))), []) : Array.from(document.querySelectorAll(q)));
const moi = (ten, fn) => KH.forEach((f) => { const x = f.q(ten); if (x) fn(x, f); });
const coTab = (k) => KH.some((f) => f.tab === k);
const cua = (id) => KH.find((f) => f.app.contains($(id))) || goc();   // khung dang chua mot phan tu
const rong = (f) => (KH.length < 2 ? window.innerWidth : f.app.offsetWidth) || f.w || HEP;

function read(key, base) {
  try { return Object.assign({}, base, JSON.parse(localStorage.getItem(key) || "{}")); }
  catch (e) { return Object.assign({}, base); }
}
const load = () => { const o = read(KEY, DEFAULTS); if (nay) o.tab = nay.tab; return o; };
function save(change) {
  const o = Object.assign(load(), change);
  if (nay) nay.tab = o.tab;
  try { localStorage.setItem(KEY, JSON.stringify(goc() ? Object.assign({}, o, { tab: goc().tab }) : o)); } catch (e) {}
  fill(o);
}

// UXP tra className la null khi the khong co class (trinh duyet tra chu rong)
const onoff = (el, cls, on) => { el.className = (el.className || "").split(" ").filter((c) => c && c !== cls).join(" ") + (on ? " " + cls : ""); };
const seg = (id, v) => all(id === "colour" ? ".mode .opt" : `#${id} .opt`).forEach((x) => onoff(x, "on", x.getAttribute("data-v") === String(v)));
const chu = (id) => String($(id).value || "");
// Chay tung phan rieng: hong mot phan thi cac phan sau van chay. Tra ve loi dau tien
const thu = (...f) => f.reduce((l, x) => { try { x(); } catch (e) { l = l || errText(e) || "?"; } return l; }, "");
const CHUNG = ["docName", "docMeta", "msg", "newsText", "ver"];   // khung nao cung co
const text = (id, t) => { if (CHUNG.includes(id)) moi(id, (x) => { x.textContent = t; }); else $(id).textContent = t; };
const btnText = (id, t) => { $(id).querySelector(".bl").textContent = t; };
const { num, num2, toCm, size2 } = PTCore;
const px = (w, h) => [w, h].map((n) => String(Math.round(n)).replace(/\B(?=(\d{3})+$)/g, ".")).join(" × ") + " px";

function fill(o) {
  ["mm", "inset", "sizeMode", "scale", "model", "edit", "edN", "edS", "netKind", "pcN", "idSize", "idSheet", "ext"].forEach((k) => seg(k, o[k]));
  all("[data-key]").forEach((t) => onoff(t, "on", !!o[t.getAttribute("data-key")]));
  $("batch").className = `card k-${batch ? batch.tab : o.tab}${batch ? "" : " hide"}`;
  KH.forEach((f) => {
    const loat = !!batch && f === lo; let co = false;
    MUC.forEach((k) => { const c = f.main.querySelector(`[data-card="${k}"]`); if (!c) return; if (k === f.tab) co = true; onoff(c, "hide", loat || k !== f.tab); });
    onoff(f.main, "fixed", f.tab === "act" && !loat);   // bang Lap lai: danh sach cuon rieng, hang nut luon o duoi
    onoff(f.q("head"), "hide", loat); if (f.vang) onoff(f.vang, "hide", co || loat);
    Array.from(f.app.querySelectorAll(".tab")).forEach((t) => {
      const k = t.getAttribute("data-tab"), on = k === f.tab;
      onoff(t, "on", on); t.querySelector("img").setAttribute("src", `icons/n-${k}${on ? "-on" : ""}.png`);
    });
    f.q("prog").className = `prog p-${f.tab}`;
  });
  if (document.activeElement !== $("dpi")) $("dpi").value = String(o.dpi);
  fillMm(o);
  show(o);
}
// O tu nhap bleed: dung moc co san thi de trong, so khac thi hien so do
const MOC = [1.5, 2, 3, 5];
let mmGo = false, mmCu = 3;   // mmCu: so truoc khi go, go sai thi quay ve; dang go do trong o nay, dung ghi de len chu nguoi dung
const mmSo = () => { const t = chu("mmTu").trim(); return t ? Math.round(Number(t.replace(/\s*mm$/i, "").replace(",", ".")) * 100) / 100 : null; };   // null: trong
const mmOk = (v) => v >= PTCore.MM[0] && v <= PTCore.MM[1];
const mmSai = () => { const v = mmSo(); return v === null || mmOk(v) ? "" : `Bleed nhập từ ${num(PTCore.MM[0])} đến ${PTCore.MM[1]} mm.`; };
function fillMm(o) {
  const tu = !MOC.includes(Number(o.mm));
  if (!mmGo) $("mmTu").value = tu ? num(Number(o.mm)) : "";
  onoff($("mmO"), "on", tu); onoff($("mmO"), "sai", !!mmSai());
}
function goMm() { if (!mmGo) mmCu = Number(load().mm); mmGo = true; const v = mmSo(); say(); save({ mm: v !== null && mmOk(v) ? v : mmCu }); }
function xongMm() { if (!mmGo) return; mmGo = false; fill(load()); }   // go sai roi bo di thi tra ve so dang dung
function bamBleed() {
  if (busy) return; const l = mmSai(); if (l) return say("warn", l);
  xongMm(); const o = load(); if (o.autoSave) saveGo("bleed", bleedSteps(o)); else one("themBleed", {}, "bleed");
}
function label(o) {
  const t = plan(o);
  const kind = PTCore.SAVE[o.ext][0], did = !!cur && bledNow();
  btnText("bleed", !o.autoSave ? `Thêm bleed ${num(o.mm)} mm` : did ? `Lưu ${kind} và đóng` : `Bleed ${num(o.mm)} mm, lưu ${kind}, đóng`);
  btnText("saveClose", `Lưu ${kind} và đóng file`);
  btnText("run", "Chuẩn file in");
  btnText("resize", !t || t.same ? "Đổi kích thước" : Math.abs(t.w - cur.w) <= 1 && Math.abs(t.h - cur.h) <= 1 && how.by === "dpi" ? `Đổi sang ${num2(t.dpi)} dpi` : `Đổi sang ${size2(t.cw, t.ch)}`);
  btnText("ai", `Làm nét ${o.scale}x`);
  labelActs();
  const n = files.length;
  all(".many").forEach((b) => { onoff(b, "off", n < 1 || (b.id === "playAll" && !chosen().length)); const c = b.querySelector(".cnt"); if (c) c.textContent = n ? `${n} file` : ""; });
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

  const loi = thu(() => drawBleed(o, b), () => showSize(o), () => showEdit(o), () => showId(o), () => showSave(o, !!(b && b.done)), () => { if (!busy) label(o); }, () => KH.forEach((f) => { chi = f; try { idle(Object.assign({}, o, { tab: f.tab }), b, c); } finally { chi = null; } }));
  if (loi && !busy) state("bad", `Lỗi bảng: ${loi}`);
}
// Luu va dong: bat tu dong thi luon hien duoi file, tat thi chi hien sau khi file da bleed
const bledNow = () => { try { return !!PTCore.bleedSize(1).done; } catch (e) { return false; } };
const leafOf = (p) => String(p).split(/[\\/]/).filter(Boolean).pop() || String(p);
const upOf = (p) => { const s = String(p).replace(/[\\/]+[^\\/]*[\\/]*$/, ""); return s.length > 15 ? `${s.slice(0, 3)}…${s.slice(-10)}` : s; };   // thu muc cha, de phan biet hai thu muc trung ten
const saveArgs = (o) => ({ ext: o.ext, to: o.saveTo || null, tk: o.saveTo ? (o.places.find((x) => x.p === o.saveTo) || {}).t || null : null });
async function chonNoi(v) {
  if (busy) return; if (v !== "?") return save({ saveTo: v });
  try {
    const x = await PTCore.chonCho(); if (!x || !x.p) return;
    save({ saveTo: x.p, places: [x, ...load().places.filter((y) => y.p !== x.p)].slice(0, 4) });
  } catch (e) { say("bad", errText(e)); }
}
function showSave(o, did) {
  onoff($("bCopy"), "hide", !!o.autoSave); onoff($("bSave"), "hide", !o.autoSave && !did); onoff($("saveClose"), "hide", !!o.autoSave || !did);
  onoff($("bleed"), "line", !o.autoSave && did);   // da bleed roi thi viec tiep theo la luu, nut Them bleed lui xuong
  if (o.autoSave || did) {
    text("saveName", short(PTCore.tenLuu(o.ext, o.mm), 74, 6.2)); $("ddSave").querySelector(".dt").textContent = DROPS.Save.text(o); $("ddSave").setAttribute("title", o.saveTo || "Cạnh file gốc");
  }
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
const hepO = (id) => cua(id).app.className.includes("hep"), artW = (id) => (hepO(id) ? 88 : 122);
function put(box, x, y, w, h, css, src) {
  const q = document.createElement(src ? "img" : "div"); q.className = "q";
  Object.assign(q.style, { left: `${x}px`, top: `${y}px`, width: `${w}px`, height: `${h}px` }, css);
  if (src) q.setAttribute("src", src);
  box.appendChild(q);
}
const page = (box, x, y, w, h) => (pic && cur && pic.id === cur.id && pic.url ? put(box, x, y, w, h, {}, pic.url) : put(box, x, y, w, h, { backgroundColor: cur ? "#6a6a6a" : "#3a3a3a" }));

function drawBleed(o, b) {
  const box = $("artBleed"), W = artW("artBleed"); clear(box);
  const mm = b ? b.mm : Number(o.mm), hep = W < 100, le = hep ? 8 : 11, dw = b ? b.w : 3, dh = b ? b.h : 4;
  // Bleed nho thi ve day hon that cho de thay, bleed rong thi ve dung ty le
  const that = b && mm > 5 ? (mm / 10) * Math.min((W - 2 * le) / (dw + mm / 5), (ART_H - 2 * le) / (dh + mm / 5)) : 0, band = Math.round(Math.max(mm <= 1.5 ? 5 : mm <= 2 ? 7 : mm <= 3 ? 9 : 12, that)), room = band + le;
  const s = Math.min((W - 2 * room) / dw, (ART_H - 2 * room) / dh);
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
  Save: { boxes: ["ddSave"], items: (o) => [["", "Cạnh file gốc", ""], ...o.places.map((x) => [x.p, short(leafOf(x.p), -20), upOf(x.p)]), ["?", "Chọn thư mục khác...", ""]], get: (o) => o.saveTo, text: (o) => (o.saveTo ? short(leafOf(o.saveTo), -20) : "Cạnh file gốc"), set: chonNoi },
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

  const box = $("artSize"), W = artW("artSize"); clear(box);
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
  thu(() => drawBleed(o, b), () => showSize(o), () => showEdit(o));
}

function refresh() {
  let d = null;
  try { d = PTCore.info(); } catch (e) {}
  try { files = PTCore.docs(); } catch (e) { files = []; }
  const nat = PTCore.nativeActs(); if (JSON.stringify(nat) !== JSON.stringify(native)) { native = nat; drawTree(); }
  const changed = !d || !cur || ["id", "w", "h", "dpi", "mode", "layers"].some((k) => d[k] !== cur[k]);
  const resized = !d || !cur || ["id", "w", "h", "dpi"].some((k) => d[k] !== cur[k]);
  cur = d;
  text("docName", d ? d.name : "Chưa mở file");
  text("docMeta", d ? `${d.size.replace(" x ", " × ")}  ·  ${num(d.dpi)} dpi` : "Mở một file để bắt đầu");
  seg("colour", d ? d.mode.replace(/ \(.*/, "") : "");
  ["undo", "redo"].forEach((k) => moi(k, (x) => onoff(x, "dim", !d)));
  if (resized) { openDrop(null); fillSize(); }
  show(load());
  if (batch && !busy && !files.length) { batch = null; fill(load()); }   // da luu va dong het
  if (batch && !busy) drawBatch();
  if (coTab("edit") && !busy) xemVung();
  if (!busy && (changed || Date.now() - shotAt > 3000)) takePic();
}
let timer = null;
function refreshSoon() { clearTimeout(timer); timer = setTimeout(refresh, 150); }

const dpiVal = () => Number(String($("dpi").value).replace(",", "."));

// ---- Sua anh bang AI ----
let vung = null, ai = { st: "" }, aiId = { st: "" };   // vung: khung vung chon { id, x, y, w, h }; ai, aiId: trang thai model sua anh va model tach nguoi, "" la chua hoi
const canModel = (o) => o.edit !== "net" || o.netKind === "them";
const kindOf = (o) => (o.edit === "net" && o.netKind === "them" ? "them" : o.edit);
const timed = () => read("prepresstools.giay", {});   // so giay lan chay truoc cua tung kieu, de bao truoc cho nguoi dung
const span = (n) => (n >= 90 ? `${Math.round(n / 60)} phút` : `${Math.round(n)} giây`);
async function xemVung() {
  const d = files.find((x) => x.active); let v = null;
  if (d) { try { const doc = Array.from(psd.app.documents).find((x) => x.id === d.id); v = doc && (await PTCore.vungChon(doc)); } catch (e) {} if (v) v.id = d.id; }
  if (JSON.stringify(v) !== JSON.stringify(vung)) { vung = v; if (coTab("edit")) show(load()); }
}
async function xemModel() {
  if (coTab("id")) await xemMot(true);
  if (coTab("edit") || !ai.st) await xemMot(false);
}
async function xemMot(id) {
  const old = id ? aiId : ai; let t; try { t = await PTCore.modelTt(id ? "the" : "sua"); } catch (e) { return; }
  if (JSON.stringify(t) === JSON.stringify(old)) return;
  if (t.st === "co" && old.st && !busy) say("ok", "Đã tải xong model, dùng được rồi."); if (id) aiId = t; else ai = t; if (coTab("edit") || coTab("id")) show(load());
}
const need1 = (m, first) => (m.st === "tai" ? `Đã tải ${m.all > 1500 ? `${num(m.done / 1024)} / ${num(m.all / 1024)} GB` : `${m.done} / ${m.all} MB`}${m.left > 0 ? `, còn ${span(m.left)}` : ""}. Bạn cứ làm việc khác, đóng Photoshop vẫn tải tiếp.` : m.st === "kiem" ? "Đang kiểm tra file vừa tải..." : m.st === "loi" ? m.text
  : m.st === "dung" ? `Đã dừng ở ${m.pct}%. Bấm để tải tiếp.` : first);
const get1 = (m) => (m.st === "tai" ? `Dừng tải (${m.pct}%)` : m.st === "kiem" ? "Đang kiểm tra..." : ["dung", "loi"].includes(m.st) ? "Tải tiếp" : "Tải model");
function showEdit(o) {
  if (!coTab("edit")) return;
  const get = canModel(o) && ai.st !== "co", hide = (id, on) => onoff($(id), "hide", on), s = vung && cur && vung.id === cur.id ? vung : null, k = kindOf(o);
  hide("edGet", !get); hide("edVe", get || o.edit !== "ve"); hide("edMau", get || o.edit !== "mau"); hide("edNet", o.edit !== "net"); hide("edRun", get); hide("edNote", get);
  hide("edPhuc", get || o.edit !== "phuc"); text("edNeed", need1(ai, "5 GB, miễn phí. Tải xong dùng không cần mạng, ảnh không gửi đi đâu.")); btnText("edDown", get1(ai));
  all("#chMau .chip").forEach((x) => onoff(x, "on", !toneText() && x.getAttribute("data-t") === o.tone));
  all("#chVe .chip").forEach((x) => onoff(x, "on", chu("prompt").startsWith(x.getAttribute("data-t"))));
  const size = (w, h) => size2(toCm(w, cur.dpi), toCm(h, cur.dpi)), t = timed()[k];
  text("edSel", !cur ? "Chưa mở file" : s ? `Vùng chọn ${size(s.w, s.h)}` : `Cả ảnh ${size(cur.w, cur.h)}`); text("edTime", get || !t ? "" : `lần trước ${span(t)}`);
  if (!busy) btnText("edRun", { ve: s ? "Vẽ lại vùng chọn" : "Vẽ lại cả ảnh", mau: s ? "Chỉnh màu vùng chọn" : "Chỉnh màu", net: s ? "Làm nét vùng chọn" : "Làm nét cả ảnh", phuc: s ? "Phục chế vùng chọn" : "Phục chế ảnh" }[o.edit]);
  text("edNote", o.edit === "phuc" ? "AI vẽ lại nên mặt có thể lệch chút, hãy so với ảnh gốc trước khi giao khách." : o.edit === "mau" ? "Chỉ đổi màu, chữ và chi tiết không bị vẽ lại. Kết quả là layer riêng, tắt bật được." : "Kết quả nằm ở layer riêng, ảnh gốc giữ nguyên.");
  // Hinh: anh thu nho, lam toi phan ngoai vung chon
  const box = $("edView"), H = 150, W = Math.max(120, rong(cua("edView")) - (hepO("edView") ? 38 : 54) - 24); clear(box); if (!cur) return;
  const z = Math.min(W / cur.w, H / cur.h), w = Math.round(cur.w * z), h = Math.round(cur.h * z), x = Math.round((W - w) / 2), y = Math.round((H - h) / 2); page(box, x, y, w, h);
  if (!s) return;
  const L = Math.round(s.x * z), T = Math.round(s.y * z), A = Math.max(3, Math.round(s.w * z)), B = Math.max(3, Math.round(s.h * z)), dim = { backgroundColor: "rgba(20, 20, 20, 0.55)" };
  [[0, 0, w, T], [0, T + B, w, h - T - B], [0, T, L, B], [L + A, T, w - L - A, B]].forEach(([l, t2, c, d]) => { if (c > 0 && d > 0) put(box, x + l, y + t2, c, d, dim); });
  put(box, x + L, y + T, A, B, { border: "1px dashed #ffffff" });
}
const toneText = () => chu("tone").trim();
function runEdit() {
  if (busy) { PTCore.dung(); return; }
  const o = load(), kind = kindOf(o);
  return one("suaAnh", { kind, prompt: kind === "ve" ? chu("prompt") : kind === "mau" ? toneText() : null, tone: kind === "mau" && !toneText() ? o.tone : null, str: kind === "mau" ? o.edS : null, n: kind === "ve" ? o.edN : kind === "phuc" ? o.pcN : null, fixOld: kind === "phuc" ? o.pcScratch : null, fixSharp: kind === "phuc" ? o.pcSharp : null, fixColor: kind === "phuc" ? o.pcColor : null }, "edRun");
}
async function taiMay(goi) {
  const m = goi === "the" ? aiId : ai; if (busy || m.st === "kiem") return;
  if (m.st === "tai") { try { await PTCore.dungTai(goi); } catch (e) {} return; }
  await work(goi === "the" ? "idDown" : "edDown", "Đang mở phần tải...", async () => { await PTCore.taiModel(goi); });
  xemModel();
}

// ---- Anh the ----
let the = null;   // lan lam gan nhat: { srcId, docId, box: khung cat trong anh goc, w, h, size, pic: hinh anh goc, url: hinh anh the }
const cardNow = () => { try { return cur ? PTCore.theCua(psd.app.activeDocument) : null; } catch (e) { return null; } };   // anh the dang mo, hoac anh the da xep ra to in dang mo
const idArgs = (o) => ({ size: o.idSize, bg: o.idBg, sheet: o.idSheet });
function showId(o) {
  if (!coTab("id")) return;
  const get = aiId.st !== "co", k = PTCore.THE[o.idSize], to = PTCore.TO[o.idSheet], L = to && PTCore.xepTo(o.idSize, o.idSheet), kho = PTCore.khoTen(o.idSize), card = cardNow(), now = card ? PTCore.laThe(card) : null, own = card && the && the.docId === card.id;
  onoff($("idGet"), "hide", !get); onoff($("idDo"), "hide", get); text("idNeed", need1(aiId, "0,5 GB, miễn phí. Tải xong dùng không cần mạng, ảnh không gửi đi đâu.")); btnText("idDown", get1(aiId));
  let hit = false; all("#idBg .swt").forEach((x) => { const v = x.getAttribute("data-v"), on = v ? v === o.idBg : !hit; if (on) hit = true; onoff(x, "on", on); if (!v) { const h = $("idHex"); h.style.backgroundColor = on ? o.idBg : "transparent"; h.textContent = on ? "" : "+"; } });
  if (!busy) btnText("idRun", L ? `Làm tờ ${to[2]}, ${L.n} tấm` : `Làm ảnh thẻ ${kho}`);
  text("idNote", L ? `Tờ in 300 dpi, có vạch cắt mờ giữa các tấm.${now === o.idSize ? " Xếp từ ảnh thẻ đang mở." : ""}` : "Người và nền nằm ở hai layer, đổi màu nền lúc nào cũng được.");
  // Hinh: ben trai anh goc va khung cat, ben phai anh the hoac to in
  const box = $("idView"), H = 150, W = Math.max(150, rong(cua("idView")) - (hepO("idView") ? 38 : 54) - 24); clear(box); if (!cur) return;
  const half = Math.floor((W - 34) / 2), fit = (w, h, A, B) => { const z = Math.min(A / w, B / h); return [Math.round(w * z), Math.round(h * z), z]; };
  const src = own ? { w: the.w, h: the.h, url: the.pic } : { w: cur.w, h: cur.h, url: pic && pic.id === cur.id ? pic.url : null }, [sw, sh, sz] = fit(src.w, src.h, half, 132), sx = 8 + Math.round((half - sw) / 2), sy = Math.round((H - sh) / 2);
  put(box, sx, sy, sw, sh, src.url ? {} : { backgroundColor: "#6a6a6a" }, src.url || undefined);
  if (the && (own || the.srcId === cur.id)) { const [bx, by, bw, bh] = the.box.map((v) => v * sz), l = Math.max(0, bx), t = Math.max(0, by); put(box, sx + Math.round(l), sy + Math.round(t), Math.round(Math.min(sw, bx + bw) - l), Math.round(Math.min(sh, by + bh) - t), { border: "1px dashed #ffffff" }); }
  put(box, 8 + half + 3, 67, 12, 16, { color: "#b9cf5a", fontSize: "13px" }); box.lastChild.textContent = "→";
  const rx = 8 + half + 18, url = now === o.idSize && card.id === cur.id && pic && pic.id === cur.id ? pic.url : the && (own || the.srcId === cur.id) && the.size === o.idSize ? the.url : null;
  const face = (x, y, w, h) => { if (url) return put(box, x, y, w, h, {}, url); put(box, x, y, w, h, { backgroundColor: o.idBg }); if (w < 9) return; const c = { backgroundColor: o.idBg === "#ffffff" || o.idBg === "#d9dcdf" ? "rgba(0, 0, 0, 0.28)" : "rgba(255, 255, 255, 0.6)" }, d = Math.round(w * 0.38), q = Math.round(h * 0.26);
    put(box, x + Math.round((w - d) / 2), y + Math.round(h * 0.22), d, Math.round(d * 1.2), Object.assign({ borderRadius: `${d}px` }, c)); put(box, x + Math.round(w * 0.12), y + h - q, Math.round(w * 0.76), q, Object.assign({ borderRadius: `${q}px ${q}px 0 0` }, c)); };
  if (!L) { const [w, h] = fit(k[0], k[1], half, 125); return face(rx + Math.round((half - w) / 2), Math.round((H - h) / 2), w, h); }
  const [pw, ph, z] = fit(L.W, L.H, half, 132), px0 = rx + Math.round((half - pw) / 2), py0 = Math.round((H - ph) / 2), tw = k[0] * z, th = k[1] * z, g = 0.2 * z, x0 = (pw - L.c * tw - (L.c - 1) * g) / 2, y0 = (ph - L.r * th - (L.r - 1) * g) / 2; put(box, px0, py0, pw, ph, { backgroundColor: "#ffffff", borderRadius: "2px" });
  for (let i = 0; i < L.n; i++) face(px0 + Math.round(x0 + (i % L.c) * (tw + g)), py0 + Math.round(y0 + Math.floor(i / L.c) * (th + g)), Math.max(1, Math.round(tw)), Math.max(1, Math.round(th)));
}
function mauNen(hex) {
  save({ idBg: hex }); const c = cardNow(); if (!c || c.id !== cur.id) return;
  return work(null, "", async () => { await PTCore.doiNen(hex); say("ok", "Đã đổi màu nền."); if (the && the.docId === c.id) try { the.url = await PTCore.thumb(300, c.id); } catch (e) {} });      // dang mo anh the: doi luon, khong chay lai AI
}

// ---- Dong trang thai o cuoi bang ----
let said = null;   // { icon, text } ket qua vua chay, giu lai toi khi doi cong cu hoac doi lua chon
let chi = null;   // chi ghi vao mot khung; null la moi khung
function state(icon, t) {
  const m = /(\d{1,3})\s*%/.exec(t);
  (chi ? [chi] : KH).forEach((f) => { f.q("dot").className = `dot ${icon}`; f.q("msg").textContent = t; f.q("pb").style.width = icon === "wait" && m ? `${Math.min(100, Number(m[1]))}%` : "0"; });
}
function say(icon, t) { if (icon === "wait") { if (!busy) return; tin = Date.now(); } said = t ? { icon, text: t } : null; if (said) state(icon, t); }
function idle(o, b, c) {
  if (treo()) return canhTreo();
  if (said) return state(said.icon, said.text);
  if (rec) return state("bad", `Đang ghi vào ${rec.act.n}. Làm xong bấm nút dừng.`);
  if (batch && (!chi || chi === lo)) return state("", "Bấm vào file để chọn, bỏ chọn.");
  if (!cur) return state("", "Chưa mở file");
  const t = plan(o);
  if (o.tab === "bleed" && mmSai()) return state("warn", mmSai());
  if (o.tab === "bleed" && cur.dpi < 200) return state("warn", `Ảnh chỉ ${num(cur.dpi)} dpi, in có thể không nét.`);
  if (o.tab === "size") {
    if (!t) return state("warn", "Số nhập chưa hợp lệ.");
    if (t.up > 1.3) return state("warn", "Phóng to nhiều, nên làm nét trước.");
    if (Math.abs(t.w / cur.w - t.h / cur.h) > 0.01) return state("warn", "Hai cạnh đổi khác tỷ lệ, hình sẽ méo.");
    if (!t.same && t.dpi < 199.5) return state("warn", `Chỉ còn ${num(t.dpi)} dpi, in có thể không nét.`);
  }
  if (o.tab === "edit") {
    if (canModel(o) && ai.st !== "co") return ai.st === "tai" ? state("wait", `Đang tải model ${ai.pct}%`) : state("warn", "Chưa có model AI");
    if (o.edit === "ve" && !(vung && vung.id === cur.id)) return state("warn", "Chưa chọn vùng, AI sẽ sửa cả ảnh.");
  }
  if (o.tab === "id" && aiId.st !== "co") return aiId.st === "tai" ? state("wait", `Đang tải model ${aiId.pct}%`) : state("warn", "Chưa có model tách người");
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
  const s = Object.assign({}, step, { hist: r.closed ? 0 : PTCore.histId() });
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

const drawSteps = () => drawTree();

// ---- Bang Lap lai, lam theo bang Actions cua Photoshop ----
// lib.sets[].acts[].st[] la buoc { fn, args, on }. sel tro toi muc dang chon:
//   { s, a, t } trong lib;  { h: 1, t } cac buoc vua lam;  { p: "ten thu muc", a: "ten action" } action cua Photoshop
let lib = { sets: [] }, sel = null, rec = null, native = [], shut = { h: true, p: true, line: {} }, naming = null, delAt = 0, runAt = null;
const FILE = "actions.json";
const store = () => { try { return require("uxp").storage.localFileSystem; } catch (e) { return null; } };
async function loadLib() {
  let got = null;
  try { got = JSON.parse(String(await (await (await store().getDataFolder()).getEntry(FILE)).read())); } catch (e) {}
  if (!got) try { got = JSON.parse(localStorage.getItem(KEY_LIB) || "null"); } catch (e) {}
  if (!got || !Array.isArray(got.sets)) {   // ban cu chi co mot danh sach action phang
    const old = read(KEY_ACT, { list: [] }).list;
    got = { sets: Array.isArray(old) && old.length ? [{ n: "Đã lưu", open: true, acts: old.map((x) => ({ n: x.name, st: x.steps.map((q) => ({ fn: q.fn, args: q.args, on: true })) })) }] : [] };
  }
  lib = got; daDoc = true; drawTree();
}
let saving = null, daDoc = false;   // chua doc xong action da luu thi khong duoc ghi, keo ghi de mat het
function saveLib() {
  if (!daDoc) return;
  clearTimeout(saving);
  saving = setTimeout(async () => {
    const t = JSON.stringify(lib);
    try { localStorage.setItem(KEY_LIB, t); } catch (e) {}   // ban thu hai, phong khi file hong
    try { const f = await (await store().getDataFolder()).createFile(FILE, { overwrite: true }); await f.write(t); } catch (e) {}
  }, 300);
}
const act = (p) => (p && p.s !== undefined && lib.sets[p.s] && lib.sets[p.s].acts[p.a]) || null;
const same = (p, q) => !!p && !!q && ["s", "a", "t", "h", "p"].every((k) => p[k] === q[k]);
const live = (st) => st.filter((x) => x.on !== false);
// Cac buoc se chay theo muc dang chon: ca thu muc, ca action, hoac tu buoc dang chon tro di, y nhu Photoshop
function chosen(p) {
  p = p || sel; if (!p) return plain(chain.steps);
  if (p.h) return plain(p.t === undefined ? chain.steps : chain.steps.slice(p.t));
  if (p.p !== undefined) { const g = native.find((x) => x.n === p.p); return !g ? [] : (p.a === undefined ? g.acts : [p.a]).map((n) => ({ fn: "psAction", args: { set: g.n, name: n } })); }
  const g = lib.sets[p.s]; if (!g) return [];
  if (p.a === undefined) return plain([].concat(...g.acts.map((x) => live(x.st))));
  const x = g.acts[p.a]; if (!x) return [];
  return plain(live(p.t === undefined ? x.st : x.st.slice(p.t)));
}
function chosenName(p) {
  p = p || sel; if (!p || p.h) return "các bước vừa làm"; if (p.p !== undefined) return p.a === undefined ? p.p : p.a;
  const x = act(p); return x ? (p.t === undefined ? x.n : `${x.n}, từ bước ${p.t + 1}`) : lib.sets[p.s] ? lib.sets[p.s].n : "";
}
function labelActs() {
  const n = chosen().length;
  btnText("play1", rec ? "Đang ghi..." : n ? `Chạy ${short(chosenName())}` : "Chọn action để chạy");
  onoff($("play1"), "off", !n || !!rec); onoff($("aPlay"), "off", !n || !!rec); onoff($("aStop"), "off", !rec && !busy);
  onoff($("aDel"), "off", !sel || sel.p !== undefined || (sel.h && !chain.steps.length)); onoff($("aRec"), "live", !!rec); $("aRecI").setAttribute("src", `icons/a-rec${rec ? "-on" : ""}.png`);
}

function drawTree() {
  const box = $("tree"), top = box.scrollTop, typed = typing && !typing.over ? typing.box.value : null;
  if (typing && !typing.over && typing.left) { typing.put(); naming = null; }   // da bam ra ngoai o ten: lay ten vua go
  if (typing) { typing.over = true; typing = null; }
  clear(box); let look = null;
  // o tick: "on" het, "part" mot phan (Photoshop to do), "" tat
  const img = (n, cls) => { const i = document.createElement("img"); i.setAttribute("src", `icons/${n}.png`); if (cls) i.className = cls; return i; };
  const row = (p, o) => {
    const r = el("ar" + (same(p, sel) ? " sel" : "") + (o.dead ? " dead" : "") + (same(p, runAt) ? " run" : "")), c = el("ac"), d = el("ac"), v = el("av");
    if (o.tick) { c.appendChild(img(o.tick === "part" ? "tick-p" : "tick-w")); } if (o.onTick) c.addEventListener("click", (e) => { e.stopPropagation(); if (!busy) { o.onTick(); saveLib(); drawTree(); } });
    if (o.dlg !== undefined) { d.appendChild(el("dg" + (o.dlg ? " on" : ""))); d.setAttribute("title", "Hiện hộp thoại khi chạy tới đây"); d.addEventListener("click", (e) => { e.stopPropagation(); if (!busy) { o.onDlg(); saveLib(); drawTree(); } }); }
    v.style.marginLeft = `${(o.lv || 0) * 11}px`;
    if (o.open !== undefined) { v.appendChild(img(o.open ? "down" : "right")); v.addEventListener("click", (e) => { e.stopPropagation(); o.onOpen(); drawTree(); }); }
    if (p.s !== undefined) { r.appendChild(c); r.appendChild(d); } else r.appendChild(el("a0"));   // chi action cua bang nay moi co hai cot tick
    r.appendChild(v); if (o.icon) r.appendChild(img(o.icon, "af"));
    if (naming && same(p, naming)) {
      const w = el("in"), i = document.createElement("input"); i.setAttribute("type", "text"); i.value = typed === null ? o.name : typed; w.appendChild(i); r.appendChild(w);
      const me = { box: i, over: false, left: false, put: () => { const t = String(i.value || "").trim(); if (t) { o.onName(t); saveLib(); } } }; typing = me;
      const ok = () => { if (me.over) return; me.over = true; typing = null; naming = null; me.put(); drawTree(); };
      onKey(i, ok); i.addEventListener("blur", () => { me.left = true; setTimeout(ok, 200); }); i.addEventListener("click", (e) => e.stopPropagation()); setTimeout(() => { try { i.focus(); i.select && i.select(); } catch (e) {} }, 30);
    } else { r.appendChild(el("an", o.name)); r.setAttribute("title", o.onName ? `${o.name} (bấm hai lần để đổi tên)` : o.name); }
    if (o.more) r.appendChild(el("am", o.more)); (o.mini || []).forEach(([t, tip, fn]) => { const m = el("mini", t); m.setAttribute("title", tip); m.addEventListener("click", (e) => { e.stopPropagation(); if (!busy) fn(); }); r.appendChild(m); });
    r.addEventListener("click", () => {
      const now = Date.now(), again = same(p, lastClick.p) && now - lastClick.at < 450;
      if (busy || now - dropAt < 250) return;
      lastClick = again ? {} : { p, at: now }; sel = p; if (again && o.onName) naming = p;
      say(); drawTree(); show(load());
    });
    if (p.s !== undefined && !naming) {
      r.addEventListener("mousedown", () => { drag = { p, on: false }; });
      r.addEventListener("mousemove", () => { if (!drag || busy || rec || same(p, drag.p)) return; drag.on = true; all(".ar").forEach((q) => onoff(q, "drop", q === r && !!landing(drag.p, p))); });
      r.addEventListener("mouseup", () => { const g = drag; drag = null; if (g && g.on && !busy && !rec) { dropAt = Date.now(); const to = landing(g.p, p); if (to) moveItem(g.p, to); else drawTree(); } });
    }
    box.appendChild(r); if (same(p, runAt) || (rec && same(p, sel)) || same(p, naming)) look = r;
  };
  const lines = (s, key) => { if (shut.line[key]) PTCore.cmdLines(s).forEach((t) => box.appendChild(el(key[0] === "h" ? "al near" : "al", t))); };
  const flipLine = (key) => { shut.line[key] = !shut.line[key]; };

  const n = chain.steps.length;
  row({ h: 1 }, { name: "Vừa làm", open: n ? !shut.h : undefined, onOpen: () => { shut.h = !shut.h; }, icon: "n-act", more: n ? "" : "trống",
    mini: n ? [["Lưu", "Lưu thành action", keepChain], ["Xóa hết", "Xóa danh sách này, không đổi gì trên file", clearChain]] : [] });
  if (!shut.h) chain.steps.forEach((s, i) => { row({ h: 1, t: i }, { name: PTCore.stepLabel(s), lv: 1, open: !!shut.line["h" + i], onOpen: () => flipLine("h" + i) }); lines(s, "h" + i); });
  box.appendChild(el("asep"));

  lib.sets.forEach((g, s) => {
    const mark3 = (arr) => { const k = live(arr).length; return !arr.length || k === arr.length ? "on" : k ? "part" : ""; }, every = [].concat(...g.acts.map((x) => x.st)), flipAll = (arr) => { const on = mark3(arr) !== "on"; arr.forEach((q) => { q.on = on; }); };
    row({ s }, { name: g.n, icon: "set", tick: mark3(every), onTick: () => flipAll(every), open: g.open !== false, onOpen: () => { g.open = g.open === false; saveLib(); }, onName: (t) => { g.n = t; } });
    if (g.open === false) return;
    g.acts.forEach((x, k) => {
      row({ s, a: k }, { name: x.n, lv: 1, tick: mark3(x.st), onTick: () => flipAll(x.st), open: !!x.open, onOpen: () => { x.open = !x.open; saveLib(); }, onName: (t) => { x.n = t; }, more: x.open ? "" : `${x.st.length} bước` });
      if (!x.open) return;
      x.st.forEach((q, t) => {
        const key = `${s}.${k}.${t}`;
        row({ s, a: k, t }, { name: PTCore.stepLabel(q), lv: 2, dead: q.on === false, tick: q.on === false ? "" : "on", onTick: () => { q.on = q.on === false; }, open: !!shut.line[key], onOpen: () => flipLine(key),
          dlg: q.fn === "ps" ? !!q.args.dlg : undefined, onDlg: () => { q.args.dlg = !q.args.dlg; } });
        lines(q, key);
      });
    });
  });
  if (!lib.sets.length) box.appendChild(el("ah", "Bấm nút dấu cộng ở dưới để tạo action và ghi. Làm gì trong Photoshop hay trong bảng này cũng được ghi lại."));
  if (native.length) {
    box.appendChild(el("asep"));
    row({ p: "", a: "*" }, { name: "Action của Photoshop", open: !shut.p, onOpen: () => { shut.p = !shut.p; }, more: `${native.reduce((q, g) => q + g.acts.length, 0)}` });
    if (!shut.p) native.forEach((g) => {
      const key = "p" + g.n;
      row({ p: g.n }, { name: g.n, icon: "set", lv: 1, open: !!shut.line[key], onOpen: () => flipLine(key) });
      if (shut.line[key]) g.acts.forEach((t) => row({ p: g.n, a: t }, { name: t, lv: 3 }));
    });
  }
  label(load());
  let y = top; if (look) { const a = look.offsetTop - box.offsetTop, h = box.clientHeight; if (a < y) y = a - 4; else if (a + 28 > y + h) y = a + 28 - h; }
  box.scrollTop = Math.max(0, y);
}
let lastClick = {}, drag = null, dropAt = 0, typing = null;   // typing: o dang go ten { box, over }
// Keo tha: buoc vao buoc khac hay vao action, action vao action khac hay vao thu muc, thu muc vao thu muc
function landing(f, t) {
  if (f.t !== undefined) return t.a === undefined ? null : { s: t.s, a: t.a, t: t.t === undefined ? act(t).st.length : t.t };
  if (f.a !== undefined) return t.t !== undefined ? null : { s: t.s, a: t.a === undefined ? lib.sets[t.s].acts.length : t.a };
  return t.a === undefined ? { s: t.s } : null;
}
function moveItem(f, t) {
  const from = f.t !== undefined ? act(f).st : f.a !== undefined ? lib.sets[f.s].acts : lib.sets, i = f.t !== undefined ? f.t : f.a !== undefined ? f.a : f.s;
  const to = f.t !== undefined ? act(t).st : f.a !== undefined ? lib.sets[t.s].acts : lib.sets; let j = f.t !== undefined ? t.t : f.a !== undefined ? t.a : t.s;
  const [x] = from.splice(i, 1); if (from === to && j > i) j--; to.splice(j, 0, x);
  shut.line = {}; sel = f.t !== undefined ? { s: t.s, a: t.a, t: j } : f.a !== undefined ? { s: t.s, a: j } : { s: j }; saveLib(); drawTree();
}
const freeName = (base, list) => { let k = 1; while (list.includes(`${base} ${k}`)) k++; return `${base} ${k}`; };
function newSet() {
  if (busy || rec) return;
  const at = sel && sel.s !== undefined ? sel.s + 1 : lib.sets.length;
  lib.sets.splice(at, 0, { n: freeName("Set", lib.sets.map((g) => g.n)), open: true, acts: [] }); sel = { s: at }; naming = sel; shut.line = {}; saveLib(); drawTree();
}
function newAct(st) {
  if (!lib.sets.length) lib.sets.push({ n: "Set 1", open: true, acts: [] });
  const s = sel && sel.s !== undefined ? sel.s : lib.sets.length - 1, g = lib.sets[s], at = sel && sel.s === s && sel.a !== undefined ? sel.a + 1 : g.acts.length;
  g.open = true; g.acts.splice(at, 0, { n: freeName("Action", [].concat(...lib.sets.map((x) => x.acts.map((y) => y.n)))), open: true, st: st || [] }); sel = { s, a: at }; shut.line = {}; saveLib();
}
function keepChain() { newAct(plain(chain.steps).map((q) => Object.assign(q, { on: true }))); naming = sel; say("ok", "Đã lưu thành action, gõ tên rồi Enter."); drawTree(); show(load()); }
function clearChain() { chain = { docs: [], steps: [], redo: [] }; if (sel && sel.h) sel = null; say("ok", "Đã xóa danh sách bước, file giữ nguyên."); drawTree(); show(load()); }

// Ghi: them vao sau buoc dang chon, khong chon buoc nao thi them vao cuoi action
function startRec() {
  if (busy || rec) return;
  if (!act(sel)) newAct();
  const x = act(sel); x.open = true; rec = { act: x, at: sel.t === undefined ? x.st.length : sel.t + 1, n: 0, times: [] };
  try { PTCore.rememberPaths(); } catch (e) {}
  say("bad", `Đang ghi vào ${x.n}. Làm xong bấm nút dừng.`); drawTree(); show(load());
}
function stopRec() {
  if (!rec) return; const r = rec, s = lib.sets.findIndex((g) => g.acts.includes(r.act)); rec = null;
  if (s >= 0) sel = { s, a: lib.sets[s].acts.indexOf(r.act) };   // chon ca action, de bam Chay la chay tu dau
  say("ok", r.n ? `Đã ghi ${r.n} bước vào ${r.act.n}.` : "Đã dừng, chưa ghi bước nào."); drawTree(); show(load());
}
function addRec(step) {
  if (!rec) return;
  rec.act.st.splice(rec.at, 0, { fn: step.fn, args: step.args, on: true }); rec.at++; rec.n++; rec.times.push(Date.now());
  const s = lib.sets.findIndex((g) => g.acts.includes(rec.act)); if (s >= 0) sel = { s, a: lib.sets[s].acts.indexOf(rec.act), t: rec.at - 1 };
  shut.line = {}; saveLib(); say("bad", `Đang ghi: ${PTCore.stepLabel(step)}`); drawTree();
}
let quiet = 0;   // lenh do chinh bang nay chay thi da ghi thanh buoc rieng, khong ghi lai tung lenh con
function heard(ev, d) {
  if (!busy && coTab("edit")) refreshSoon();   // vung chon co the vua doi
  if (!rec || busy || Date.now() < quiet) return;
  let s = null; try { s = PTCore.record(ev, d); } catch (e) {}
  if (s && s.skip) return say("warn", s.skip);
  if (!s) return;
  // Action cua Photoshop chay xong moi bao: bo cac lenh con vua nghe lien tiep ngay truoc do
  if (s.fn === "psAction") for (let t = Date.now(); rec.times.length && t - rec.times[rec.times.length - 1] < 400;) { t = rec.times.pop(); rec.act.st.splice(--rec.at, 1); rec.n--; }
  addRec(s);
}
function delSel() {
  if (busy || rec || !sel || sel.p !== undefined) return;
  if (sel.h) { if (sel.t === undefined) return clearChain(); chain.steps.splice(sel.t, 1); chain.redo = []; sel = { h: 1 }; drawTree(); return; }
  if (sel.t === undefined && Date.now() - delAt > 4000) { delAt = Date.now(); say("warn", `Bấm xóa lần nữa để xóa ${chosenName()}.`); return; }
  delAt = 0;
  if (sel.t !== undefined) { const x = act(sel); x.st.splice(sel.t, 1); sel = x.st.length ? { s: sel.s, a: sel.a, t: Math.min(sel.t, x.st.length - 1) } : { s: sel.s, a: sel.a }; }
  else if (sel.a !== undefined) { lib.sets[sel.s].acts.splice(sel.a, 1); sel = { s: sel.s }; } else { lib.sets.splice(sel.s, 1); sel = null; }
  shut.line = {}; say(); saveLib(); drawTree(); show(load());
}

// ---- Chay ----
let busy = false, viec = 0, tin = 0;   // viec: so thu tu viec dang chay; tin: lan cuoi viec do con bao tin
async function work(btn, wait, fn) {
  if (busy) return;
  const my = ++viec; busy = true; tin = Date.now();
  say();
  if (btn) btnText(btn, wait);
  all(".btn").forEach((b) => { if (b.id !== btn || !["Hủy", "Dừng"].includes(wait)) onoff(b, "busy", true); });
  try { await fn(() => my === viec); }
  catch (e) { if (my === viec) say("bad", errText(e)); }
  finally { if (my === viec) xong(); }   // viec da bi bo thi khong dung vao bang nua
}
function xong() {
  busy = false; quiet = Date.now() + 600; runAt = null; parked = null;
  all(".btn").forEach((b) => onoff(b, "busy", false));
  nutNhieu(); show(load());
  shotAt = 0; refreshSoon();
}
// Viec khong bao tin hon mot phut: moi nguoi dung bam vao dong trang thai de lay lai bang
const TREO = 60000;
const treo = () => busy && Date.now() - tin > TREO;
function canhTreo() { if (treo()) state("warn", `Chờ Photoshop đã ${span(Math.round((Date.now() - tin) / 1000))}. Nếu bị kẹt, bấm vào dòng này để mở khóa bảng.`); }
function moKhoa() {
  if (!treo()) return parked && busy ? veHangLoat() : null;
  viec++; PTCore.bo(); batch = null; xong(); fill(load()); say("warn", "Đã mở khóa bảng. Nếu Photoshop vẫn đứng thì tắt mở lại Photoshop.");
}
// Doi muc trong luc dang chay hang loat: viec van chay tiep, danh sach cat sang mot ben, bam nut hang loat la quay lai xem
let parked = null;
function veHangLoat() { if (!parked || !busy) return; batch = parked; parked = null; datLoat(); nutNhieu(); if (nay === goc()) save({ tab: batch.tab }); else fill(load()); drawBatch(); }
function nutNhieu() { all(".many").forEach((b) => { const t = b.querySelector(".bt"); if (t.getAttribute("data-t") === null) t.setAttribute("data-t", t.textContent); t.textContent = parked ? "Xem hàng loạt đang chạy" : t.getAttribute("data-t"); if (parked) onoff(b, "busy", false); }); }
function done(r) {
  if (!r.changed) say("ok", r.warn || "File đã chuẩn, không cần đổi.");
  else say(r.warn ? "warn" : "ok", [r.copy ? "Xong, bản sao chưa lưu." : "Xong.", r.warn].filter(Boolean).join(" "));
}
const one = (fn, more, btn) => work(btn, ["lamNet", "suaAnh", "anhThe"].includes(fn) ? "Hủy" : "Đang xử lý...", async () => {
  const o = Object.assign(load(), { dpi: dpiVal() }, more), step = PTCore.makeStep(fn, o), before = pic && cur && pic.id === cur.id ? pic.url : null;
  const r = await PTCore.runStep(step, o.copy, (t) => say("wait", t));
  if (fn === "suaAnh") {
    if (r.secs) { try { localStorage.setItem("prepresstools.giay", JSON.stringify(Object.assign(timed(), { [step.args.kind]: r.secs }))); } catch (e) {} }
    say(r.warn ? "warn" : "ok", r.warn || (r.n > 1 ? `Xong ${r.n} bản, mỗi bản một layer.` : "Xong, kết quả ở layer mới."));
  } else if (fn === "anhThe" && r.changed) {
    if (r.the) { the = Object.assign(r.the, { size: step.args.size, pic: before }); try { the.url = await PTCore.thumb(300, the.docId); } catch (e) {} }
    say(r.warn ? "warn" : "ok", r.warn || (r.n > 1 ? `Xong tờ in ${r.n} tấm, file mới chưa lưu.` : "Xong, ảnh thẻ là file mới, chưa lưu."));
  } else done(r);
  mark([step], r.changed ? r.docId : PTCore.info().id);
  if (rec) { addRec(step); }
  if (r.changed) { remember(step, r); PTCore.recordNative(step); }
});
function replay() {
  if (busy) { PTCore.dung(); return; }
  if (rec) return;
  const steps = chosen(), p = sel, x = act(p); if (!steps.length) return;
  // buoc thu i trong danh sach chay ung voi dong nao trong bang
  const rows = x ? x.st.map((q, t) => t).filter((t) => x.st[t].on !== false && (p.t === undefined || t >= p.t)) : null;
  return work("play1", "Đang chạy...", async () => {
    let r; onoff($("aStop"), "off", false);
    try { r = await PTCore.runSteps(steps, load().copy, (t) => say("wait", t), (i) => { if (rows) { runAt = { s: p.s, a: p.a, t: rows[i] }; drawTree(); } }); }
    catch (e) { if (rows && e.step !== undefined) sel = { s: p.s, a: p.a, t: rows[e.step] }; throw e; }
    if (r.changed && r.docId) mark(steps, r.docId);
    if (r.stopped) say("warn", "Đã dừng giữa chừng. Bấm Undo để quay lại."); else if (r.closed) say("ok", r.file ? `Đã lưu ${r.file} và đóng file.` : "Xong, file đã đóng."); else done(r);
  }).then(() => drawTree());
}

// ---- Ap dung hang loat: thay cho bang dang mo, liet ke file dang mo de chon roi chay cung mot viec ----
let batch = null;   // { steps, name, key, on: { id: true | false }, st: { id: [kieu, chu] } }
const pics = new Map();   // id file -> { hist, url }
const VERB = { themBleed: "Thêm bleed", doiKichThuoc: "Đổi khổ", lamNet: "Làm nét", chuanFileIn: "Chuẩn", anhThe: "Làm ảnh thẻ" };
function toolSteps(o) {
  if (o.tab === "act") return chosen();
  if (o.tab === "bleed") { if (mmSai()) throw new Error(mmSai()); return bleedSteps(o); }
  if (o.tab === "ai") return [PTCore.makeStep("lamNet", o)];
  if (o.tab === "id") return [PTCore.makeStep("anhThe", idArgs(o))];
  if (o.tab === "prep") return [PTCore.makeStep("chuanFileIn", Object.assign(o, { dpi: dpiVal() }))];
  if (how.by || how.dpi) { PTCore.sizePlan({ width: cur.w, height: cur.h, resolution: cur.dpi }, sizeArgs(o)); return [PTCore.makeStep("doiKichThuoc", sizeArgs(o))]; }   // so nhap sai thi bao loi luon
  // Chua go gi: lay dung lan doi vua xong, khong co thi dua cac file khac ve bang kho file nay (dpi file nao giu file do)
  const d = files.find((x) => x.active), m = d && madeStep(d);
  if (m && m.args.fn === "doiKichThuoc") return [m.args];
  const c = (v) => Math.round(toCm(v, cur.dpi) * 100) / 100;
  return [PTCore.makeStep("doiKichThuoc", { by: locked(o) ? "w" : "both", w: c(cur.w), h: c(cur.h), rs: o.rs, m: o.m })];
}
const datLoat = () => { lo = nay; if (!lo.main.contains($("batch"))) lo.main.appendChild($("batch")); };
function openBatch(steps, name) {
  if (parked) return veHangLoat();
  if (busy) return;
  say(); openDrop(null);
  try {
    if (!cur) throw new Error("Chưa mở file nào trong Photoshop.");
    const list = steps ? plain(steps) : toolSteps(load());
    if (!list.length) return;
    batch = { steps: list, name, key: keyOf(list), on: {}, st: {}, tab: load().tab }; datLoat();
  } catch (e) { say("bad", errText(e)); return show(load()); }
  const w = $("batchWhat"); clear(w);
  if (name) w.appendChild(el("w", name));
  stepLines(batch.steps).filter((t) => t !== name).forEach((t) => w.appendChild(el(name ? "fs" : "w", t)));
  onoff($("batch").querySelector('[data-key="copy"]'), "hide", saves(batch.steps) && load().tab === "bleed");   // luon luu thanh file moi nen khong can ban sao
  files = PTCore.docs(); fill(load()); drawBatch();
}
const stepLines = (steps) => steps.map((s, i) => (steps.length > 1 ? `${i + 1}. ` : "") + PTCore.stepLabel(s));
function closeBatch() { if (busy || !batch) return; batch = null; say(); fill(load()); refreshSoon(); }

// File nao chon san: moi file dang mo, tru file da lam viec nay roi va file goc da co ban sao (lam tiep tren ban sao)
function preselect(d) {
  const m = madeStep(d), s = batch.steps;
  if (m && m.key === batch.key) return [false, "đã làm"];
  if (s[0].fn === "themBleed" && d.bleed) return s[0].args.once ? [true, `đã bleed ${num(d.bleed)} mm, chỉ lưu`] : [false, `đã bleed ${num(d.bleed)} mm`];
  if (batch.tab === "act" && !batch.name && chain.docs.includes(d.id)) return [false, "đã làm"];
  if (d.hasCopy) return [false, "đã có bản sao"];
  return [true, ""];
}
// Ban sao vua sinh ra tu chinh viec nay thi khong liet ke, tranh lam chong
const shown = () => files.filter((d) => { const m = madeStep(d); return !(d.copy && m && m.key === batch.key); });
const picked = () => shown().filter((d) => batch.on[d.id]).map((d) => d.id);
// Cat giua ten cho vua be ngang bang, giu phan duoi vi ten file hay giong nhau phan dau
function short(n, less, each) {
  const f = batch && lo ? lo : nay || goc(), w = rong(f) - (f.app.className.includes("hep") ? 132 : 154) + (less || 0), k = Math.max(16, Math.floor(w / (each || 6.9))), a = Math.floor(k * 0.42);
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
  if (!busy) { btnText("batchGo", n ? `${(s.length === 1 && VERB[s[0].fn]) || (saves(s) && !batch.name && "Bleed, lưu, đóng") || "Chạy"} ${n} file` : "Chọn file để chạy"); onoff($("batchGo"), "off", !n); }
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
  return work("batchGo", "Dừng", async (con) => {
    const r = await PTCore.runMany(b.steps, ids, useCopy(load()), (t) => say("wait", t), (id, k, x) => {
      if (k === "ok") {
        b.on[id] = false; b.st[id] = x.file ? ["ok", x.closed ? "đã lưu và đóng" : "đã lưu, để mở"] : x.changed ? ["ok", "xong"] : ["ok", "không cần đổi"];
        mark(b.steps, x.changed ? x.docId : id);
        if (id === act && x.changed && b.steps.length === 1 && !b.name) remember(b.steps[0], x);
      } else b.st[id] = k === "run" ? ["run", "đang chạy"] : k === "bad" ? ["bad", errText(x)] : ["", "chưa chạy"];
      const d = files.find((y) => y.id === id); if (d && batch === b) note(d);
    });
    if (!con()) return;   // bang da bo viec nay
    const kept = saves(b.steps) ? files.filter((d) => ids.includes(d.id) && b.st[d.id] && b.st[d.id][1] === "đã lưu, để mở").length : 0;
    say(r.bad.length || r.stopped ? "warn" : "ok", [r.stopped ? `Đã dừng, xong ${r.n} file.` : saves(b.steps) ? `Đã lưu ${kept ? "" : "và đóng "}${r.n} file${kept ? `, ${kept} file còn mở vì có layer chưa lưu` : ""}.` : `Xong ${r.n} file.`, r.bad.length ? `${r.bad.length} file lỗi, xem trong danh sách.` : "", r.n && useCopy(load()) && !saves(b.steps) ? "Bản sao chưa lưu." : ""].filter(Boolean).join(" "));
  });
}
// Bleed kem luu va dong. once: file da bleed roi thi khong bleed chong, chi luu
const bleedSteps = (o) => (o.autoSave ? [PTCore.makeStep("themBleed", Object.assign({}, o, { once: true })), PTCore.makeStep("luuDong", saveArgs(o))] : [PTCore.makeStep("themBleed", o)]);
const saves = (steps) => steps.some((s) => s.fn === "luuDong"), useCopy = (o) => o.copy && !(o.tab === "bleed" && o.autoSave);
const saveGo = (btn, steps) => work(btn, "Đang xử lý...", async () => {
  const id = cur && cur.id, had = bledNow(), r = await PTCore.runSteps(steps, false, (t) => say("wait", t.replace(/^Bước \d+\/\d+: /, "")));
  say(r.warn ? "warn" : "ok", r.closed ? [`Đã lưu ${r.file} và đóng file.`, r.warn].filter(Boolean).join(" ") : r.warn || "Xong.");
  steps.filter((s) => !(had && s.args.once)).forEach((s) => { const t = PTCore.makeStep(s.fn, Object.assign({}, s.args, { once: null })); if (rec) addRec(t); remember(t, { srcId: id, docId: id, closed: r.closed }); });
});
const step1 = (d) => work(null, "", async () => {
  const r = await PTCore.buoc(d);
  if (!r.moved) return say("warn", r.warn);
  const last = chain.steps[chain.steps.length - 1], next = chain.redo[chain.redo.length - 1];
  if (d < 0 && last && last.hist === r.from) chain.redo.push(chain.steps.pop());
  if (d > 0 && next && next.hist === r.to) chain.steps.push(chain.redo.pop());
  drawSteps();
  say("ok", (d < 0 ? "Đã undo: " : "Đã redo: ") + r.name);
});

// ---- Bang rieng cua tung muc ----
const nut = (x) => (x && x.appendChild ? x : x && x.node && x.node.appendChild ? x.node : null), choNut = {};
const hien = (k) => (x) => { const n = nut(x); if (n) choNut[k] = n; if (ready) gan(); fit(); refreshSoon(); };
const PANELS = { mainPanel: { show: hien("goc") } };
MUC.forEach((k) => { PANELS[`p-${k}`] = { create: hien(k), show: hien(k) }; });
let ready = false;
entrypoints.setup({ panels: PANELS });

function gan() {
  Object.keys(choNut).forEach((k) => {
    const n = choNut[k], f = KH.find((x) => x.k === k) || (k === "goc" ? null : dungKhung(k));
    if (f && !n.contains(f.app)) n.appendChild(f.app);
  });
}
const layRuot = (f) => { const c = tim(`[data-card="${f.tab}"]`); if (c && !f.main.contains(c)) { f.main.appendChild(c); return true; } return false; };
// Khung f vua doi muc: tra ruot cu ve bang rieng cua muc do, de bang ay khong bi trong
const traRuot = (f) => MUC.forEach((k) => { if (k === f.tab) return; const c = f.main.querySelector(`[data-card="${k}"]`), g = c && KH.find((x) => x !== f && x.tab === k); if (g) g.main.appendChild(c); });
const themVang = (f) => { f.vang = el("vang hide", "Mục này đang mở ở bảng khác. Đưa chuột vào đây để dùng ở bảng này."); f.main.appendChild(f.vang); };
function dungKhung(k) {
  const f = { k, tab: k, app: goc().app.cloneNode(true) };
  f.main = f.app.querySelector("#main");
  Array.from(f.main.children).forEach((x) => { if (x.getAttribute("id") !== "head") f.main.removeChild(x); });
  Array.from(f.app.querySelectorAll("[id]")).concat(f.app).forEach((x) => { x.setAttribute("data-f", x.getAttribute("id")); x.removeAttribute("id"); });
  f.q = (n) => (n === "app" ? f.app : f.app.querySelector(`[data-f="${n}"]`));
  const t = f.q("tach"); if (t) t.parentNode.removeChild(t);
  themVang(f); KH.push(f); noi(f); layRuot(f); fit(); fill(load());
  return f;
}
// Nguoi dung vua bam vao khung f: tu day moi viec tinh theo muc cua khung nay
function vao(f) {
  if (f === nay) { if (layRuot(f)) fill(load()); return; }
  if (!busy && !rec) say();
  if (batch && lo !== f) { if (busy) parked = batch; batch = null; }
  nay = f; layRuot(f); openDrop(null); nutNhieu(); fill(load());
  if (parked && busy && lo === f) veHangLoat();
  refreshSoon();
}
const cho = (ms) => new Promise((r) => setTimeout(r, ms));
async function moBang(k) {
  const pm = require("uxp").pluginManager, me = Array.from(pm.plugins).find((p) => p.id === ID);
  await me.showPanel(`p-${k}`);
  for (let i = 0; i < 20 && !KH.some((f) => f.k === k); i++) await cho(50);
  const f = KH.find((x) => x.k === k); if (!f) throw new Error("Photoshop không mở bảng này"); return f;
}
async function tach() {
  let n = 0, l = ""; for (const k of MUC) { try { await moBang(k); n++; } catch (e) { l = l || errText(e); } }
  if (n === MUC.length) say("ok", "Đã mở 7 bảng. Kéo chúng vào chung một nhóm rồi tắt bảng này.");
  else say("warn", `Photoshop mới mở được ${n} bảng (${l}). Mở nốt trong menu Plugins > Prepress Tools.`);
}
function doiMuc(f, k) {
  if (batch && busy) parked = batch;
  if (!busy && !rec) say(); batch = null; nutNhieu(); nay = f; f.tab = k; layRuot(f); traRuot(f);
  try { save({ tab: k }); openDrop(null); } catch (e) { state("bad", `Lỗi bảng: ${errText(e)}`); }
  refreshSoon();
}
async function bamMuc(f, k) {
  if (f === goc() || k === f.k) return doiMuc(f, k);
  try { vao(await moBang(k)); } catch (e) { doiMuc(f, k); }   // khong mo duoc bang rieng thi doi ngay trong bang nay
}
// Nhung nut khung nao cung co
function noi(f) {
  const n = (ten, fn) => { const x = f.q(ten); if (x) x.addEventListener("click", fn); };
  f.app.addEventListener("mousedown", () => vao(f)); f.app.addEventListener("mouseover", () => { if (layRuot(f)) fill(load()); });
  Array.from(f.app.querySelectorAll(".tab")).forEach((t) => t.addEventListener("click", () => bamMuc(f, t.getAttribute("data-tab"))));
  Array.from(f.app.querySelectorAll(".mode .opt")).forEach((x) => x.addEventListener("click", () => one("doiMau", { to: x.getAttribute("data-v") }, null)));
  n("undo", () => step1(-1)); n("redo", () => step1(1)); n("msg", moKhoa); n("capNhat", capNhat); n("tach", tach);
  n("news", () => { hidVer = newVer; moi("news", (x) => onoff(x, "hide", true)); });
}

// Bang hep thi cot trai chi con icon
function fit() {
  let doi = false;
  KH.forEach((f) => {
    const mot = KH.length < 2, w = (mot ? window.innerWidth || document.body.clientWidth : f.app.offsetWidth) || f.w || HEP, h = (mot ? window.innerHeight || document.body.clientHeight : f.app.offsetHeight) || f.h || 600;
    const hep = w < HEP, thap = h < 500; if (f.w && f.w !== w) doi = true; f.w = w; f.h = h;
    if (thap !== f.app.className.includes("thap")) onoff(f.app, "thap", thap);      // bang thap: cot cong cu chi con hinh, cho du bay muc va Undo, Redo
    if (hep !== f.app.className.includes("hep")) { onoff(f.app, "hep", hep); doi = true; }
  });
  if (doi && ready) show(load());
}

// Enter trong o nhap. Nghe ca keydown lan keyup vi co ban Photoshop chi gui mot trong hai
const enter = (id, fn) => onKey($(id), fn);
function onKey(box, fn) {
  let at = 0;
  const on = (e) => { if (e.key !== "Enter" && e.keyCode !== 13) return; const t = Date.now(), again = t - at < 700; at = t; if (!again) fn(); };
  box.addEventListener("keydown", on); box.addEventListener("keyup", on);
}

// Co ban moi da nam san tren may thi hien mot dong nhac mo lai Photoshop
let newVer = "", hidVer = "", asking = false, tatTin = null, choTat = false;   // choTat: da tai nhung file bi khoa, tat Photoshop moi thay
const tinMoi = (t, giay) => { clearTimeout(tatTin); text("newsText", t); moi("news", (x) => onoff(x, "hide", !t)); if (giay) tatTin = setTimeout(() => { moi("news", (x) => onoff(x, "hide", true)); news(); }, giay * 1000); };
async function capNhat() {
  if (asking) return;
  asking = true; hidVer = ""; moi("capNhat", (x) => onoff(x, "off", true)); tinMoi("Đang hỏi bản mới...");
  let k = "loi", v = ""; try { [k, v] = await PTCore.hoiBanMoi((b, p) => tinMoi(`Đang tải bản ${b}, ${p}%`)); } catch (e) {}
  asking = false; moi("capNhat", (x) => onoff(x, "off", false));
  let now = ""; try { now = require("uxp").versions.plugin; } catch (e) {}
  if (k === "xong" || (k === "moi" && v !== now)) { newVer = v; return tinMoi(`Đã có bản ${v}. Tắt rồi mở lại Photoshop là dùng được ngay.`); }
  if (k === "cho") { choTat = true; return tinMoi(`Đã tải bản ${v}. Tắt Photoshop, đợi 5 giây rồi mở lại.`); }
  tinMoi({ moi: `Bạn đang dùng bản mới nhất, ${now}.`, mang: "Không vào được mạng để hỏi bản mới. Kiểm tra mạng rồi bấm lại.", im: "Phần tự cập nhật chưa chạy. Khởi động lại máy, vẫn vậy thì chạy file cài mới một lần.", lau: "Mạng chậm, tool vẫn tải tiếp. Lát nữa bấm lại để xem." }[k] || "Chưa tải được bản mới, thử lại sau ít phút.", k === "moi" ? 8 : 15);
}
async function news() {
  if (asking) return;
  let now = ""; try { now = require("uxp").versions.plugin; } catch (e) {}
  newVer = now ? await PTCore.banMoi(now) : ""; if (asking || (choTat && !newVer)) return;
  text("newsText", `Đã có bản ${newVer}. Mở lại Photoshop để dùng.`); moi("news", (x) => onoff(x, "hide", !newVer || newVer === hidVer));
}

function init() {
  if (ready || !$("run")) return;
  ready = true;
  const g = { k: "goc", app: $("app"), main: $("main"), q: (n) => document.getElementById(n) || g.app.querySelector(`#${n}`) }; g.tab = MUC.includes(load().tab) ? load().tab : "bleed"; KH.push(g); nay = g; themVang(g); noi(g);
  try { text("ver", "v" + require("uxp").versions.plugin); } catch (e) {}
  if (DEFAULTS.inset && ![0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 1].includes(Number(load().inset))) save({ inset: DEFAULTS.inset });
  const loi = thu(fit, () => fill(load()), drawTree, () => { loadLib().catch((e) => state("bad", `Lỗi bảng: ${errText(e)}`)); });   // du hong mot cho thi cac nut van phai bam duoc
  const loi2 = thu(gan); if (loi || loi2) state("bad", `Lỗi bảng: ${loi || loi2}`);
  window.addEventListener("resize", fit); setInterval(() => { if (KH.length > 1) fit(); }, 1000);
  const set = (c) => { say(); save(c); };
  const pick = (id, n) => all(`#${id} .opt`).forEach((x) => x.addEventListener("click", () => {
    if (busy) return; const v = x.getAttribute("data-v"); set({ [id]: n ? Number(v) : v });
  }));
  pick("edit"); pick("edN", true); pick("edS", true); pick("netKind"); pick("pcN", true); pick("idSize"); pick("idSheet"); ["prompt", "tone"].forEach((id) => $(id).addEventListener("input", () => { if (!busy) show(load()); }));
  all("#chMau .chip").forEach((x) => x.addEventListener("click", () => { if (busy) return; $("tone").value = ""; set({ tone: x.getAttribute("data-t") }); }));
  // Bam goi y: thay phan mo dau cu, giu phan nguoi dung da go
  all("#chVe .chip").forEach((x) => x.addEventListener("click", () => { if (busy) return; const b = $("prompt"), t = x.getAttribute("data-t"), old = all("#chVe .chip").map((y) => y.getAttribute("data-t")).find((y) => chu("prompt").startsWith(y)); let rest = old ? chu("prompt").slice(old.length) : chu("prompt"); if (/[^ ]$/.test(t)) rest = ""; b.value = t + rest; say(); show(load()); try { b.focus(); } catch (e) {} }));
  $("edRun").addEventListener("click", runEdit); $("edDown").addEventListener("click", () => taiMay("sua")); $("idDown").addEventListener("click", () => taiMay("the"));
  $("idRun").addEventListener("click", () => { if (busy) { PTCore.dung(); return; } one("anhThe", idArgs(load()), "idRun"); });
  all("#idBg .swt").forEach((x) => x.addEventListener("click", async () => { if (busy) return; say(); const v = x.getAttribute("data-v"); if (v) return mauNen(v); try { const c = await PTCore.chonMau(load().idBg); if (c) mauNen(c); } catch (e) { say("bad", errText(e)); } }));
  xemModel(); setInterval(xemModel, 1500);
  pick("mm", true); pick("inset", true); pick("ext"); pick("scale", true); pick("sizeMode"); pick("model");
  all("[data-key]").forEach((t) => t.addEventListener("click", () => { const k = t.getAttribute("data-key"); if (busy) return; set({ [k]: !load()[k] }); }));
  setInterval(canhTreo, 2000);
  Object.keys(DROPS).forEach((n) => DROPS[n].boxes.forEach((b) => $(b).addEventListener("click", () => openDrop(n))));
  $("chain").addEventListener("click", () => { const o = load(); if (busy || !o.rs) return; say(); setLock(o.ratio !== "keep"); });
  $("rsOn").addEventListener("click", () => { if (busy) return; say(); openDrop(null); setResample(!load().rs); });
  $("dpi").addEventListener("change", () => { const v = dpiVal(); if (v >= 50 && v <= 1200) save({ dpi: v }); });
  ["rw", "rh", "rd"].forEach((id) => { $(id).addEventListener("input", () => typed(id)); $(id).addEventListener("change", () => { if (!busy) writeSize(load()); }); });
  $("bleed").addEventListener("click", bamBleed);
  $("mmTu").addEventListener("input", () => { if (!busy) goMm(); }); $("mmTu").addEventListener("change", () => setTimeout(xongMm, 250)); $("mmTu").addEventListener("blur", () => setTimeout(xongMm, 250)); enter("mmTu", bamBleed);
  all("#mm .opt").forEach((x) => x.addEventListener("click", () => { if (!busy) { mmGo = false; $("mmTu").value = ""; } }));
  $("saveClose").addEventListener("click", () => saveGo("saveClose", [PTCore.makeStep("luuDong", saveArgs(load()))]));
  $("run").addEventListener("click", () => one("chuanFileIn", {}, "run"));
  const resize = () => { openDrop(null); one("doiKichThuoc", sizeArgs(load()), "resize"); };
  $("resize").addEventListener("click", resize);
  ["rw", "rh", "rd"].forEach((id) => enter(id, () => { if (!busy && cur) resize(); }));
  all(".many").forEach((b) => b.addEventListener("click", () => (b.id === "playAll" && sel && !sel.h ? openBatch(chosen(), chosenName()) : openBatch())));
  $("batchBack").addEventListener("click", closeBatch);
  $("batchGo").addEventListener("click", runBatch);
  $("ai").addEventListener("click", () => { if (busy) { PTCore.dung(); return; } one("lamNet", {}, "ai"); });
  $("play1").addEventListener("click", replay); $("aPlay").addEventListener("click", replay);
  $("aStop").addEventListener("click", () => { if (rec) stopRec(); else if (busy) PTCore.dung(); });
  $("aRec").addEventListener("click", () => (rec ? stopRec() : startRec()));
  $("aSet").addEventListener("click", newSet); $("aNew").addEventListener("click", () => { if (busy || rec) return; newAct(); startRec(); });
  $("aDel").addEventListener("click", delSel);
  news(); setInterval(news, 60000);
  psd.action.addNotificationListener(["open", "close", "select", "make", "imageSize", "canvasSize", "crop", "convertMode", "save"], () => { if (rec && !busy) setTimeout(() => { try { PTCore.rememberPaths(); } catch (e) {} }, 400); refreshSoon(); });
  psd.action.addNotificationListener(Object.keys(PTCore.CMDS), heard);
  refresh();
}
document.addEventListener("DOMContentLoaded", init);
if (document.readyState !== "loading") init();
setTimeout(init, 300);
