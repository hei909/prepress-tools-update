const { entrypoints } = require("uxp");
const psd = require("photoshop");
const DEFAULTS = { dpi: 300, sizeMode: "print", cmyk: true, merge: true, copy: true, mm: 3, inset: 0.7, guides: true,
  ratio: "keep", unit: "mm", unitD: "in", rs: true, m: "auto", scale: 2, model: "nhanh", tab: "bleed",
  loai: "anh", hat: 0, gat: 0,
  edit: "ve", edN: 1, tone: "auto", edS: 75, giu: "1100", cau: [], netKind: "giu", mep: 1, netS: 100, neN: 1, pcScratch: true, pcSharp: true, pcColor: true, pcTorn: true,
  idSize: "3x4", idBg: "#438edb", idSheet: "0", idDau: null, idLen: 0, idSang: 0, idCat: true, idVien: false, autoSave: false, ext: "tif", saveTo: "", places: [],
  safe: 3, vien: "ai", mauV: "", canh: "1111", xen: false, chong: false, thanh: false, ten: false, lech: "cat", khoNhom: "giay", khoGan: [], haMuc: true, boKenh: true, xuat: "khong", mo: {}, moR: {},
  chayTren: "file", loiDung: true, loatTo: "*", thuGan: [] };   // places: cac thu muc luu da chon, moi nhat truoc { p: duong dan, t: the }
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
const HEP = 340, RONG = 640;   // hep hon 340 px: cot trai chi con icon; tu 640 px: chia hai cot
const rong = (f) => (KH.length < 2 ? window.innerWidth : f.app.offsetWidth) || f.w || HEP;
const laHep = (f) => rong(f) < HEP, laRong = (f) => rong(f) >= RONG;
const beNgang = (f) => { const w = laHep(f) ? Math.max(150, rong(f) - 66) : rong(f) - 92; return laRong(f) ? Math.floor(w / 2) - 6 : w; };   // be ngang phan ruot, bang rong thi la mot cot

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
const mmT = (w, h, u) => `${num(w * 10)} × ${num(h * 10)}${u === false ? "" : " mm"}`;   // w, h: cm
const px = (w, h) => [w, h].map((n) => String(Math.round(n)).replace(/\B(?=(\d{3})+$)/g, ".")).join(" × ") + " px";

function fill(o) {
  ["mm", "inset", "sizeMode", "scale", "model", "edit", "edN", "edS", "netKind", "loai", "mep", "neN", "idSize", "idSheet", "ext", "safe", "vien", "lech", "khoNhom", "xuat", "chayTren"].forEach((k) => seg(k, o[k]));
  all("[data-key]").forEach((t) => onoff(t, "on", !!o[t.getAttribute("data-key")]));
  $("batch").className = `card k-${batch ? batch.tab : o.tab}${batch ? "" : " hide"}`;
  KH.forEach((f) => {
    const loat = !!batch && f === lo; let co = false;
    MUC.forEach((k) => { const c = f.main.querySelector(`[data-card="${k}"]`); if (!c) return; if (k === f.tab) co = true; onoff(c, "hide", loat || k !== f.tab); });
    onoff(f.q("head"), "hide", loat); if (f.vang) onoff(f.vang, "hide", co || loat);
    Array.from(f.app.querySelectorAll(".tab")).forEach((t) => {
      const k = t.getAttribute("data-tab"), on = k === f.tab;
      onoff(t, "on", on); t.querySelector("img").setAttribute("src", `icons/n-${k}${on ? "-on" : ""}.png`);
    });
    f.q("prog").className = `prog p-${f.tab}`;
  });
  if (document.activeElement !== $("dpi")) $("dpi").value = String(o.dpi);
  fillMm(o); veNhom(o);
  show(o);
}
// Nhom bam mo, bam dong. Bang rong thi moi nhom mo san, nho rieng voi bang thuong
const moSan = (x, f, o) => { const m = laRong(f) ? o.moR : o.mo, v = (m || {})[x.id]; return v === undefined ? laRong(f) || (x.getAttribute("data-mo") === "1" && !(f.h < 620 && (x.id === "nTren" || (x.id === "nGhim" && !ghims().length)))) : v; };   // bang thap: nhuong cho cho danh sach action
function veNhom(o) {
  all(".nh").forEach((x) => { const f = KH.find((k) => k.app.contains(x)) || goc(), on = moSan(x, f, o); onoff(x, "dong", !on); x.querySelector(".nm").setAttribute("src", `icons/${on ? "down" : "right"}.png`); });
}
function bamNhom(x) {
  const f = KH.find((k) => k.app.contains(x)) || goc(), o = load(), k = laRong(f) ? "moR" : "mo"; openDrop(null); save({ [k]: Object.assign({}, o[k], { [x.id]: !moSan(x, f, o) }) });
}
const moNhom = (id) => { const f = cua(id), o = load(), k = laRong(f) ? "moR" : "mo"; if (!moSan($(id), f, o)) save({ [k]: Object.assign({}, o[k], { [id]: true }) }); };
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
  xongMm(); const o = load(); if (o.autoSave) saveGo("bleed", bleedSteps(o)); else one("themBleed", bleedArgs(o), "bleed");
}
function label(o) {
  const t = plan(o);
  const kind = PTCore.SAVE[o.ext][0], did = !!cur && bledNow();
  const hep = hepO("bleed"), be = beO("bleed"); onoff($("bleed").parentNode, "ba", !!o.autoSave || did);   // nut dai: nut Hang loat chi con hinh
  btnText("bleed", !o.autoSave ? (did ? "Bleed thêm" : `Thêm bleed ${num(o.mm)} mm`) : did ? `Lưu ${kind}${be ? ", " : " và "}đóng` : be ? `Bleed, lưu ${kind}` : `Bleed ${num(o.mm)} mm, lưu ${kind}${hep ? "" : ", đóng"}`);
  btnText("saveClose", be ? `Lưu ${kind}, đóng` : `Lưu ${kind} và đóng${laRong(cua("bleed")) || hep ? " file" : ""}`);
  btnText("run", nutIn(o));
  btnText("resize", !t || t.same ? "Đổi kích thước" : Math.abs(t.w - cur.w) <= 1 && Math.abs(t.h - cur.h) <= 1 && how.by === "dpi" ? `Đổi sang ${num2(t.dpi)} dpi` : KHO[how.preset] && t.rs !== false ? `Đổi sang ${how.preset}${laGiay(how.preset) ? "" : " cm"}` : `Đổi sang ${mmT(t.cw, t.ch)}`);
  btnText("ai", o.scale === 300 ? (hepO("ai") ? "Nét 300 dpi" : "Làm nét đủ 300 dpi") : `Làm nét ${o.scale}x`);
  labelActs();
  const n = files.length;
  all(".many").forEach((b) => { onoff(b, "off", n < 1 && o.tab === "size" && !parked); const c = b.querySelector(".cnt"); if (c) { c.textContent = n ? String(n) : ""; onoff(c, "hide", !n); } b.setAttribute("title", n ? `Áp dụng cho ${n} file đang mở` : "Áp dụng hàng loạt"); });
}

// ---- Thong so cua file dang mo, theo tung cong cu ----
let cur = null, pic = null, files = [];   // pic: { id, url } hinh thu nho; files: moi file dang mo
function show(o) {
  let b = null;
  try { b = PTCore.bleedSize(Number(o.mm), o.canh); } catch (e) {}
  text("szFrom", b ? mmT(b.w, b.h, false) : "–");
  text("szTo", b ? mmT(b.W, b.H, false) : "–");
  text("szCap", b && b.done ? `Đã bleed ${num(b.mm)} mm` : "Sau bleed (mm)");
  text("szIn", `${num(o.inset)} mm`); onoff($("szIn").parentNode, "hide", hepO("szFrom"));

  const c = check(o, b);
  const loi = thu(() => veDauBang(), () => tomTat(o, b), () => showPrep(o, c), () => drawBleed(o, b), () => showSize(o), () => showAi(o), () => showEdit(o), () => showId(o), () => veSld(o), () => veIc(), () => showSave(o, !!(b && b.done)), () => { if (!busy) label(o); }, () => KH.forEach((f) => { chi = f; try { idle(Object.assign({}, o, { tab: f.tab }), b, c); } finally { chi = null; } }));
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
  onoff($("bCopy"), "hide", !!o.autoSave); onoff($("bSave"), "hide", !o.autoSave && !did); onoff($("luuNote"), "hide", !!o.autoSave || did); onoff($("saveClose"), "hide", !!o.autoSave || !did);
  onoff($("bleed"), "line", !o.autoSave && did);   // da bleed roi thi viec tiep theo la luu, nut Them bleed lui xuong
  if (o.autoSave || did) text("saveName", short(PTCore.tenLuu(o.ext, o.mm), -30, 6.6));
  ["ddSave", "ddSave2"].forEach((k) => $(k).setAttribute("title", o.saveTo || "Cạnh file gốc"));
}
// Dau bang: hinh nho cua file, cat vuong
function veDauBang() {
  const u = cur && pic && pic.id === cur.id ? pic.url : null, khoa = cur && u ? `${cur.id}|${cur.w}|${cur.h}|${u.length}|${u.slice(-24)}` : cur ? "x" : "";
  moi("thumb", (x) => {
    if (x.getAttribute("data-k") === khoa) return; x.setAttribute("data-k", khoa); clear(x); if (!cur) return;
    const z = 38 / Math.min(cur.w, cur.h), w = Math.round(cur.w * z), h = Math.round(cur.h * z); if (u) put(x, Math.round((38 - w) / 2), Math.round((38 - h) / 2), w, h, {}, u);
  });
}
// Dong tom tat o ben phai dau moi nhom
function tomTat(o, b) {
  const c = String(o.canh).split(""), n = c.filter((x) => x === "1").length, dau = [["guides", "guide"], ["xen", "dấu xén"], ["chong", "chồng màu"], ["thanh", "thanh màu"], ["ten", "tên file"]].filter(([k]) => o[k]).map((x) => x[1]), hep = laHep(cua("nKich"));
  const dat = (id, t, dam) => { const x = $(id).querySelector(".nr"); x.textContent = t; onoff(x, "dam", !!dam); };
  dat("nVien", hep ? PTCore.VIEN[o.vien] : `${PTCore.VIEN[o.vien]}, ${n === 4 ? "cả 4 cạnh" : PTCore.CANH.filter((_, i) => c[i] === "1").join(", ").toLowerCase()}`);
  dat("nDau", hep ? `${dau.length}` : dau.length ? dau.join(", ").replace(/^./, (x) => x.toUpperCase()) : "không"); dat("nLuu", PTCore.SAVE[o.ext][0]); onoff($("luuTat"), "on", !!o.autoSave);
  $("nLuu").querySelector(".nt2").textContent = hep ? "Tự lưu" : "Xong tự lưu, đóng file";
  all("#canh .cn").forEach((x) => onoff(x, "on", c[Number(x.getAttribute("data-i"))] === "1"));
  onoff($("mauRow"), "hide", o.vien !== "mau"); seg("mauK", o.mauV ? "?" : ""); $("mauO").style.backgroundColor = o.mauV || "transparent";
  dat("nLech", { trang: "Chừa trắng", cat: "Cắt cho đầy", meo: "Kéo méo" }[o.lech]); dat("nCo", o.rs ? (locked(o) ? "tỷ lệ đang khóa" : "tỷ lệ tự do") : "giữ nguyên pixel");
  dat("nXuat", { khong: "không xuất", tif: "TIFF", pdfx: "PDF/X-1a" }[o.xuat]); onoff($("xuatO"), "hide", o.xuat === "khong");
}

// ---- File in: cham 8 muc. Moi muc: ok | warn | none (chua biet), dong chu khi can sua, ten ngan khi da dat ----
let muc = null, dangDo = false, loiMuc = "", moDpi = false;   // muc: { id, hist, max, tb } luong muc lan do gan nhat; moDpi: van hien o nhap dpi khi muc nay da dat
const mucNow = () => (muc && cur && muc.id === cur.id && muc.hist === cur.hist ? muc : null);
const TRAN = 300;   // tong muc toi da, %
const tenProf = (p) => { const m = /FOGRA\d+|GRACoL|SWOP|Japan Color[ \d]*|sRGB|Adobe RGB|Dot Gain \d+%|PSO[^()]*/i.exec(p); return (m ? m[0] : p).trim(); };
// Kho thanh pham co trung kho nao quen khong. Tra ve [kieu, chu]
function khoFile(w, h) {
  const a = Math.min(w, h) * 10, b = Math.max(w, h) * 10; let gan = "";
  for (const k of Object.keys(KHO)) { const [x, y] = KHO[k].map((v) => v * 10), d = Math.max(Math.abs(x - a), Math.abs(y - b)); if (d < 0.35) return ["ok", laGiay(k) ? k : `${k} cm`]; if (d < 1.6 && !gan) gan = `${num(a)} × ${num(b)}, gần bằng ${laGiay(k) ? k : k + " cm"}`; }
  if (gan) return ["warn", gan];
  for (const t of [2, 3, 5]) for (const k of Object.keys(PAPER)) { const [x, y] = PAPER[k].map((v) => v * 10 + 2 * t); if (Math.max(Math.abs(x - a), Math.abs(y - b)) < 0.35) return ["ok", `${k} + ${t} mm`, t]; }
  return ["ok", mmT(w, h, false)];
}
function check(o, b) {
  const no = ["none", "–", "–"], ds = ["dpi", "muc", "layer", "mode", "kenh", "bleed", "kho", "prof"];
  if (!cur) return Object.assign({ n: 0, dat: 0, ds }, Object.fromEntries(ds.map((k) => [k, no])));
  const cmyk = /^CMYK/.test(cur.mode), q = mucNow(), kh = khoFile(b ? b.w : toCm(cur.w, cur.dpi), b ? b.h : toCm(cur.h, cur.dpi)), m = cur.mode.replace(/ \(.*/, "");
  const r = {
    dpi: cur.dpi >= Number(o.dpi) - 0.5 ? ["ok", `Đang ${num(cur.dpi)} dpi`, `${num(cur.dpi)} dpi`] : ["warn", `${num(cur.dpi)} dpi, nên từ ${num(Number(o.dpi))}`],
    muc: !cmyk ? ["none", "", /^Xám|^Bitmap/.test(cur.mode) ? "chỉ mực đen" : "cần CMYK"] : dangDo ? ["none", "", "đang đo..."] : loiMuc ? ["none", "", "chưa đo được"] : !q ? ["none", "", "bấm để đo"] : q.max > TRAN + 2 ? ["warn", `Đậm nhất ${Math.round(q.max)}%`] : ["ok", "", `${Math.round(q.max)}%`],
    layer: cur.layers > 1 ? ["warn", `Đang có ${cur.layers} layer`] : ["ok", "", "1 layer"],
    mode: /^(CMYK|Xám|Bitmap)/.test(cur.mode) ? ["ok", "", m] : ["warn", `Đang ${m}`],
    kenh: cur.kenh ? ["warn", `Đang có ${cur.kenh} kênh ngoài màu in`] : ["ok", "", "không có"],
    bleed: b && b.done ? ["ok", "", `${num(b.mm)} mm`] : kh[2] ? ["ok", "", `${kh[2]} mm`] : ["warn", "Chưa thêm"],
    kho: kh[0] === "ok" ? ["ok", "", kh[1] + (b && b.done ? " + bleed" : "")] : ["warn", kh[1]],
    prof: cur.prof ? ["ok", "", tenProf(cur.prof)] : ["warn", cmyk ? "Chưa gắn hồ sơ màu" : "Sẽ có khi đổi CMYK"]
  };
  r.ds = ds; r.n = ds.filter((k) => r[k][0] === "warn").length; r.dat = ds.filter((k) => r[k][0] === "ok").length;
  // Nhung muc nut chinh sua duoc luon
  r.sua = ["dpi", "muc", "layer", "mode", "kenh"].filter((k) => r[k][0] === "warn" && (k === "dpi" || o[{ muc: "haMuc", layer: "merge", mode: "cmyk", kenh: "boKenh" }[k]])).length;
  return r;
}
const TENMUC = { dpi: "Độ phân giải", muc: "Tổng mực", layer: "Layer", mode: "Hệ màu", kenh: "Kênh thừa", bleed: "Bleed", kho: "Khổ file", prof: "Hồ sơ màu" };
let suaIn = 0;
const nutIn = (o) => { const x = { tif: "TIFF", pdfx: "PDF/X" }[o.xuat]; return !cur ? "Chuẩn file in" : suaIn ? `Sửa ${suaIn} mục${x ? (hepO("run") ? ` + ${x}` : `, xuất ${x}`) : ""}` : x ? `Xuất ${x}` : "Chuẩn file in"; };
function showPrep(o, c) {
  suaIn = c.sua || 0; if (!coTab("prep")) return;
  text("diem", cur ? String(c.dat) : "–"); const chua = cur ? 8 - c.n - c.dat : 0; text("diemChu", !cur ? "Chưa mở file" : c.n ? `Còn ${c.n} mục cần sửa` : chua ? `Còn ${chua} mục chưa biết` : "File đã chuẩn");
  const bar = $("diemBar"); clear(bar); ["ok", "warn", "none"].forEach((k) => c.ds.filter((x) => cur && c[x][0] === k).forEach(() => bar.appendChild(el(`b7 ${k}`))));
  let dau = true; const D = $("datO"); clear(D);
  c.ds.forEach((k) => {
    const K = k[0].toUpperCase() + k.slice(1), v = c[k], hienDpi = k === "dpi" && moDpi && cur, on = v[0] === "warn" || hienDpi; onoff($("pr" + K), "hide", !on);
    if (on) { onoff($("pr" + K), "dau1", dau); dau = false; $("st" + K).setAttribute("src", `icons/ck-${v[0]}.png`); text("ck" + K, v[1]); }
    if (v[0] === "warn" || !cur || hienDpi) return;
    const bam = k === "dpi" || (k === "muc" && !dangDo && /^CMYK/.test(cur.mode)), r = el(`d2${bam ? " bam" : ""}`), i = document.createElement("img"); i.className = "st"; i.setAttribute("src", `icons/ck-${v[0]}.png`); r.appendChild(i); r.appendChild(el("a", TENMUC[k])); r.appendChild(el("b", v[2]));
    if (bam) { r.setAttribute("title", k === "dpi" ? "Bấm để đổi mức dpi" : "Bấm để đo lại"); r.addEventListener("click", () => { if (busy) return; if (k === "dpi") { moDpi = true; show(load()); } else doMucNgay(true); }); }
    D.appendChild(r);
  });
  onoff($("nSua"), "hide", dau); const nr = (id, t) => { $(id).querySelector(".nr").textContent = t; }; nr("nSua", c.n ? String(c.n) : ""); nr("nDat", cur ? String(c.dat) : ""); onoff($("nDat"), "hide", !cur);
  const I = $("inks"), q = mucNow(); clear(I); ["C", "M", "Y", "K"].forEach((n, i) => {
    const r = el("ink"), t = el("t"), b = el(""), v = q ? q.tb[i] : 0; r.appendChild(el("n", n)); b.style.width = `${Math.max(0, Math.min(100, Math.round(v)))}%`; b.style.backgroundColor = ["#27a9d8", "#d8428a", "#e3c936", "#a8a8a8"][i]; t.appendChild(b); r.appendChild(t); r.appendChild(el("p", q ? `${Math.round(v)}%` : "–")); I.appendChild(r);
  });
  nr("nMuc", q && !beO("inks") ? `${hepO("inks") ? "" : "tổng "}${Math.round(q.tb.reduce((x, y) => x + y, 0))}%` : dangDo ? "đang đo..." : ""); text("mucNote", q || !cur ? "" : loiMuc || (/^CMYK/.test(cur.mode) ? "Bấm vào dòng Tổng mực để đo." : "Đổi sang CMYK rồi mới đo được lượng mực.")); onoff($("mucNote"), "hide", !!q || !cur);
}
// Do luong muc. Chi do khi nguoi dung mo muc File in hoac bam do, khong tu do luc dang ve
async function doMucNgay(ep) {
  if (busy || dangDo || rec || !cur || !/^CMYK/.test(cur.mode) || (mucNow() && !ep) || (!ep && cur.w * cur.h > 1.5e8)) return;
  const id = cur.id; dangDo = true; loiMuc = ""; show(load());
  try { const r = await PTCore.doMuc(); const h = PTCore.info(); if (r && h && h.id === id) muc = Object.assign(r, { id, hist: h.hist }); }
  catch (e) { loiMuc = errText(e); } finally { dangDo = false; }
  refresh();
}
// Cac buoc cua muc File in: sua truoc, roi luu mot ban ra file neu chon xuat
const prepArgs = (o) => ({ dpi: dpiVal(), sizeMode: o.sizeMode, cmyk: o.cmyk, merge: o.merge, gop: o.merge || null, muc: o.haMuc ? TRAN : null, boKenh: o.boKenh || null });
const prepSteps = (o) => [PTCore.makeStep("chuanFileIn", prepArgs(o))].concat(o.xuat === "khong" ? [] : [PTCore.makeStep("luuDong", Object.assign(saveArgs(o), { ext: o.xuat, mo: true }))]);
function chuanGo() {
  const o = load(), steps = prepSteps(o); if (busy) return; moDpi = false;
  const xong = o.xuat === "khong" ? one("chuanFileIn", prepArgs(o), "run") : work("run", "Đang xử lý...", async () => {
    const r = await PTCore.runSteps(steps, o.copy, (t) => say("wait", t.replace(/^Bước \d+\/\d+: /, "")));
    say(r.warn ? "warn" : "ok", [`Đã xuất ${r.file}.`, r.warn].filter(Boolean).join(" ")); mark(steps, r.docId);
    steps.forEach((s) => { if (rec) addRec(s); remember(s, r); });
  });
  return Promise.resolve(xong).then(() => setTimeout(() => doMucNgay(), 300));
}

// ---- Hinh minh hoa ----
const hepO = (id) => laHep(cua(id)), beO = (id) => /\bbe\b/.test(cua(id).app.className);
function hop(box, x, y, w, h, css) { const q = document.createElement("div"); q.className = "o2"; Object.assign(q.style, { left: `${x}px`, top: `${y}px`, width: `${w}px`, height: `${h}px` }, css); box.appendChild(q); return q; }
const ghi = (box, cls, t, x, y, w, css) => { const q = el(`q ${cls}`, t); Object.assign(q.style, { left: `${x}px`, top: `${y}px`, width: `${w}px` }, css); box.appendChild(q); return q; };
function put(box, x, y, w, h, css, src) {
  const q = document.createElement(src ? "img" : "div"); q.className = "q";
  Object.assign(q.style, { left: `${x}px`, top: `${y}px`, width: `${w}px`, height: `${h}px` }, css);
  if (src) q.setAttribute("src", src);
  box.appendChild(q);
}
const page = (box, x, y, w, h) => (pic && cur && pic.id === cur.id && pic.url ? put(box, x, y, w, h, {}, pic.url) : put(box, x, y, w, h, { backgroundColor: cur ? "#6a6a6a" : "#3a3a3a" }));

// Thuoc mm doc theo hai canh, so 0 nam o mep xen
function thuoc(box, dai, x0, pm, doc) {
  const R = 15, buoc = [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000].find((k) => k * pm >= 5) || 2000, d = buoc * pm, lon = [5, 10, 20].find((k) => k * d >= 26) || 40, c = { backgroundColor: "#8d8d8d" };
  put(box, doc ? R - 1 : R, doc ? R : R - 1, doc ? 1 : dai, doc ? dai : 1, { backgroundColor: "#3a3a3a" });
  for (let k = Math.ceil(-x0 / d); x0 + k * d < dai; k++) {
    const p = R + Math.round(x0 + k * d), big = k % lon === 0, l = big ? 14 : k % 5 === 0 ? 8 : 4; if (doc) put(box, R - 1 - l, p, l, 1, c); else put(box, p, R - 1 - l, 1, l, c);
    if (big && p + 24 < R + dai) ghi(box, "cz", String(Math.abs(k * buoc)), doc ? 0 : p + 2, doc ? p + 2 : 0, doc ? 14 : 24);
  }
}
let gocP = null, gocKey = "", veB = "";   // gocP: hinh phong to goc trai tren cua file { key, url }; veB: lan ve gan nhat, thong so khong doi thi khoi ve lai
function drawBleed(o, b) {
  const box = $("artBleed"), f = cua("artBleed"), W = beNgang(f), hep = laHep(f), big = laRong(f), H = big ? 300 : hep ? 180 : 198, u = cur && pic && pic.id === cur.id && pic.url ? pic.url : null;
  const key = JSON.stringify([W, H, b, o.mm, o.inset, o.safe, o.vien, o.mauV, o.canh, o.xen, u ? u.length + u.slice(-20) : "", gocP && gocP.key, cur && cur.id]); if (key === veB && box.firstChild) return; veB = key;
  box.style.height = `${H}px`; clear(box);
  const R = 15, gw = hep ? 0 : Math.round(W * (big ? 0.36 : 0.45)), aw = W - R - gw, ah = H - R, done = !!(b && b.done), c = b ? b.c : [1, 1, 1, 1].map(() => Number(o.mm)), dw = b ? b.w : 21, dh = b ? b.h : 29.7, mm = b ? b.mm : Number(o.mm), le = done ? b.le : 0;
  // Bleed nho thi ve day hon that cho de thay, bleed rong thi ve dung ty le
  const that = Math.min((aw - 28) / (dw * 10 + 2 * mm + 2 * le), (ah - 28) / (dh * 10 + 2 * mm + 2 * le)), band = Math.max(mm <= 1.5 ? 4 : mm <= 2 ? 5 : mm <= 3 ? 7 : 9, Math.round(mm * that)), k = c.map((v) => (v > 0 ? band : 0)), room = band + 15 + Math.round(le * that);
  const s = Math.min((aw - 2 * room) / dw, (ah - 2 * room) / dh), w = Math.max(10, Math.round(dw * s)), h = Math.max(10, Math.round(dh * s)), x = R + Math.round((aw - w) / 2), y = R + Math.round((ah - h) / 2);
  thuoc(box, W - R, x - R, s / 10, false); thuoc(box, H - R, y - R, s / 10, true);
  const [T, P, D, L] = k, vien = { backgroundColor: o.vien === "mau" && !done ? o.mauV || "#b9b2a4" : "#6a6a6a" };
  if (u && done) { const l = Math.round((le * s) / 10); put(box, x - L - l, y - T - l, w + L + P + 2 * l, h + T + D + 2 * l, {}, u); }
  else { if (u && o.vien !== "mau") put(box, x - L, y - T, w + L + P, h + T + D, {}, u); else put(box, x - L, y - T, w + L + P, h + T + D, vien); if (u) put(box, x, y, w, h, {}, u); else put(box, x, y, w, h, { backgroundColor: cur ? "#7a7a7a" : "#3a3a3a" }); }
  put(box, x, y, w, h, { border: "1px solid #ffffff" });
  const e = o.inset <= 0.3 ? 3 : o.inset <= 0.6 ? 4 : 5, sf = Number(o.safe), z = Math.max(e + 3, Math.round((sf * s) / 10));
  if (w > 4 * e && h > 4 * e) put(box, x + e, y + e, w - 2 * e, h - 2 * e, { border: "1px dashed #ffd479" });
  if (sf && w > 3 * z && h > 3 * z) put(box, x + z, y + z, w - 2 * z, h - 2 * z, { border: "1px dashed #7fd6ff" });
  const m = { backgroundColor: o.xen || !hep ? "#e2e2e2" : "#8d8d8d" }, g = band + 2, l = 8;
  if (!le) { [x, x + w - 1].forEach((a) => { put(box, a, y - g - l, 1, l, m); put(box, a, y + h + g, 1, l, m); }); [y, y + h - 1].forEach((a) => { put(box, x - g - l, a, l, 1, m); put(box, x + w + g, a, l, 1, m); }); }
  if (hep) return;
  // Soi goc: phong to goc trai tren, dung ty le mm that
  const gx = R + aw + 4, iw = gw - 18, ih = big ? 132 : 86, y0 = big ? 48 : 40, bl = Number(o.mm) > 0 && !done ? Number(o.mm) : c[3] || c[0] || mm, mt = done ? c[0] : c[0] ? Number(o.mm) : 0, ml = done ? c[3] : c[3] ? Number(o.mm) : 0, pm = Math.min(iw, ih) / (bl + Math.max(sf, Number(o.inset), 1) + 2.4);
  ghi(box, "gl", "Soi góc", gx, y0 - 20, iw); const G = hop(box, gx, y0, iw, ih, { borderRadius: "7px", backgroundColor: "#3a3a3a" }), tx = Math.round(ml * pm), ty = Math.round(mt * pm);
  const vung = cur ? { left: Math.round((le / 25.4) * cur.dpi), top: Math.round((le / 25.4) * cur.dpi) } : null; let gu = null;
  if (cur) {
    const mw = done ? iw / pm : (iw - tx) / pm, mh = done ? ih / pm : (ih - ty) / pm, ax = Math.max(2, Math.round((mw / 25.4) * cur.dpi)), ay = Math.max(2, Math.round((mh / 25.4) * cur.dpi)); vung.right = Math.min(cur.w, vung.left + ax); vung.bottom = Math.min(cur.h, vung.top + ay);
    const gk = JSON.stringify([cur.id, cur.hist, vung]); gu = gocP && gocP.key === gk ? gocP.url : null; if (!gu) layGoc(gk, vung);
    const rw = Math.round(((vung.right - vung.left) / ax) * (done ? iw : iw - tx)), rh = Math.round(((vung.bottom - vung.top) / ay) * (done ? ih : ih - ty));
    if (!done) { if (gu && o.vien !== "mau") put(G, 0, 0, iw, ih, {}, gu); else put(G, 0, 0, iw, ih, vien); }
    if (gu) put(G, done ? 0 : tx, done ? 0 : ty, rw, rh, {}, gu); else put(G, done ? 0 : tx, done ? 0 : ty, rw, rh, { backgroundColor: "#7a7a7a" });
    if (!done) { const mo2 = { backgroundColor: "rgba(242, 153, 74, 0.42)" }; if (ty) put(G, 0, 0, iw, ty, mo2); if (tx) put(G, 0, ty, tx, ih - ty, mo2); }
  }
  const goc1 = (v, kieu, mau, d) => put(G, tx + Math.round(v * pm), ty + Math.round(v * pm), iw + 20, ih + 20, { borderLeft: `${d}px ${kieu} ${mau}`, borderTop: `${d}px ${kieu} ${mau}` });
  goc1(0, "solid", "#ffffff", 2); goc1(Number(o.inset), "dashed", "#ffd479", 1); if (sf) goc1(sf, "dashed", "#7fd6ff", 1);
  [["solid", "#ffffff", "mép xén"], ["dashed", "#ffd479", `cấn vào ${num(o.inset)} mm`]].concat(sf ? [["dashed", "#7fd6ff", `an toàn ${sf} mm`]] : []).forEach(([kieu, mau, t], i) => { const q = y0 + ih + 7 + i * 17; put(box, gx, q + 6, 16, 2, { borderTop: `${kieu === "solid" ? 2 : 1}px ${kieu} ${mau}` }); ghi(box, "gn", t, gx + 22, q, iw - 20); });
}
let gocT = null;
function layGoc(key, vung) {
  if (key === gocKey) return; gocKey = key; clearTimeout(gocT);
  gocT = setTimeout(async () => { if (busy) { gocKey = ""; return; } const u = await PTCore.thumb(300, null, vung); if (key !== gocKey) return; gocP = { key, url: u }; const o = load(); let b = null; try { b = PTCore.bleedSize(Number(o.mm), o.canh); } catch (e) {} thu(() => drawBleed(o, b)); }, 120);
}

// ---- Doi kho, lam theo hop Image Size cua Photoshop ----
const UNITS = { mm: ["mm", 25.4], cm: ["cm", 2.54], in: ["inch", 1], px: ["pixel", 0], pct: ["%", 0] };
const UNITS_D = { in: ["dpi", 1, "pixel/inch"], cm: ["px/cm", 2.54, "pixel/cm"] };
const PAPER = { A6: [10.5, 14.8], A5: [14.8, 21], A4: [21, 29.7], A3: [29.7, 42], A2: [42, 59.4], A1: [59.4, 84.1], A0: [84.1, 118.9] };
const PCT = [50, 75, 150, 200];
const KHOSAN = { giay: PAPER, anh: { "10×15": [10, 15], "13×18": [13, 18], "15×21": [15, 21], "20×30": [20, 30], "30×45": [30, 45] }, decal: { "5×5": [5, 5], "5×9": [5, 9], "7×10": [7, 10], "10×10": [10, 10], "32×47": [32, 47] } };
const KHO = Object.assign({}, KHOSAN.giay, KHOSAN.anh, KHOSAN.decal), laGiay = (k) => k in PAPER;
const RS = { auto: ["Automatic", ""], details: ["Preserve Details", "phóng to"], details2: ["Preserve Details 2.0", "phóng to"], smoother: ["Bicubic Smoother", "phóng to"],
  sharper: ["Bicubic Sharper", "thu nhỏ"], bicubic: ["Bicubic", "chuyển màu mịn"], nearest: ["Nearest Neighbor", "giữ cạnh cứng"], bilinear: ["Bilinear", ""] };
// how: cach dang doi. by nhu sizePlan, null la chua doi gi. w, h: cm, hoac % khi by = "pct". dpi: null la giu nguyen.
// ngang: huong giay nguoi dung chon, null la theo file
let how = { by: null, w: 0, h: 0, dpi: null, preset: "goc", ngang: null };
const val = (id) => { const t = String($(id).value).replace(",", ".").replace(/[^\d.]/g, ""); return t ? Number(t) : NaN; };
const sizeArgs = (o) => ({ by: how.by || "dpi", w: how.w, h: how.h, dpi: how.dpi || null, rs: o.rs, m: o.m, lech: how.by === "both" && o.rs && o.lech !== "meo" ? o.lech : null });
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
function fillSize() { how = { by: null, w: 0, h: 0, dpi: null, preset: "goc", ngang: null }; writeSize(load()); }
const laNgang = () => (how.ngang === null || how.ngang === undefined ? !!cur && cur.w > cur.h : how.ngang);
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
  const gan = (o.khoGan || []).find((x) => x.k === k), q = KHO[k] || (gan && [gan.w, gan.h]);
  if (q) { const a = Math.min(...q), b = Math.max(...q), wide = laNgang(); Object.assign(how, { by: o.rs ? "both" : "fit", w: wide ? b : a, h: wide ? a : b }); }
  else Object.assign(how, { by: "pct", w: Number(k), h: Number(k) });
  writeSize(o); show(o);
}
function setLock(on) {
  save({ ratio: on ? "keep" : "free" });
  if (on && how.by === "both" && !how.preset) how.by = "w";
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
  Unit: { boxes: ["ddUw", "ddUh"], items: (o) => Object.keys(UNITS).filter((k) => o.rs || UNITS[k][1]).map((k) => [k, UNITS[k][0], ""]),
    get: unitOf, text: (o) => UNITS[unitOf(o)][0], set: (k) => { save({ unit: k }); writeSize(load()); } },
  Res: { boxes: ["ddUd"], items: () => Object.keys(UNITS_D).map((k) => [k, UNITS_D[k][2], ""]), get: (o) => o.unitD, text: (o) => UNITS_D[o.unitD][0], set: (k) => { save({ unitD: k }); writeSize(load()); } },
  Cau: { boxes: ["ddCau"], items: (o) => o.cau.map((x) => [x, short(x, 40), ""]), get: () => null, text: () => "Câu đã dùng", set: (v) => { $("prompt").value = v; show(load()); } },
  Save: { boxes: ["ddSave"], items: (o) => [["", "Cạnh file gốc", ""], ...o.places.map((x) => [x.p, short(leafOf(x.p), -20), upOf(x.p)]), ["?", "Chọn thư mục khác...", ""]], get: (o) => o.saveTo, text: (o) => (o.saveTo ? short(leafOf(o.saveTo), -20) : "Cạnh file gốc"), set: chonNoi },
  M: { boxes: ["ddM"], items: () => Object.keys(RS).map((k) => [k, RS[k][0], RS[k][1]]), get: (o) => o.m, text: (o) => (o.rs ? RS[o.m][0] : "Giữ nguyên pixel"), set: (k) => save({ m: k }) }
};
DROPS.Lay = { boxes: ["ddLay"], items: (o) => [...o.thuGan.map((x) => [x.p, short(leafOf(x.p), -20), upOf(x.p)]), ["?", "Chọn thư mục khác...", ""]], get: () => (batch && batch.thu ? batch.thu.p : null), text: () => (batch && batch.thu ? short(hepO("ddLay") ? leafOf(batch.thu.p) : batch.thu.p, -45) : "Chọn thư mục"), set: (v) => (v === "?" ? chonThu() : docThu(load().thuGan.find((x) => x.p === v))) };
DROPS.Save3 = { boxes: ["ddSave3"], items: (o) => [...(batch && batch.nguon === "thu" ? [["*", `Thư mục con: ${tenCon()}`, ""]] : []), ["", "Cạnh file gốc", ""], ...o.places.map((x) => [x.p, short(leafOf(x.p), -20), upOf(x.p)]), ["?", "Chọn thư mục khác...", ""]], get: () => noiLoat(), text: () => { const v = noiLoat(); return v === "*" ? `Thư mục ${hepO("ddSave3") ? "" : "con: "}${short(tenCon(), -90)}` : v ? short(leafOf(v), -20) : "Cạnh file gốc"; }, set: chonNoiLoat };
DROPS.Save2 = Object.assign({}, DROPS.Save, { boxes: ["ddSave2"] });
// Bang hep: day nut so (data-dd) doi thanh o bam so xuong
function taoDd() {
  Array.from(document.querySelectorAll(".seg[data-dd]")).forEach((x) => {
    const id = x.id, opts = Array.from(x.querySelectorAll(".opt")).map((q) => [q.getAttribute("data-v"), q.textContent]), d = el("dd ds"), l = el("dl hide"), i = document.createElement("img"); x.className += " coDd"; d.setAttribute("id", `dd_${id}`); l.setAttribute("id", `dl_${id}`);
    i.className = "dc"; i.setAttribute("src", "icons/down.png"); d.appendChild(el("dt")); d.appendChild(i); x.parentNode.insertBefore(d, x); x.parentNode.parentNode.insertBefore(l, x.parentNode.nextSibling);
    DROPS[`_${id}`] = { boxes: [`dd_${id}`], items: () => opts.map(([v, t]) => [v, t, ""]), get: (o) => String(o[id]), text: (o) => (opts.find(([v]) => v === String(o[id])) || ["", "Khác"])[1], set: (v) => { if (id === "mm") { mmGo = false; $("mmTu").value = ""; } save({ [id]: Number(v) }); } };
  });
}
let opened = null;
function openDrop(k) {
  if (!k && !opened) return;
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
  const p = plan(o), pc = (f) => String(Math.round(f * 100)), moved = p && !p.same, w0 = cur ? toCm(cur.w, cur.dpi) : 21, h0 = cur ? toCm(cur.h, cur.dpi) : 29.7, w1 = p ? p.cw : w0, h1 = p ? p.ch : h0, fw = w1 / w0, fh = h1 / h0;
  const phong = p ? (p.lech ? p.iw / p.w * w1 / w0 : fw) : 1;   // hinh duoc phong bao nhieu tren giay
  text("rsTo", p && cur ? mmT(w1, h1, laHep(cua("rsTo")) ? false : undefined) : "–");
  text("rsPct", !p ? "–" : p.lech || Math.abs(fw - fh) < 0.01 ? `${pc(phong)}%` : `${pc(fw)} × ${pc(fh)}%`);
  const m0 = cur ? mb(cur.w * cur.h * cur.bpp) : "", m1 = p ? mb(p.w * p.h * cur.bpp) : "", so2 = (t) => t.split(" ");
  text("rsMb", !cur ? "–" : moved && hepO("rsMb") ? m1 : moved && m1 !== m0 ? (so2(m0)[1] === so2(m1)[1] ? `${so2(m0)[0]} → ${m1}` : m1) : m0);
  text("rsPx", !cur ? "–" : px(p ? p.w : cur.w, p ? p.h : cur.h).replace(" px", ""));
  Object.keys(DROPS).forEach((n) => DROPS[n].boxes.forEach((b) => { $(b).querySelector(".dt").textContent = DROPS[n].text(o); }));
  onoff($("ddM"), "no", !o.rs); onoff($("rsOn"), "on", !!o.rs);
  const lock = locked(o); onoff($("chain"), "off", !lock); onoff($("chain"), "no", !o.rs); $("lk").setAttribute("src", `icons/${lock ? "link" : "link-off"}.png`);
  seg("huong", laNgang() ? "ngang" : "doc"); if (coTab("size")) { veKho(o); veNet(o, phong); }

  // Truoc va sau, cung ty le. Khung xanh la kho moi, khung dut la kho cu
  const box = $("artSize"), f = cua("artSize"), W = beNgang(f) - (laHep(f) ? 98 : 128), H = laRong(f) ? 300 : 170; clear(box); if (!cur) return;
  const s = Math.min((W - 52) / Math.max(w0, w1), (H - 40) / Math.max(h0, h1)), d = (v) => Math.max(6, Math.round(v * s)), aw = d(w1), ah = d(h1), x = Math.round((W - 24 - Math.max(d(w0), aw)) / 2) + 4, y = 12 + Math.max(d(h0), ah), u = pic && pic.id === cur.id ? pic.url : null;
  const q = hop(box, x, y - ah, aw, ah, { backgroundColor: p && p.lech === "trang" ? "#ffffff" : "#6a6a6a" });
  if (u) { const iw = p && p.lech ? Math.round((p.iw / p.w) * aw) : aw, ih = p && p.lech ? Math.round((p.ih / p.h) * ah) : ah; put(q, Math.round((aw - iw) / 2), Math.round((ah - ih) / 2), iw, ih, {}, u); }
  put(box, x, y - ah, aw, ah, { border: "2px solid #62c493" });
  if (moved && (Math.abs(fw - 1) > 0.01 || Math.abs(fh - 1) > 0.01)) { put(box, x, y - d(h0), d(w0), d(h0), { border: "1px dashed #ffffff" }); if (d(w0) > 40 && d(h0) > 30) ghi(box, "nho", khoFile(w0, h0)[1].length < 6 ? khoFile(w0, h0)[1] : "cũ", x + 5, y - d(h0) + 5, khoFile(w0, h0)[1].length < 6 ? 26 : 24); }
  ghi(box, "dm", num(w1 * 10), x - 10, y + 4, aw + 20); ghi(box, "dm", num(h1 * 10), x + aw + 5, y - Math.round(ah / 2) - 7, 34, { textAlign: "left" });
}
// Cac o kho san cua nhom dang chon
function veKho(o) {
  const box = $("khoO"), g = o.khoNhom, L = g === "gan" ? (o.khoGan || []).map((x) => [x.k, x.w, x.h]).concat(["goc", ...PCT].map((k) => [String(k), 0, 0])) : Object.keys(KHOSAN[g]).map((k) => [k, ...KHOSAN[g][k]]), W = beNgang(cua("khoO")) - (laHep(cua("khoO")) ? 18 : 22), cot = laHep(cua("khoO")) ? 4 : Math.min(7, g === "gan" ? 5 : Math.max(5, L.length)), be = Math.floor((W - (cot - 1) * 5) / cot), max = Math.max(...L.map((x) => Math.max(x[1], x[2])), 1), ng = laNgang(); clear(box);
  L.forEach(([k, a, b], i) => {
    const t = el(`tile${how.preset === k ? " on" : ""}${a ? "" : " tram"}`); t.setAttribute("data-k", k); if (!a) { if (k === "goc" && i) box.appendChild(el("xuong")); t.appendChild(el("t1", k === "goc" ? "Gốc" : `${k}%`)); Object.assign(t.style, { width: `${Math.floor((W - 20) / 5)}px`, marginRight: k === String(PCT[PCT.length - 1]) ? "0" : "5px" }); t.addEventListener("click", () => { if (busy) return; say(); preset(k); }); return box.appendChild(t); }
    const h = el("kh1"), p = el("pp"), z = 12 + 15 * Math.sqrt(Math.max(a, b) / max), w = Math.min(a, b) / Math.max(a, b) * z, [c, d] = ng ? [z, w] : [w, z]; Object.assign(p.style, { width: `${Math.round(c)}px`, height: `${Math.round(d)}px` });
    h.appendChild(p); t.appendChild(h); t.appendChild(el("t1", k)); Object.assign(t.style, { width: `${be}px`, marginRight: (i + 1) % cot ? "5px" : "0" }); t.addEventListener("click", () => { if (busy) return; say(); preset(k); }); box.appendChild(t);
  });
}
// Thuoc do do net: so diem anh that tren moi inch khi in ra kho moi
const netKhiIn = (phong) => (cur ? cur.dpi / phong : 0);
const tren = (v) => (v <= 150 ? (v / 150) * 0.3 : v <= 250 ? 0.3 + ((v - 150) / 100) * 0.26 : Math.min(0.985, 0.56 + ((v - 250) / 350) * 0.44));   // cho cua so dpi tren thuoc, 0..1
const veNet = (o, phong) => thuocNet("gauge", "nNet", netKhiIn(phong));
function thuocNet(id, nhom, v, cu) {   // cu: so dpi truoc khi lam, ve them mot vach nho
  const box = $(id), W = beNgang(cua(id)) - (laHep(cua(id)) ? 18 : 22), at = tren(v), a = Math.round(W * 0.3), b = Math.round(W * 0.26); clear(box);
  const r = $(nhom).querySelector(".nr"); r.textContent = cur ? `${cu && !beO(id) ? `${Math.round(cu)} → ` : ""}${Math.round(v)} dpi` : ""; onoff(r, "dam", true);
  put(box, 0, 4, a - 2, 8, { backgroundColor: "#a34e47", borderRadius: "4px 0 0 4px" }); put(box, a, 4, b - 2, 8, { backgroundColor: "#b0873e" }); put(box, a + b, 4, W - a - b, 8, { backgroundColor: "#469064", borderRadius: "0 4px 4px 0" });
  if (cur && cu) put(box, Math.round(W * tren(cu)) - 2, 2, 4, 12, { backgroundColor: "#c9c9c9", borderRadius: "2px", border: "1px solid #222222" });
  if (cur) put(box, Math.max(0, Math.round(W * at) - 3), 0, 6, 16, { backgroundColor: "#ffffff", borderRadius: "3px", border: "1px solid #222222" });
  ghi(box, "", "Mờ", 0, 18, a); ghi(box, "", beO(id) ? "Tạm" : "Tạm được", a, 18, b); ghi(box, "", "Nét", a + b, 18, 60);
}

let shot = 0, shotAt = 0;
async function takePic() {
  const n = ++shot, id = cur && cur.id; shotAt = Date.now();
  if (!id) { pic = null; return; }
  const url = await PTCore.thumb(480);
  if (n !== shot || !cur || cur.id !== id) return;
  if (url) pic = { id, url }; else if (pic && pic.id !== id) pic = null;
  const o = load(); let b = null; try { b = PTCore.bleedSize(Number(o.mm), o.canh); } catch (e) {}
  thu(() => veDauBang(), () => drawBleed(o, b), () => showSize(o), () => showAi(o), () => showEdit(o), () => showId(o));
}

function refresh() {
  let d = null;
  try { d = PTCore.info(); } catch (e) {}
  try { files = PTCore.docs(); } catch (e) { files = []; }
  const nat = PTCore.nativeActs(); if (JSON.stringify(nat) !== JSON.stringify(native)) { native = nat; drawTree(); }
  const changed = !d || !cur || ["id", "w", "h", "dpi", "mode", "layers", "hist"].some((k) => d[k] !== cur[k]);
  const resized = !d || !cur || ["id", "w", "h", "dpi"].some((k) => d[k] !== cur[k]);
  cur = d;
  text("docName", d ? d.name : "Chưa mở file");
  moi("docMeta", (x, f) => { x.textContent = d ? `${mmT(toCm(d.w, d.dpi), toCm(d.h, d.dpi), laHep(f) ? false : undefined)} · ${num(d.dpi)} dpi` : "Mở một file để bắt đầu"; });
  seg("colour", d ? d.mode.replace(/ \(.*/, "") : "");
  ["undo", "redo"].forEach((k) => moi(k, (x) => onoff(x, "dim", !d)));
  if (resized) { openDrop(null); fillSize(); }
  show(load());
  if (batch && !busy && !files.length && batch.nguon === "mo" && !batch.chay) { batch = null; fill(load()); }
  if (batch && !busy && batch.nguon === "mo") drawBatch();
  if (coTab("edit") && !busy) { xemVung(); xemLan(); }
  if (!busy && (changed || Date.now() - shotAt > 3000)) takePic();
}
let timer = null;
function refreshSoon() { clearTimeout(timer); timer = setTimeout(refresh, 150); }

const dpiVal = () => Number(String($("dpi").value).replace(",", "."));

// ---- Thanh keo: bam hoac keo tren vach. Dang keo thi chi ve lai thanh do, tha tay moi luu ----
// SLD[ten]: { get(o), set(v), live(v) }. Khong khai thi doc va luu thang vao thiet lap
const SLD = {}, sldOf = (k) => SLD[k] || {};
let keo = null;   // viec dang keo: { move(e), end() }
const soS = (x, n) => Number(x.getAttribute(n)), docS = (x, o) => { const k = x.getAttribute("data-s"), g = sldOf(k).get; return g ? g(o) : Number(o[k]) || 0; };
function veMot(x, v) {
  const a = soS(x, "data-min"), b = soS(x, "data-max"), at = (n) => ((Math.max(a, Math.min(b, n)) - a) / (b - a)) * 100, g = a < 0 ? at(0) : 0, p = at(v), u = x.getAttribute("data-u") || "";
  Object.assign(x.querySelector(".s1").style, { left: `${Math.min(g, p)}%`, width: `${Math.abs(p - g)}%` }); x.querySelector(".s2").style.left = `${p}%`; x.querySelector(".s3").textContent = `${a < 0 && v > 0 ? "+" : ""}${num(v)}${u}`;
}
const veSld = (o) => { all(".sld").forEach((x) => { if (!keo || keo.x !== x) veMot(x, docS(x, o)); }); };
function batSld(x, e) {
  if (busy) return; if (keo) thaKeo(); const r = x.querySelector(".sr").getBoundingClientRect(), k = x.getAttribute("data-s"), a = soS(x, "data-min"), b = soS(x, "data-max"), q = soS(x, "data-b"), dau = docS(x, load()); let v = dau;
  const move = (ev) => { const t = Math.max(0, Math.min(1, (ev.clientX - r.left) / Math.max(1, r.width))); v = Math.round((a + t * (b - a)) / q) * q; if (a < 0 && Math.abs(v) < (b - a) * 0.02) v = 0; veMot(x, v); if (sldOf(k).live) sldOf(k).live(v); };
  keo = { x, move, end: () => { if (v !== dau) datS(k, v); else veMot(x, v); } }; move(e);
}
const datS = (k, v) => { say(); if (sldOf(k).set) sldOf(k).set(v); else save({ [k]: v }); };
const chan = (e) => { try { e.preventDefault(); } catch (x) {} };   // khong cho he thong boi chon chu hay keo hinh ra ngoai
const thaKeo = () => { const k = keo; keo = null; if (k) k.end(); };

// ---- O so truoc va sau: keo vach de so; phong 100% va 200% thi keo hinh de xem cho khac ----
const SO = { ai: { v: 0.46, muc: 0, x: 0.5, y: 0.5 }, edit: { v: 0.46, muc: 0, x: 0.5, y: 0.5 } };   // v: cho dat vach 0..1; muc: 0 vua khung, 1 la 100%, 2 la 200%; x, y: tam dang xem
// h: { W, H, w, h: pixel that, truoc, sau, zoom: co nut phong khong }
function soSanh(box, ten, h) {
  const S = SO[ten], vua = Math.min(h.W / h.w, h.H / h.h), z = S.muc ? S.muc : vua, w = Math.max(1, Math.round(h.w * z)), hh = Math.max(1, Math.round(h.h * z)), kep = (a, b, t) => (b <= a ? Math.round((a - b) / 2) : Math.round(Math.max(a - b, Math.min(0, a / 2 - t * b))));
  box.style.height = `${h.H}px`; clear(box); const a = h.truoc ? hinhO(box, h.truoc) : null, B = h.sau ? hop(box, 0, 0, h.W, h.H, {}) : null, b = B ? hinhO(B, h.sau) : null, line = B ? hop(box, 0, 0, 2, h.H, { backgroundColor: "#ffffff" }) : null, nut = B ? hinhO(box, "icons/so.png") : null;
  const dat = () => {
    const x = kep(h.W, w, S.x), y = kep(h.H, hh, S.y), v = Math.round(S.v * h.W), o = (q, l) => q && Object.assign(q.style, { left: `${l}px`, top: `${y}px`, width: `${w}px`, height: `${hh}px` }); o(a, x);
    if (B) { Object.assign(B.style, { left: `${v}px`, width: `${h.W - v}px` }); o(b, x - v); line.style.left = `${v - 1}px`; Object.assign(nut.style, { left: `${v - 15}px`, top: `${Math.round(h.H / 2) - 15}px`, width: "30px", height: "30px" }); }
  };
  dat(); if (B) { ghi(box, "the1", "Trước", 9, h.H - 32, 50); ghi(box, `the1 s k-${ten}`, "Sau", h.W - 49, h.H - 32, 40); }
  S.dat = dat; S.o = h; S.tran = [Math.max(0, w - h.W), Math.max(0, hh - h.H), w, hh]; if (h.zoom) nutPhong(box, ten, h);
}
const hinhO = (box, src) => { const q = document.createElement("img"); q.className = "q"; q.setAttribute("src", src); box.appendChild(q); return q; };
function nutPhong(box, ten, h) {
  const r = el("q zm"), S = SO[ten]; Object.assign(r.style, { right: "8px", top: "8px" });
  ["Vừa", "100%", "200%"].forEach((t, i) => { const b = el(`zo${S.muc === i ? " on" : ""}`); b.appendChild(el("", t)); b.addEventListener("mousedown", (e) => e.stopPropagation()); b.addEventListener("click", (e) => { e.stopPropagation(); if (h.bamZoom && h.bamZoom(i)) return; S.muc = i; show(load()); }); r.appendChild(b); });
  box.appendChild(r);
}
// Bam vao o so: gan vach (hoac hinh dang vua khung) thi keo vach, khong thi keo hinh
function batSo(ten, box, e) {
  const S = SO[ten], h = S.o; if (!h || !h.sau && !S.muc) return false; const r = box.getBoundingClientRect(), X = (ev) => ev.clientX - r.left, x0 = X(e), y0 = e.clientY, tam = [S.x, S.y];
  if (h.sau && (!S.muc || Math.abs(x0 - S.v * h.W) < 18)) { const move = (ev) => { S.v = Math.max(0.03, Math.min(0.97, X(ev) / h.W)); S.dat(); }; keo = { move, end() {} }; move(e); return true; }
  keo = { move: (ev) => { const [, , w, hh] = S.tran, giu = (a, b, t) => (b <= a ? 0.5 : Math.max(a / 2 / b, Math.min(1 - a / 2 / b, t))); S.x = giu(h.W, w, tam[0] - (X(ev) - x0) / w); S.y = giu(h.H, hh, tam[1] - (ev.clientY - y0) / hh); S.dat(); }, end() {} }; return true;
}
const caoO = (f, w, h, nho) => { const W = beNgang(f); return Math.round(Math.max(laHep(f) ? 118 : 150, Math.min(laRong(f) ? 320 : nho || 236, (W * h) / w))); };   // o hinh cao vua theo anh
let khoaO = {};   // lan ve gan nhat cua tung o, thong so khong doi thi khong ve lai (dang keo ma ve lai la dut tay)
const doiO = (ten, box, x) => { const k = JSON.stringify(x); if (khoaO[ten] === k && box.firstChild) return false; khoaO[ten] = k; return true; };
const urlK = (u) => (u ? `${u.length}${u.slice(-16)}` : "");
const hinhCur = () => (pic && cur && pic.id === cur.id ? pic.url : null);

// ---- Lam net ----
const netArgs = (o) => ({ scale: o.scale, model: o.model, loai: o.loai === "ve" ? "ve" : null, hat: o.hat || null, gat: o.gat || null });
let oThu = null, thuKq = null;   // oThu: tam cua o xem thu { id, x, y } 0..1; thuKq: ket qua { id, key, box, truoc, sau, w, h }
const tamThu = () => (oThu && cur && oThu.id === cur.id ? oThu : { x: 0.5, y: 0.5 });
function oCat(o) {   // vung anh goc se lam thu: vua mot khung hinh sau khi phong
  const ai = PTCore.netKeo(cur.dpi, o.scale).ai, w = Math.min(cur.w, Math.round(640 / ai)), h = Math.min(cur.h, Math.round(400 / ai)), t = tamThu(), kep = (p, n, all) => Math.max(0, Math.min(all - n, Math.round(p * all - n / 2))); return { x: kep(t.x, w, cur.w), y: kep(t.y, h, cur.h), w, h };
}
const khoaThu = (o) => JSON.stringify([netArgs(o), oCat(o)]), kqNow = () => (thuKq && cur && thuKq.id === cur.id ? thuKq : null);
const giayNet = (o) => { const v = timed()[`net-${o.loai}-${o.model}`]; return v && cur ? Math.max(1, (v * cur.w * cur.h) / 1e6) : 0; };
function showAi(o) {
  const K = cur ? PTCore.netKeo(cur.dpi, o.scale) : null, f = cua("artAi"), f1 = K ? (K.du ? 1 : K.dpi / cur.dpi) : 1, gon = (n) => String(Math.round(n)), t = giayNet(o);
  text("aiPx", !cur ? "–" : hepO("aiPx") ? `${gon(cur.w * f1)} px` : `${gon(cur.w)} → ${gon(cur.w * f1)}`); onoff($("aiMb").parentNode, "hide", beO("aiMb")); $("scale").querySelector('[data-v="300"]').firstChild.textContent = hepO("scale") ? "300 dpi" : "Đủ 300 dpi"; text("aiTg", !cur || !t ? "–" : `~${span(t)}`);
  if (cur) { const [a, b] = [cur.w * cur.h * cur.bpp, cur.w * cur.h * f1 * f1 * cur.bpp].map(mb), [x, u] = a.split(" "), v = b.split(" "); text("aiMb", hepO("aiMb") ? b : u === v[1] ? `${x} → ${b}` : `${a} → ${b}`); } else text("aiMb", "–");
  if (!coTab("ai")) return; thuocNet("gaugeAi", "nNetAi", K ? cur.dpi * f1 : 0, K && f1 > 1 ? cur.dpi : 0);
  const box = $("artAi"), S = SO.ai, kq = kqNow(), cu = kq && kq.key !== khoaThu(o), W = beNgang(f), xem = kq && S.muc > 0;
  text("aiSay", !cur ? "" : xem ? (hepO("aiSay") ? "Kéo vạch để so" : "Một ô làm thử, kéo vạch để so") : hepO("aiSay") ? "Bấm hình để chọn ô" : "Bấm vào hình để chọn ô xem thử"); if (!busy) text("aiThu", !cur ? "" : xem && !cu ? "Đổi ô khác" : cu && xem ? "Xem thử lại" : hepO("aiThu") ? "Xem thử" : "Xem thử ô này");
  if (!cur) { khoaO.ai = ""; box.style.height = "150px"; clear(box); return; }
  const H = xem ? Math.round(W * 0.625) : caoO(f, cur.w, cur.h), b = oCat(o), u = hinhCur(); if (!doiO("ai", box, [W, H, xem ? [S.muc, kq.key] : [b, urlK(u)], cur.id])) return;
  const zoom = { zoom: true, bamZoom: (i) => { if (i && !kqNow()) { xemThu(i); return true; } } };
  if (xem) return soSanh(box, "ai", Object.assign({ W, H, w: kq.w, h: kq.h, truoc: kq.truoc, sau: kq.sau }, zoom));
  const giu = S.muc; S.muc = 0; soSanh(box, "ai", Object.assign({ W, H, w: cur.w, h: cur.h, truoc: u, sau: null }, zoom)); S.muc = giu && kq ? giu : 0;
  const z = Math.min(W / cur.w, H / cur.h), x = Math.round((W - cur.w * z) / 2), y = Math.round((H - cur.h * z) / 2), w = Math.max(14, Math.round(b.w * z)), h = Math.max(10, Math.round(b.h * z)); if (b.w >= cur.w && b.h >= cur.h) return;
  put(box, x + Math.round((b.x + b.w / 2) * z - w / 2) - 1, y + Math.round((b.y + b.h / 2) * z - h / 2) - 1, w + 2, h + 2, { border: "2px solid #ab9af5", borderRadius: "3px" });
}
function bamO(box, e) {   // bam vao anh de doi o xem thu
  if (busy || !cur) return; const r = box.getBoundingClientRect(), h = SO.ai.o; if (!h) return; const z = Math.min(h.W / cur.w, h.H / cur.h), kep = (v) => Math.max(0, Math.min(1, v));
  oThu = { id: cur.id, x: kep((e.clientX - r.left - (h.W - cur.w * z) / 2) / (cur.w * z)), y: kep((e.clientY - r.top - (h.H - cur.h * z) / 2) / (cur.h * z)) }; say(); show(load());
}
function xemThu(muc) {
  if (busy || !cur) return; const o = load(), box = oCat(o), key = khoaThu(o), id = cur.id;
  return work("ai", "Hủy", async () => { const r = await PTCore.thuNet(netArgs(o), box, (t) => say("wait", t)); thuKq = Object.assign(r, { id, key, box }); Object.assign(SO.ai, { muc: muc || SO.ai.muc || 1, x: 0.5, y: 0.5 }); say("ok", "Đây là một ô làm thử, file chưa đổi gì."); });
}
function bamThu() { const kq = kqNow(), S = SO.ai; if (busy) return; if (kq && S.muc && kq.key === khoaThu(load())) { S.muc = 0; return show(load()); } xemThu(); }

// ---- Sua anh bang AI ----
let vung = null, ai = { st: "" }, aiId = { st: "" };   // vung: khung vung chon { id, x, y, w, h }; ai, aiId: trang thai model sua anh va model tach nguoi, "" la chua hoi
let epCa = false, vungCu = null;   // epCa: dang co vung chon ma van sua ca anh; vungCu: { k, v } vung do nut chon nhanh tao ra
const canModel = (o) => (o.edit === "net" ? o.netKind === "them" : true);
const kindOf = (o) => (o.edit === "net" && o.netKind === "them" ? "them" : o.edit);
const timed = () => read("prepresstools.giay", {});   // so giay lan chay truoc cua tung kieu, de bao truoc cho nguoi dung
const span = (n) => (n >= 90 ? `${Math.round(n / 60)} phút` : `${Math.round(n)} giây`);
const nhoGiay = (k, v) => { try { localStorage.setItem("prepresstools.giay", JSON.stringify(Object.assign(timed(), { [k]: v }))); } catch (e) {} };
const vungNow = () => (vung && cur && vung.id === cur.id ? vung : null);
async function xemVung() {
  const d = files.find((x) => x.active); let v = null;
  if (d) { try { const doc = Array.from(psd.app.documents).find((x) => x.id === d.id); v = doc && (await PTCore.vungChon(doc)); } catch (e) {} if (v) v.id = d.id; }
  if (JSON.stringify(v) !== JSON.stringify(vung)) { vung = v; epCa = false; if (coTab("edit")) show(load()); }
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

// Cac ban AI vua lam tren tung file, moi kieu sua giu mot bo: { docId, lop: [id layer], sau: [hinh], truoc, box, on, args }
const lanSua = new Map(), khoaLan = (o) => (cur ? `${cur.id}|${o.edit}` : "");
const lanNow = (o) => { const l = lanSua.get(khoaLan(o)); return l && !l.mat ? l : null; };
function xemLan() {   // layer bi xoa hay undo thi bo hinh so sanh; nguoi dung tat bat layer thi doi theo
  let doi = false; lanSua.forEach((l) => { const x = PTCore.xemBan(l.docId, l.lop), mat = !x, on = x ? x.on : -1, con = x ? x.con.join() : ""; if (mat !== !!l.mat || on !== l.on || con !== l.con) { Object.assign(l, { mat, on, con }); doi = true; } });
  if (doi && coTab("edit")) show(load());
}
function ghiLan(o, r, args, them) {
  const k = `${r.docId}|${o.edit}`, cu = lanSua.get(k); if (!r.xem) return;
  if (them && cu && !cu.mat) { cu.lop.push(...r.xem.lop); cu.sau.push(...r.xem.sau); cu.on = cu.lop.length - r.xem.lop.length; cu.con = ""; } else { lanSua.delete(k); lanSua.set(k, { docId: r.docId, lop: r.xem.lop, sau: r.xem.sau, truoc: r.xem.truoc, box: r.xem.box, on: 0, args }); SO.edit = Object.assign(SO.edit, { muc: 0, x: 0.5, y: 0.5 }); }
  if (lanSua.size > 6) lanSua.delete(lanSua.keys().next().value);
}
function chonBan(l, k) { if (busy || l.on === k) return; return work(null, "", async () => { await PTCore.hienBan(l.docId, l.lop, k); l.on = k; }); }
const mauGo = () => load().tone === "go", toneText = () => (mauGo() ? chu("tone").trim() : "");
const VIEC = { am: "ấm", lanh: "lạnh", tuoi: "tươi", diu: "dịu", monan: "món ăn", da: "da người" };
function tenNut(o, s) {
  const n = o.edit === "net" ? (o.netKind === "them" ? o.neN : 1) : o.edN, ban = n > 1 ? ` ${n} bản` : "", hep = hepO("edRun"); if (o.edit === "mau") return s && !hep ? "Chỉnh màu vùng chọn" : VIEC[o.tone] ? `Chỉnh màu ${VIEC[o.tone]}` : "Chỉnh màu";
  const t = { ve: "Vẽ lại", net: "Làm nét", phuc: "Phục chế" }[o.edit]; return `${t}${n > 1 && hep ? "" : s ? " vùng chọn" : o.edit === "phuc" ? (n > 1 ? "" : " ảnh") : n > 1 ? "" : " cả ảnh"}${s && n > 1 && !hep ? "," : ""}${ban}`;
}
function showEdit(o) {
  if (!coTab("edit")) return;
  const get = canModel(o) && ai.st !== "co", hide = (id, on) => onoff($(id), "hide", on), s0 = vungNow(), s = epCa && o.edit !== "net" ? null : s0, k = kindOf(o), nr = (id, t) => { $(id).querySelector(".nr").textContent = t; };
  hide("edGet", !get); hide("edVe", get || o.edit !== "ve"); hide("edMau", get || o.edit !== "mau"); hide("edTay", o.edit !== "mau"); hide("edNet", o.edit !== "net"); hide("edRun", get); hide("edAct", get); hide("edNote", get); hide("edMany", o.edit !== "mau");
  hide("edPhuc", get || o.edit !== "phuc"); hide("edChay", get || !["ve", "phuc"].includes(o.edit)); text("edNeed", need1(ai, "5 GB, miễn phí. Tải xong dùng không cần mạng, ảnh không gửi đi đâu.")); btnText("edDown", get1(ai));
  all("#tones .tile").forEach((x) => onoff(x, "on", x.getAttribute("data-t") === o.tone)); hide("toneO", o.tone !== "go"); all("#giu .chip").forEach((x) => onoff(x, "on", String(o.giu)[Number(x.getAttribute("data-i"))] === "1"));
  all("#chVe .chip").forEach((x) => onoff(x, "on", chu("prompt").startsWith(x.getAttribute("data-t")))); hide("ddCau", !o.cau.length || hepO("ddCau")); hide("neNO", o.netKind !== "them");
  const vk = !s0 ? "het" : vungCu && vungCu.v === JSON.stringify(s0) ? vungCu.k : ""; all("#vungK .tile").forEach((x) => onoff(x, "on", x.getAttribute("data-k") === vk)); seg("vungS", s ? "chon" : "ca");
  const size = (w, h) => mmT(toCm(w, cur.dpi), toCm(h, cur.dpi)), t = timed()[k] * (["ve", "phuc"].includes(k) ? o.edN : k === "them" ? o.neN : 1);
  text("edSel", !cur ? "Chưa mở file" : s ? `Vùng chọn ${size(s.w, s.h)}` : `Cả ảnh ${size(cur.w, cur.h)}`); text("edBo", s0 ? "Bỏ chọn" : "");
  const viec = ["pcScratch", "pcSharp", "pcColor", "pcTorn"].filter((x) => o[x]).length; nr("nPhuc", `${viec} việc`); nr("nChay", `${hepO("nChay") ? "" : `${o.edN} bản`}${t ? `${hepO("nChay") ? "" : ", "}~${span(t)}` : ""}`); nr("nTay", hepO("nTay") ? "" : "thả tay là thấy");
  if (!busy) btnText("edRun", tenNut(o, s));
  text("edNote", o.edit === "phuc" ? "AI vẽ lại nên mặt có thể lệch chút, hãy so với ảnh gốc trước khi giao khách." : o.edit === "mau" ? "Chỉ đổi màu, chữ và chi tiết không bị vẽ lại. Kết quả là layer riêng, tắt bật được." : "Kết quả nằm ở layer riêng, ảnh gốc giữ nguyên.");
  veSua(o, s); veBan(o);
}
// Hinh: da co ket qua thi so truoc va sau, chua co thi anh thu nho, lam toi phan ngoai vung chon
function veSua(o, s) {
  const box = $("edView"), f = cua("edView"), l = lanNow(o), W = beNgang(f), u = hinhCur(); if (!cur) { khoaO.edit = ""; box.style.height = "150px"; clear(box); return; }
  if (l && l.truoc) {
    const H = caoO(f, l.box.w, l.box.h), sau = l.on >= 0 ? l.sau[l.on] : null; if (!doiO("edit", box, [W, H, l.on, l.docId, urlK(l.truoc), urlK(sau), SO.edit.muc])) return;
    return soSanh(box, "edit", { W, H, w: l.box.w, h: l.box.h, truoc: l.truoc, sau, zoom: true });
  }
  const H = caoO(f, cur.w, cur.h, 224); if (!doiO("edit", box, [W, H, cur.id, cur.w, cur.h, urlK(u), s])) return; SO.edit.o = null; box.style.height = `${H}px`; clear(box);
  const z = Math.min(W / cur.w, H / cur.h), w = Math.round(cur.w * z), h = Math.round(cur.h * z), x = Math.round((W - w) / 2), y = Math.round((H - h) / 2); page(box, x, y, w, h); if (!s) return;
  const L = Math.round(s.x * z), T = Math.round(s.y * z), A = Math.max(3, Math.round(s.w * z)), B = Math.max(3, Math.round(s.h * z)), dim = { backgroundColor: "rgba(20, 20, 20, 0.55)" };
  [[0, 0, w, T], [0, T + B, w, h - T - B], [0, T, L, B], [L + A, T, w - L - A, B]].forEach(([l2, t2, c, d]) => { if (c > 0 && d > 0) put(box, x + l2, y + t2, c, d, dim); });
  put(box, x + L, y + T, A, B, { border: "1px dashed #ffffff" });
}
// Day cac ban: Goc, Ban 1, Ban 2... bam vao la doi layer dang hien
function veBan(o) {
  const box = $("edBan"), l = lanNow(o), co = l && l.truoc && ["ve", "phuc", "them"].includes(kindOf(o)) && l.sau.some(Boolean); onoff(box, "hide", !co); if (!co) { khoaO.ban = ""; return; }
  const W = beNgang(cua("edBan")), them = l.lop.length < 6, n = l.lop.length + 1 + (them ? 1 : 0), cot = Math.min(n, 4), w = Math.floor((W - 7 * (cot - 1)) / cot), h = Math.min(56, Math.round(w * 0.56)); if (!doiO("ban", box, [W, l.on, l.con, l.lop, l.docId])) return; clear(box);
  const o1 = (i, ten, src, fn, on) => {
    const c = el(`ban${on ? " on" : ""}`), a = el("ba1"); Object.assign(c.style, { width: `${w}px`, marginRight: (i + 1) % cot ? "7px" : "0" }); a.style.height = `${h}px`;
    if (src) { const z = Math.max((w - 2) / l.box.w, (h - 2) / l.box.h), iw = Math.ceil(l.box.w * z), ih = Math.ceil(l.box.h * z); put(a, Math.round((w - 2 - iw) / 2), Math.round((h - 2 - ih) * (ih > iw ? 0.22 : 0.5)), iw, ih, {}, src); } else if (src === null) { onoff(a, "them", true); a.appendChild(el("dau", "+")); }
    c.appendChild(a); c.appendChild(el("ba2", ten)); c.addEventListener("click", fn); box.appendChild(c);
  };
  o1(0, "Gốc", l.truoc, () => chonBan(l, -1), l.on < 0); const con = String(l.con || "").split(",");
  l.lop.forEach((id, i) => o1(i + 1, con[i] === "false" ? "Đã xóa" : `Bản ${i + 1}`, l.sau[i] || "", () => { if (con[i] !== "false") chonBan(l, i); }, l.on === i)); if (them) o1(l.lop.length + 1, "Thêm bản", null, () => { if (!busy) runEdit(l); }, false);
}
// Icon co hai mau trong tab, o chon va nut goi y
function veIc() { all(".oi").forEach((x) => { const on = / on( |$)/.test(` ${x.parentNode.className || ""}`), u = `icons/${x.getAttribute("data-ic")}${on ? "-on" : ""}.png`; if (x.getAttribute("src") !== u) x.setAttribute("src", u); }); }
function suaArgs(o) {
  const kind = kindOf(o), ve = kind === "ve", net = kind === "net" || kind === "them", phuc = kind === "phuc", mau = kind === "mau";
  return { kind, prompt: ve ? chu("prompt") : mau ? toneText() : null, tone: mau && !mauGo() ? o.tone : null, str: mau ? o.edS : null, n: ve || phuc ? o.edN : kind === "them" ? o.neN : null, giu: ve && o.giu.includes("1") ? o.giu : null, ca: epCa && !net ? true : null, mep: net ? o.mep : null, mo: net && o.netS < 100 ? o.netS : null,
    fixOld: phuc ? o.pcScratch : null, fixSharp: phuc ? o.pcSharp : null, fixColor: phuc ? o.pcColor : null, fixTorn: phuc ? o.pcTorn : null };
}
function runEdit(them) {
  if (busy) { PTCore.dung(); return; }
  if (them && them.args) return one("suaAnh", Object.assign({}, them.args, { n: 1, them: true }), "edRun");
  return one("suaAnh", suaArgs(load()), "edRun");
}
async function chonNhanh(k) {
  if (busy || !cur) return; await work("edRun", k === "mat" ? "Hủy" : "Đang chọn...", async () => { await PTCore.chonVung(k, (t) => say("wait", t)); });
  await xemVung(); const v = vungNow(); vungCu = k !== "het" && v ? { k, v: JSON.stringify(v) } : null; if (k !== "het" && !v && said === null) say("warn", "Photoshop không thấy chủ thể nào để chọn."); show(load());
}
// Tinh chinh tay: moi file nho so rieng, doc tu ten layer chinh mau
let tay = {}; const tayKey = () => (cur ? `${cur.id}|${cur.hist}` : "");
["sang", "tuong", "dam", "am"].forEach((k) => {
  SLD[k] = { get: () => { const h = tayKey(); if (tay.h !== h) { let v = PTCore.TAY0; try { v = PTCore.tayNow(); } catch (e) {} tay = { h, v: Object.assign({}, v) }; } return tay.v[k] || 0; }, set: (v) => { if (busy || !cur) return; const m = Object.assign({}, tay.v, { [k]: v }); tay = { h: tayKey(), v: m }; return one("chinhTay", m, null); } };
});
async function taiMay(goi) {
  const m = goi === "the" ? aiId : ai; if (busy || m.st === "kiem") return;
  if (m.st === "tai") { try { await PTCore.dungTai(goi); } catch (e) {} return; }
  await work(goi === "the" ? "idDown" : "edDown", "Đang mở phần tải...", async () => { await PTCore.taiModel(goi); });
  xemModel();
}

// ---- Anh the ----
let the = null;   // lan lam gan nhat: { srcId, docId, box: khung cat trong anh goc, w, h, size, pic: hinh anh goc, url: hinh anh the }
const cardNow = () => { try { return cur ? PTCore.theCua(psd.app.activeDocument) : null; } catch (e) { return null; } };   // anh the dang mo, hoac anh the da xep ra to in dang mo
const idArgs = (o) => ({ size: o.idSize, bg: o.idBg, sheet: o.idSheet, dau: o.idDau || null, len: o.idLen || null, sang: o.idSang || null, cat: o.idSheet !== "0" ? !!o.idCat : null, vt: o.idSheet !== "0" && o.idVien ? true : null });
const dauSan = (o) => Math.round(PTCore.THE[o.idSize][2] * 100);
let theLive = null;   // so dang keo, de vach dinh dau va cam chay theo tay
const theSo = (o) => Object.assign({ dau: o.idDau || dauSan(o), len: o.idLen || 0, sang: o.idSang || 0 }, theLive || {});
// Dang mo anh the thi keo thanh la sua luon tren layer, khong thi chi nho so
const keoThe = (k) => ({ get: (o) => (k === "idDau" ? o.idDau || dauSan(o) : o[k] || 0), live: (v) => { theLive = { [{ idDau: "dau", idLen: "len", idSang: "sang" }[k]]: v }; showId(load()); }, set: (v) => {
  theLive = null; save({ [k]: v }); const c = cardNow(), o = load(); if (!c || !cur || c.id !== cur.id || PTCore.laThe(c) !== o.idSize) return;
  return work(null, "", async () => { await PTCore.chinhThe({ dau: o.idDau, len: o.idLen, sang: o.idSang }); say("ok", "Đã chỉnh trên ảnh thẻ."); if (the && the.docId === c.id) try { the.url = await PTCore.thumb(480, c.id); } catch (e) {} }); } });
["idDau", "idLen", "idSang"].forEach((k) => { SLD[k] = keoThe(k); });
function showId(o) {
  if (!coTab("id")) return;
  const get = aiId.st !== "co", k = PTCore.THE[o.idSize], to = PTCore.TO[o.idSheet], L = to && PTCore.xepTo(o.idSize, o.idSheet, o.idVien), kho = PTCore.khoTen(o.idSize), card = cardNow(), now = card ? PTCore.laThe(card) : null, own = card && the && the.docId === card.id;
  onoff($("idGet"), "hide", !get); onoff($("idDo"), "hide", get); text("idNeed", need1(aiId, "0,5 GB, miễn phí. Tải xong dùng không cần mạng, ảnh không gửi đi đâu.")); btnText("idDown", get1(aiId));
  let hit = false; all("#idBg .swt").forEach((x) => { const v = x.getAttribute("data-v"), on = v ? v === o.idBg : !hit; if (on) hit = true; onoff(x, "on", on); if (!v) { const h = $("idHex"); h.style.backgroundColor = on ? o.idBg : "transparent"; h.textContent = on ? "" : "+"; } });
  if (!busy) btnText("idRun", L ? `${beO("idRun") ? "Tờ" : "Làm tờ"} ${to[2]}, ${L.n} tấm` : `Làm ảnh thẻ ${kho}`); onoff($("idCk"), "hide", !L); $("nTo").querySelector(".nr").textContent = L ? (hepO("nTo") ? `${L.n} tấm` : `${to[2].replace("×", " × ")}, ${L.n} tấm`) : "";
  text("idNote", L ? `Tờ in 300 dpi.${now === o.idSize ? " Xếp từ ảnh thẻ đang mở." : ""}` : "Người và nền nằm ở hai layer, đổi màu nền lúc nào cũng được.");
  const mine = the && (own || (cur && the.srcId === cur.id)) && the.size === o.idSize ? the : null, X = $("idXet"), x = mine && mine.xet, f = cua("idView"), hep = laHep(f), W = beNgang(f), M = hep ? 7 : 10, H = Math.max(hep ? 120 : 160, Math.min(hep ? 150 : laRong(f) ? 270 : 196, Math.round((W * 0.46 * k[1]) / k[0]) + 2 * M)), box = $("idView"); clear(X);
  [["Mắt ngang", "Mắt nghiêng", x && Math.abs(x.nghieng) <= 2.5], ["Đầu thẳng", hep ? "Mặt quay" : "Mặt quay ngang", x && Math.abs(x.quay) <= 14], ["Mặt đủ to", hep ? "Mặt nhỏ" : "Mặt hơi nhỏ", x && !x.nho]].forEach(([a, b, ok], i) => { const c = !x || (!x.mat && i < 2), r = el("x1"), m = document.createElement("img"); m.className = "st"; m.setAttribute("src", `icons/ck-${c ? "none" : ok ? "ok" : "warn"}.png`); r.appendChild(m); r.appendChild(el(c ? "mo" : "", c || ok ? a : b)); X.appendChild(r); });
  // Trai: anh the (chua lam thi hinh nguoi mau) voi vach dinh dau, cam va truc giua. Phai: to in, hoac anh goc va khung cat
  const url = now === o.idSize && card.id === cur.id && hinhCur() ? pic.url : mine ? mine.url : null, S = theSo(o), src = mine ? { w: mine.w, h: mine.h, url: mine.pic } : cur ? { w: cur.w, h: cur.h, url: hinhCur() } : null;
  if (!doiO("id", box, [W, H, o.idSize, o.idBg, o.idSheet, o.idCat, o.idVien, S, urlK(url), src && urlK(src.url), mine && mine.box, cur && cur.id])) return; box.style.height = `${H}px`; clear(box); if (!cur) return;
  const [d, t] = PTCore.canDau(o.idSize, S.dau, S.len), sang = { backgroundColor: o.idBg === "#ffffff" || o.idBg === "#d9dcdf" ? "#aeb4ba" : "#e9edf1" };
  const face = (b, px0, py0, w, h, chinh) => { if (url) return put(b, px0, py0, w, h, {}, url); const g = hop(b, px0, py0, w, h, { backgroundColor: o.idBg }); if (w < 7) return; const hd = d * h, hw = hd * 0.72, y = t * h, sw = hw * 2.3; put(g, Math.round((w - sw) / 2), Math.round(y + hd * 1.06), Math.round(sw), Math.round(h), Object.assign({ borderRadius: `${Math.round(sw * 0.3)}px` }, sang)); put(g, Math.round((w - hw * 0.4) / 2), Math.round(y + hd * 0.8), Math.round(hw * 0.4), Math.round(hd * 0.4), sang); put(g, Math.round((w - hw) / 2), Math.round(y), Math.round(hw), Math.round(hd), Object.assign({ borderRadius: `${Math.round(hw / 2)}px`, border: `${chinh ? 2 : 1}px solid ${o.idBg}` }, sang)); };
  const ch = H - 2 * M, z = Math.min(ch / k[1], (W * 0.46) / k[0]), cw = Math.round(k[0] * z), cc = Math.round(k[1] * z), cx = M, cy = Math.round((H - cc) / 2); face(box, cx, cy, cw, cc, true);
  const vach = { backgroundColor: "#d3ea5c" }; put(box, cx + Math.round(cw / 2), cy, 1, cc, { backgroundColor: "rgba(211, 234, 92, 0.55)" });
  [[t, "đỉnh đầu"], [t + d, "cằm"]].forEach(([v, ten], i) => { const y = cy + Math.round(v * cc); put(box, cx, y, cw, 1, vach); if (!hep || !i) ghi(box, "vt1", hep ? "đầu" : ten, cx + cw - (hep ? 26 : i ? 31 : 53), i ? y - 7 : Math.max(cy, y - 7), hep ? 25 : i ? 30 : 52); });
  const rx = cx + cw + (hep ? 8 : 16), rw = W - rx - M, chu2 = hep ? 28 : 40, rh = H - 2 * M - chu2 - 6;
  if (L) {
    const q = Math.min(rw / L.W, rh / L.H), pw = Math.round(L.W * q), ph = Math.round(L.H * q), x0 = rx, y0 = M + Math.round((rh - ph) / 2) + 2, le = o.idVien ? 0.15 : 0, tw = (k[0] + 2 * le) * q, th = (k[1] + 2 * le) * q, g = 0.2 * q, a = (pw - L.c * tw - (L.c - 1) * g) / 2, b = (ph - L.r * th - (L.r - 1) * g) / 2, to2 = hop(box, x0, y0, pw, ph, { backgroundColor: "#ffffff", borderRadius: "2px" });
    for (let i = 0; i < L.n; i++) { const u = a + (i % L.c) * (tw + g), v = b + Math.floor(i / L.c) * (th + g); if (o.idVien && o.idCat) put(to2, Math.round(u), Math.round(v), Math.max(1, Math.round(tw)), Math.max(1, Math.round(th)), { border: "1px solid #c4c4c4" }); face(to2, Math.round(u + le * q), Math.round(v + le * q), Math.max(1, Math.round(k[0] * q)), Math.max(1, Math.round(k[1] * q))); }
    ghi(box, "tk", hep ? `Tờ ${to[2]}` : `Tờ ${to[2].replace("×", " × ")}${o.idSheet === "a4" ? "" : " cm"}`, x0, y0 + ph + 7, rw); ghi(box, "tk2", `${L.n} tấm ${kho}`, x0, y0 + ph + (hep ? 20 : 23), rw); return;
  }
  const q = Math.min(rw / src.w, rh / src.h), sw = Math.round(src.w * q), sh = Math.round(src.h * q), y0 = M + Math.round((rh - sh) / 2); put(box, rx, y0, sw, sh, src.url ? {} : { backgroundColor: "#6a6a6a" }, src.url || undefined);
  if (mine) { const [bx, by, bw, bh] = mine.box.map((v) => v * q), l = Math.max(0, bx), tt = Math.max(0, by); put(box, rx + Math.round(l), y0 + Math.round(tt), Math.round(Math.min(sw, bx + bw) - l), Math.round(Math.min(sh, by + bh) - tt), { border: "1px dashed #ffffff" }); }
  ghi(box, "tk", "Ảnh gốc", rx, y0 + sh + 6, rw); ghi(box, "tk2", `1 tấm ${kho}`, rx, y0 + sh + (hep ? 19 : 22), rw);
}
function mauNen(hex) {
  save({ idBg: hex }); const c = cardNow(); if (!c || c.id !== cur.id) return;
  return work(null, "", async () => { await PTCore.doiNen(hex); say("ok", "Đã đổi màu nền."); if (the && the.docId === c.id) try { the.url = await PTCore.thumb(480, c.id); } catch (e) {} });      // dang mo anh the: doi luon, khong chay lai AI
}

// ---- Dong trang thai o cuoi bang ----
let said = null;   // { icon, text } ket qua vua chay, giu lai toi khi doi cong cu hoac doi lua chon
let chi = null;   // chi ghi vao mot khung; null la moi khung
// "Bước 3/6: Đang lấp viền 50%" la xong 2,5 tren 6 buoc
function phan(t) { const b = /Bước (\d+)\/(\d+)/.exec(t), m = /(\d{1,3})\s*%/.exec(t), p = m ? Math.min(100, Number(m[1])) / 100 : 0; return b ? (Number(b[1]) - 1 + p) / Number(b[2]) : m ? p : null; }
function state(icon, t, p) {
  if (p === undefined) p = phan(t);
  (chi ? [chi] : KH).forEach((f) => { f.q("dot").className = `dot ${icon}`; f.q("msg").textContent = t; f.q("pb").style.width = icon === "wait" && p !== null ? `${Math.round(p * 100)}%` : "0"; });
}
function say(icon, t, p) { if (icon === "wait") { if (!busy) return; tin = Date.now(); } said = t ? { icon, text: t, p } : null; if (said) state(icon, t, p); }
function idle(o, b, c) {
  if (treo()) return canhTreo();
  if (said) return state(said.icon, said.text, said.p);
  if (rec) return state("bad", `Đang ghi vào ${rec.act.n}. Làm xong bấm nút dừng.`);
  if (batch && (!chi || chi === lo)) return batch.nguon === "thu" && !batch.thu ? state("", "Chọn thư mục có ảnh cần làm.") : state("", "Bấm vào file để chọn, bỏ chọn.");
  if (!cur) return state("", "Chưa mở file");
  const t = plan(o);
  if (o.tab === "bleed" && mmSai()) return state("warn", mmSai());
  if (o.tab === "bleed" && cur.dpi < 200) return state("warn", `Ảnh chỉ ${num(cur.dpi)} dpi, in có thể không nét.`);
  if (o.tab === "size") {
    if (!t) return state("warn", "Số nhập chưa hợp lệ.");
    const rp = t.rs !== false && !t.same, net = netKhiIn(t.lech ? t.iw / t.w * t.cw / toCm(cur.w, cur.dpi) : t.cw / toCm(cur.w, cur.dpi));
    if (t.up > 1.3) return state("warn", "Nên làm nét trước khi phóng.");
    if (t.lech === "cat") { const mat = 1 - (t.w * t.h) / (t.iw * t.ih); if (mat > 0.02) return state("warn", `Lệch tỷ lệ, sẽ cắt bớt ${Math.round(mat * 100)}% hình.`); }
    if (t.lech === "trang") return state("ok", "Lệch tỷ lệ, sẽ chừa giấy trắng hai bên.");
    if (!t.lech && Math.abs(t.w / cur.w - t.h / cur.h) > 0.01) return state("warn", "Hai cạnh đổi khác tỷ lệ, hình sẽ méo.");
    if (rp && net < 149.5) return state("warn", `In ra chỉ còn ${Math.round(net)} dpi, có thể bị mờ.`);
  }
  if (o.tab === "edit") {
    if (canModel(o) && ai.st !== "co") return ai.st === "tai" ? state("wait", `Đang tải model ${ai.pct}%`) : state("warn", "Chưa có model AI");
    if (o.edit === "ve" && !vungNow() && !lanNow(o)) return state("warn", "Chưa chọn vùng, AI sẽ sửa cả ảnh.");
  }
  if (o.tab === "id" && aiId.st !== "co") return aiId.st === "tai" ? state("wait", `Đang tải model ${aiId.pct}%`) : state("warn", "Chưa có model tách người");
  if (o.tab === "ai" && PTCore.netKeo(cur.dpi, o.scale).du) return state("ok", "Ảnh đã đủ 300 dpi, muốn nét hơn thì chọn 2x.");
  if (o.tab === "ai") return cur.dpi < 299.5 ? state("warn", "Ảnh dưới 300 dpi, nên làm nét.") : state("ok", "Ảnh đã đủ 300 dpi.");
  if (o.tab === "prep") return dangDo ? state("wait", "Đang đo lượng mực...") : c.n ? state("warn", `${c.n} mục cần sửa`) : state("ok", c.dat < 8 ? "Sẵn sàng" : "File đã chuẩn");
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
  const n = chosen().length, o = load(), f = files.length, tren = o.chayTren;
  if (!(busy && dangChay)) btnText("play1", rec ? "Đang ghi..." : !n ? (hepO("play1") ? "Chọn action" : "Chọn action để chạy") : `Chạy ${short(chosenName(), tren === "file" ? -20 : -90)}${tren === "mo" && f ? `, ${f} file` : tren === "thu" ? ", cả thư mục" : ""}`);
  all('#chayTren [data-v="mo"]').forEach((x) => { x.firstChild.textContent = hepO("chayTren") ? `${f} file mở` : `${f} file đang mở`; });
  onoff($("actCopy"), "hide", tren === "thu"); text("nTrenR", /dong/.test($("nTren").className) ? { file: "file này", mo: `${f} file đang mở`, thu: "cả thư mục" }[tren] : tren === "thu" ? "lưu thành file mới" : "");
  onoff($("play1"), "off", !n || !!rec); onoff($("aPlay"), "off", !n || !!rec); onoff($("aStop"), "off", !rec && !busy);
  onoff($("aDel"), "off", !sel || sel.p !== undefined || (sel.h && !chain.steps.length)); onoff($("aRec"), "live", !!rec); drawPins(); $("aRecI").setAttribute("src", `icons/a-rec${rec ? "-on" : ""}.png`);
}

// Cac dong trong bang ung voi tung buoc se chay, de to mau buoc dang chay
function dongChay(p) {
  const L = []; p = p || sel; if (!p || p.h) chain.steps.forEach((q, t) => { if (!p || p.t === undefined || t >= p.t) L.push({ h: 1, t }); });
  else if (p.p !== undefined) { const g = native.find((x) => x.n === p.p); (p.a === undefined ? (g ? g.acts : []) : [p.a]).forEach((a) => L.push({ p: p.p, a })); }
  else if (lib.sets[p.s]) lib.sets[p.s].acts.forEach((x, a) => { if (p.a === undefined || p.a === a) x.st.forEach((q, t) => { if (q.on !== false && (p.t === undefined || t >= p.t)) L.push({ s: p.s, a, t }); }); });
  return L;
}
let dangChay = null;   // { L: cac dong se chay, i: dang o dong thu may, loi: Set } khi dang chay action tren file nay
function tinhTrang(p) {
  const c = dangChay; if (!c) return null; const j = c.L.findIndex((q) => same(p, q));
  if (j >= 0) return c.loi.has(j) ? ["bad", "lỗi"] : j < c.i ? ["ok", "xong"] : j === c.i ? ["run", "đang chạy"] : null;
  const q = c.L[c.i]; return q && p.t === undefined && p.s !== undefined && p.a !== undefined && q.s === p.s && q.a === p.a ? ["", `${c.i + 1}/${c.L.length}`] : null;
}
// Chay nhanh: action da ghim, cai ghim truoc dung truoc
const GHIM_MAX = 8;
function ghims() {
  const L = []; lib.sets.forEach((g, s) => g.acts.forEach((x, a) => { if (x.gh) L.push({ at: x.gh, p: { s, a }, n: x.n, k: live(x.st).length }); }));
  (lib.gP || []).forEach((q) => { const g = native.find((x) => x.n === q.p); if (g && g.acts.includes(q.a)) L.push({ at: q.at, p: { p: q.p, a: q.a }, n: q.a }); });
  return L.sort((x, y) => x.at - y.at);
}
const laGhim = (p) => (p.p !== undefined ? (lib.gP || []).some((q) => q.p === p.p && q.a === p.a) : !!(act(p) && act(p).gh));
function doiGhim(p) {
  if (busy) return; const co = laGhim(p); if (!co && ghims().length >= GHIM_MAX) return say("warn", `Ghim được nhiều nhất ${GHIM_MAX} action. Bỏ ghim bớt rồi ghim tiếp.`);
  if (p.p !== undefined) lib.gP = co ? lib.gP.filter((q) => !(q.p === p.p && q.a === p.a)) : (lib.gP || []).concat({ p: p.p, a: p.a, at: Date.now() }); else if (co) delete act(p).gh; else act(p).gh = Date.now();
  saveLib(); say("ok", co ? "Đã bỏ ghim." : "Đã ghim, bấm nút ở mục Chạy nhanh là chạy."); drawTree(); show(load());
}
function drawPins() {
  const box = $("pins"), L = ghims(), khoa = JSON.stringify([L, sel, !!rec, beO("pins"), laRong(cua("pins"))]); if (box.getAttribute("data-k") === khoa) return; box.setAttribute("data-k", khoa); clear(box);
  text("ghimN", L.length ? `${L.length} nút đã ghim` : "chưa ghim");
  if (!L.length) box.appendChild(el("hint", "Chọn một action trong danh sách rồi bấm hình cái ghim, nó sẽ thành nút to ở đây."));
  L.forEach((q, i) => {
    const b = el(`pi${sel && sel.t === undefined && same(q.p, sel) ? " on" : ""}`), c = el("pc"), x = el("x"), m = document.createElement("img"); c.style.backgroundColor = ["#f08ba4", "#72aef2", "#62c493", "#f2994a", "#ab9af5", "#45c4cf", "#b9cf5a"][i % 7]; m.setAttribute("src", `icons/chay-${i % 7}.png`);
    x.appendChild(el("h", q.n)); x.appendChild(el("s", q.k === undefined ? (beO("pins") ? "Photoshop" : "của Photoshop") : `${q.k} bước`)); b.appendChild(c); b.appendChild(x); b.appendChild(m); b.setAttribute("title", `Chạy ${q.n}`);
    b.addEventListener("click", () => { if (busy || rec) return; sel = q.p; say(); drawTree(); chayAct(); }); box.appendChild(b);
  });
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
    const tt = tinhTrang(p), gh = p.a !== undefined && p.t === undefined && p.a !== "*" && (laGhim(p) || same(p, sel)) && !dangChay;
    if (gh) { const g = el("gh"); g.appendChild(img(laGhim(p) ? "ghim-on" : "ghim")); g.setAttribute("title", laGhim(p) ? "Bỏ ghim" : "Ghim thành nút chạy nhanh"); g.addEventListener("click", (e) => { e.stopPropagation(); doiGhim(p); }); r.appendChild(g); }
    if (tt) r.appendChild(el(`am ${tt[0]}`, tt[1])); else if (o.more) r.appendChild(el("am", o.more)); (o.mini || []).forEach(([t, tip, fn]) => { const m = el("mini", t); m.setAttribute("title", tip); m.addEventListener("click", (e) => { e.stopPropagation(); if (!busy) fn(); }); r.appendChild(m); });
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
  busy = false; quiet = Date.now() + 600; runAt = null; dangChay = null; parked = null;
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
function nutNhieu() { all(".many").forEach((b) => { const t = b.querySelector(".bt"); if (t.getAttribute("data-t") === null) t.setAttribute("data-t", t.textContent); t.textContent = parked ? "Xem hàng loạt đang chạy" : t.getAttribute("data-t"); if (parked) onoff(b, "busy", false); if (b.id === "playAll") onoff(b, "hide", !parked); }); }
function done(r) {
  if (!r.changed) say("ok", r.warn || "File đã chuẩn, không cần đổi.");
  else say(r.warn ? "warn" : "ok", [r.copy ? "Xong, bản sao chưa lưu." : "Xong.", r.warn].filter(Boolean).join(" "));
}
const one = (fn, more, btn) => work(btn, ["lamNet", "suaAnh", "anhThe"].includes(fn) ? "Hủy" : "Đang xử lý...", async () => {
  const o = Object.assign(load(), { dpi: dpiVal() }, more), step = PTCore.makeStep(fn, o), before = pic && cur && pic.id === cur.id ? pic.url : null;
  const r = await PTCore.runStep(fn === "suaAnh" ? { fn, args: Object.assign({ xem: true }, step.args) } : step, o.copy, (t) => say("wait", t));
  if (fn === "lamNet" && r.secs && cur) nhoGiay(`net-${o.loai === "ve" ? "ve" : "anh"}-${o.model}`, r.secs / ((cur.w * cur.h) / 1e6));
  if (fn === "chinhTay") say("ok", Object.keys(PTCore.TAY0).some((k) => step.args[k]) ? "Đã chỉnh bằng layer riêng, kéo về 0 là bỏ." : "Đã bỏ phần chỉnh tay.");
  else if (fn === "suaAnh") {
    if (r.secs) nhoGiay(step.args.kind, r.secs / Math.max(1, r.n)); ghiLan(o, r, step.args, more.them); if (step.args.kind === "ve") { const c = chu("prompt").trim(); if (c) save({ cau: [c, ...o.cau.filter((x) => x !== c)].slice(0, 8) }); }
    say(r.warn ? "warn" : "ok", r.warn || (r.n > 1 ? `Xong ${r.n} bản, mỗi bản một layer.` : "Xong, kết quả ở layer mới."));
  } else if (fn === "anhThe" && r.changed) {
    if (r.the) { the = Object.assign(r.the, { size: step.args.size, pic: before }); try { the.url = await PTCore.thumb(480, the.docId); } catch (e) {} }
    say(r.warn ? "warn" : "ok", r.warn || (r.n > 1 ? `Xong tờ in ${r.n} tấm, file mới chưa lưu.` : "Xong, ảnh thẻ là file mới, chưa lưu."));
  } else done(r);
  mark([step], r.changed ? r.docId : PTCore.info().id);
  if (rec) { addRec(step); }
  if (r.changed) { remember(step, r); PTCore.recordNative(step); if (fn === "doiKichThuoc") nhoKho(step.args); }
  if (fn === "chinhTay") tay = {};
});
// Nho 5 kho vua doi, de bam lai o nhom Vua dung
function nhoKho(a) {
  if (!["both", "w", "h"].includes(a.by) || !cur) return; const p = plan(load()); if (!p) return; const w = Math.round(p.cw * 100) / 100, h = Math.round(p.ch * 100) / 100, k = (KHO[how.preset] && how.preset) || `${num(Math.min(w, h))}×${num(Math.max(w, h))}`;
  save({ khoGan: [{ k, w, h }, ...(load().khoGan || []).filter((x) => x.k !== k)].slice(0, 5) });
}
function replay() {
  if (busy) { PTCore.dung(); return; }
  if (rec) return;
  const steps = chosen(), L = dongChay(), o = load(); if (!steps.length) return;
  return work("play1", "Dừng", async () => {
    let r; onoff($("aStop"), "off", false); const c = dangChay = { L, i: 0, loi: new Set() };
    try { r = await PTCore.runSteps(steps, o.copy, (t) => say("wait", t), (i) => { c.i = i; runAt = L[i] || null; drawTree(); }, !o.loiDung); }
    catch (e) { if (e.step !== undefined && L[e.step]) sel = L[e.step]; throw e; }
    if (r.changed && r.docId) mark(steps, r.docId);
    if (r.stopped) say("warn", "Đã dừng giữa chừng. Bấm Undo để quay lại."); else if (r.loi && r.loi.length) say("warn", `Xong, bỏ qua ${r.loi.length} bước lỗi. ${r.warn}`); else if (r.closed) say("ok", r.file ? `Đã lưu ${r.file} và đóng file.` : "Xong, file đã đóng."); else done(r);
  }).then(() => drawTree());
}
// Nut Chay cua muc Lap lai: tren file nay thi chay luon, con lai thi sang trang hang loat de xem danh sach file truoc
function chayAct() {
  const o = load(); if (busy) return PTCore.dung(); if (rec || !chosen().length) return;
  if (o.chayTren === "file") return replay();
  if (sel && !sel.h) openBatch(chosen(), chosenName(), o.chayTren); else openBatch(null, null, o.chayTren);
}

// ---- Ap dung hang loat: thay cho bang dang mo, liet ke file dang mo de chon roi chay cung mot viec ----
// { goc: buoc nhu nguoi dung chon, steps: buoc se chay (them hay bot buoc luu tuy lua chon), key, name, tab, nguon: "mo" file dang mo | "thu" ca thu muc,
//   luu: xong thi luu roi dong, ext, to, tk, thu: { p, t } thu muc nguon, ds: file trong thu muc, on: { id: true | false }, st: { id: [kieu, chu] }, chay: tien do }
let batch = null;
const pics = new Map();   // id file -> { hist, url }
const VERB = { suaAnh: "Chỉnh màu", chinhTay: "Tinh chỉnh", themBleed: "Thêm bleed", doiKichThuoc: "Đổi khổ", lamNet: "Làm nét", chuanFileIn: "Chuẩn", anhThe: "Làm ảnh thẻ" };
function toolSteps(o) {
  if (o.tab === "act") return chosen();
  if (o.tab === "bleed") { if (mmSai()) throw new Error(mmSai()); return bleedSteps(o); }
  if (o.tab === "ai") return [PTCore.makeStep("lamNet", netArgs(o))];
  if (o.tab === "edit") { if (mauGo() && !toneText()) throw new Error("Gõ tông màu trước đã."); const t = PTCore.tayNow(); return [PTCore.makeStep("suaAnh", Object.assign(suaArgs(o), { ca: true }))].concat(Object.keys(t).some((k) => t[k]) ? [PTCore.makeStep("chinhTay", t)] : []); }
  if (o.tab === "id") return [PTCore.makeStep("anhThe", idArgs(o))];
  if (o.tab === "prep") return prepSteps(o);
  if (how.by || how.dpi) { PTCore.sizePlan({ width: cur.w, height: cur.h, resolution: cur.dpi }, sizeArgs(o)); return [PTCore.makeStep("doiKichThuoc", sizeArgs(o))]; }   // so nhap sai thi bao loi luon
  // Chua go gi: lay dung lan doi vua xong, khong co thi dua cac file khac ve bang kho file nay (dpi file nao giu file do)
  const d = files.find((x) => x.active), m = d && madeStep(d);
  if (m && m.args.fn === "doiKichThuoc") return [m.args];
  const c = (v) => Math.round(toCm(v, cur.dpi) * 100) / 100;
  return [PTCore.makeStep("doiKichThuoc", { by: locked(o) ? "w" : "both", w: c(cur.w), h: c(cur.h), rs: o.rs, m: o.m, lech: locked(o) || !o.rs || o.lech === "meo" ? null : o.lech })];
}
const datLoat = () => { lo = nay; if (!lo.main.contains($("batch"))) lo.main.appendChild($("batch")); };
const laDong = (s) => s.fn === "luuDong" && !s.args.mo, khongLuu = (L) => L.filter((s) => s.fn !== "luuDong");
// Ten thu muc con khi chay ca thu muc
const tenCon = () => (!batch ? "" : batch.tab === "act" ? String(batch.name || "action").replace(/[\\/:*?"<>|]/g, "").trim().slice(0, 40).replace(/[. ]+$/, "") || "action" : { bleed: "bleed", size: "doi kho", ai: "lam net", edit: "chinh mau", id: "anh the", prep: "file in" }[batch.tab]);
const noiLoat = () => (!batch ? "" : batch.nguon === "thu" ? batch.toT : batch.to);
const theLoat = (p) => { const x = load().places.find((q) => q.p === p); return x ? x.t : batch && batch.to === p ? batch.tk : null; };
function capViec() {
  const b = batch, doiOnce = (L, on) => L.map((s) => { if (s.fn !== "themBleed") return s; const a = Object.assign({}, s.args); delete a.once; if (on) a.once = true; return { fn: s.fn, args: a }; });
  b.steps = b.nguon === "thu" ? doiOnce(khongLuu(b.goc), false) : b.luu ? doiOnce(khongLuu(b.goc), true).concat(PTCore.makeStep("luuDong", { ext: b.ext, to: b.to || null, tk: b.to ? theLoat(b.to) : null })) : doiOnce(b.goc.filter((s) => !laDong(s)), false);
  b.key = keyOf(b.steps);
}
function openBatch(steps, name, nguon) {
  if (parked) return veHangLoat();
  if (busy) return;
  say(); openDrop(null); const o = load();
  try {
    if (!cur && o.tab === "size") throw new Error("Mở một file rồi nhập khổ trước đã.");
    const list = steps ? plain(steps) : toolSteps(o);
    if (!list.length) return;
    const l = list.find(laDong) || list.find((s) => s.fn === "luuDong"), a = l ? l.args : {}, giu = laDong(l || { args: {} });
    batch = { goc: list, name, on: {}, st: {}, tab: o.tab, nguon: nguon || (files.length ? "mo" : "thu"), luu: giu, ext: a.ext || o.ext, to: l ? a.to || "" : o.saveTo || "", tk: a.tk || null, toT: o.loatTo, thu: null, ds: [], co: [], boQua: 0, chay: null, cu: [], kho: {} }; capViec(); datLoat();
  } catch (e) { say("bad", errText(e)); return show(load()); }
  veViec(); files = PTCore.docs(); fill(load());
  if (batch.nguon === "thu") { const g = load().thuGan[0]; if (g) docThu(g); else drawBatch(); } else drawBatch();
}
// O tren cung: se lam viec gi
function veViec() {
  const b = batch, w = $("batchWhat"), L = khongLuu(b.goc), n = L.length; clear(w); $("batchI").setAttribute("src", `icons/n-${b.tab}.png`); $("nLay").querySelector(".ni").setAttribute("src", `icons/g-${b.tab}-thu.png`);
  const t = L.map((s) => PTCore.stepLabel(s));
  if (b.name) { w.appendChild(el("w", b.name)); if (n > 1 || t[0] !== b.name) w.appendChild(el("fs", `${n} bước: ${t.slice(0, 3).join(", ")}${n > 3 ? "..." : ""}`)); return; }
  if (n === 1) { const k = t[0].indexOf(", "); w.appendChild(el("w", k > 0 ? t[0].slice(0, k) : t[0])); if (k > 0) w.appendChild(el("fs", t[0].slice(k + 2, k + 3).toUpperCase() + t[0].slice(k + 3))); return; }
  t.forEach((x, i) => w.appendChild(el(i ? "fs" : "w", n > 1 ? `${i + 1}. ${x}` : x)));
}
function closeBatch() { if (busy || !batch) return; batch = null; openDrop(null); say(); fill(load()); refreshSoon(); }
function doiLoat(k, v) {   // doi lua chon tren trang hang loat
  const b = batch; if (busy || !b || b[k] === v) return; say(); openDrop(null); b[k] = v; if (k !== "ext") { b.on = {}; b.st = {}; b.chay = null; b.cu = []; b.kho = {}; } capViec();
  if (k === "ext" && b.tab !== "prep" && v !== "pdfx") save({ ext: v });
  if (k === "nguon" && v === "thu" && !b.thu) { const g = load().thuGan[0]; if (g) return docThu(g); drawBatch(); idleNow(); return chonThu(); }
  drawBatch(); idleNow();
}
async function chonThu() {
  const b = batch; if (busy || !b) return;
  try { const x = await PTCore.chonCho(); if (x && x.p && batch === b) await docThu(x); } catch (e) { say("bad", errText(e)); }
}
async function docThu(x) {
  const b = batch; if (busy || !b || !x) return; say(); Object.assign(b, { thu: x, ds: [], on: {}, st: {}, co: [], chay: null, kho: {}, doc: true }); drawBatch(); show(load());
  let k = null; try { k = await PTCore.lietKe(x.p, x.t, tenCon()); } catch (e) { if (batch === b && b.thu === x) { b.thu = null; b.doc = false; save({ thuGan: load().thuGan.filter((y) => y.p !== x.p) }); say("bad", errText(e)); drawBatch(); } return; }
  if (batch !== b || b.thu !== x) return;
  Object.assign(b, { doc: false, co: k.co, boQua: k.bo, ds: k.ds.map((e, i) => ({ id: -(i + 1), name: e.name, size: "", entry: e })) });
  save({ thuGan: [x, ...load().thuGan.filter((y) => y.p !== x.p)].slice(0, 5) }); drawBatch(); show(load()); docCo(b, x);
}
async function docCo(b, x) {   // dung luong tung file, doc dan
  for (const d of b.ds) { if (batch !== b || b.thu !== x || busy) return; try { d.mb = Number((await d.entry.getMetadata()).size) || 0; } catch (e) { d.mb = 0; } if (batch === b) note(d); }
}
async function chonNoiLoat(v) {
  const b = batch; if (busy || !b) return;
  try {
    if (v === "?") { const x = await PTCore.chonCho(); if (!x || !x.p) return; v = x.p; save({ places: [x, ...load().places.filter((y) => y.p !== x.p)].slice(0, 4) }); }
    if (b.nguon === "thu") { b.toT = v; save({ loatTo: v }); b.on = {}; b.st = {}; } else { b.to = v; b.tk = theLoat(v); save({ saveTo: v }); }
    capViec(); drawBatch(); show(load());
  } catch (e) { say("bad", errText(e)); }
}

// File nao chon san: moi file, tru file da lam viec nay roi va file goc da co ban sao (lam tiep tren ban sao)
function preselect(d) {
  if (batch.nguon === "thu") { const g = d.name.replace(/\.[^.]+$/, ""); return batch.toT === "*" && batch.co.some((n) => n.replace(/\.[^.]+$/, "").replace(/ \(\d+\)$/, "").replace(/_bleed_[\d,]+mm$/, "") === g || n.startsWith(`${g}_the_`)) ? [false, "đã làm rồi"] : [true, ""]; }
  const m = madeStep(d), s = batch.steps;
  if (m && m.key === batch.key) return [false, "đã làm"];
  if (s[0] && s[0].fn === "themBleed" && d.bleed) return s[0].args.once ? [true, `đã bleed ${num(d.bleed)} mm, chỉ lưu`] : [false, `đã bleed ${num(d.bleed)} mm`];
  if (batch.tab === "act" && !batch.name && chain.docs.includes(d.id)) return [false, "đã làm"];
  if (d.hasCopy) return [false, "đã có bản sao"];
  return [true, ""];
}
// Ban sao vua sinh ra tu chinh viec nay thi khong liet ke, tranh lam chong. batch.cu: file da luu va dong, giu lai trong danh sach de xem ket qua
const shown = () => (batch.nguon === "thu" ? batch.ds : batch.cu.concat(files.filter((d) => !batch.cu.some((x) => x.id === d.id))).filter((d) => { const m = madeStep(d); return !(d.copy && m && m.key === batch.key); }));
const picked = () => shown().filter((d) => batch.on[d.id]).map((d) => d.id);
// Cat giua ten cho vua be ngang bang, giu phan duoi vi ten file hay giong nhau phan dau
function short(n, less, each) {
  const f = batch && lo ? lo : nay || goc(), w = beNgang(f) - 92 + (less || 0), k = Math.max(beNgang(f) < 230 ? 12 : 16, Math.floor(w / (each || 6.9))), a = Math.floor(k * 0.42);
  return n.length > k ? `${n.slice(0, a).trim()}…${n.slice(a + 1 - k).trim()}` : n;
}

const DONG_MAX = 200;   // thu muc qua nhieu file thi chi ve chung nay dong, van chay du
function drawBatch() {
  const b = batch, box = $("batchList"), list = shown(), thu1 = b.nguon === "thu", chay = busy && !!b.chay; clear(box); onoff(box, "chay", chay);
  seg("bNguon", b.nguon); seg("bXong", b.luu ? "luu" : "mo"); $("bXong").querySelector('[data-v="luu"]').firstChild.textContent = hepO("bXong") ? "Lưu, đóng" : "Lưu rồi đóng"; seg("bExt", b.ext); onoff($("bExt").querySelector('[data-v="pdfx"]'), "hide", b.tab !== "prep" && b.ext !== "pdfx");
  onoff($("fLay"), "hide", !thu1); onoff($("fXong"), "hide", thu1); ["fNoi", "fExt"].forEach((k) => onoff($(k), "hide", !thu1 && !b.luu)); onoff($("bSao"), "hide", thu1 || b.luu || b.tab === "edit");
  text("bNote", thu1 ? (b.boQua ? `Ảnh gốc giữ nguyên. Bỏ qua ${b.boQua} file không phải ảnh.` : "Ảnh gốc giữ nguyên, kết quả là file mới.") : b.luu ? "File gốc trên máy giữ nguyên, lưu thành file mới." : ""); onoff($("bNote"), "hide", !thu1 && !b.luu);
  ["Lay", "Save3"].forEach((n) => { $(`dd${n}`).querySelector(".dt").textContent = DROPS[n].text(load()); }); $("ddLay").setAttribute("title", b.thu ? b.thu.p : ""); $("ddSave3").setAttribute("title", noiLoat() === "*" ? "" : noiLoat());
  list.forEach((d) => { if (!(d.id in b.on)) { const [on, t] = preselect(d); b.on[d.id] = on; if (t) b.st[d.id] = ["", t]; } });
  const n = picked().length, con1 = list.filter((d) => !d.dong).length, tick = (on) => { const c = el("cx" + (on ? " on" : "")), i = document.createElement("img"); i.setAttribute("src", "icons/tick.png"); c.appendChild(i); return c; };
  if (!list.length) { box.appendChild(el("hint", b.doc ? "Đang đọc thư mục..." : !thu1 ? "Chưa mở file nào trong Photoshop." : !b.thu ? "Bấm ô Thư mục ở trên để chọn." : "Thư mục này không có ảnh.")); }
  else if (!chay) {
    const head = el("fi all"); head.appendChild(tick(n > 0 && n === con1)); head.appendChild(el("fn", "Chọn tất cả"));
    head.addEventListener("click", () => { if (busy) return; const on = picked().length < con1; shown().forEach((d) => { b.on[d.id] = on && !d.dong; }); say(); drawBatch(); idleNow(); });
    box.appendChild(head);
  }
  const ds = chay ? list.filter((d) => b.chay.ids.includes(d.id)) : list;
  ds.slice(0, DONG_MAX).forEach((d) => {
    const r = el("fi"), p = el("fp"), x = el("fx"), t = el("fn", short(d.name, chay ? -20 : -44)), fb = el("fb hide");
    r.setAttribute("id", `f${d.id}`); r.setAttribute("title", d.name); veHinh(p, d);
    fb.appendChild(el("fv")); x.appendChild(t); x.appendChild(el("fs")); x.appendChild(fb);
    const o1 = tick(b.on[d.id]); if (d.dong) o1.style.visibility = "hidden"; r.appendChild(o1); r.appendChild(p); r.appendChild(x); r.appendChild(el("fr"));
    r.addEventListener("click", () => { if (busy || d.dong) return; b.on[d.id] = !b.on[d.id]; say(); drawBatch(); idleNow(); });
    box.appendChild(r); note(d);
  });
  if (ds.length > DONG_MAX) box.appendChild(el("hint", `Và ${ds.length - DONG_MAX} file nữa.`));
  countBatch(); veTien(); if (!thu1) loadPics(list);
}
function veHinh(p, d) {
  const k = pics.get(d.id), u = d.hinh ? { url: d.hinh, w: 32, h: 32, f: true } : k; clear(p);
  if (u && u.url) { const i = document.createElement("img"); i.setAttribute("src", u.url); if (!u.f) Object.assign(i.style, { width: `${u.w}px`, height: `${u.h}px` }); else { const m = /([\d,]+) x ([\d,]+)/.exec((batch && batch.kho[d.id]) || "") || [0, "3", "4"], w = parseFloat(m[1].replace(",", ".")), h = parseFloat(m[2].replace(",", ".")), f = 32 / Math.max(w, h, 0.1); Object.assign(i.style, { width: `${Math.max(4, Math.round(w * f))}px`, height: `${Math.max(4, Math.round(h * f))}px` }); } p.appendChild(i); }
  else p.appendChild(d.entry ? el("ty", (/\.([^.]+)$/.exec(d.name) || ["", "?"])[1].toUpperCase().slice(0, 4)) : el("no"));
}
const idleNow = () => show(load());
// Mot dong: chu trang thai, thanh tien do, va nut ben phai (xong, lam lai, bo khoi hang cho)
function note(d) {
  const b = batch, r = b && $(`f${d.id}`); if (!r) return;
  const [k, t] = b.st[d.id] || ["", ""], s = r.querySelector(".fs"), kt = /([\d,]+) x ([\d,]+)/.exec(b.kho[d.id] || d.size || ""), co = kt ? mmT(...[kt[1], kt[2]].map((v) => parseFloat(v.replace(",", "."))), beO("batchList") ? false : undefined) : d.mb ? mb(d.mb) : d.size;
  s.className = `fs ${k}`; s.textContent = k === "bad" || k === "run" ? t : (k === "ok" ? [t, co] : [co, t]).filter(Boolean).join(" · ");
  const fb = r.querySelector(".fb"), c = b.chay; onoff(fb, "hide", k !== "run"); if (k === "run" && c) fb.firstChild.style.width = `${Math.round(c.phan * 100)}%`;
  const e = r.querySelector(".fr"), cho1 = busy && c && c.ids.includes(d.id) && !k && !c.bo.has(d.id), kieu = k === "ok" ? "ok" : k === "bad" && !busy ? "bad" : cho1 ? "cho" : ""; if (e.getAttribute("data-k") === kieu) return; e.setAttribute("data-k", kieu); clear(e);
  const im = (n) => { const i = document.createElement("img"); i.setAttribute("src", `icons/${n}.png`); return i; };
  if (kieu === "ok") e.appendChild(im("ck-ok"));
  if (kieu === "bad") { const x = el("lam", "Làm lại"); x.addEventListener("click", (ev) => { ev.stopPropagation(); runBatch([d.id]); }); e.appendChild(x); }
  if (kieu === "cho") { const x = el("bo"); x.setAttribute("title", "Bỏ file này, không làm nữa"); x.appendChild(im("x")); x.addEventListener("click", (ev) => { ev.stopPropagation(); if (!busy || (b.st[d.id] || [""])[0]) return; c.bo.add(d.id); b.on[d.id] = false; b.st[d.id] = ["", "đã bỏ ra"]; note(d); veTien(); }); e.appendChild(x); }
}
function countBatch() {
  const b = batch, n = picked().length, m = shown().filter((d) => !d.dong).length, s = b.steps;
  text("batchN", !m ? "" : busy && b.chay ? `${b.chay.ids.length} file` : beO("batchN") ? `${n}/${m}` : hepO("batchN") ? `${n}/${m} file` : `chọn ${n}/${m} file`);
  if (!busy) { btnText("batchGo", n ? `${b.nguon === "mo" && b.luu && b.tab === "bleed" && !b.name ? (hepO("batchGo") ? "Bleed, lưu" : "Bleed, lưu, đóng") : (!b.name && khongLuu(s).length === 1 && VERB[khongLuu(s)[0].fn]) || "Chạy"} ${n} file` : b.nguon === "thu" && !b.thu ? "Chọn thư mục" : "Chọn file để chạy"); onoff($("batchGo"), "off", !n && !(b.nguon === "thu" && !b.thu)); }
}
// Tien do: so file da xong, uoc con bao lau theo toc do cac file vua lam
function veTien() {
  const b = batch, c = b && b.chay; onoff($("tien"), "hide", !c); if (!c) return;
  const tong = c.ids.length - c.bo.size, xong = c.xong + c.hong, lam = xong + (c.phan || 0), qua = ((c.het || Date.now()) - c.t0) / 1000, con = lam > 0.15 && qua > 3 ? (qua / lam) * (tong - lam) : 0;
  text("tienN", String(c.het ? c.xong : xong)); text("tienT", `/${tong}`); $("tienB").style.width = `${tong ? Math.round((lam / tong) * 100) : 0}%`;
  text("tienC", c.het ? (c.hong ? `Xong, ${c.hong} file lỗi` : c.dung ? "Đã dừng" : `Xong trong ${span(Math.max(1, qua))}`) : con ? `Còn khoảng ${span(Math.max(1, con))}` : "Đang tính thời gian");
}
let picRun = 0;
async function loadPics(list) {
  const run = ++picRun;
  for (const d of list) {
    const k = pics.get(d.id); if (k && k.hist === d.hist) continue;
    if (busy || !batch || run !== picRun) return;
    const url = await PTCore.thumb(96, d.id), q = /([\d,]+) x ([\d,]+)/.exec(d.size) || [0, "3", "4"], w = parseFloat(q[1].replace(",", ".")), h = parseFloat(q[2].replace(",", ".")), f = 30 / Math.max(w, h, 0.1);
    pics.set(d.id, { hist: d.hist, url, w: Math.max(4, Math.round(w * f)), h: Math.max(4, Math.round(h * f)) });
    const r = batch && $(`f${d.id}`); if (r && url) veHinh(r.querySelector(".fp"), d);
  }
}
function runBatch(chi1) {
  if (busy) { PTCore.dung(); say("wait", "Đang dừng..."); return; }
  const b = batch; if (b && b.nguon === "thu" && !b.thu) return chonThu();
  const ids = Array.isArray(chi1) ? chi1 : b ? picked() : [], act = cur && cur.id, o = load(), thu1 = b && b.nguon === "thu", ds = b ? shown().filter((d) => ids.includes(d.id)) : [];
  if (!ids.length) return;
  const c = { ids, bo: new Set(), xong: 0, hong: 0, phan: 0, t0: Date.now(), het: 0, dung: false }, tim1 = (id) => ds.find((d) => d.id === id), ve = (id) => { const d = tim1(id); if (d && batch === b) note(d); };
  return work("batchGo", "Dừng", async (con) => {
    b.chay = c; ids.forEach((id) => { delete b.st[id]; }); drawBatch();
    const tell = (t) => {
      const v = String(t).replace(/^File \d+\/\d+: /, ""); c.phan = phan(v) || 0; if (c.id !== undefined) { b.st[c.id] = ["run", v.replace(/^Bước (\d+)\/(\d+): /, (m, x, y) => (Number(y) > 1 ? `Bước ${x}/${y}, ` : ""))]; ve(c.id); }
      const tong = ids.length - c.bo.size, k = c.xong + c.hong; say("wait", `Đang làm file ${Math.min(tong, k + 1)} trên ${tong}`, (k + c.phan) / Math.max(1, tong)); if (batch === b) veTien();
    };
    const each = (id, k, x) => {
      c.id = k === "run" ? id : undefined; if (k !== "run") c.phan = 0; const d = tim1(id);
      if (k === "ok") {
        c.xong++; b.on[id] = false; if (x.kho) b.kho[id] = x.kho; if (d && x.hinh) d.hinh = x.hinh; if (d && x.closed && !thu1) { d.dong = true; b.cu.push(d); }
        b.st[id] = x.loi && x.loi.length ? ["ok", `xong, bỏ qua ${x.loi.length} bước lỗi`] : thu1 ? ["ok", "xong"] : x.file ? ["ok", x.closed ? "đã lưu và đóng" : saves(b.steps) ? "đã lưu, để mở" : "đã xuất file"] : x.changed ? ["ok", "xong"] : ["ok", "không cần đổi"];
        if (!thu1) { mark(b.steps, x.changed ? x.docId : id); if (id === act && x.changed && b.steps.length === 1 && !b.name) remember(b.steps[0], x); }
      } else { if (k === "bad") c.hong++; b.st[id] = k === "run" ? ["run", "Đang chạy"] : k === "bad" ? ["bad", errText(x)] : ["", "chưa chạy"]; }
      ve(id); if (batch === b) { const el1 = k === "run" && $(`f${id}`), box = $("batchList").parentNode.parentNode; if (el1 && box) { const y = el1.offsetTop - box.offsetTop; if (y + 60 > box.scrollTop + box.clientHeight || y < box.scrollTop) box.scrollTop = Math.max(0, y - box.clientHeight + 120); } veTien(); }
    };
    const opt = { con: (id) => !c.bo.has(id), boLoi: b.tab === "act" && !o.loiDung }; let r;
    try { r = thu1 ? await PTCore.runFolder(b.steps, ds, { p: b.thu.p, t: b.thu.t, to: b.toT, tk: theLoat(b.toT), sub: tenCon(), ext: b.ext }, tell, each, opt) : await PTCore.runMany(b.steps, ids, o.copy && !b.luu, tell, each, opt); }
    finally { c.het = Date.now(); c.phan = 0; c.id = undefined; }
    if (!con()) return;   // bang da bo viec nay
    c.dung = r.stopped; const kept = saves(b.steps) ? ds.filter((d) => b.st[d.id] && b.st[d.id][1] === "đã lưu, để mở").length : 0;
    const vao1 = !thu1 ? "" : b.toT === "*" ? ` vào thư mục ${tenCon()}` : b.toT ? ` vào ${leafOf(b.toT)}` : "";
    say(r.bad.length || r.stopped ? "warn" : "ok", [r.stopped ? `Đã dừng, xong ${r.n} file.` : thu1 ? `Đã lưu ${r.n} file${vao1}.` : saves(b.steps) ? `Đã lưu ${kept ? "" : "và đóng "}${r.n} file${kept ? `, ${kept} file còn mở vì có layer chưa lưu` : ""}.` : `Xong ${r.n} file.`, r.bad.length ? `${r.bad.length} file lỗi, xem trong danh sách.` : "", r.n && o.copy && !b.luu && !thu1 ? "Bản sao chưa lưu." : ""].filter(Boolean).join(" "));
  }).then(() => { if (batch === b && !busy) drawBatch(); });
}
// Bleed kem luu va dong. once: file da bleed roi thi khong bleed chong, chi luu
// Thong so bleed. Lua chon mac dinh thi bo trong, de buoc ghi lai gon nhu cu
const bleedArgs = (o) => ({ vien: o.vien === "ai" ? null : o.vien, mauV: o.vien === "mau" && o.mauV ? o.mauV : null, canh: o.canh === "1111" ? null : o.canh, safe: o.guides && Number(o.safe) ? Number(o.safe) : null, xen: o.xen || null, chong: o.chong || null, thanh: o.thanh || null, ten: o.ten || null });
const bleedSteps = (o) => { const a = Object.assign({}, o, bleedArgs(o)); return o.autoSave ? [PTCore.makeStep("themBleed", Object.assign(a, { once: true })), PTCore.makeStep("luuDong", saveArgs(o))] : [PTCore.makeStep("themBleed", a)]; };
const saves = (steps) => steps.some((s) => s.fn === "luuDong" && !s.args.mo);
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
const layRuot = (f) => { const c = tim(`[data-card="${f.tab}"]`); if (c && !f.main.contains(c)) { f.main.appendChild(c); xepCot(f); return true; } return false; };
// Bang rong: vai nhom chuyen sang cot trai (data-trai) cho hai cot deu nhau; bang thuong: vai nhom o cot trai xuong duoi (data-phai). Gia tri la ten nhom dung ngay sau no
function xepCot(f) {
  const r = laRong(f); Array.from(f.main.querySelectorAll("[data-trai], [data-phai]")).forEach((x) => {
    const trai = x.getAttribute("data-trai"), c = x.parentNode.parentNode, c1 = c.querySelector(".c1"), c2 = c.querySelector(".c2"), den = r ? c1 : c2; if (x.parentNode === den) return;
    if (r) c1.appendChild(x); else c2.insertBefore(x, $(trai || x.getAttribute("data-phai")));
  });
}
// Khung f vua doi muc: tra ruot cu ve bang rieng cua muc do, de bang ay khong bi trong
const traRuot = (f) => MUC.forEach((k) => { if (k === f.tab) return; const c = f.main.querySelector(`[data-card="${k}"]`), g = c && KH.find((x) => x !== f && x.tab === k); if (g) { g.main.appendChild(c); xepCot(g); } });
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
  refreshSoon(); if (k === "prep") setTimeout(() => doMucNgay(), 400);
}
async function bamMuc(f, k) {
  if (f === goc() || k === f.k) return doiMuc(f, k);
  try { vao(await moBang(k)); } catch (e) { doiMuc(f, k); }   // khong mo duoc bang rieng thi doi ngay trong bang nay
}
let chuot = ""; const toaDo = (e) => `${e.clientX},${e.clientY}`;
// Nhung nut khung nao cung co
function noi(f) {
  const n = (ten, fn) => { const x = f.q(ten); if (x) x.addEventListener("click", fn); };
  f.app.addEventListener("mousedown", (e) => { chuot = toaDo(e); vao(f); });
  // Bang tu xep lai duoi con tro dang dung yen cung bao mouseover: con tro khong nhuc nhich thi khong phai nguoi dung dua chuot vao
  f.app.addEventListener("mouseover", (e) => { const t = toaDo(e); if (t === chuot && e.clientX !== undefined) return; chuot = t; if (layRuot(f)) fill(load()); });
  ["mousemove", "pointermove"].forEach((t) => f.app.addEventListener(t, (e) => { if (keo) keo.move(e); })); ["mouseup", "pointerup"].forEach((t) => f.app.addEventListener(t, thaKeo));
  f.app.addEventListener("mouseleave", (e) => { if (!keo) return; const r = f.app.getBoundingClientRect(); if (e.clientX <= r.left || e.clientX >= r.right - 1 || e.clientY <= r.top || e.clientY >= r.bottom - 1) thaKeo(); });   // chi tha khi con tro ra khoi bang that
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
    const hep = w < HEP, ro = w >= RONG, thap = h < 620; if (f.w && f.w !== w) doi = true; f.w = w; f.h = h;
    if (thap !== f.app.className.includes("thap")) { onoff(f.app, "thap", thap); doi = true; }      // bang thap: cot cong cu chi con hinh, cho du bay muc va Undo, Redo
    if (hep !== f.app.className.includes("hep")) { onoff(f.app, "hep", hep); doi = true; }
    if (ro !== f.app.className.includes("rong")) { onoff(f.app, "rong", ro); doi = true; } if ((w < 300) !== f.app.className.includes("be")) onoff(f.app, "be", w < 300); if (ready) thu(() => xepCot(f));
  });
  if (doi && ready) { veNhom(load()); refreshSoon(); show(load()); }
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
  if (ready || !$("run") || !$("ver")) return;   // #ver o cuoi trang: chua thay thi trang chua doc xong
  ready = true;
  const g = { k: "goc", app: $("app"), main: $("main"), q: (n) => document.getElementById(n) || g.app.querySelector(`#${n}`) }; g.tab = MUC.includes(load().tab) ? load().tab : "bleed"; KH.push(g); nay = g; themVang(g); noi(g);
  try { text("ver", "v" + require("uxp").versions.plugin); } catch (e) {}
  if (DEFAULTS.inset && ![0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 1].includes(Number(load().inset))) save({ inset: DEFAULTS.inset });
  taoDd();
  const loi = thu(fit, () => fill(load()), drawTree, () => { loadLib().catch((e) => state("bad", `Lỗi bảng: ${errText(e)}`)); });   // du hong mot cho thi cac nut van phai bam duoc
  const loi2 = thu(gan); if (loi || loi2) state("bad", `Lỗi bảng: ${loi || loi2}`);
  window.addEventListener("resize", fit); setInterval(() => { if (KH.length > 1) fit(); }, 1000);
  const set = (c) => { say(); save(c); };
  const pick = (id, n) => all(`#${id} .opt`).forEach((x) => x.addEventListener("click", () => {
    if (busy) return; const v = x.getAttribute("data-v"); set({ [id]: n ? Number(v) : v });
  }));
  pick("edit"); pick("edN", true); pick("edS", true); pick("netKind"); pick("mep", true); pick("neN", true); pick("loai"); pick("idSheet"); all("#idSize .opt").forEach((x) => x.addEventListener("click", () => { if (!busy) set({ idSize: x.getAttribute("data-v"), idDau: null }); }));
  all(".sld").forEach((x) => { x.querySelector(".sr").addEventListener("mousedown", (e) => { chan(e); batSld(x, e); }); x.querySelector(".s3").setAttribute("title", "Bấm để về mức ban đầu"); x.querySelector(".s3").addEventListener("click", () => { if (busy) return; const k = x.getAttribute("data-s"), v = k === "idDau" ? dauSan(load()) : DEFAULTS[k] || 0; if (docS(x, load()) !== v) datS(k, v); }); });
  $("artAi").addEventListener("mousedown", (e) => { chan(e); if (busy) return; if (!(kqNow() && SO.ai.muc)) return bamO($("artAi"), e); batSo("ai", $("artAi"), e); }); $("edView").addEventListener("mousedown", (e) => { chan(e); batSo("edit", $("edView"), e); }); $("aiThu").addEventListener("click", bamThu);
  $("edBo").addEventListener("click", () => chonNhanh("het")); all("#vungK .tile").forEach((x) => x.addEventListener("click", () => chonNhanh(x.getAttribute("data-k"))));
  all("#giu .chip").forEach((x) => x.addEventListener("click", () => { if (busy) return; const g = String(load().giu).split(""), i = Number(x.getAttribute("data-i")); g[i] = g[i] === "1" ? "0" : "1"; set({ giu: g.join("") }); }));
  all("#vungS .opt").forEach((x) => x.addEventListener("click", () => { if (busy) return; const c = x.getAttribute("data-v") === "chon"; say(); if (c && !vungNow()) say("warn", "Chưa có vùng chọn. Khoanh vùng trong Photoshop trước."); epCa = !c; show(load()); })); ["prompt", "tone"].forEach((id) => $(id).addEventListener("input", () => { if (!busy) show(load()); }));
  all("#tones .tile").forEach((x) => x.addEventListener("click", () => { if (busy) return; set({ tone: x.getAttribute("data-t") }); if (mauGo()) try { $("tone").focus(); } catch (e) {} }));
  // Bam goi y: thay phan mo dau cu, giu phan nguoi dung da go
  all("#chVe .chip").forEach((x) => x.addEventListener("click", () => { if (busy) return; const b = $("prompt"), t = x.getAttribute("data-t"), old = all("#chVe .chip").map((y) => y.getAttribute("data-t")).find((y) => chu("prompt").startsWith(y)); let rest = old ? chu("prompt").slice(old.length) : chu("prompt"); if (/[^ ]$/.test(t)) rest = ""; b.value = t + rest; say(); show(load()); try { b.focus(); } catch (e) {} }));
  $("edRun").addEventListener("click", () => runEdit()); $("edDown").addEventListener("click", () => taiMay("sua")); $("idDown").addEventListener("click", () => taiMay("the"));
  $("idRun").addEventListener("click", () => { if (busy) { PTCore.dung(); return; } one("anhThe", idArgs(load()), "idRun"); });
  all("#idBg .swt").forEach((x) => x.addEventListener("click", async () => { if (busy) return; say(); const v = x.getAttribute("data-v"); if (v) return mauNen(v); try { const c = await PTCore.chonMau(load().idBg); if (c) mauNen(c); } catch (e) { say("bad", errText(e)); } }));
  xemModel(); setInterval(xemModel, 1500);
  pick("mm", true); pick("inset", true); pick("ext"); pick("safe", true); pick("vien"); pick("lech"); pick("khoNhom"); pick("xuat"); pick("chayTren");
  all("#bNguon .opt").forEach((x) => x.addEventListener("click", () => doiLoat("nguon", x.getAttribute("data-v")))); all("#bXong .opt").forEach((x) => x.addEventListener("click", () => doiLoat("luu", x.getAttribute("data-v") === "luu"))); all("#bExt .opt").forEach((x) => x.addEventListener("click", () => doiLoat("ext", x.getAttribute("data-v"))));
  all(".nd").forEach((x) => x.addEventListener("click", () => bamNhom(x.parentNode)));
  all("#canh .cn").forEach((x) => x.addEventListener("click", () => { if (busy) return; const c = String(load().canh).split(""), i = Number(x.getAttribute("data-i")); c[i] = c[i] === "1" ? "0" : "1"; if (!c.includes("1")) return say("warn", "Phải có ít nhất một cạnh được thêm bleed."); set({ canh: c.join("") }); }));
  all("#mauK .opt").forEach((x) => x.addEventListener("click", async () => { if (busy) return; say(); if (!x.getAttribute("data-v")) return save({ mauV: "" }); try { const c = await PTCore.chonMau(load().mauV || "#ffffff"); if (c) save({ mauV: c }); } catch (e) { say("bad", errText(e)); } }));
  all("#huong .opt").forEach((x) => x.addEventListener("click", (e) => { e.stopPropagation(); if (busy || !cur) return; say(); how.ngang = x.getAttribute("data-v") === "ngang"; if (["both", "fit"].includes(how.by) && how.preset) preset(how.preset); else if (how.by === "both") { [how.w, how.h] = [how.h, how.w]; writeSize(load()); show(load()); } else show(load()); }));
  $("quaBleed").addEventListener("click", () => bamMuc(nay, "bleed")); $("quaKho").addEventListener("click", () => bamMuc(nay, "size")); pick("scale", true); pick("sizeMode"); pick("model");
  all("[data-key]").forEach((t) => t.addEventListener("click", (e) => { const k = t.getAttribute("data-key"); if (t.id === "luuTat") e.stopPropagation(); if (busy) return; set({ [k]: !load()[k] }); if (k === "autoSave" && load().autoSave) moNhom("nLuu"); }));
  setInterval(canhTreo, 2000);
  Object.keys(DROPS).forEach((n) => DROPS[n].boxes.forEach((b) => $(b).addEventListener("click", (e) => { e.stopPropagation(); if (n === "Cau") moNhom("nVe"); openDrop(n); })));
  $("chain").addEventListener("click", () => { const o = load(); if (busy || !o.rs) return; say(); setLock(o.ratio !== "keep"); });
  $("rsOn").addEventListener("click", () => { if (busy) return; say(); openDrop(null); setResample(!load().rs); });
  $("dpi").addEventListener("change", () => { const v = dpiVal(); if (v >= 50 && v <= 1200) save({ dpi: v }); });
  ["rw", "rh", "rd"].forEach((id) => { $(id).addEventListener("input", () => typed(id)); $(id).addEventListener("change", () => { if (!busy) writeSize(load()); }); });
  $("bleed").addEventListener("click", bamBleed);
  $("mmTu").addEventListener("input", () => { if (!busy) goMm(); }); $("mmTu").addEventListener("change", () => setTimeout(xongMm, 250)); $("mmTu").addEventListener("blur", () => setTimeout(xongMm, 250)); enter("mmTu", bamBleed);
  all("#mm .opt").forEach((x) => x.addEventListener("click", () => { if (!busy) { mmGo = false; $("mmTu").value = ""; } }));
  $("saveClose").addEventListener("click", () => saveGo("saveClose", [PTCore.makeStep("luuDong", saveArgs(load()))]));
  $("run").addEventListener("click", chuanGo); enter("dpi", () => { if (!busy) { const v = dpiVal(); if (v >= 50 && v <= 1200) save({ dpi: v }); chuanGo(); } });
  const resize = () => { openDrop(null); one("doiKichThuoc", sizeArgs(load()), "resize"); };
  $("resize").addEventListener("click", resize);
  ["rw", "rh", "rd"].forEach((id) => enter(id, () => { if (!busy && cur) resize(); }));
  all(".many").forEach((b) => b.addEventListener("click", () => openBatch()));
  $("batchBack").addEventListener("click", closeBatch);
  $("batchGo").addEventListener("click", () => runBatch());
  $("ai").addEventListener("click", () => { if (busy) { PTCore.dung(); return; } one("lamNet", netArgs(load()), "ai"); });
  $("play1").addEventListener("click", chayAct); $("aPlay").addEventListener("click", chayAct);
  $("aStop").addEventListener("click", () => { if (rec) stopRec(); else if (busy) PTCore.dung(); });
  $("aRec").addEventListener("click", () => (rec ? stopRec() : startRec()));
  $("aSet").addEventListener("click", newSet); $("aNew").addEventListener("click", () => { if (busy || rec) return; newAct(); startRec(); });
  $("aDel").addEventListener("click", delSel);
  news(); setInterval(news, 60000);
  psd.action.addNotificationListener(["open", "close", "select", "make", "imageSize", "canvasSize", "crop", "convertMode", "save"], () => { if (rec && !busy) setTimeout(() => { try { PTCore.rememberPaths(); } catch (e) {} }, 400); refreshSoon(); });
  psd.action.addNotificationListener(Object.keys(PTCore.CMDS), heard);
  refresh(); if (coTab("prep")) setTimeout(() => doMucNgay(), 1200);
}
document.addEventListener("DOMContentLoaded", init);
if (document.readyState !== "loading") init();
setTimeout(init, 300);
