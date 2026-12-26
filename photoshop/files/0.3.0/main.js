const { entrypoints } = require("uxp");
const psd = require("photoshop");
const DEFAULTS = { dpi: 300, sizeMode: "print", cmyk: true, merge: true, copy: true, mm: 3, guides: true };
const KEY = "prepresstools.chuan";
const $ = (id) => document.getElementById(id);
const all = (q) => Array.from(document.querySelectorAll(q));

function load() {
  try { return Object.assign({}, DEFAULTS, JSON.parse(localStorage.getItem(KEY) || "{}")); }
  catch (e) { return Object.assign({}, DEFAULTS); }
}
function save(change) {
  const o = Object.assign(load(), change);
  try { localStorage.setItem(KEY, JSON.stringify(o)); } catch (e) {}
  fill(o);
}

function fill(o) {
  const seg = (id, v) => all(`#${id} .opt`).forEach((x) => {
    x.className = "opt" + (x.className.includes("last") ? " last" : "") + (x.getAttribute("data-v") === String(v) ? " on" : "");
  });
  seg("mm", o.mm);
  seg("sizeMode", o.sizeMode);
  all(".tog").forEach((t) => {
    const on = !!o[t.getAttribute("data-key")];
    t.className = t.className.replace(/ on\b/, "") + (on ? " on" : "");
    t.querySelector("img").setAttribute("src", `icons/${{ guides: "guide", cmyk: "cmyk", merge: "layers", copy: "copy" }[t.getAttribute("data-key")]}-${on ? "on" : "off"}.png`);
  });
  if (document.activeElement !== $("dpi")) $("dpi").value = String(o.dpi);
  if (!busy) label(o);
}
function label(o) {
  $("bleed").textContent = `Thêm bleed ${PTCore.num(o.mm)} mm`;
  $("run").textContent = "Chuẩn file in";
}

function refresh() {
  let d = null;
  try { d = PTCore.info(); } catch (e) {}
  $("docName").textContent = d ? d.name : "Chưa mở file";
  $("docMeta").textContent = d ? `${d.size}  ·  ${PTCore.num(d.dpi)} dpi` : "Prepress Tools";
  $("docMode").textContent = d ? d.mode.replace(/ \(.*/, "") : "";
  $("docMode").className = !d ? "pill none" : d.mode === "CMYK" ? "pill" : "pill other";
}
let timer = null;
function refreshSoon() { clearTimeout(timer); timer = setTimeout(refresh, 150); }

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

let busy = false;
async function go(fn, btn, res) {
  if (busy) return;
  const dpi = Number($("dpi").value);
  const o = Object.assign(load(), { dpi });
  busy = true;
  say("resBleed"); say("resRun");
  $(btn).textContent = "Đang xử lý...";
  all(".btn").forEach((b) => { b.className += " busy"; });
  try {
    const r = await PTCore[fn](o);
    if (!r.changed) say(res, "ok", r.warn || "File đã chuẩn, không cần đổi.");
    else say(res, r.warn ? "warn" : "ok", [r.copy ? "Xong, bản sao chưa lưu." : "Xong.", r.warn].filter(Boolean).join(" "));
  } catch (e) { say(res, "warn", errText(e)); }
  finally {
    busy = false;
    all(".btn").forEach((b) => { b.className = b.className.replace(/ busy/g, ""); });
    label(load());
    refreshSoon();
  }
}

entrypoints.setup({ panels: { mainPanel: { show() { refreshSoon(); } } } });

let ready = false;
function init() {
  if (ready || !$("run")) return;
  ready = true;
  try { $("ver").textContent = "v" + require("uxp").versions.plugin; } catch (e) {}
  fill(load());
  all("#mm .opt").forEach((x) => x.addEventListener("click", () => save({ mm: Number(x.getAttribute("data-v")) })));
  all("#sizeMode .opt").forEach((x) => x.addEventListener("click", () => save({ sizeMode: x.getAttribute("data-v") })));
  all(".tog").forEach((t) => t.addEventListener("click", () => { const k = t.getAttribute("data-key"); save({ [k]: !load()[k] }); }));
  $("dpi").addEventListener("change", () => { const v = Number($("dpi").value); if (v >= 50 && v <= 1200) save({ dpi: v }); });
  $("bleed").addEventListener("click", () => go("themBleed", "bleed", "resBleed"));
  $("run").addEventListener("click", () => go("chuanFileIn", "run", "resRun"));
  psd.action.addNotificationListener(["open", "close", "select", "make", "imageSize", "canvasSize", "crop", "convertMode", "save"], refreshSoon);
  refresh();
}
document.addEventListener("DOMContentLoaded", init);
if (document.readyState !== "loading") init();
setTimeout(init, 300);
