// Phan xu ly, khong dinh giao dien. Dung chung cho bang cong cu va lenh trong menu.
var PTCore = (() => {
  const ps = require("photoshop");
  const { app, core, action, constants } = ps;

  const MM = [0.5, 100];   // bleed nho nhat va lon nhat, mm
  const MAX_PX = 30000; // gioi han canh cua PSD, TIFF, JPG thong dung
  const MODE_NAMES = {
    RGBColorMode: "RGB", CMYKColorMode: "CMYK", grayscaleMode: "Xám (Grayscale)",
    bitmapMode: "Bitmap", indexedColorMode: "Indexed", labColorMode: "Lab",
    multichannelMode: "Multichannel", duotoneMode: "Duotone"
  };
  const CONVERTIBLE = ["RGBColorMode", "labColorMode", "indexedColorMode"];

  const modeKey = (doc) => {
    const m = String(doc.mode);
    return Object.keys(MODE_NAMES).find((k) => k.toLowerCase() === m.toLowerCase()) || m;
  };
  const modeName = (doc) => MODE_NAMES[modeKey(doc)] || modeKey(doc);
  const num = (n) => String(Math.round(n * 10) / 10).replace(".", ",");
  const num4 = (n) => String(Math.round(n * 10000) / 10000);   // so cho file viec, dau cham
  const num2 = (n) => String(Math.round(n * 100) / 100).replace(".", ",");
  const toCm = (px, dpi) => (px / dpi) * 2.54;
  const cm = (px, dpi) => num(toCm(px, dpi));
  const cmText = (w, h, dpi) => `${cm(w, dpi)} x ${cm(h, dpi)} cm`;
  const size2 = (w, h) => `${num2(w)} × ${num2(h)} cm`;

  const copies = new Map();   // id file do tool tao ra -> id file goc. Buoc sau lam tiep tren do, khong sao them ban nua
  const bleeds = new Map();   // id file -> { w, h: kho thanh pham (cm), mm: bleed da them, c: [tren, phai, duoi, trai] mm, le: phan giay trang chua dau in (mm) }
  const near = (a, b) => Math.abs(a - b) < 0.03;
  const canhCua = (k) => k.c || [k.mm, k.mm, k.mm, k.mm];
  const docCanh = (s) => { const c = /^[01]{4}$/.test(String(s || "")) ? String(s).split("").map(Number) : [1, 1, 1, 1]; return c.some(Boolean) ? c : null; };   // "1010": tren, phai, duoi, trai
  const phu = (k) => { const c = canhCua(k); return [k.w + (c[1] + c[3]) / 10, k.h + (c[0] + c[2]) / 10]; };   // kho gom bleed, chua tinh le dau in

  // Kich thuoc goc va kich thuoc co bleed, de hien trong bang
  function bled(d) {
    const k = bleeds.get(d.id); if (!k) return null; const [w, h] = phu(k), l = (k.le || 0) / 5;
    return near(toCm(d.width, d.resolution), w + l) && near(toCm(d.height, d.resolution), h + l) ? k : null;
  }
  function bleedSize(mm, canh) {
    const d = app.documents.length ? app.activeDocument : null; if (!d) return null;
    const old = bled(d), k = old || { w: toCm(d.width, d.resolution), h: toCm(d.height, d.resolution), mm, c: (docCanh(canh) || [0, 0, 0, 0]).map((x) => x * mm) }, [W, H] = phu(k);
    return { done: !!old, mm: k.mm, w: k.w, h: k.h, W, H, c: canhCua(k), le: k.le || 0, from: size2(k.w, k.h), to: size2(W, H) };
  }

  // ---- Luu thanh file moi canh file goc roi dong ----
  const SAVE = { tif: ["TIFF", "tif"], jpg: ["JPG", "jpg"], psd: ["PSD", "psd"], pdf: ["PDF", "pdf"], pdfx: ["PDF/X", "pdf"] };
  const PDFX = ["[PDF/X-1a:2001]", "PDF/X-1a:2001"], PDFT = ["[High Quality Print]", "High Quality Print"];   // ten mau PDF, moi ban Photoshop nhan mot kieu
  // Ten file se luu. File chua bleed thi tinh theo mm dang chon trong bang
  function tenLuu(ext, mm, doc) {
    const d = doc || (app.documents.length ? app.activeDocument : null); if (!d) return "";
    let base = baseName(d.name); if (copies.has(d.id)) base = base.replace(/_bleed_[\d,]+mm$/, "");   // ban sao do bang nay tao thi ten da co san phan bleed
    const k = bled(d), n = k ? k.mm : Number(mm);
    return `${base}${n ? `_bleed_${num(n)}mm` : ""}.${SAVE[ext][1]}`;
  }

  const risky = new Set();   // id file co layer chua luu ma lenh Bleed da go phang
  const homes = new Map(), picked = new Map();   // homes: id file -> duong dan file goc (ban sao chua co duong dan rieng). picked: thu muc nguoi dung da chi khi bang khong tu mo duoc
  const homeOf = (d) => pathOf(d) || homes.get(d.id) || "";
  function copyOf(doc, srcId) { copies.set(doc.id, srcId); const s = Array.from(app.documents).find((d) => d.id === srcId), h = s ? homeOf(s) : ""; if (h) homes.set(doc.id, h); }
  const parent = (p) => { const m = /^(.*)[\\/][^\\/]*$/.exec(p || ""); return !m ? "" : /^[A-Za-z]:$/.test(m[1]) ? m[1] + "\\" : m[1]; };
  // Mo thu muc theo duong dan. Thu duong dan thuong truoc, vi trong ten co dau #, % thi dang file:/ hay hong
  async function moThuMuc(dir) {
    if (!dir) return null;
    const s = dir.replace(/\\/g, "/"), url = s.startsWith("//") ? `file:${s}` : `file:/${s.replace(/^\/+/, "")}`;
    for (const u of [dir, url, encodeURI(url).replace(/#/g, "%23")]) {
      try { const e = await uxfs().getEntryWithUrl(u); if (e && e.isFolder) return e; } catch (e) {}
    }
    return null;
  }
  // Nguoi dung chon thu muc luu. t la the cua Photoshop de lan sau mo lai duoc, p la duong dan de hien va de phong khi the hong
  async function chonCho() {
    const e = await uxfs().getFolder(); if (!e) return null;
    let t = ""; try { t = await uxfs().createPersistentToken(e); } catch (x) {}
    const p = String(e.nativePath || e.name || ""); daMo.set(p, e); return { p, t: String(t || "") };
  }
  // Mo lai thu muc da chon: thu cai dang cam san, roi the cua Photoshop, roi duong dan. Khong duoc thi tra null
  const daMo = new Map();
  async function moCho(p, t) {
    const con = async (e) => { if (!e || !e.isFolder) return null; await e.getEntries(); return e; };
    for (const f of [() => daMo.get(p), () => (t ? uxfs().getEntryForPersistentToken(t) : null)]) try { const e = await con(await f()); if (e) { daMo.set(p, e); return e; } } catch (x) {}
    daMo.delete(p); const e = await moThuMuc(p); if (e) daMo.set(p, e); return e;
  }
  async function noiLuu(doc, to, tk) {
    if (to) {
      const e = await moCho(to, tk); if (!e) throw new Error(`Không mở được thư mục ${to}. Bấm Lưu vào để chọn lại, file vẫn mở.`);
      return e;
    }
    const dir = parent(homeOf(doc));
    if (picked.has(dir)) return picked.get(dir);
    const e = await moThuMuc(dir); if (e) return e;
    const own = await uxfs().getFolder();   // file chua luu lan nao, hoac thu muc khong tu mo duoc: hoi mot lan
    if (!own) throw new Error("Chưa chọn thư mục để lưu, file vẫn mở.");
    picked.set(dir, own); return own;
  }
  // Khong bao gio de len file da co: trung ten thi them (2), (3)
  async function tenTrong(dir, name) {
    const i = name.lastIndexOf(".");
    for (let n = 1; n < 1000; n++) {
      const t = n < 2 ? name : `${name.slice(0, i)} (${n})${name.slice(i)}`;
      try { await dir.getEntry(t); } catch (e) { return t; }
    }
    throw new Error("Thư mục có quá nhiều file trùng tên.");
  }
  // File vua luu da nam tren dia chua: khong thay file, hoac file 0 byte thi coi nhu chua luu
  async function daLuu(dir, name) {
    for (let i = 0; i < 5; i++) {
      try { const e = await dir.getEntry(name); let n = NaN; try { n = Number((await e.getMetadata()).size); } catch (x) {} if (n !== 0) return true; } catch (e) {}
      await new Promise((r) => setTimeout(r, 200));
    }
    return false;
  }
  // Doc lai PDF vua luu xem co dau PDF/X that khong. File qua lon thi khong doc
  async function laPdfx(file) {
    try {
      let n = 0; try { n = Number((await file.getMetadata()).size); } catch (e) {} if (n > 1.5e8) return true;
      const st = require("uxp").storage, d = await file.read(st.formats ? { format: st.formats.binary } : undefined); if (typeof d === "string") return d.includes("GTS_PDFX");
      const u = new Uint8Array(d), w = Array.from("GTS_PDFX").map((c) => c.charCodeAt(0));
      for (let i = u.length - w.length; i >= 0; i--) { let j = 0; while (j < w.length && u[i + j] === w[j]) j++; if (j === w.length) return true; } return false;
    } catch (e) { return true; }
  }
  async function luuPdf(doc, file, x) {
    let loi = null, xong = false;
    for (const ten of x ? PDFX : PDFT) {
      try { await play({ _obj: "save", as: { _obj: "photoshopPDFFormat", pdfPresetFilename: ten, pdfPreserveEditing: false }, in: { _path: uxfs().createSessionToken(file), _kind: "local" }, documentID: doc.id, copy: true, lowerCase: true }); }
      catch (e) { loi = e; continue; }
      xong = true; if (!x || (await laPdfx(file))) return "";
    }
    if (!xong) throw loi || new Error("Photoshop không lưu được PDF.");
    return "Photoshop lưu PDF thường, chưa đúng chuẩn PDF/X.";
  }
  let inMany = false;
  // o.mo: luu xong van de file mo
  async function luuDong(o) {
    const doc = need(), ext = SAVE[o.ext] ? o.ext : "tif";
    if (!inMany) picked.delete("");
    const srcId = doc.id, keep = risky.has(doc.id), { name, warn } = await luuRa(doc, await noiLuu(doc, o.to, o.tk), ext);
    if (o.mo) return { changed: true, closed: false, saved: true, docId: doc.id, srcId, file: name, name: doc.name, copy: copies.has(doc.id), warn };
    const kho = cmText(doc.width, doc.height, doc.resolution);
    // Da co file moi tren dia thi moi dong. File goc tren dia khong bi dung toi
    if (keep) return { changed: true, closed: false, docId: doc.id, srcId, file: name, name: doc.name, kho, warn: `Đã lưu ${name}. File gốc còn layer chưa lưu nên mình để mở, Undo là thấy lại.` };
    await core.executeAsModal(async () => { await doc.closeWithoutSaving(); }, { commandName: "Đóng file" });
    return { changed: true, closed: true, docId: null, srcId, file: name, name: "", warn, kho };
  }
  // Luu mot ban vao thu muc dir, xem lai file da nam tren dia chua
  async function luuRa(doc, dir, ext) {
    const name = await tenTrong(dir, tenLuu(ext, 0, doc)), file = await dir.createFile(name, { overwrite: false }); let warn = "";
    try {
      await core.executeAsModal(async () => {
        if (ext === "pdf" || ext === "pdfx") warn = await luuPdf(doc, file, ext === "pdfx");
        else if (ext === "jpg") await doc.saveAs.jpg(file, { quality: 12, embedColorProfile: true }, true);
        else if (ext === "psd") await doc.saveAs.psd(file, { layers: true, alphaChannels: true, spotColor: true, embedColorProfile: true, maximizeCompatibility: true }, true);
        else await play({ _obj: "save", as: { _obj: "TIFF", byteOrder: { _enum: "platform", _value: "IBMPC" }, LZWCompression: true, layerCompression: { _enum: "encoding", _value: "RLE" } },
          in: { _path: uxfs().createSessionToken(file), _kind: "local" }, documentID: doc.id, copy: true, lowerCase: true });
      }, { commandName: `Lưu ${name}` });
      if (!(await daLuu(dir, name))) throw new Error("Không thấy file trên đĩa.");
    } catch (e) {
      try { await (await dir.getEntry(name)).delete(); } catch (_) {}
      const x = new Error(`Chưa lưu được ${name}, file vẫn mở. ${(e && e.message) || e}`); if (e && e.number) x.number = e.number; throw x;
    }
    return { name, warn };
  }

  // ---- Chay ca thu muc ----
  const ANH = /\.(jpe?g|png|tiff?|psd|psb|bmp|webp|heic)$/i, gonTen = (n) => String(n).toLowerCase().replace(/\d+/g, (m) => m.padStart(9, "0"));
  // Anh trong thu muc, xep theo ten. bo: so file khong phai anh. co: ten file da nam trong thu muc con se luu vao
  async function lietKe(p, t, sub) {
    const dir = await moCho(p, t); if (!dir) throw new Error(`Không mở được thư mục ${p}. Chọn lại thư mục.`);
    const het = (await dir.getEntries()).filter((e) => !e.isFolder && !/^[.~]/.test(e.name)), ds = het.filter((e) => ANH.test(e.name)).sort((a, b) => (gonTen(a.name) < gonTen(b.name) ? -1 : 1));
    let co = []; if (sub) try { const c = await dir.getEntry(sub); if (c && c.isFolder) co = (await c.getEntries()).map((e) => e.name); } catch (e) {}
    return { ds, bo: het.length - ds.length, co };
  }
  async function layCon(dir, ten) {
    try { const e = await dir.getEntry(ten); if (e && e.isFolder) return e; } catch (e) {}
    return dir.createFolder ? dir.createFolder(ten) : dir.createEntry(ten, { type: require("uxp").storage.types.folder });
  }
  // ds: [{ id, entry }]. o: { p, t: thu muc nguon, to: "" canh file goc, "*" thu muc con ten sub, hoac duong dan; tk; ext }. File goc chi mo ra doc, ket qua luu thanh file moi roi dong
  async function runFolder(steps, ds, o, tell, each, opt) {
    const lam = steps.filter((s) => s.fn !== "luuDong"), by = new Map(ds.map((x) => [x.id, x.entry])), ext = SAVE[o.ext] ? o.ext : "tif", src = await moCho(o.p, o.t);
    if (!src) throw new Error(`Không mở được thư mục ${o.p}. Chọn lại thư mục.`);
    const dich = o.to === "*" ? await layCon(src, o.sub) : o.to ? await moCho(o.to, o.tk) : src; if (!dich) throw new Error(`Không mở được thư mục ${o.to}. Bấm Lưu vào để chọn lại.`);
    const mo = () => Array.from(app.documents);
    return vong(ds.map((x) => x.id), app.documents.length ? app.activeDocument.id : null, tell, each, async (id, noi) => {
      const co = new Set(mo().map((d) => d.id)), e = by.get(id); let doc = null, d = null; noi && noi("Đang mở");
      try {
        try { await core.executeAsModal(async () => { doc = await moTif(e); }, { commandName: `Mở ${e.name}` }); } catch (x) { if (x && x.number === 9) throw x; doc = null; }
        if (!doc) throw new Error("Không mở được file này.");
        if (co.has(doc.id)) throw new Error("File đang mở sẵn trong Photoshop, đã bỏ qua.");
        const r = lam.length ? await runSteps(lam, false, noi, null, opt && opt.boLoi) : { changed: false }; d = (r.docId && mo().find((x) => x.id === r.docId)) || mo().find((x) => x.id === doc.id);
        if (r.closed || !d || co.has(d.id)) return { changed: true, closed: true, docId: null, file: r.file || "", kho: r.kho, warn: r.warn };   // action tu dong file
        noi && noi("Đang lưu"); const kho = cmText(d.width, d.height, d.resolution), hinh = await thumb(96, d.id), s = await luuRa(d, dich, ext);
        return { changed: true, closed: true, docId: null, file: s.name, kho, hinh, loi: r.loi, warn: r.warn || s.warn };
      } finally {
        const thua = doc ? mo().filter((x) => !co.has(x.id) && (x === d || x.id === doc.id || copies.has(x.id))) : [];   // chi dong file do viec nay mo ra, nguoi dung co the vua mo file khac
        if (thua.length) try { await core.executeAsModal(async () => { for (const x of thua) await x.closeWithoutSaving(); }, { commandName: "Đóng file" }); } catch (x) {}
      }
    }, opt);
  }

  // So byte cho 1 pixel, tinh nhu muc Image Size cua Photoshop
  function bytesPerPixel(d) {
    const c = { CMYKColorMode: 4, RGBColorMode: 3, labColorMode: 3 }[modeKey(d)] || 1, B = constants.BitsPerChannelType || {};
    return c * (B.SIXTEEN && d.bitsPerChannel === B.SIXTEEN ? 2 : B.THIRTYTWO && d.bitsPerChannel === B.THIRTYTWO ? 4 : 1);
  }

  function info() {
    if (!app.documents.length) return null;
    const d = app.activeDocument;
    if (!d) return null;
    let prof = "", kenh = 0; try { prof = String(d.colorProfileName || ""); } catch (e) {} try { kenh = Math.max(0, d.channels.length - d.componentChannels.length); } catch (e) {}
    return { id: d.id, name: d.name, w: d.width, h: d.height, dpi: d.resolution, mode: modeName(d), prof, kenh, hist: histOf(d),
      layers: d.layers ? d.layers.length : 1, bpp: bytesPerPixel(d), size: cmText(d.width, d.height, d.resolution) };
  }

  const histOf = (d) => { try { return d.activeHistoryState.id; } catch (e) { return null; } };
  // Moi file dang mo, cho danh sach ap dung hang loat. hasCopy: dang mo ca ban sao do tool tao tu file nay
  function docs() {
    const list = Array.from(app.documents), used = new Set(list.filter((d) => copies.has(d.id)).map((d) => copies.get(d.id))), on = list.length ? app.activeDocument : null;
    return list.map((d) => ({ id: d.id, name: d.name, size: cmText(d.width, d.height, d.resolution), dpi: d.resolution, mode: modeName(d),
      active: !!on && on.id === d.id, copy: copies.has(d.id), hasCopy: used.has(d.id), bleed: (bled(d) || { mm: 0 }).mm, hist: histOf(d) }));
  }

  // Hinh thu nho dang data URL, bo trong id la file dang chon. Khong lay duoc (ban Photoshop cu, dang ban) thi tra null.
  // box: chi lay mot vung { left, top, right, bottom } theo pixel
  async function thumb(max, id, box) {
    const im = ps.imaging, d = !app.documents.length ? null : id == null ? app.activeDocument : Array.from(app.documents).find((x) => x.id === id);
    if (!d || !im || typeof im.getPixels !== "function" || typeof im.encodeImageData !== "function") return null;
    const o = { documentID: d.id, colorSpace: "RGB", colorProfile: "sRGB IEC61966-2.1", componentSize: 8, applyAlpha: true };
    const bw = box ? box.right - box.left : d.width, bh = box ? box.bottom - box.top : d.height; if (box) o.sourceBounds = box;
    if (Math.max(bw, bh) > max) o.targetSize = bw >= bh ? { width: max } : { height: max };
    const get = async () => {
      const px = await im.getPixels(o);
      try { return "data:image/jpeg;base64," + (await im.encodeImageData({ imageData: px.imageData, base64: true })); }
      finally { try { px.imageData.dispose(); } catch (e) {} }
    };
    try { return await get(); } catch (e) {}
    try { let u = null; await core.executeAsModal(async () => { u = await get(); }, { commandName: "Hình thu nhỏ" }); return u; } catch (e) { return null; }
  }

  // batchPlay tra loi trong ket qua chu khong nem loi, nen phai tu kiem tra
  async function play(cmd) {
    cmd._options = { dialogOptions: "dontDisplay" };
    const out = await action.batchPlay([cmd], {});
    const bad = (out || []).find((r) => r && r._obj === "error");
    if (bad) throw new Error(bad.message || "Photoshop không chạy được lệnh " + cmd._obj);
    return out;
  }

  const baseName = (n) => n.replace(/\.[A-Za-z0-9]{2,5}$/, "");

  function plan(doc, o) {
    const dpi = Number(o.dpi);
    if (!(dpi >= 50 && dpi <= 1200)) throw new Error("Độ phân giải phải từ 50 đến 1200 dpi.");
    const mode = modeKey(doc);
    if (mode === "bitmapMode") throw new Error("Ảnh Bitmap (đen trắng 1 bit) không cần chuẩn theo cách này.");
    const resample = o.sizeMode === "print";
    const f = resample ? dpi / doc.resolution : 1;
    const w = Math.round(doc.width * f), h = Math.round(doc.height * f);
    if (Math.max(w, h) > MAX_PX && f > 1)
      throw new Error(`Lên ${dpi} dpi thì ảnh thành ${w} x ${h} px, vượt ${MAX_PX} px. Hãy chọn dpi thấp hơn.`);
    return { dpi, mode, resample, w, h, toCmyk: !!o.cmyk && CONVERTIBLE.includes(mode),
      needRes: Math.abs(doc.resolution - dpi) > 0.01 };
  }

  const KHONGDO = "Chưa đo được lượng mực.";
  async function chuanFileIn(o) {
    if (!app.documents.length) throw new Error("Chưa mở file nào trong Photoshop.");
    const src = app.activeDocument;
    const p = plan(src, o);
    let warn = "";
    const before = { w: src.width, h: src.height, dpi: src.resolution };

    if (o.cmyk && !p.toCmyk && p.mode !== "CMYKColorMode") warn = `Ảnh ${modeName(src)} giữ nguyên hệ màu.`;
    if (p.toCmyk && constants.BitsPerChannelType && src.bitsPerChannel === constants.BitsPerChannelType.THIRTYTWO)
      throw new Error("Ảnh 32 bit không đổi thẳng sang CMYK được. Vào Image > Mode chọn 8 Bits/Channel rồi chạy lại.");
    const muc = Number(o.muc) || 0, nhieu = src.layers.length > 1 || !!(src.layers[0] && src.layers[0].layers && src.layers[0].layers.length), kenh = o.boKenh ? (info() || {}).kenh || 0 : 0, gop = !!o.gop && nhieu;
    if (!p.needRes && !p.toCmyk && !gop && !kenh) {
      if (!muc || p.mode !== "CMYKColorMode") return { changed: false, name: src.name, warn };
      let q = null; try { q = await doMuc(); } catch (e) {}
      if (!q) return { changed: false, name: src.name, warn: warn || KHONGDO }; if (q.max <= muc + 2) return { changed: false, name: src.name, warn };
    }
    if (p.resample && p.needRes && before.dpi < p.dpi * 0.75)
      warn = `Ảnh gốc chỉ ${num(before.dpi)} dpi, nâng lên không nét hơn.`;
    if (!p.resample && p.needRes) warn = `Khổ in đổi thành ${cmText(before.w, before.h, p.dpi)}.`;

    return run(src, { name: baseName(src.name) + "_IN", history: "Chuẩn file in", copy: o.copy }, async (doc) => {
      if (gop) await play({ _obj: "flattenImage" });
      if (kenh) for (const c of Array.from(doc.channels).slice(doc.componentChannels.length)) await c.remove();
      if (p.toCmyk) {
        const visible = Array.from(doc.layers).filter((l) => l.visible);
        const many = visible.length > 1 || (visible.length === 1 && !!visible[0].layers && visible[0].layers.length > 0);
        if (o.merge && many) {
          // Merge Visible bi mo khi layer dang chon la layer an, nen chon layer hien truoc
          await play({ _obj: "select", _target: [{ _ref: "layer", _id: visible[0].id }], makeVisible: false });
          await play({ _obj: "mergeVisible" });
        } else if (!o.merge && many) warn = warn || "Còn nhiều layer, nên xem lại màu.";
        await toCmyk(doc);
      }
      if (p.needRes) {
        const cmd = { _obj: "imageSize", resolution: { _unit: "densityUnit", _value: p.dpi } };
        if (p.resample) {
          cmd.scaleStyles = true;
          cmd.constrainProportions = true;
          cmd.interfaceIconFrameDimmed = { _enum: "interpolationType", _value: "automaticInterpolation" };
        }
        await play(cmd);
      }
      if (Math.abs(doc.resolution - p.dpi) > 0.01) throw new Error("Photoshop chưa đổi được độ phân giải.");
      if (muc && modeKey(doc) === "CMYKColorMode") {
        // Khong do duoc muc thi cac phan kia van giu, chi nhac
        try { const con = await haMuc(doc, muc); if (con > muc + 5) warn = `Chỗ đậm nhất còn ${Math.round(con)}% mực, nên xem lại.`; } catch (e) { warn = [warn, KHONGDO].filter(Boolean).join(" "); }
      }
      return { warn };
    });
  }

  // ---- Luong muc: nap tung kenh C, M, Y, K thanh vung chon roi doc vung chon ra diem anh. Kenh trang la khong muc, nen muc = 100% tru phan duoc chon ----
  const LUOI = 700;
  async function docMuc(doc) {
    const im = ps.imaging; if (!im || typeof im.getSelection !== "function") throw new Error("Bản Photoshop này chưa đọc được lượng mực.");
    const z = Math.min(1, LUOI / Math.max(doc.width, doc.height)), W = Math.max(1, Math.round(doc.width * z)), H = Math.max(1, Math.round(doc.height * z)), tong = new Float32Array(W * H), tb = [];
    for (let i = 1; i <= 4; i++) {
      await play({ _obj: "set", _target: SEL, to: { _ref: "channel", _index: i } });
      let r = null; try { r = await im.getSelection({ documentID: doc.id, sourceBounds: { left: 0, top: 0, right: doc.width, bottom: doc.height }, targetSize: { width: W, height: H } }); } catch (e) { r = null; }
      let cong = 0;
      if (!r) { for (let j = 0; j < tong.length; j++) tong[j] += 100; tb.push(100); continue; }   // khong chon duoc diem nao: kenh nay phu kin muc
      const d = r.imageData, a = await d.getData({ chunky: true }), n = d.components || 1, day = a instanceof Uint8Array || a instanceof Uint8ClampedArray ? 255 : a instanceof Float32Array ? 1 : 32768, b = r.sourceBounds || {}, w = d.width, h = d.height;
      const bl = Number(b.left) || 0, bt = Number(b.top) || 0, bw = (Number(b.right) || doc.width) - bl, bh = (Number(b.bottom) || doc.height) - bt;
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const u = Math.floor((((x + 0.5) / W) * doc.width - bl) / bw * w), v = Math.floor((((y + 0.5) / H) * doc.height - bt) / bh * h), k = u >= 0 && v >= 0 && u < w && v < h ? a[(v * w + u) * n] / day : 0, m = (1 - Math.min(1, k)) * 100;
        tong[y * W + x] += m; cong += m;
      }
      tb.push(cong / tong.length); try { d.dispose(); } catch (e) {}
    }
    await play({ _obj: "set", _target: SEL, to: { _enum: "ordinal", _value: "none" } });
    const s = Array.from(tong).sort((x, y) => y - x);
    return { max: s[Math.floor(s.length * 0.0005)], tb };   // bo qua vai diem le te
  }
  // Do tren file dang mo, xong tra lai nguyen nhu cu, khong them buoc nao vao History
  async function doMuc() {
    const doc = need(); if (modeKey(doc) !== "CMYKColorMode") return null; let r = null;
    await core.executeAsModal(async (ctx) => {
      const s = await ctx.hostControl.suspendHistory({ documentID: doc.id, name: "Đo mực" });
      try { r = await docMuc(doc); } finally { await ctx.hostControl.resumeHistory(s, false); }
    }, { commandName: "Đo lượng mực" });
    return r;
  }
  // Ha tong muc: rut deu C, M, Y o vung den (Selective Color), K giu nguyen, do lai toi khi dat
  async function haMuc(doc, muc) {
    let r = await docMuc(doc); const pc = (v) => ({ _unit: "percentUnit", _value: v });
    for (let i = 0; i < 4 && r.max > muc + 2; i++) {
      const v = -Math.min(100, Math.ceil((r.max - muc) / 3) + 1);
      await play({ _obj: "selectiveColor", presetKind: { _enum: "presetKindType", _value: "presetKindCustom" }, method: { _enum: "correctionMethod", _value: "absolute" }, colorCorrection: [{ _obj: "colorCorrection", colors: { _enum: "colors", _value: "blacks" }, cyan: pc(v), magenta: pc(v), yellowColor: pc(v), black: pc(0) }] });
      const cu = r.max; r = await docMuc(doc); if (cu - r.max < 0.5) break;
    }
    return r.max;
  }

  async function toMode(doc, key) {
    await play({ _obj: "convertMode", to: { _class: key }, merge: false, rasterize: false });
    if (modeKey(doc) !== key) throw new Error(`Photoshop chưa đổi được sang ${MODE_NAMES[key]}.`);
  }
  const toCmyk = (doc) => toMode(doc, "CMYKColorMode");
  const need = () => {
    const d = app.documents.length ? app.activeDocument : null;
    if (!d) throw new Error("Chưa mở file nào trong Photoshop.");
    return d;
  };
  const is32 = (d) => !!constants.BitsPerChannelType && d.bitsPerChannel === constants.BitsPerChannelType.THIRTYTWO;

  async function doiMau(o) {
    const src = need(), key = o.to === "RGB" ? "RGBColorMode" : "CMYKColorMode", mode = modeKey(src);
    if (mode === key) return { changed: false, warn: `File đang là ${o.to} rồi.` };
    if (mode === "bitmapMode" || mode === "multichannelMode") throw new Error(`Ảnh hệ ${modeName(src)} không đổi thẳng được.`);
    if (is32(src)) throw new Error("Ảnh 32 bit chưa làm được. Vào Image > Mode chọn 8 Bits/Channel rồi chạy lại.");
    const warn = src.layers.length > 1 ? "Còn nhiều layer, nên xem lại màu." : "";
    return run(src, { name: `${baseName(src.name)}_${o.to}`, history: `Đổi sang ${o.to}`, copy: o.copy }, async (doc) => {
      await toMode(doc, key); return { warn };
    });
  }

  // Kieu resample, ten va thu tu nhu hop Image Size cua Photoshop
  const METHODS = { auto: "automaticInterpolation", details: "preserveDetailsUpscale", details2: "deepUpscale", smoother: "bicubicSmoother",
    sharper: "bicubicSharper", bicubic: "bicubic", nearest: "nearestNeighbor", bilinear: "bilinear" };
  const same3 = (p, w, h, dpi) => Math.abs(p.w - w) <= 1 && Math.abs(p.h - h) <= 1 && Math.abs(p.dpi - dpi) < 0.01;

  // Tinh kho moi, giong Image Size.
  // o.by: "w" | "h" giu ty le theo canh do (cm); "both" theo ca hai canh (cm); "pct" theo % tung canh;
  //       "fit" thu vua vao kho giay w x h (cm), giu ty le; "dpi" chi doi do phan giai.
  // o.dpi: do phan giai moi, bo trong la giu nguyen. o.rs === false: khong resample, giu nguyen so pixel.
  function sizePlan(d, o) {
    const w0 = d.width, h0 = d.height, d0 = d.resolution, by = o.by || "dpi", W = Number(o.w), H = Number(o.h), rs = o.rs !== false, dpi = o.dpi ? Number(o.dpi) : d0;
    const cw = toCm(w0, d0), ch = toCm(h0, d0), P = (c) => Math.round((c / 2.54) * dpi), ok = (v, lo, hi) => v >= lo && v <= hi;
    if (!ok(dpi, 1, 9999)) throw new Error("Độ phân giải phải từ 1 đến 9999 dpi.");
    if (by === "pct") { if (!ok(W, 1, 1000) || !ok(H, 1, 1000)) throw new Error("Phần trăm phải từ 1 đến 1000."); }
    else if (by !== "dpi") {
      if (by !== "h" && !ok(W, 0.1, 1000)) throw new Error("Chiều rộng phải từ 0,1 đến 1000 cm.");
      if (by !== "w" && !ok(H, 0.1, 1000)) throw new Error("Chiều cao phải từ 0,1 đến 1000 cm.");
    }
    let fw = 1, fh = 1;   // kho in moi so voi kho in cu
    if (by === "w") fw = fh = W / cw; else if (by === "h") fw = fh = H / ch; else if (by === "both") { fw = W / cw; fh = H / ch; } else if (by === "pct") { fw = W / 100; fh = H / 100; }
    else if (by === "fit") fw = fh = Math.min((cw > ch ? Math.max(W, H) : Math.min(W, H)) / cw, (cw > ch ? Math.min(W, H) : Math.max(W, H)) / ch);
    if (!rs) {
      const nd = by === "dpi" ? dpi : d0 / fw, p = { w: w0, h: h0, dpi: nd, up: 1, rs: false, cw: toCm(w0, nd), ch: toCm(h0, nd) };
      if (!ok(nd, 1, 9999)) throw new Error("Khổ này cần độ phân giải ngoài mức Photoshop cho phép.");
      return Object.assign(p, { same: same3(p, w0, h0, d0) });
    }
    let w, h;
    const lech = by === "both" && (o.lech === "trang" || o.lech === "cat") && Math.abs(fw / fh - 1) > 0.004 ? o.lech : "";
    if (lech) {   // thu phong deu roi noi them giay trang, hoac cat bot cho dung kho
      const z = (lech === "trang" ? Math.min : Math.max)(fw, fh), cv = [Math.max(1, P(cw * fw)), Math.max(1, P(ch * fh))], im = [cw * z, ch * z].map(P), lo = lech === "trang" ? Math.min : Math.max;
      const p = { w: cv[0], h: cv[1], iw: Math.max(1, lo(im[0], cv[0])), ih: Math.max(1, lo(im[1], cv[1])), lech, dpi, rs: true, cw: cw * fw, ch: ch * fh }; p.up = p.iw / w0;
      return Object.assign(p, { same: false });
    }
    if (by === "h") { h = P(H); w = Math.round((w0 * h) / h0); } else if (Math.abs(fw - fh) < 1e-9) { w = P(cw * fw); h = Math.round((h0 * w) / w0); } else { w = P(cw * fw); h = P(ch * fh); }
    const p = { w: Math.max(1, w), h: Math.max(1, h), dpi, rs: true, cw: cw * fw, ch: ch * fh };   // cw, ch: kho in (cm) truoc khi lam tron pixel
    p.up = Math.max(p.w / w0, p.h / h0);
    return Object.assign(p, { same: same3(p, w0, h0, d0) });
  }
  async function doiKichThuoc(o) {
    const src = need(), p = sizePlan(src, o), d0 = src.resolution, iw = p.iw || p.w, ih = p.ih || p.h;
    if (Math.max(p.w, p.h, iw, ih) > MAX_PX) throw new Error(`Ảnh thành ${p.w} x ${p.h} px, vượt ${MAX_PX} px.`);
    if (p.same) return { changed: false, warn: "File đang đúng cỡ này rồi." };
    const newDpi = Math.abs(p.dpi - d0) >= 0.01, newPx = p.rs && (iw !== src.width || ih !== src.height);
    const warn = p.up > 1.3 ? `Phóng to ${num(p.up)} lần, nên làm nét AI trước.` : "";
    return run(src, { name: `${baseName(src.name)}_${num2(toCm(p.w, p.dpi))}x${num2(toCm(p.h, p.dpi))}cm`, history: "Đổi kích thước", copy: o.copy }, async (doc) => {
      if (newDpi) await play({ _obj: "imageSize", resolution: { _unit: "densityUnit", _value: p.dpi } });   // chi doi dpi, chua dung toi pixel
      if (newPx) await play({ _obj: "imageSize", width: pxu(iw), height: pxu(ih), scaleStyles: true, constrainProportions: false,
        interfaceIconFrameDimmed: { _enum: "interpolationType", _value: METHODS[o.m] || METHODS.auto } });
      if (p.lech) await play({ _obj: "canvasSize", width: pxu(p.w), height: pxu(p.h), horizontal: { _enum: "horizontalLocation", _value: "center" }, vertical: { _enum: "verticalLocation", _value: "center" }, canvasExtensionColorType: { _enum: "canvasExtensionColorType", _value: "white" } });
      if (Math.abs(doc.width - p.w) > 1 || Math.abs(doc.height - p.h) > 1 || Math.abs(doc.resolution - p.dpi) > 0.05) throw new Error("Photoshop chưa đổi được kích thước.");
      return { warn };
    });
  }
  function sizeLabel(a) {
    const t = { w: () => `Rộng ${num2(a.w)} cm`, h: () => `Cao ${num2(a.h)} cm`, both: () => `${num2(a.w)} × ${num2(a.h)} cm${{ trang: ", chừa trắng", cat: ", cắt cho đầy" }[a.lech] || ""}`, fit: () => `Vừa khổ ${num2(a.w)} × ${num2(a.h)} cm`,
      pct: () => (Math.abs(a.w - a.h) < 0.005 ? `Khổ ${num(a.w)}%` : `Khổ ${num(a.w)} × ${num(a.h)}%`) }[a.by], d = a.dpi ? `${num(a.dpi)} dpi` : "";
    return (t ? [t(), d].filter(Boolean).join(", ") : `Đổi ${d}`) + (a.rs === false ? ", giữ pixel" : "");
  }

  // ---- Undo / Redo theo History cua file dang mo ----
  function histPos(d) {
    const list = Array.from(d.historyStates).filter((x) => !x.snapshot), cur = d.activeHistoryState;
    return { list, i: cur ? list.findIndex((x) => x.id === cur.id) : -1 };
  }
  const histId = () => (app.documents.length ? histOf(app.activeDocument) : null);
  async function buoc(delta) {
    const d = need(), { list, i } = histPos(d), t = i >= 0 ? list[i + delta] : null;
    if (!t) return { moved: false, warn: delta < 0 ? "Không còn bước nào để undo." : "Không còn bước nào để redo." };
    const from = histId(), name = delta < 0 ? list[i].name : t.name;
    await core.executeAsModal(async () => { d.activeHistoryState = t; }, { commandName: delta < 0 ? "Undo" : "Redo" });
    return { moved: true, from, to: histId(), name };
  }

  // ---- Lam net AI: xuat PNG vao thu muc du lieu cua plugin, chuong trinh nen chay model roi tra ve TIFF ----
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  let aiCancel = null;
  function huyNet() { if (aiCancel) aiCancel(); }
  async function readText(dir, name) { try { return String(await (await dir.getEntry(name)).read()); } catch (e) { return ""; } }

  const uxfs = () => require("uxp").storage.localFileSystem;
  // Anh gop cua file dang mo (hoac mot vung cua no) ra PNG sRGB 8 bit
  async function xuatPng(src, png, box) {
    await core.executeAsModal(async () => {
      const t = await src.duplicate(`pt_${Date.now().toString(36)}`, true);
      try {
        app.activeDocument = t;
        if (modeKey(t) !== "RGBColorMode") await toMode(t, "RGBColorMode");
        if (t.layers.length > 1 || !t.layers[0].isBackgroundLayer) await play({ _obj: "flattenImage" });
        if (box) await play({ _obj: "crop", to: { _obj: "rectangle", top: pxu(box.y), left: pxu(box.x), bottom: pxu(box.y + box.h), right: pxu(box.x + box.w) }, angle: { _unit: "angleUnit", _value: 0 }, delete: true, cropAspectRatioModeKey: { _enum: "cropAspectRatioModeClass", _value: "pureAspectRatio" } });
        if (constants.BitsPerChannelType && t.bitsPerChannel !== constants.BitsPerChannelType.EIGHT) await play({ _obj: "convertMode", depth: 8, merge: false, rasterize: false });
        // Ve sRGB de model nhan dung mau. Khong doi duoc thi van dung ICC nam trong PNG.
        try { await t.convertProfile("sRGB IEC61966-2.1", constants.Intent.RELATIVECOLORIMETRIC, true, true); } catch (e) {}
        const opt = { interlaced: false }; if (constants.PNGMethod && constants.PNGMethod.QUICK) opt.method = constants.PNGMethod.QUICK;
        await t.saveAs.png(png, opt, true);
      } finally { try { await t.closeWithoutSaving(); } catch (e) {} try { app.activeDocument = src; } catch (e) {} }
    }, { commandName: "Chuẩn bị ảnh cho AI" });
  }
  // Giao viec cho chuong trinh nen: ghi anh vao, viet file viec, doi tt-<id>.txt bao xong. use(id, dong "xong ...") lay ket qua, roi don sach.
  const secs = (n) => (n > 90 ? `, còn ${Math.round(n / 60)} phút` : n > 0 ? `, còn ${n} giây` : "");
  async function giaoViec(prepare, lines, word, tell, use) {
    const dir = await uxfs().getDataFolder(), id = "a" + Date.now().toString(36);
    for (const f of await dir.getEntries()) if (/^(in|out|viec|tt|huy|tam)-/.test(f.name)) { try { await f.delete(); } catch (e) {} }
    if (prepare) { tell && tell("Đang chuẩn bị ảnh..."); await prepare(await dir.createFile(`in-${id}.png`, { overwrite: true })); }
    let stop = false; aiCancel = () => { stop = true; };
    const clean = async () => { for (const f of await dir.getEntries()) if (f.name.includes(`-${id}`)) { try { await f.delete(); } catch (e) {} } };
    try {
      const v = await dir.createFile(`viec-${id}.txt`, { overwrite: true }); await v.write(lines.concat("het", "").join("\n"));
      const t0 = Date.now(); let seen = false, told = false, line = "";
      for (;;) {
        await wait(600);
        const s = await readText(dir, `tt-${id}.txt`), ln = s.split("\n")[0];
        if (/\nhet/.test(s)) {
          seen = true;
          if (ln.startsWith("xong")) { line = ln; break; }
          if (ln.startsWith("huy")) throw new Error("Đã hủy.");
          if (ln.startsWith("loi")) throw new Error(ln.slice(4));
          const m = /^chay (\d+) (-?\d+)/.exec(ln);
          if (m && tell && !stop) tell(`${word} ${m[1]}%${secs(Number(m[2]))}`);
        }
        if (stop && !told) { told = true; tell && tell("Đang hủy..."); const h = await dir.createFile(`huy-${id}.txt`, { overwrite: true }); await h.write("huy"); if (!seen) throw new Error("Đã hủy."); }
        if (!seen && Date.now() - t0 > 25000) throw new Error("Chưa thấy chương trình AI trả lời. Hãy chạy lại bộ cài mới nhất một lần.");
      }
      return use ? await use(dir, id, line) : line;
    } finally { aiCancel = null; if (!stop) await clean(); }
  }
  // Mo TIFF ket qua. Goi trong executeAsModal.
  async function moTif(tif) {
    const before = new Set(Array.from(app.documents).map((x) => x.id)); let d = null;
    try { await play({ _obj: "open", null: { _path: uxfs().createSessionToken(tif), _kind: "local" } }); d = Array.from(app.documents).find((x) => !before.has(x.id)); } catch (e) {}
    return d || app.open(tif);
  }
  function canAi(src) {
    const mode = modeKey(src);
    if (mode === "bitmapMode" || mode === "multichannelMode") throw new Error(`Ảnh hệ ${modeName(src)} chưa làm được. Đổi sang RGB trước.`);
    if (is32(src)) throw new Error("Ảnh 32 bit chưa làm được. Vào Image > Mode chọn 8 Bits/Channel rồi chạy lại.");
    return mode;
  }

  // ---- Doc pixel, ghi PNG, doc TIFF bang tay: cho o xem thu, khong phai mo file nao trong Photoshop ----
  const nhi = () => (require("uxp").storage.formats || {}).binary, RGB8 = { colorSpace: "RGB", colorProfile: "sRGB IEC61966-2.1" };
  let bangCrc = null;
  function crc(b, from, to) {
    if (!bangCrc) { bangCrc = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; bangCrc[n] = c >>> 0; } }
    let c = 0xffffffff; for (let i = from; i < to; i++) c = bangCrc[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0;
  }
  // PNG khong nen (khoi "stored"): ghi rat nhanh, file chi dung mot lan
  function pngOf(w, h, rgb) {
    const row = w * 3 + 1, len = row * h, nb = Math.ceil(len / 65535), zl = 2 + len + nb * 5 + 4, out = new Uint8Array(8 + 25 + 12 + zl + 12), raw = new Uint8Array(len);
    for (let y = 0; y < h; y++) raw.set(rgb.subarray(y * w * 3, (y + 1) * w * 3), y * row + 1);
    let p = 8; out.set([137, 80, 78, 71, 13, 10, 26, 10]); const u32 = (v) => { out[p++] = v >>> 24; out[p++] = (v >>> 16) & 255; out[p++] = (v >>> 8) & 255; out[p++] = v & 255; };
    const chunk = (ten, n, fill) => { u32(n); const a = p; for (const c of ten) out[p++] = c.charCodeAt(0); fill(); u32(crc(out, a, p)); };
    chunk("IHDR", 13, () => { u32(w); u32(h); out.set([8, 2, 0, 0, 0], p); p += 5; });
    chunk("IDAT", zl, () => {
      out[p++] = 0x78; out[p++] = 1;
      for (let i = 0; i < nb; i++) { const s = raw.subarray(i * 65535, Math.min(len, (i + 1) * 65535)), n = s.length; out.set([i === nb - 1 ? 1 : 0, n & 255, n >> 8, ~n & 255, (~n >> 8) & 255], p); out.set(s, p + 5); p += 5 + n; }
      let a = 1, b = 0; for (let i = 0; i < len;) { const e = Math.min(len, i + 3800); for (; i < e; i++) { a += raw[i]; b += a; } a %= 65521; b %= 65521; } u32(((b << 16) | a) >>> 0);
    });
    chunk("IEND", 0, () => {}); return out;
  }
  // Doc TIFF do chuong trinh AI ghi: RGB 8 bit, khong nen, chia dai
  function docTif(b) {
    const v = new DataView(b.buffer, b.byteOffset, b.byteLength), n = v.getUint16(8, true), T = {}; if (v.getUint16(0, true) !== 0x4949) throw new Error("Không đọc được ảnh xem thử.");
    for (let i = 0; i < n; i++) { const q = 10 + i * 12; T[v.getUint16(q, true)] = [v.getUint32(q + 4, true), v.getUint32(q + 8, true)]; }
    const w = T[256][1], h = T[257][1], [k, at] = T[273], rgb = new Uint8Array(w * h * 3); let p = 0;
    for (let i = 0; i < k; i++) { const o = k === 1 ? at : v.getUint32(at + 4 * i, true), c = k === 1 ? T[279][1] : v.getUint32(T[279][1] + 4 * i, true); rgb.set(b.subarray(o, o + Math.min(c, rgb.length - p)), p); p += c; }
    return { w, h, rgb };
  }
  function b64(b) { const A = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/", s = []; for (let i = 0; i < b.length; i += 3) { const x = (b[i] << 16) | ((b[i + 1] || 0) << 8) | (b[i + 2] || 0); s.push(A[x >> 18] + A[(x >> 12) & 63] + (i + 1 < b.length ? A[(x >> 6) & 63] : "=") + (i + 2 < b.length ? A[x & 63] : "=")); } return s.join(""); }
  // Pixel cua mot vung (box: x, y, w, h; bo trong la ca file), canh dai khong qua max
  async function layPixel(d, box, max) {
    const o = Object.assign({ documentID: d.id, componentSize: 8, applyAlpha: true }, RGB8), w = box ? box.w : d.width, h = box ? box.h : d.height; if (box) o.sourceBounds = { left: box.x, top: box.y, right: box.x + box.w, bottom: box.y + box.h };
    if (max && Math.max(w, h) > max) o.targetSize = w >= h ? { width: max } : { height: max };
    const get = async () => {
      const im = (await ps.imaging.getPixels(o)).imageData;
      try { const a = await im.getData({ chunky: true }), W = im.width, H = im.height, n = im.components || Math.round(a.length / (W * H)); if (n === 3) return { w: W, h: H, rgb: new Uint8Array(a) }; const rgb = new Uint8Array(W * H * 3); for (let i = 0; i < W * H; i++) for (let k = 0; k < 3; k++) rgb[i * 3 + k] = a[i * n + (n < 3 ? 0 : k)]; return { w: W, h: H, rgb }; }
      finally { try { im.dispose(); } catch (e) {} }
    };
    try { return await get(); } catch (e) {}
    let r = null; await core.executeAsModal(async () => { r = await get(); }, { commandName: "Đọc ảnh" }); return r;
  }
  async function anhUrl(m) {
    try { const im = await ps.imaging.createImageDataFromBuffer(m.rgb, Object.assign({ width: m.w, height: m.h, components: 3, chunky: true }, RGB8)); try { return "data:image/jpeg;base64," + (await ps.imaging.encodeImageData({ imageData: im, base64: true })); } finally { try { im.dispose(); } catch (e) {} } }
    catch (e) { return "data:image/png;base64," + b64(pngOf(m.w, m.h, m.rgb)); }
  }
  // Lay mot vung de dua cho AI. File RGB doc thang pixel; he khac thi xuat qua ban sao: co ban Photoshop doc pixel file CMYK la tat ngang
  async function layO(d, box, max) {
    if (modeKey(d) === "RGBColorMode") { const m = await layPixel(d, box, max); return { ghi: ghiPng(m), z: (box ? box.w : d.width) / m.w, truoc: () => anhUrl(m) }; }
    return { ghi: (png) => xuatPng(d, png, box), z: 1, truoc: () => thumb(1200, d.id, box ? { left: box.x, top: box.y, right: box.x + box.w, bottom: box.y + box.h } : null) };
  }
  const ghiPng = (m) => (png) => png.write(pngOf(m.w, m.h, m.rgb).buffer, { format: nhi() });

  // scale: 2, 4, hoac 300 (vua du 300 dpi). Tra ve AI phong may lan, dpi cuoi, va du = anh da du san
  function netKeo(dpi, scale) { const s = Number(scale); if (s !== 300) return { ai: s, dpi: dpi * s, du: false }; const k = 300 / dpi, ai = k > 2.01 ? 4 : 2; return { ai, dpi: Math.min(300, dpi * ai), du: k <= 1.01 }; }
  const netLines = (o, ai, dpi) => [`scale=${ai}`, `model=${o.model === "ky" ? "ky" : "nhanh"}`, `dpi=${dpi}`].concat(o.loai === "ve" ? ["loai=ve"] : [], Number(o.hat) ? [`hat=${Number(o.hat)}`] : [], Number(o.gat) ? [`gat=${Number(o.gat)}`] : []);
  // Lam thu mot o nho, tra ve hinh truoc va sau, khong dung toi file
  async function thuNet(o, box, tell) {
    const d = need(); canAi(d); const ai = netKeo(d.resolution, o.scale).ai, m = await layO(d, box);
    return giaoViec(m.ghi, netLines(o, ai, 72), "Đang làm thử", tell, async (dir, id, line) => {
      const r = docTif(new Uint8Array(await (await dir.getEntry(`out-${id}.tif`)).read({ format: nhi() })));
      return { truoc: await m.truoc(), sau: await anhUrl(r), w: r.w, h: r.h, secs: Number(line.split(" ")[3]) || 0 };
    });
  }
  async function lamNet(o, tell) {
    const src = need(), mode = canAi(src), dpi = src.resolution, K = netKeo(dpi, o.scale), scale = K.ai, W = src.width * scale, H = src.height * scale;
    if (scale !== 2 && scale !== 4) throw new Error("Chọn 2x hoặc 4x.");
    if (K.du) return { changed: false, name: src.name, warn: "Ảnh đã đủ 300 dpi, không cần làm nét." };
    if (Math.max(W, H) > MAX_PX || W * H * 3 > 4e9) throw new Error(`Ảnh sẽ thành ${W} x ${H} px, quá lớn. ${scale === 4 ? "Chọn 2x." : "Ảnh này đủ lớn rồi."}`);
    const srcId = src.id, base = baseName(src.name), bleed = bleeds.get(src.id);
    return giaoViec((png) => xuatPng(src, png), netLines(o, scale, dpi * scale), "Đang làm nét", tell, async (dir, id, line) => {
      tell && tell("Đang mở kết quả...");
      const tif = await dir.getEntry(`out-${id}.tif`); let r;
      await core.executeAsModal(async () => {
        const d = await moTif(tif), doc = await d.duplicate(`${base}_net${Number(o.scale) === 300 ? "300dpi" : `${scale}x`}`);   // tach khoi file tam trong thu muc plugin
        await d.closeWithoutSaving();
        app.activeDocument = doc;
        if (mode === "CMYKColorMode") await toCmyk(doc); else if (mode === "grayscaleMode") await toMode(doc, "grayscaleMode");
        if (Math.abs(doc.resolution - dpi * scale) > 0.5) await play({ _obj: "imageSize", resolution: { _unit: "densityUnit", _value: dpi * scale } });
        if (K.dpi < dpi * scale - 0.5) await play({ _obj: "imageSize", resolution: { _unit: "densityUnit", _value: K.dpi }, scaleStyles: true, constrainProportions: true, interfaceIconFrameDimmed: { _enum: "interpolationType", _value: "bicubicSharper" } });   // AI phong du, dua ve dung 300 dpi
        copyOf(doc, srcId); if (bleed) bleeds.set(doc.id, bleed);
        r = { secs: Number(line.split(" ")[3]) || 0, changed: true, name: doc.name, w: doc.width, h: doc.height, dpi: doc.resolution, mode: modeName(doc), copy: true, docId: doc.id, srcId,
          warn: K.dpi < 299 && Number(o.scale) === 300 ? `Ảnh gốc quá nhỏ, phóng hết cỡ mới được ${num(K.dpi)} dpi.` : mode === "CMYKColorMode" ? "Chữ đen có thể thành 4 màu, nên xem lại." : "" };
      }, { commandName: "Mở ảnh đã làm nét" });
      return r;
    });
  }

  // ---- Sua anh bang AI: gui vung chon (kem vien xung quanh cho AI hieu boi canh), nhan ve mot layer rieng co mask theo vung chon ----
  // Khung bao vung chon theo pixel, null la khong chon gi
  async function vungChon(doc) {
    let b = null;
    try { const s = doc.selection && doc.selection.bounds; if (s && s.right > s.left) b = [s.left, s.top, s.right, s.bottom]; } catch (e) {}
    if (!b) try {
      const r = (await action.batchPlay([{ _obj: "get", _target: [{ _property: "selection" }, { _ref: "document", _id: doc.id }], _options: { dialogOptions: "dontDisplay" } }], {}))[0], s = r && r.selection;
      const v = (u) => (typeof u === "number" ? u : u._unit === "distanceUnit" ? (u._value * doc.resolution) / 72 : u._value);
      if (s && s.left !== undefined) b = [s.left, s.top, s.right, s.bottom].map(v);
    } catch (e) {}
    if (!b) return null;
    const x = Math.max(0, Math.floor(b[0])), y = Math.max(0, Math.floor(b[1])), X = Math.min(doc.width, Math.ceil(b[2])), Y = Math.min(doc.height, Math.ceil(b[3]));
    return X - x >= 2 && Y - y >= 2 ? { x, y, w: X - x, h: Y - y } : null;
  }
  // Noi khung ra cho AI thay boi canh, nhung khong qua rong de vung chon con du chi tiet
  function khung(doc, s, kind) {
    if (!s) return { x: 0, y: 0, w: doc.width, h: doc.height };
    const k = kind === "net" ? 0.04 : kind === "mau" ? 0 : 0.35, m = Math.round(Math.max(s.w, s.h) * k) + (kind === "mau" ? 0 : 24), min = kind === "net" || kind === "mau" ? 64 : 512;
    const side = (p, n, all) => { const want = Math.min(all, Math.max(n + 2 * m, min)), a = Math.max(0, Math.min(all - want, Math.round(p + n / 2 - want / 2))); return [a, want]; };
    const [x, w] = side(s.x, s.w, doc.width), [y, h] = side(s.y, s.h, doc.height); return { x, y, w, h };
  }
  const TONE = {
    auto: ["Tự động", "Professionally color correct this photo: neutral white balance, balanced exposure, clean contrast, natural vivid colors"], am: ["Ấm", "Make the color tone of this photo warmer and slightly golden, natural and pleasant"],
    lanh: ["Lạnh", "Make the color tone of this photo cooler and slightly blue, clean and modern"], tuoi: ["Tươi", "Make the colors of this photo brighter, fresher and more vibrant, natural looking"],
    diu: ["Dịu", "Give this photo a soft muted pastel color tone with gentle contrast"], monan: ["Món ăn", "Color grade this food photo so the food looks fresh, rich and appetizing, warm light, vivid colors"], da: ["Da người", "Color correct this portrait so the skin tone looks healthy, even and natural, neutral white balance"]
  };
  const GIU = [["Bố cục", "bố cục"], ["Khuôn mặt", "khuôn mặt"], ["Chữ", "toàn bộ chữ"], ["Ánh sáng", "ánh sáng và bóng đổ"]];   // nhac AI giu nguyen, giu: "1100" ung voi tung muc
  const KEEP = "Keep every object, shape, text and the composition exactly the same, change only the colors and light.";
  function cauLenh(o) {
    const t = String(o.prompt || "").replace(/\s+/g, " ").trim().slice(0, 600);
    if (o.kind === "ve") { if (!t) throw new Error("Gõ điều muốn sửa trước đã."); const g = GIU.filter((_, i) => String(o.giu || "")[i] === "1").map((x) => x[1]); return /giữ nguyên|keep/i.test(t) && !g.length ? t : `${t.replace(/[.\s]+$/, "")}. Giữ nguyên ${g.concat("mọi thứ khác").join(", ")}.`; }
    if (o.kind === "mau") { const k = TONE[o.tone]; if (!t && !k) throw new Error("Chọn hoặc gõ tông màu trước đã."); return `${t ? `Chỉnh tông màu của ảnh này: ${t.replace(/[.\s]+$/, "")}` : k[1]}. ${KEEP}`; }
    if (o.kind === "phuc") {
      const p = [o.fixOld !== false && "Restore this old damaged photo: remove all scratches, creases, tears, stains, dust and faded areas and rebuild the missing parts naturally.", o.fixTorn && "Repair the torn corners and missing edges, continue the photo naturally so it fills the whole frame with no blank paper, holes or borders.", o.fixSharp !== false && "Make it clean, sharp and clear, with natural skin, hair and fabric detail.", o.fixColor ? "Colorize it with realistic natural colors." : "Keep the original color tones."];
      if (!o.fixOld && !o.fixSharp && !o.fixColor && !o.fixTorn) throw new Error("Bật ít nhất một mục phục chế.");
      return p.filter(Boolean).concat("Keep the same person, face, expression, pose, clothes and framing.").join(" ");
    }
    return "Enhance this photo: make it sharp and highly detailed with realistic fine textures such as fabric weave, hair, skin pores and surface grain. Keep every object, shape, text, color and the composition exactly the same.";
  }
  const EDIT = { ve: ["AI vẽ lại", "Đang vẽ lại"], mau: ["AI chỉnh màu", "Đang chỉnh màu"], net: ["Làm nét vùng", "Đang làm nét"], them: ["AI thêm chi tiết", "Đang thêm chi tiết"], phuc: ["Phục chế ảnh", "Đang phục chế"] };
  function editLabel(a) { const p = String(a.prompt || "").replace(/\s+/g, " ").trim().replace(/[.\s]+$/, ""), t = a.kind === "ve" ? p : a.kind === "mau" ? p || (TONE[a.tone] || [""])[0] : ""; return EDIT[a.kind][0] + (t ? `: ${t.length > 40 ? t.slice(0, 39).trim() + "…" : t}` : ""); }
  async function suaAnh(o, tell) {
    const src = need(), mode = canAi(src), kind = EDIT[o.kind] ? o.kind : "ve", prompt = kind === "net" ? "" : cauLenh(o), sel = o.ca ? null : await vungChon(src), b = khung(src, sel, kind);
    if (b.w * b.h > 1.5e8) throw new Error("Vùng quá lớn cho AI. Hãy khoanh một vùng nhỏ hơn.");
    const lines = [`kieu=${kind}`, `dpi=${src.resolution}`, `lenh=${prompt}`, `giong=${1 + Math.floor(Math.random() * 2e9)}`, `ban=${kind !== "net" && kind !== "mau" ? Math.min(3, Math.max(1, Number(o.n) || 1)) : 1}`,
      `manh=${kind === "net" ? 0.5 : (Number(o.str) || 75) / 100}`, "model=ky"].concat(sel ? `chon=${sel.x - b.x} ${sel.y - b.y} ${sel.w} ${sel.h}` : []);
    const name = editLabel(Object.assign({}, o, { kind })), xem = { left: b.x, top: b.y, right: b.x + b.w, bottom: b.y + b.h }, truoc = o.xem ? await thumb(XEM, src.id, xem) : null;
    return giaoViec((png) => xuatPng(src, png, sel ? b : null), lines, EDIT[kind][1], tell, async (dir, id, line) => {
      tell && tell("Đang đưa vào layer...");
      const tifs = (await dir.getEntries()).filter((f) => f.name.startsWith(`out-${id}`) && /\.tif$/.test(f.name)).sort((x, y) => x.name.length - y.name.length || (x.name < y.name ? -1 : 1)), took = Number(line.split(" ")[3]) || 0;
      if (!Array.from(app.documents).some((d) => d.id === src.id)) throw new Error("File đã đóng trong lúc AI chạy.");
      const lop = [], sau = [], r = await run(src, { name: "", history: name, copy: false }, async (doc) => {
        for (let i = tifs.length - 1; i >= 0; i--) {
          const d = await moTif(tifs[i]);
          try {
            app.activeDocument = d; if (modeKey(doc) === "CMYKColorMode") await toCmyk(d); else if (modeKey(d) !== modeKey(doc)) await toMode(d, modeKey(doc) === "indexedColorMode" ? "RGBColorMode" : modeKey(doc));
            const l = await d.layers[0].duplicate(doc); app.activeDocument = doc;
            await datLayer(doc, l, b, tifs.length > 1 ? `${name} (${i + 1})` : name, true);
            if (sel) await maskVung(doc, sel, kind, o.mep);
            const mo = Number(o.mo) || 100; if (mo < 100) { try { l.opacity = mo; } catch (e) {} }
            lop[i] = l.id; if (o.xem) sau[i] = await thumb(XEM, doc.id, xem);   // chup tung ban de so ngay tren bang
            if (i) l.visible = false;
          } finally { try { await d.closeWithoutSaving(); } catch (e) {} app.activeDocument = doc; }
        }
        return { secs: took, area: b.w * b.h, n: tifs.length, xem: { lop, sau, truoc, box: b }, warn: mode === "indexedColorMode" ? "Ảnh Indexed nên màu có thể lệch." : "" };
      });
      return r;
    });
  }
  const XEM = 1800;   // canh dai cua hinh so truoc va sau
  // Hien mot trong cac ban, tat cac ban con lai. k = -1: tat het, thay anh goc
  const hienBan = (docId, lop, k) => {
    const d = Array.from(app.documents).find((x) => x.id === docId); if (!d) throw new Error("File đã đóng.");
    return run(d, { name: "", history: k < 0 ? "Xem ảnh gốc" : `Chọn bản ${k + 1}`, copy: false }, async (doc) => { lop.forEach((id, i) => { const l = Array.from(doc.layers).find((x) => x.id === id); if (l) l.visible = i === k; }); });
  };
  // Trong cac layer da tao, layer nao con va layer nao dang hien. null: khong con cai nao
  function xemBan(docId, lop) { const d = Array.from(app.documents).find((x) => x.id === docId); if (!d) return null; const L = lop.map((id) => Array.from(d.layers).find((x) => x.id === id)); return L.some(Boolean) ? { con: L.map(Boolean), on: L.findIndex((x) => x && x.visible) } : null; }

  // Chon vung nhanh: chu, nen, mat, het (bo chon)
  async function chonVung(kieu, tell) {
    const d = need(), lam = (ten, f) => core.executeAsModal(f, { commandName: ten });
    if (kieu === "het") return lam("Bỏ chọn", () => play({ _obj: "set", _target: SEL, to: { _enum: "ordinal", _value: "none" } }));
    if (kieu !== "mat") return lam(kieu === "nen" ? "Chọn nền" : "Chọn chủ thể", async () => { await play({ _obj: "autoCutout", sampleAllLayers: true }); if (kieu === "nen") await play({ _obj: "inverse" }); });
    const m = await layO(d, null, 1400), z = m.z, s = (await giaoViec(m.ghi, ["kieu=mat"], "Đang tìm mặt", tell)).split(" ").slice(1).map(Number);
    if (!s[0]) throw new Error("Không thấy mặt người trong ảnh. Bạn khoanh tay bằng Lasso nhé.");
    const [, x, y, w, h] = s.map((v) => v * z); return lam("Chọn khuôn mặt", () => play({ _obj: "set", _target: SEL, to: { _obj: "ellipse", left: pxu(Math.max(0, x - w * 0.1)), top: pxu(Math.max(0, y - h * 0.14)), right: pxu(Math.min(d.width, x + w * 1.1)), bottom: pxu(Math.min(d.height, y + h * 1.1)) }, antiAlias: true }));
  }

  // ---- Tinh chinh tay bang lop chinh mau cua Photoshop. So dang dung nam ngay trong ten lop, mo lai file van doc duoc ----
  const dau = (v) => (v > 0 ? "+" : "") + v, KEOKIEU = { _enum: "presetKindType", _value: "presetKindCustom" };
  const TAY = [["Sáng, tương phản", ["sang", "tuong"], (v) => ({ _obj: "brightnessEvent", brightness: Math.round(v.sang * 0.8), center: v.tuong < 0 ? Math.round(v.tuong / 2) : v.tuong, useLegacy: false })],
    ["Đậm màu", ["dam"], (v) => ({ _obj: "hueSaturation", presetKind: KEOKIEU, colorize: false, adjustment: [{ _obj: "hueSatAdjustmentV2", hue: 0, saturation: Math.round(v.dam * 0.7), lightness: 0 }] })],
    ["Ấm, lạnh", ["am"], (v) => ({ _obj: "colorBalance", shadowLevels: [0, 0, 0], midtoneLevels: [Math.round(v.am * 0.35), 0, -Math.round(v.am * 0.45)], highlightLevels: [0, 0, 0], preserveLuminosity: true })]];
  const TAY0 = { sang: 0, tuong: 0, dam: 0, am: 0 }, lopTay = (d, ten) => Array.from(d.layers).find((l) => String(l.name).startsWith(`Chỉnh tay: ${ten} `));
  function docTay(d) { const r = Object.assign({}, TAY0); if (d) TAY.forEach(([ten, k]) => { const l = lopTay(d, ten); if (l) String(l.name).slice(12 + ten.length).split(" ").forEach((v, i) => { if (k[i]) r[k[i]] = Number(v) || 0; }); }); return r; }
  const tayNow = () => (app.documents.length ? docTay(app.activeDocument) : Object.assign({}, TAY0));
  const chonLop = (l) => play({ _obj: "select", _target: [{ _ref: "layer", _id: l.id }], makeVisible: false }), CHINH = [{ _ref: "adjustmentLayer", _enum: "ordinal", _value: "targetEnum" }];
  async function datChinh(doc, l, ten, obj) {   // sua lop chinh mau l, chua co thi tao moi tren layer dang chon
    if (l) { await chonLop(l); await play({ _obj: "set", _target: CHINH, to: obj }); } else { await play({ _obj: "make", _target: [{ _ref: "adjustmentLayer" }], using: { _obj: "adjustmentLayer", type: obj } }); l = doc.activeLayers[0]; }
    l.name = ten; return l;
  }
  async function chinhTay(o) {
    const d = need(), mode = modeKey(d), v = Object.assign({}, TAY0); Object.keys(v).forEach((k) => { v[k] = Math.max(-100, Math.min(100, Math.round(Number(o[k]) || 0))); });
    if (mode !== "RGBColorMode" && mode !== "CMYKColorMode") throw new Error(`Ảnh hệ ${modeName(d)} chưa chỉnh được. Đổi sang RGB trước.`);
    return run(d, { name: "", history: "Tinh chỉnh tay", copy: false }, async (doc) => {
      for (const [ten, k, obj] of TAY) {
        const l = lopTay(doc, ten), t = `Chỉnh tay: ${ten} ${k.map((x) => dau(v[x])).join(" ")}`; if (k.every((x) => !v[x])) { if (l) await l.delete(); continue; }
        if (l && l.name === t) continue; if (!l && doc.layers[0]) await chonLop(doc.layers[0]); await datChinh(doc, l, t, obj(v));
      }
    });
  }
  const tayLabel = (a) => `Tinh chỉnh ${[["sang", "sáng"], ["tuong", "tương phản"], ["dam", "đậm màu"], ["am", "ấm lạnh"]].filter(([k]) => a[k]).map(([k, t]) => `${t} ${dau(a[k])}`).join(", ") || "về 0"}`;

  // Dua layer vua chep sang len tren cung, dung vi tri vung, dat ten
  async function datLayer(doc, l, b, name, show) {
    const top = doc.layers[0], P = constants.ElementPlacement;
    if (top && top.id !== l.id && P) { try { await l.move(top, P.PLACEBEFORE); } catch (e) {} }
    const q = l.bounds, dx = b.x - q.left, dy = b.y - q.top; if (dx || dy) await l.translate(dx, dy);
    l.name = name; if (!show) l.visible = false;
    await play({ _obj: "select", _target: [{ _ref: "layer", _id: l.id }], makeVisible: false });
  }
  // Mask theo vung chon, vien mem mot chut cho khoi lo duong ghep, xong thi tra lai vung chon de nguoi dung thu cau lenh khac
  // mep: 0 sac, 1 mem, 2 rat mem; bo trong thi tu tinh theo kieu
  async function maskVung(doc, sel, kind, mep) {
    const to = Math.max(sel.w, sel.h), f = mep != null ? [0.5, Math.max(2, Math.min(30, Math.round(to * 0.01))), Math.max(8, Math.min(140, Math.round(to * 0.05)))][mep] : kind !== "net" && kind !== "mau" ? Math.max(2, Math.min(40, Math.round(Math.max(sel.w, sel.h) * 0.012))) : 1.5;
    await play({ _obj: "duplicate", _target: SEL, name: "pt_vung" });
    if (f >= 2) await play({ _obj: "expand", by: pxu(Math.round(f / 2)), selectionModifyEffectAtCanvasBounds: false });
    await play({ _obj: "feather", radius: pxu(f), selectionModifyEffectAtCanvasBounds: false });
    await play({ _obj: "make", new: { _class: "channel" }, at: { _ref: "channel", _enum: "channel", _value: "mask" }, using: { _enum: "userMaskEnabled", _value: "revealSelection" } });
    await play({ _obj: "set", _target: SEL, to: { _ref: "channel", _name: "pt_vung" } }); await play({ _obj: "delete", _target: [{ _ref: "channel", _name: "pt_vung" }] });
  }

  // ---- Anh the: AI tach nguoi, canh dau vao khung; Photoshop dat lop mau nen phia sau va xep to in ----
  // kho: rong, cao (cm), dau chiem bao nhieu phan chieu cao (dinh toc toi cam), khoang trong tren dau
  const THE = { "2x3": [2, 3, 0.6, 0.1], "3x4": [3, 4, 0.6, 0.1], "3.5x4.5": [3.5, 4.5, 0.74, 0.08], "4x6": [4, 6, 0.56, 0.11], "5x5": [5, 5, 0.6, 0.14] };
  const TO = { "10x15": [15, 10, "10×15"], a4: [21, 29.7, "A4"] }, NEN = "Nền ảnh thẻ", NEN_TEN = { "#ffffff": "trắng", "#438edb": "xanh", "#c81e26": "đỏ", "#d9dcdf": "xám" };
  const khoTen = (k) => String(k).replace(/\./g, ",").replace("x", "×");
  // Chon chieu giay xep duoc nhieu tam hon. Le 4 mm, khe giua cac tam 2 mm
  const VIENT = 0.15;   // vien trang quanh moi tam, cm
  function xepTo(size, to, vien) {
    const [w, h] = THE[size].map((x) => x + (vien ? 2 * VIENT : 0)), [a, b] = TO[to], fit = (W, H) => ({ W, H, c: Math.floor((W - 0.6) / (w + 0.2) + 1e-6), r: Math.floor((H - 0.6) / (h + 0.2) + 1e-6) }), p = fit(a, b), q = fit(b, a), x = q.c * q.r > p.c * p.r ? q : p;
    return Object.assign(x, { n: x.c * x.r });
  }
  const rgb = (hex) => { const m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(String(hex)); if (!m) throw new Error("Màu nền không hợp lệ."); return { _obj: "RGBColor", red: parseInt(m[1], 16), grain: parseInt(m[2], 16), blue: parseInt(m[3], 16) }; };
  const dots = (cm, dpi) => Math.round((cm / 2.54) * dpi);
  // Dinh dau va cam nam o dau trong khung. dau: co dau tinh theo % chieu cao khung, len: nang len may %. Phong to thu nho quanh giua mat
  function canDau(size, dau2, len) { const K = THE[size], d = Math.max(0.35, Math.min(0.88, (Number(dau2) || K[2] * 100) / 100)), t = K[3] + (K[2] - d) / 2 - (Number(len) || 0) / 100; return [d, Math.max(0.005, Math.min(0.98 - d, t))]; }
  const theTt = new Map();   // id anh the -> [co dau, dinh dau] dang dung
  const lopNguoi = (d) => Array.from(d.layers).find((l) => l.name === "Người"), lopSang = (d) => Array.from(d.layers).find((l) => String(l.name).startsWith("Sáng mặt "));
  const docSang = (d) => { const l = d && lopSang(d); return l ? Number(String(l.name).slice(9)) || 0 : 0; };
  async function datSang(doc, v) {
    const l = lopSang(doc), n = lopNguoi(doc); if (!v) { if (l) await l.delete(); return; } if (!n) return;
    if (!l) await chonLop(n); await datChinh(doc, l, `Sáng mặt ${dau(v)}`, { _obj: "brightnessEvent", brightness: v, center: 0, useLegacy: false });
    if (!l) await play({ _obj: "groupEvent", _target: [{ _ref: "layer", _enum: "ordinal", _value: "targetEnum" }] });   // chi sang nguoi, nen giu nguyen mau
  }
  // Keo nguoi trong anh the cho dung co dau, vi tri moi; khong chay lai AI
  async function canLai(doc, size, o) {
    const [d1, t1] = canDau(size, o.dau, o.len), [d0, t0] = theTt.get(doc.id) || canDau(size), n = lopNguoi(doc), s = d1 / d0, H = doc.height; if (!n || (Math.abs(s - 1) < 0.002 && Math.abs(t1 - t0) < 0.001)) return false;
    await chonLop(n); await play({ _obj: "transform", _target: [{ _ref: "layer", _enum: "ordinal", _value: "targetEnum" }], freeTransformCenterState: { _enum: "quadCenterState", _value: "QCSIndependent" }, position: { _obj: "paint", horizontal: pxu(doc.width / 2), vertical: pxu(t0 * H) },
      offset: { _obj: "offset", horizontal: pxu(0), vertical: pxu((t1 - t0) * H) }, width: { _unit: "percentUnit", _value: s * 100 }, height: { _unit: "percentUnit", _value: s * 100 }, linked: true, interfaceIconFrameDimmed: { _enum: "interpolationType", _value: "bicubic" } });
    theTt.set(doc.id, [d1, t1]); return true;
  }
  const chinhThe = (o) => { const c = need(), size = laThe(c); if (!size) throw new Error("File này không phải ảnh thẻ."); return run(c, { name: "", history: "Chỉnh ảnh thẻ", copy: false }, async (doc) => { await canLai(doc, size, o); if (docSang(doc) !== (Number(o.sang) || 0)) await datSang(doc, Number(o.sang) || 0); }); };
  const toOf = new Map();   // id to in -> id anh the da dung de xep
  // Anh the ung voi file d: chinh no, hoac anh the da xep ra to in d (con mo)
  const theCua = (d) => { const c = d && toOf.has(d.id) ? Array.from(app.documents).find((x) => x.id === toOf.get(d.id)) : d; return c && laThe(c) ? c : null; };
  const lopNen = (d) => Array.from(d.layers).find((l) => l.name === NEN);
  // File dang mo la anh the do tool lam: tra ve kho cua no, khong phai thi null
  function laThe(d) { if (!d || !lopNen(d)) return null; return Object.keys(THE).find((k) => Math.abs(d.width - dots(THE[k][0], d.resolution)) < 3 && Math.abs(d.height - dots(THE[k][1], d.resolution)) < 3) || null; }
  const doNen = (hex) => play({ _obj: "set", _target: [{ _ref: "contentLayer", _enum: "ordinal", _value: "targetEnum" }], to: { _obj: "solidColorLayer", color: rgb(hex) } });
  // Doi mau nen cua anh the dang mo, khong chay lai AI
  const doiNen = (hex) => run(need(), { name: "", history: "Đổi màu nền", copy: false }, async (doc) => {
    const l = lopNen(doc); if (!l) throw new Error("File này không phải ảnh thẻ.");
    await play({ _obj: "select", _target: [{ _ref: "layer", _id: l.id }], makeVisible: false }); await doNen(hex);
  });
  // Bang chon mau cua Photoshop. Bam Cancel thi tra ve ""
  async function chonMau(hex) {
    let c = null; const q = rgb(/^#/.test(hex) ? hex : "#438edb");
    await core.executeAsModal(async () => { const r = await action.batchPlay([{ _obj: "showColorPicker", _target: [{ _ref: "application" }], color: q, context: "Màu nền ảnh thẻ" }], {}); c = r && r[0] && r[0].RGBFloatColor; }, { commandName: "Chọn màu nền" });
    if (!c) return ""; const v = (n) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, "0"); return `#${v(c.red)}${v(c.grain)}${v(c.blue)}`;
  }
  async function anhThe(o, tell) {
    const here = need(), now = toOf.has(here.id) ? theCua(here) : here, size = THE[o.size] ? o.size : "3x4", to = TO[o.sheet] ? o.sheet : "", K = THE[size], [dau1, tren1] = canDau(size, o.dau, o.len), sang = Number(o.sang) || 0, hex = o.bg || "#438edb"; rgb(hex); if (!now) throw new Error("Đây là tờ in. Mở lại ảnh gốc hoặc ảnh thẻ rồi làm.");
    let card = now, the = null, warn = "", srcId = copies.get(now.id) || now.id;
    if (laThe(now) !== size) {      // chua co anh the kho nay: chay AI. Dang dung o anh the kho khac thi lay lai anh goc
      const src = laThe(now) ? Array.from(app.documents).find((d) => d.id === copies.get(now.id)) : now; if (!src) throw new Error("Ảnh gốc đã đóng. Mở lại ảnh gốc rồi làm khổ này."); canAi(src);
      const cmyk = modeKey(src) === "CMYKColorMode", base = baseName(src.name); srcId = src.id;
      const lines = ["kieu=the", `rong=${K[0]}`, `cao=${K[1]}`, `dpi=300`, `dau=${num4(dau1)}`, `tren=${num4(tren1)}`];
      card = await giaoViec((png) => xuatPng(src, png), lines, "Đang tách nền", tell, async (dir, id, line) => {
        const [W, H, , x, y, fx, fy, fw, fh, , flag, nghieng, quay, dauPx] = line.split(" ").slice(1).map(Number); let doc = null; tell && tell("Đang đặt nền...");
        const png = await dir.getEntry(`out-${id}.png`);
        await core.executeAsModal(async (ctx) => {
          const d = await moTif(png); doc = await d.duplicate(`${base}_the_${khoTen(size)}`); await d.closeWithoutSaving(); app.activeDocument = doc;
          const susp = await ctx.hostControl.suspendHistory({ documentID: doc.id, name: "Ảnh thẻ" });
          try {
            doc.layers[0].name = "Người";
            if (Math.abs(doc.resolution - 300) > 0.5) await play({ _obj: "imageSize", resolution: { _unit: "densityUnit", _value: 300 } });
            // Khong xoa phan thua ngoai khung, de con keo, phong nguoi cho vua y
            await play({ _obj: "crop", to: { _obj: "rectangle", top: pxu(y), left: pxu(x), bottom: pxu(y + H), right: pxu(x + W) }, angle: { _unit: "angleUnit", _value: 0 }, delete: false, cropAspectRatioModeKey: { _enum: "cropAspectRatioModeClass", _value: "pureAspectRatio" } });
            await play({ _obj: "make", _target: [{ _ref: "contentLayer" }], using: { _obj: "contentLayer", type: { _obj: "solidColorLayer", color: rgb(hex) } } });
            const n = doc.activeLayers[0]; n.name = NEN; await play({ _obj: "move", _target: [{ _ref: "layer", _enum: "ordinal", _value: "targetEnum" }], to: { _ref: "layer", _enum: "ordinal", _value: "back" } });
            if (cmyk) await toCmyk(doc); if (sang) await datSang(doc, sang); theTt.set(doc.id, [dau1, tren1]);
          } finally { await ctx.hostControl.resumeHistory(susp, true); }
          copyOf(doc, src.id);
        }, { commandName: "Ảnh thẻ" });
        the = { srcId: src.id, docId: doc.id, box: [fx, fy, fw, fh], w: src.width, h: src.height, xet: dauPx ? { mat: !(flag & 1), nghieng: nghieng / 10, quay, nho: !!(flag & 2) } : null };
        warn = flag & 1 ? "Không thấy rõ mặt, xem lại khung cắt." : flag & 4 ? "Ảnh gốc cắt sát người, nên xem lại khung." : flag & 2 ? "Ảnh gốc nhỏ, in có thể không nét." : "";
        return doc;
      });
    }
    else { const [d0, t0] = theTt.get(now.id) || canDau(size); if (Math.abs(d0 - dau1) > 0.002 || Math.abs(t0 - tren1) > 0.001 || docSang(now) !== sang) await chinhThe(o); }
    if (card === now && !to) { if (lopNen(now)) await doiNen(hex); return { changed: false, warn: "Ảnh thẻ này đã xong. Chọn 10×15 hoặc A4 để xếp tờ." }; }
    const last = to ? await toIn(card, size, to, tell, o.cat !== false, !!o.vt) : card;
    return { changed: true, name: last.name, w: last.width, h: last.height, dpi: last.resolution, mode: modeName(last), copy: true, docId: last.id, srcId, warn, the, n: to ? xepTo(size, to, o.vt).n : 1 };
  }
  // To in phang, nen trang. cat: moi tam co vien xam mot diem anh de cat; vien: chua vien trang quanh hinh
  async function toIn(card, size, to, tell, cat, vien) {
    const L = xepTo(size, to, vien), dpi = card.resolution, le = vien ? 2 * dots(VIENT, dpi) : 0, net = cat ? 2 : 0, W = dots(L.W, dpi), H = dots(L.H, dpi), g = dots(0.2, dpi), w = card.width + le + net, h = card.height + le + net; let doc = null;
    const mid = { horizontal: { _enum: "horizontalLocation", _value: "center" }, vertical: { _enum: "verticalLocation", _value: "center" } };
    await core.executeAsModal(async (ctx) => {
      doc = await card.duplicate(`${baseName(card.name)}_to_${TO[to][2]}`, true); app.activeDocument = doc; const susp = await ctx.hostControl.suspendHistory({ documentID: doc.id, name: "Xếp tờ in" });
      try {
        if (doc.layers.length > 1 || !doc.layers[0].isBackgroundLayer) await play({ _obj: "flattenImage" });
        if (le) await play(Object.assign({ _obj: "canvasSize", width: pxu(card.width + le), height: pxu(card.height + le), canvasExtensionColorType: { _enum: "canvasExtensionColorType", _value: "white" } }, mid));
        if (net) await play(Object.assign({ _obj: "canvasSize", width: pxu(w), height: pxu(h), canvasExtensionColorType: { _enum: "canvasExtensionColorType", _value: "color" }, canvasExtensionColorObject: rgb("#b4b4b4") }, mid));
        const nen = doc.layers[0], tam = await nen.duplicate();
        await play(Object.assign({ _obj: "canvasSize", width: pxu(W), height: pxu(H), canvasExtensionColorType: { _enum: "canvasExtensionColorType", _value: "white" } }, mid));
        const x0 = Math.round((W - L.c * w - (L.c - 1) * g) / 2), y0 = Math.round((H - L.r * h - (L.r - 1) * g) / 2), at = tam.bounds; let px0 = at.left, py0 = at.top;
        for (let i = 0; i < L.n; i++) {
          const t = i ? await tam.duplicate() : tam, x = x0 + (i % L.c) * (w + g), y = y0 + Math.floor(i / L.c) * (h + g); await t.translate(x - px0, y - py0); if (!i) { px0 = x; py0 = y; }
          if (tell && i % 6 === 5) tell(`Đang xếp tờ ${Math.round(((i + 1) / L.n) * 100)}%`);
        }
        await play({ _obj: "select", _target: [{ _ref: "layer", _id: nen.id }], makeVisible: false });
        await play({ _obj: "fill", using: { _enum: "fillContents", _value: "white" }, opacity: { _unit: "percentUnit", _value: 100 }, mode: { _enum: "blendMode", _value: "normal" } });
        await play({ _obj: "flattenImage" });
      } finally { await ctx.hostControl.resumeHistory(susp, true); }
      copies.set(doc.id, copies.get(card.id) || card.id); toOf.set(doc.id, card.id);
    }, { commandName: "Xếp tờ in" });
    return doc;
  }
  const theLabel = (a) => `Ảnh thẻ ${khoTen(a.size)}, nền ${NEN_TEN[a.bg] || a.bg}${TO[a.sheet] ? `, tờ ${TO[a.sheet][2]}` : ""}`;

  // ---- Model tai ve may. Trang thai nam o model-<goi>.txt, do chuong trinh AI ghi ----
  async function tuoi(name) { try { const m = await (await (await uxfs().getDataFolder()).getEntry(name)).getMetadata(); return Date.now() - new Date(m.dateModified).getTime(); } catch (e) { return 0; } }
  async function modelTt(goi) {
    const s = await readText(await uxfs().getDataFolder(), `model-${goi}.txt`), ln = s.split("\n")[0]; if (!/\nhet/.test(s)) return { st: "thieu" };
    const m = /^tai (\d+) (\d+) (\d+) (-?\d+)/.exec(ln), k = /^(kiem|dung) (\d+)/.exec(ln);
    // Dang tai ma file trang thai dung im qua lau: may da tat giua chung, cho bam tai tiep
    if ((m || (k && k[1] === "kiem")) && (await tuoi(`model-${goi}.txt`)) > 90000) return { st: "dung", pct: Number((m || k)[m ? 1 : 2]) };
    if (m) return { st: "tai", pct: Number(m[1]), done: Number(m[2]), all: Number(m[3]), left: Number(m[4]) };
    if (k) return { st: k[1], pct: Number(k[2]) };
    return ln.startsWith("co") ? { st: "co" } : ln.startsWith("loi") ? { st: "loi", text: ln.slice(4) } : { st: "thieu" };
  }
  const taiModel = (goi, tell) => giaoViec(null, ["kieu=tai", `goi=${goi}`], "Đang mở phần tải", tell);
  async function dungTai(goi) { const f = await (await uxfs().getDataFolder()).createFile(`model-huy-${goi}.txt`, { overwrite: true }); await f.write("huy"); }
  async function quenModel(goi) { try { await (await (await uxfs().getDataFolder()).getEntry(`model-${goi}.txt`)).delete(); } catch (e) {} }

  // Chuong trinh nen thay file ngay ca khi Photoshop dang mo, nen manifest tren dia co the moi hon ban dang chay. Tra ve so ban moi hoac "".
  async function banMoi(now) {
    try {
      const v = JSON.parse(await readText(await require("uxp").storage.localFileSystem.getPluginFolder(), "manifest.json")).version, a = v.split(".").map(Number), b = now.split(".").map(Number);
      const i = [0, 1, 2].find((x) => a[x] !== b[x]); return i !== undefined && a[i] > b[i] ? v : "";
    } catch (e) { return ""; }
  }

  // Nut Cap nhat: ghi file hoi, chuong trinh nen (tu so 6) tra loi. tin(ban, phan tram) bao dang tai. Tra ve [ket qua, ban]
  async function hoiBanMoi(tin) {
    const dir = await uxfs().getDataFolder(), xoa = async (n) => { try { await (await dir.getEntry(n)).delete(); } catch (e) {} };
    await xoa("cap-nhat-tra.txt"); await (await dir.createFile("cap-nhat-hoi.txt", { overwrite: true })).write("hoi\n");
    for (let t0 = Date.now(), nghe = false; ;) {
      await new Promise((r) => setTimeout(r, 400));
      const s = await readText(dir, "cap-nhat-tra.txt"), lau = Date.now() - t0;
      if (/\nhet/.test(s)) {
        const [k, v, p] = s.split("\n")[0].split(" "); nghe = true;
        if (k === "tai") tin && tin(v, Number(p) || 0); else if (k !== "hoi") return [k, v || ""];
      }
      if (lau > (nghe ? 240000 : 15000)) { await xoa("cap-nhat-hoi.txt"); return [nghe ? "lau" : "im", ""]; }
    }
  }

  // ---- Ghi va chay lai lenh cua chinh Photoshop, nhu bang Actions ----
  // Plugin khong duoc nghe "all" (chi mo cho nha phat trien) nen phai liet ke. Khoa la ten lenh, gia tri la ten hien nhu trong bang Actions.
  const CMDS = {
    canvasSize: "Canvas Size", imageSize: "Image Size", crop: "Crop", trim: "Trim", revealAll: "Reveal All", rotateEventEnum: "Rotate", flip: "Flip", convertMode: "Convert Mode",
    profileToProfile: "Convert to Profile", convertToProfile: "Convert to Profile", assignProfile: "Assign Profile", flattenImage: "Flatten Image", mergeVisible: "Merge Visible", mergeLayersNew: "Merge Layers", mergeLayers: "Merge Layers",
    set: "Set", make: "Make", select: "Select", delete: "Delete", move: "Move", transform: "Free Transform", duplicate: "Duplicate", fill: "Fill", stroke: "Stroke", reset: "Reset", rename: "Rename",
    copyEvent: "Copy", copyMerged: "Copy Merged", cut: "Cut", paste: "Paste", pasteInto: "Paste Into", pasteOutside: "Paste Outside", copyToLayer: "Layer Via Copy", cutToLayer: "Layer Via Cut", clearEvent: "Clear", placeEvent: "Place",
    show: "Show", hide: "Hide", groupEvent: "Create Clipping Mask", ungroup: "Release Clipping Mask", link: "Link", unlink: "Unlink", align: "Align", distribute: "Distribute", distort: "Distribute", applyLocking: "Lock Layers",
    applyStyle: "Apply Style", disableLayerFX: "Clear Layer Style", copyEffects: "Copy Layer Style", pasteEffects: "Paste Layer Style", rasterizeLayer: "Rasterize Layer", rasterizeTypeLayer: "Rasterize Type", rasterizeItem: "Rasterize", rasterize: "Rasterize",
    newPlacedLayer: "Convert to Smart Object", placedLayerMakeCopy: "New Smart Object Via Copy", rasterizePlaced: "Rasterize Smart Object", placedLayerConvertToLayers: "Convert to Layers", removeLayerMask: "Remove Layer Mask", applyImageEvent: "Apply Image", splitChannels: "Split Channels", mergeSpotChannel: "Merge Spot Channel",
    inverse: "Inverse", expand: "Expand", contract: "Contract", feather: "Feather", border: "Border", smoothness: "Smooth", grow: "Grow", similar: "Similar", colorRange: "Color Range", autoCutout: "Select Subject", selectSubject: "Select Subject", refineSelectionEdge: "Refine Edge", addTo: "Add To Selection", subtractFrom: "Subtract From Selection", intersectWith: "Intersect With Selection", focusMask: "Focus Area", magneticLasso: "Set Selection",
    levels: "Levels", curves: "Curves", brightnessEvent: "Brightness/Contrast", hueSaturation: "Hue/Saturation", colorBalance: "Color Balance", selectiveColor: "Selective Color", channelMixer: "Channel Mixer", gradientMapEvent: "Gradient Map", photoFilter: "Photo Filter", adaptCorrect: "Shadows/Highlights", exposure: "Exposure", vibrance: "Vibrance",
    blackAndWhite: "Black & White", colorLookup: "Color Lookup", invert: "Invert", equalize: "Equalize", thresholdClassEvent: "Threshold", posterization: "Posterize", desaturate: "Desaturate", replaceColor: "Replace Color", matchColor: "Match Color", autoTone: "Auto Tone", autoContrast: "Auto Contrast", autoColor: "Auto Color", "Adobe Camera Raw Filter": "Camera Raw Filter",
    gaussianBlur: "Gaussian Blur", blurEvent: "Blur", blurMethod: "Blur More", motionBlur: "Motion Blur", radialBlur: "Radial Blur", smartBlur: "Smart Blur", surfaceBlur: "Surface Blur", boxblur: "Box Blur", bokeh: "Lens Blur", $Avrg: "Average", sharpen: "Sharpen", sharpenEdges: "Sharpen Edges", sharpenMore: "Sharpen More", unsharpMask: "Unsharp Mask", smartSharpen: "Smart Sharpen",
    addNoise: "Add Noise", despeckle: "Despeckle", dustAndScratches: "Dust & Scratches", median: "Median", denoise: "Reduce Noise", highPass: "High Pass", maximum: "Maximum", minimum: "Minimum", offset: "Offset", custom: "Custom", clouds: "Clouds", $DrfC: "Difference Clouds", $Fbrs: "Fibers", lensFlare: "Lens Flare", lensCorrection: "Lens Correction", $GEfc: "Filter Gallery", $LqFy: "Liquify", NTSC: "NTSC Colors", deInterlace: "De-Interlace",
    emboss: "Emboss", findEdges: "Find Edges", solarize: "Solarize", diffuse: "Diffuse", extrude: "Extrude", tiles: "Tiles", traceContour: "Trace Contour", wind: "Wind", colorHalftone: "Color Halftone", crystallize: "Crystallize", facet: "Facet", fragment: "Fragment", mezzotint: "Mezzotint", mosaic: "Mosaic", mosaicPlugin: "Mosaic", pointillize: "Pointillize",
    displace: "Displace", pinch: "Pinch", polar: "Polar Coordinates", ripple: "Ripple", shear: "Shear", spherize: "Spherize", twirl: "Twirl", wave: "Wave", zigZag: "ZigZag", oceanRipple: "Ocean Ripple", glass: "Glass", defringe: "Defringe", removeBlackMatte: "Remove Black Matte", removeWhiteMatte: "Remove White Matte", trap: "Trap", fade: "Fade", purge: "Purge",
    neuralGalleryFilters: "Neural Filters", syntheticFill: "Generative Fill", contentAwareFill: "Content-Aware Fill", cafWorkspace: "Content-Aware Fill", takeSnapshot: "Snapshot", takeMergedSnapshot: "Snapshot", autoAlignLayers: "Auto-Align Layers", mergeAlignedLayers: "Auto-Blend Layers", play: "Play Action", save: "Save", close: "Close"
  };
  const clone = (x) => JSON.parse(JSON.stringify(x));
  const target = (d) => (Array.isArray(d._target) ? d._target[0] : d._target) || {};
  // Bo id rieng cua file luc ghi, de chay duoc tren file khac: con lai la ten layer, "layer dang chon"...
  function tidy(v) {
    if (Array.isArray(v)) return v.map(tidy);
    if (!v || typeof v !== "object") return v;
    const o = {};
    Object.keys(v).forEach((k) => { if (!["documentID", "layerID", "_isCommand", "_options", "saveStage"].includes(k)) o[k] = tidy(v[k]); });
    if (o._ref && o._id !== undefined) { delete o._id; if (o._name === undefined && o._index === undefined && !o._enum) { o._enum = "ordinal"; o._value = "targetEnum"; } }
    return o;
  }
  const paths = new Map();   // id file -> duong dan lan truoc, de biet Save hay Save As
  const pathOf = (d) => { try { const p = String(d.path || ""); return /[\\/]/.test(p) ? p : ""; } catch (e) { return ""; } };
  function rememberPaths() { Array.from(app.documents).forEach((d) => paths.set(d.id, pathOf(d))); }
  const leaf = (p) => String(p).split(/[\\/]/).pop().toLowerCase();
  // Tra ve buoc de ghi, hoac null neu Photoshop cung khong ghi lenh nay. { skip: "ly do" } neu chua chay lai duoc.
  function record(ev, desc) {
    const d = desc || {}, r = target(d), ref = String(r._ref || "");
    if (!CMDS[ev]) return null;
    if (ev === "select" && (!ref || /Tool$/.test(ref) || ["document", "historyState", "snapshotClass", "application", "menuItemClass"].includes(ref))) return null;
    if (ev === "set" && ref === "application") return null;
    if (ev === "set" && ref === "property" && /viewInfo|quickMask|tool|ruler|guides|grid/i.test(JSON.stringify(r))) return null;
    if (ev === "delete" && ref === "historyState") return null;
    if (ev === "save") {
      const st = d.saveStage && d.saveStage._value; if (st && !/succe/i.test(st)) return null;
      const doc = app.documents.length ? app.activeDocument : null, old = doc ? paths.get(doc.id) : "", now = String((d.in && d.in._path) || "");
      rememberPaths();
      if (d.copy || !old || (now && leaf(now) !== leaf(old))) return { skip: "Save As chưa ghi được, hãy dùng Save." };
      return { fn: "ps", args: { ev, d: {} } };
    }
    if (ev === "play") { const [x, y] = [].concat(d._target || []); return x && y && x._ref === "action" && x._name && y._name ? { fn: "psAction", args: { set: y._name, name: x._name } } : null; }
    return { fn: "ps", args: { ev, d: tidy(clone(d)) } };
  }
  const word = (t) => { const s = String(t).replace(/^\$/, "").replace(/(Class|Event|Enum)$/, "").replace(/([a-z])([A-Z])/g, "$1 $2").trim(); return s ? s[0].toUpperCase() + s.slice(1).toLowerCase() : ""; };
  function cmdLabel(a) {
    const n = CMDS[a.ev] || word(a.ev), r = target(a.d || {}), ref = r._ref === "channel" && r._property === "selection" ? "Selection" : word(r._property || r._ref || "");
    if (a.ev === "close") return "Close"; if (a.ev === "transform" && r._property === "selection") return "Transform Selection";
    if (!["set", "make", "select", "delete", "move", "duplicate", "show", "hide", "reset", "rename"].includes(a.ev)) return n;
    const cls = a.ev === "make" && a.d && a.d.new && a.d.new._obj ? word(a.d.new._obj) : ref, nm = r._name ? ` "${r._name}"` : "";
    return `${n}${cls ? " " + cls : ""}${nm}`;
  }
  // Thong so cua buoc, moi dong mot muc, nhu khi mo mui ten trong bang Actions
  function cmdLines(s) {
    const one = (v) => {
      if (Array.isArray(v)) return v.length > 4 ? `${v.length} mục` : v.map(one).filter(Boolean).join(", ");
      if (v && typeof v === "object") {
        if ("_unit" in v) return `${num2(v._value)}${{ pixelsUnit: " px", percentUnit: "%", densityUnit: " dpi", angleUnit: "°", distanceUnit: " pt" }[v._unit] || ""}`;
        if ("_enum" in v) return word(v._value);
        if ("_ref" in v) return v._name || word(v._property || v._value || v._ref);
        if ("_path" in v) return v._path;
        return Object.keys(v).filter((k) => k[0] !== "_").slice(0, 4).map((k) => `${word(k)} ${one(v[k])}`).join(", ");
      }
      return typeof v === "number" ? num2(v) : v === true ? "có" : v === false ? "không" : String(v).slice(0, 60);
    };
    if (s.fn === "ps") return Object.keys(s.args.d || {}).filter((k) => k[0] !== "_").slice(0, 8).map((k) => `${word(k)}: ${one(s.args.d[k])}`);
    if (s.fn === "psAction") return [`Thư mục: ${s.args.set}`];
    const L = { mm: "Bleed (mm)", inset: "Cấn (mm)", guides: "Guide", dpi: "Phân giải", sizeMode: "Kiểu", cmyk: "Sang CMYK", merge: "Gộp layer", to: "Hệ màu", by: "Theo", w: "Rộng", h: "Cao", rs: "Resample", m: "Cách resample", scale: "Phóng", model: "Chất lượng", ext: "Đuôi file", to: "Lưu vào", mo: "Để file mở", vien: "Tạo viền", mauV: "Màu viền", canh: "Cạnh", safe: "An toàn (mm)", xen: "Dấu xén", chong: "Dấu chồng màu", thanh: "Thanh màu", ten: "Tên file", lech: "Khi lệch tỷ lệ", gop: "Gộp hết layer", muc: "Hạ mực còn (%)", boKenh: "Bỏ kênh thừa", loai: "Loại ảnh", hat: "Khử hạt (%)", gat: "Độ gắt", giu: "Nhắc giữ nguyên", ca: "Sửa cả ảnh", mep: "Mép vùng", mo: "Độ mạnh (%)", dau: "Cỡ đầu (%)", len: "Lên, xuống", sang: "Sáng", tuong: "Tương phản", dam: "Đậm màu", am: "Ấm, lạnh", cat: "Đường cắt", vt: "Viền trắng" };
    const V = { vien: (v) => VIEN[v], canh: (v) => CANH.filter((_, i) => String(v)[i] === "1").join(", "), ext: (v) => SAVE[v][0], lech: (v) => ({ trang: "Chừa trắng", cat: "Cắt cho đầy", meo: "Kéo méo" }[v]), loai: (v) => (v === "ve" ? "Hình vẽ, logo" : "Ảnh chụp"), mep: (v) => ["Sắc", "Mềm", "Rất mềm"][v], giu: (v) => GIU.filter((_, i) => String(v)[i] === "1").map((x) => x[0]).join(", ") };
    return Object.keys(s.args).filter((k) => k !== "once" && k !== "tk").map((k) => `${L[k] || k}: ${(V[k] && V[k](s.args[k])) || one(s.args[k])}`);
  }
  // Chay mot lenh Photoshop tren file dang chon
  async function psRun(name, o, work) {
    const src = need(), had = new Set(Array.from(app.documents).map((d) => d.id)); let doc = src;
    await core.executeAsModal(async () => {
      if (o.copy && !copies.has(src.id)) {
        doc = await src.duplicate(`${baseName(src.name)}_action`); app.activeDocument = doc;
        copyOf(doc, src.id); had.add(doc.id); const k = bleeds.get(src.id); if (k) bleeds.set(doc.id, k);
      }
      await work(doc);
    }, { commandName: name, interactive: !!o.dlg });
    const list = Array.from(app.documents), on = list.length ? app.activeDocument : null, born = on && !had.has(on.id) ? on : null, now = born || list.find((d) => d.id === doc.id);
    if (born) copyOf(born, src.id);
    return { changed: true, closed: !now, docId: now ? now.id : null, srcId: src.id, copy: !!now && copies.has(now.id), name: now ? now.name : "" };
  }
  const psCmd = (o) => psRun(cmdLabel(o), o, async (doc) => {
    if (o.ev === "save") { if (!pathOf(doc)) throw new Error(o.copy ? "Bản sao chưa có chỗ lưu. Tắt Làm trên bản sao thì Save mới ghi vào file gốc." : "File này chưa lưu lần nào nên không Save được."); await doc.save(); return; }
    const out = await action.batchPlay([Object.assign(clone(o.d || {}), { _obj: o.ev, _options: { dialogOptions: o.dlg ? "display" : "dontDisplay" } })], {});
    const bad = (out || []).find((r) => r && r._obj === "error");
    if (bad) throw new Error(bad.result === -128 ? "Đã hủy." : `${cmdLabel(o)}: ${bad.message || "Photoshop không chạy được lệnh này"}`);
  });
  const psAction = (o) => psRun(o.name, o, async () => { await play({ _obj: "play", _target: [{ _ref: "action", _name: o.name }, { _ref: "actionSet", _name: o.set }] }); });
  // Action dang co trong bang Actions cua Photoshop
  function nativeActs() {
    try { return Array.from(app.actionTree).map((s) => ({ n: s.name, acts: Array.from(s.actions).map((a) => a.name) })); } catch (e) { return []; }
  }

  // ---- Cac buoc: ten hien thi va chay lai ----
  const STEPS = {
    luuDong: { keys: ["ext", "to", "tk", "mo"], label: (a) => `Lưu ${(SAVE[a.ext] || SAVE.tif)[0]}${a.to ? ` vào ${String(a.to).split(/[\\/]/).filter(Boolean).pop()}` : ""}${a.mo ? "" : a.to ? ", đóng file" : " và đóng file"}`, run: luuDong },
    themBleed: { keys: ["mm", "inset", "guides", "once", "vien", "mauV", "canh", "safe", "xen", "chong", "thanh", "ten"], label: bleedLabel, run: themBleed },
    chuanFileIn: { keys: ["dpi", "sizeMode", "cmyk", "merge", "gop", "muc", "boKenh"], label: (a) => `Chuẩn file ${a.dpi} dpi${a.cmyk ? ", CMYK" : ""}`, run: chuanFileIn },
    doiMau: { keys: ["to"], label: (a) => `Đổi sang ${a.to}`, run: doiMau },
    doiKichThuoc: { keys: ["by", "w", "h", "dpi", "rs", "m", "lech"], label: sizeLabel, run: doiKichThuoc },
    ps: { keys: ["ev", "d", "dlg"], label: cmdLabel, run: psCmd },
    psAction: { keys: ["set", "name"], label: (a) => a.name, run: psAction },
    suaAnh: { keys: ["kind", "prompt", "tone", "str", "n", "fixOld", "fixSharp", "fixColor", "fixTorn", "giu", "ca", "mep", "mo"], label: editLabel, run: suaAnh },
    anhThe: { keys: ["size", "bg", "sheet", "dau", "len", "sang", "cat", "vt"], label: theLabel, run: anhThe },
    chinhTay: { keys: ["sang", "tuong", "dam", "am"], label: tayLabel, run: chinhTay },
    lamNet: { keys: ["scale", "model", "loai", "hat", "gat"], label: (a) => `Làm nét AI ${Number(a.scale) === 300 ? "đủ 300 dpi" : `${a.scale}x`}${a.model === "ky" ? ", kỹ" : ""}${a.loai === "ve" ? ", hình vẽ" : ""}`, run: lamNet }
  };
  const makeStep = (fn, o) => { const args = {}; STEPS[fn].keys.forEach((k) => { if (o[k] != null) args[k] = o[k]; }); return { fn, args }; };
  const stepLabel = (s) => (STEPS[s.fn] ? STEPS[s.fn].label(s.args) : "?");
  async function runStep(s, copy, tell) {
    if (!STEPS[s.fn]) throw new Error("Bước này không có trong bản hiện tại.");
    return STEPS[s.fn].run(Object.assign({}, s.args, { copy }), tell);
  }
  // Chay ca chuoi tren file dang mo
  // at(i): bao dang chay toi buoc nao, co at thi dung() dung duoc giua hai buoc. Loi thi e.step la buoc bi loi.
  // boLoi: buoc nao loi thi bo qua, lam tiep buoc sau. Buoc nao cung loi thi van la loi
  async function runSteps(steps, copy, tell, at, boLoi) {
    const loi = [], srcId = need().id, warns = [], my = luot; let last = null, stopped = false; if (at) stopAll = false;
    for (let i = 0; i < steps.length; i++) {
      if ((at && stopAll) || my !== luot) { stopped = true; break; }
      const pre = steps.length > 1 ? `Bước ${i + 1}/${steps.length}: ` : "";
      tell && tell(pre + stepLabel(steps[i]));
      at && at(i);
      let r; try { r = await runStep(steps[i], copy, tell && ((t) => tell(pre + t))); } catch (e) { const x = e instanceof Error ? e : new Error(String((e && e.message) || e)); if (e && e.number) x.number = e.number; x.step = i; if (!boLoi || loi.length === steps.length - 1 || my !== luot || /^Đã hủy/.test(x.message) || !app.documents.length) throw x; loi.push(i); warns.unshift(`Bước ${i + 1} lỗi, đã bỏ qua: ${x.message}`); continue; }
      if (r.changed) last = r; if (r.warn && r.changed && !warns.includes(r.warn)) warns.push(r.warn);
      if (r.closed) break;   // file da dong: dung o day, khong chay tiep nham sang file khac
    }
    return Object.assign({ changed: false }, last, { srcId, stopped, loi, warn: warns[0] || "" });
  }
  // Chay lan luot tren cac file co id trong ids. each(id, "run" | "ok" | "bad" | "stop", ketqua hoac loi) bao tung file.
  // File loi thi bo qua lam file sau. dung() dung lai: bo phan AI dang chay, con buoc khac thi xong file dang lam moi dung.
  let stopAll = false, luot = 0;   // luot: so thu tu lan chay, de viec bi bo giua chung khong chay tiep khi da co viec moi
  function dung() { stopAll = true; huyNet(); }
  function bo() { dung(); luot++; inMany = false; }   // bo han viec dang treo
  async function runMany(steps, ids, copy, tell, each, opt) {
    const find = (id) => Array.from(app.documents).find((d) => d.id === id), go = (d) => core.executeAsModal(async () => { app.activeDocument = d; }, { commandName: "Chọn file" }), dong = steps.some((s) => s.fn === "luuDong" && !s.args.mo);
    return vong(ids, need().id, tell, each, async (id, noi) => {
      const d = find(id); if (!d) throw new Error("File này đã đóng.");
      if (dong && d.saved === false && d.layers && d.layers.length > 1) risky.add(d.id);   // layer chua luu lan nao: luu xong van de mo
      await go(d);
      const r = await runSteps(steps, copy, noi, null, opt && opt.boLoi), k = r.docId && find(r.docId); if (k && !r.kho) r.kho = cmText(k.width, k.height, k.resolution);
      return r;
    }, opt);
  }
  // Vong chay chung cho nhieu file. opt.con(id): false la nguoi dung da bo file nay ra khoi hang cho
  async function vong(ids, first, tell, each, lam, opt) {
    const out = { n: 0, bad: [], stopped: false }, find = (id) => Array.from(app.documents).find((d) => d.id === id); let back = first; const my = ++luot, het = () => stopAll || my !== luot; stopAll = false; inMany = true; picked.delete("");
    for (let i = 0; i < ids.length; i++) {
      if (het()) { out.stopped = true; break; }
      const id = ids[i], d = find(id), pre = `File ${i + 1}/${ids.length}: `; if (opt && opt.con && !opt.con(id)) continue;
      each && each(id, "run");
      try {
        const r = await lam(id, tell && ((t) => tell(pre + t)));
        if (id === first && r.changed) back = r.docId;
        out.n++; each && each(id, "ok", r);
      } catch (e) {
        if (het()) { out.stopped = true; each && each(id, "stop"); break; }
        out.bad.push(d ? d.name : String(id)); each && each(id, "bad", e);
      }
    }
    if (my !== luot) return out;   // bang da bo viec nay va co the dang chay viec khac
    inMany = false;
    try { const d = find(back) || find(first); if (d && app.activeDocument.id !== d.id) await core.executeAsModal(async () => { app.activeDocument = d; }, { commandName: "Chọn file" }); } catch (e) {}
    return out;
  }
  // De cac buoc ghi duoc vao bang Window > Actions cua Photoshop (chi co tac dung khi Photoshop dang ghi Action)
  function recordNative(s) {
    if (["lamNet", "suaAnh", "anhThe", "luuDong", "ps", "psAction"].includes(s.fn) || typeof action.recordAction !== "function") return;
    try { const p = action.recordAction({ name: "Prepress Tools: " + stepLabel(s), methodName: "ptActionStep" }, { fn: s.fn, args: s.args }); if (p && p.catch) p.catch(() => {}); } catch (e) {}
  }

  // Lam tren ban sao (tao 1 lan, buoc sau lam tiep tren ban sao do) hoac tren file goc.
  // Moi cong cu la 1 buoc Undo. Loi giua chung thi tra lai nhu cu.
  async function run(src, opt, work) {
    let result;
    await core.executeAsModal(async (ctx) => {
      let doc = src, susp = null, made = false;
      if (opt.copy && !copies.has(src.id)) {
        doc = await src.duplicate(opt.name);
        made = true;
        app.activeDocument = doc;
      }
      susp = await ctx.hostControl.suspendHistory({ documentID: doc.id, name: opt.history });
      try {
        const r = await work(doc);
        await ctx.hostControl.resumeHistory(susp, true); susp = null;
        if (made) { copyOf(doc, src.id); const k = bleeds.get(src.id); if (k && !bleeds.has(doc.id)) bleeds.set(doc.id, k); }
        result = Object.assign({ changed: true, name: doc.name, w: doc.width, h: doc.height, dpi: doc.resolution,
          mode: modeName(doc), copy: copies.has(doc.id), docId: doc.id, srcId: src.id }, r);
      } catch (e) {
        if (susp) { try { await ctx.hostControl.resumeHistory(susp, false); } catch (_) {} }
        if (made) { try { await doc.closeWithoutSaving(); } catch (_) {} }
        throw e;
      }
    }, { commandName: opt.history });
    return result;
  }

  const px = (mm, dpi) => Math.round((mm / 25.4) * dpi);
  const pxu = (v) => ({ _unit: "pixelsUnit", _value: v });
  const SEL = [{ _ref: "channel", _property: "selection" }];

  // ---- Them bleed ----
  // o.vien: ai (Content-Aware) | lat (lat guong) | keo (keo dai mep) | mau (mau nen). o.canh: "1111" tren, phai, duoi, trai. o.safe: vung an toan (mm).
  // o.xen, chong, thanh, ten: dau xen, dau chong mau, thanh mau, ten file, ve o phan giay trang quanh bleed.
  const VIEN = { ai: "AI lấp", lat: "Lật gương", keo: "Kéo mép", mau: "Màu nền" }, CANH = ["Trên", "Phải", "Dưới", "Trái"];
  const LE = 8;   // mm giay trang moi ben de chua dau in
  const coDau = (o) => !!(o.xen || o.chong || o.thanh || o.ten);
  function bleedLabel(a) {
    const c = docCanh(a.canh) || [], n = c.filter(Boolean).length;
    return [`Bleed ${num(a.mm)} mm, cấn ${num(a.inset)}`, a.vien && a.vien !== "ai" ? VIEN[a.vien].toLowerCase() : "", n && n < 4 ? CANH.filter((_, i) => c[i]).join(", ").toLowerCase() : "", coDau(a) ? "có dấu in" : ""].filter(Boolean).join(", ");
  }
  const rect = (l, t, r, b) => ({ _obj: "rectangle", top: pxu(t), left: pxu(l), bottom: pxu(b), right: pxu(r) });
  const chon = (q, how) => play({ _obj: how || "set", _target: SEL, to: q });
  const boChon = () => play({ _obj: "set", _target: SEL, to: { _enum: "ordinal", _value: "none" } });
  const DAC = { opacity: { _unit: "percentUnit", _value: 100 }, mode: { _enum: "blendMode", _value: "normal" } };
  const toMau = (color) => play(Object.assign({ _obj: "fill", using: { _enum: "fillContents", _value: "color" }, color }, DAC));
  const muc4 = (c, m, y, k) => ({ _obj: "CMYKColorClass", cyan: c, magenta: m, yellowColor: y, black: k });

  // Mau nen: lay 12 diem sat mep anh, chon diem giong cac diem khac nhat
  async function mauMep(doc, e) {
    const w = doc.width, h = doc.height, X = [e + 1, Math.round(w / 3), Math.round((w * 2) / 3), w - e - 2], Y = [e + 1, Math.round(h / 3), Math.round((h * 2) / 3), h - e - 2], L = [];
    for (const [x, y] of [[0, 0], [1, 0], [2, 0], [3, 0], [3, 1], [3, 2], [3, 3], [2, 3], [1, 3], [0, 3], [0, 2], [0, 1]]) {
      try { const c = await doc.sampleColor({ x: Math.max(0, Math.min(w - 1, X[x])), y: Math.max(0, Math.min(h - 1, Y[y])) }), r = c && c.rgb; if (r) L.push({ c, v: [r.red, r.green, r.blue] }); } catch (_) {}
    }
    if (!L.length) throw new Error("Chưa đọc được màu ở mép ảnh. Bấm ô màu để chọn màu nền.");
    const xa = (a) => L.reduce((s, b) => s + a.v.reduce((q, n, i) => q + Math.abs(n - b.v[i]), 0), 0), c = L.reduce((a, b) => (xa(b) < xa(a) ? b : a));
    if (modeKey(doc) === "CMYKColorMode" && c.c.cmyk) { const k = c.c.cmyk; return muc4(k.cyan, k.magenta, k.yellow, k.black); }
    return { _obj: "RGBColor", red: c.v[0], grain: c.v[1], blue: c.v[2] };
  }

  // Lat guong hoac keo dai mep. Lam trai phai truoc, tren duoi sau va lay het be ngang, nen bon goc tu kin.
  // n: be day vung phai che o moi canh, gom ca phan can vao trong
  async function vienTuAnh(doc, kieu, n) {
    const W = doc.width, H = doc.height, [T, R, B, L] = n;
    const dai = async (q, dx, dy, ngang, day) => {
      await chon(rect(...q)); await play({ _obj: "copyToLayer" });
      const l = doc.activeLayers[0];
      if (kieu === "lat") await l.flip(ngang ? "horizontal" : "vertical");
      else {
        const pc = (v) => ({ _unit: "percentUnit", _value: v }), day0 = ngang ? q[2] - q[0] : q[3] - q[1], z = ((day + 2) / day0) * 100;
        await play({ _obj: "transform", freeTransformCenterState: { _enum: "quadCenterState", _value: "QCSAverage" }, offset: { _obj: "offset", horizontal: pxu(0), vertical: pxu(0) }, width: pc(ngang ? z : 100), height: pc(ngang ? 100 : z), interfaceIconFrameDimmed: { _enum: "interpolationType", _value: "nearestNeighbor" } });
      }
      const a = l.bounds, x = dx(a), y = dy(a); if (x || y) await l.translate(x, y);
      await play({ _obj: "flattenImage" });
    };
    const s = (day) => (kieu === "lat" ? day : Math.max(1, Math.ceil(day / 100)));   // keo: lay dai mong o mep roi keo dai ra
    if (L) await dai([L, T, L + s(L), H - B], (a) => L - a.right, () => 0, true, L);
    if (R) await dai([W - R - s(R), T, W - R, H - B], (a) => W - R - a.left, () => 0, true, R);
    if (T) await dai([0, T, W, T + s(T)], () => 0, (a) => T - a.bottom, false, T);
    if (B) await dai([0, H - B - s(B), W, H - B], () => 0, (a) => H - B - a.top, false, B);
  }

  // Dau in, ve o le giay trang ngoai bleed. g: be day le; box: mep xen [trai, tren, phai, duoi] tinh ca le
  async function veDau(doc, o, g, box, chu) {
    const dpi = doc.resolution, mm = (v) => Math.round((v / 25.4) * dpi), W = doc.width, H = doc.height, [l, t, r, b] = box, net = Math.max(1, mm(0.09)), h1 = Math.floor(net / 2), cmyk = modeKey(doc) === "CMYKColorMode", den = cmyk ? muc4(100, 100, 100, 100) : muc4(0, 0, 0, 100); let warn = "";
    const ghep = async (qs) => { for (let i = 0; i < qs.length; i++) await chon(rect(...qs[i]), i ? "addTo" : "set"); };
    if (o.xen) {   // tam vach o bon goc, cach bleed 1,5 mm
      const a = mm(1.5), z = g - mm(1.5), qs = [];
      [l, r].forEach((x) => { qs.push([x - h1, a, x - h1 + net, z], [x - h1, H - z, x - h1 + net, H - a]); });
      [t, b].forEach((y) => { qs.push([a, y - h1, z, y - h1 + net], [W - z, y - h1, W - a, y - h1 + net]); });
      await ghep(qs); await toMau(den);
    }
    const cx = Math.round((l + r) / 2), cy = Math.round((t + b) / 2), giua = Math.round(g / 2);
    if (o.chong) {
      const R = mm(1.4), d = mm(2.5);
      for (const [x, y] of [[cx, giua], [W - giua, cy], [cx, H - giua], [giua, cy]]) {
        const e = (k) => Object.assign(rect(x - k, y - k, x + k, y + k), { _obj: "ellipse" });
        await chon(e(R)); await chon(e(R - net), "subtractFrom"); await chon(rect(x - d, y - h1, x + d, y - h1 + net), "addTo"); await chon(rect(x - h1, y - d, x - h1 + net, y + d), "addTo"); await toMau(den);
      }
    }
    if (o.thanh && cmyk) {
      const cho = r - mm(2) - (cx + mm(5)), o1 = Math.min(mm(4), Math.floor(cho / 8)), y = H - giua - Math.round(o1 / 2);
      if (o1 < mm(1.5)) warn = "Khổ hẹp quá, không đủ chỗ cho thanh màu.";
      else for (let i = 0; i < 8; i++) { const v = i < 4 ? 100 : 50, k = [0, 0, 0, 0]; k[i % 4] = v; await chon(rect(r - mm(2) - (8 - i) * o1, y, r - mm(2) - (7 - i) * o1, y + o1)); await toMau(muc4(...k)); }
    }
    await boChon();
    if (o.ten) try {
      const x = await doc.createTextLayer({ name: "Tên file", contents: chu, fontSize: mm(2.6), fontName: "ArialMT", position: { x: l + mm(2), y: H - giua + mm(1) } }); let q = x.bounds; const cho = Math.max(mm(5), cx - mm(5) - (l + mm(2))), z = Math.min(cho / Math.max(1, q.right - q.left), mm(2.4) / Math.max(1, q.bottom - q.top)) * 100;
      if (Math.abs(z - 100) > 2) { await x.scale(z, z); q = x.bounds; }
      await x.translate(l + mm(2) - q.left, Math.round(H - giua - (q.bottom - q.top) / 2) - q.top); await play({ _obj: "flattenImage" });
    } catch (e) { warn = warn || "Chưa ghi được tên file cạnh dấu xén."; }
    return warn;
  }

  async function themBleed(o) {
    if (!app.documents.length) throw new Error("Chưa mở file nào trong Photoshop.");
    const src = app.activeDocument, mm = Number(o.mm), inset = Number(o.inset), mode = modeKey(src), dpi = src.resolution, vien = VIEN[o.vien] ? o.vien : "ai", canh = docCanh(o.canh), safe = Number(o.safe) || 0;
    if (!(mm >= MM[0] && mm <= MM[1])) throw new Error(`Bleed phải từ ${num(MM[0])} đến ${MM[1]} mm.`);
    if (!(inset >= 0.1 && inset <= 3)) throw new Error("Cấn vào trong phải từ 0,1 đến 3 mm.");
    if (!canh) throw new Error("Chọn ít nhất một cạnh để thêm bleed.");
    if (mode === "bitmapMode" || mode === "multichannelMode") throw new Error(`Ảnh hệ ${modeName(src)} không tô Content-Aware được.`);
    if (constants.BitsPerChannelType && src.bitsPerChannel === constants.BitsPerChannelType.THIRTYTWO)
      throw new Error("Ảnh 32 bit chưa làm được. Vào Image > Mode chọn 8 Bits/Channel rồi chạy lại.");
    const b = px(mm, dpi), e = Math.max(1, px(inset, dpi)), w = src.width, h = src.height;
    if (b < 1) throw new Error(`Ảnh ${num(dpi)} dpi quá thấp để thêm bleed ${num(mm)} mm.`);
    if (w <= 4 * e || h <= 4 * e) throw new Error("Ảnh quá nhỏ để thêm bleed.");
    const old = bled(src); if (o.once && old) return { changed: false, srcId: src.id, docId: src.id };
    if (old && old.le) throw new Error("File này đã có dấu in quanh bleed. Undo về trước rồi thêm lại.");
    const [T, R, B, L] = canh.map((x) => x * b), n = canh.map((x) => x * (b + e));   // n: be day vung phai che, gom phan can vao trong
    if (vien === "lat" && (w - 2 * e < b + e || h - 2 * e < b + e)) throw new Error("Ảnh nhỏ hơn phần bleed nên không lật gương được. Chọn AI lấp hoặc Kéo mép.");
    const lost = (!o.copy || copies.has(src.id)) && (src.saved === false || !pathOf(src)) && src.layers.length > 1;   // lenh nay go phang, ma cac layer do tren dia chua co
    const cw = toCm(w, dpi), ch = toCm(h, dpi), them = canh.map((x) => x * mm);
    const trim = old ? { w: old.w, h: old.h, mm: old.mm + mm, c: canhCua(old).map((v, i) => v + them[i]) } : { w: cw, h: ch, mm, c: them };
    // Bleed rong thi Content-Aware phai ve them nhieu, de lap lai hinh
    let warn = dpi < 200 ? `Ảnh chỉ ${num(dpi)} dpi, in có thể không nét.` : mm > 10 && vien === "ai" ? "Bleed rộng, bạn soi lại phần viền vừa thêm nhé." : "";
    const mid = { horizontal: { _enum: "horizontalLocation", _value: "center" }, vertical: { _enum: "verticalLocation", _value: "center" }, canvasExtensionColorType: { _enum: "canvasExtensionColorType", _value: "white" } };

    return run(src, { name: `${baseName(src.name)}_bleed_${num(mm)}mm`, history: `Thêm bleed ${num(mm)} mm`, copy: o.copy }, async (doc) => {
      if (mode === "indexedColorMode") await toCmyk(doc);
      const ls = Array.from(doc.layers);
      if (ls.length > 1 || !ls[0].isBackgroundLayer) await play({ _obj: "flattenImage" });
      const nen = vien !== "mau" ? null : /^#[0-9a-f]{6}$/i.test(o.mauV || "") ? rgb(o.mauV) : await mauMep(doc, e);
      await play(Object.assign({ _obj: "canvasSize", relative: true, width: pxu(2 * b), height: pxu(2 * b) }, mid));
      if (canh.includes(0)) await play({ _obj: "crop", to: rect(b - L, b - T, b + w + R, b + h + B), angle: { _unit: "angleUnit", _value: 0 }, delete: true, cropAspectRatioModeKey: { _enum: "cropAspectRatioModeClass", _value: "pureAspectRatio" } });   // bo canh khong can bleed
      const W = w + L + R, H = h + T + B;
      if (doc.width !== W || doc.height !== H) throw new Error("Photoshop chưa nới được khổ file.");
      if (vien === "lat" || vien === "keo") await vienTuAnh(doc, vien, n);
      else {
        // Chon phan ruot da thut vao, roi dao vung chon thanh khung vien
        await chon(rect(n[3], n[0], W - n[1], H - n[2]));
        await play({ _obj: "inverse" });
        if (nen) await toMau(nen);
        else await play(Object.assign({ _obj: "fill", using: { _enum: "fillContents", _value: "contentAware" }, contentAwareColorAdaptationFill: true, contentAwareRotateFill: false, contentAwareScaleFill: false, contentAwareMirrorFill: false }, DAC));
        await boChon();
      }
      if (CONVERTIBLE.includes(modeKey(doc))) await toCmyk(doc);
      const g = coDau(o) ? px(LE, dpi) : 0, x0 = g + L, y0 = g + T;
      if (g) {
        await play(Object.assign({ _obj: "canvasSize", relative: true, width: pxu(2 * g), height: pxu(2 * g) }, mid));
        const d = new Date(), ngay = [d.getDate(), d.getMonth() + 1].map((v) => String(v).padStart(2, "0")).join("/") + `/${d.getFullYear()}`;
        const l = await veDau(doc, o, g, [x0, y0, x0 + w, y0 + h], `${baseName(src.name)}   ${num(cw * 10)} × ${num(ch * 10)} mm, bleed ${num(mm)} mm   ${ngay}`); warn = warn || l; trim.le = LE;
      }
      if (o.guides) {
        try {
          const D = constants.Direction, s = safe > 0 && w > 2 * px(safe, dpi) && h > 2 * px(safe, dpi) ? px(safe, dpi) : 0;
          [y0, y0 + h].concat(s ? [y0 + s, y0 + h - s] : []).forEach((y) => doc.guides.add(D.HORIZONTAL, y));
          [x0, x0 + w].concat(s ? [x0 + s, x0 + w - s] : []).forEach((x) => doc.guides.add(D.VERTICAL, x));
        } catch (_) { warn = warn || "Chưa đặt được guide."; }
      }
      bleeds.set(doc.id, trim); if (lost) risky.add(doc.id);
      return { warn };
    });
  }

  return { chinhTay, netKeo, thuNet, GIU, hienBan, xemBan, chonVung, tayNow, TAY0, canDau, chinhThe, docSang, theTt, pngOf, docTif, MM, VIEN, CANH, LE, doMuc, info, thumb, chuanFileIn, themBleed, doiMau, doiKichThuoc, sizePlan, lamNet, huyNet, dung, buoc, histId, bleedSize, docs, banMoi, num, num2, toCm, size2,
    makeStep, stepLabel, runStep, runSteps, runMany, recordNative, CMDS, record, rememberPaths, cmdLines, nativeActs, suaAnh, vungChon, modelTt, taiModel, dungTai, quenModel, TONE, THE, TO, khoTen, xepTo, laThe, theCua, anhThe, doiNen, chonMau, SAVE, tenLuu, luuDong, chonCho, bo, hoiBanMoi, lietKe, runFolder, moCho };
})();
// Photoshop goi ham nay khi chay lai buoc da ghi trong Window > Actions
var ptActionStep = async (ctx, info) => { await PTCore.runStep(info, false); };
if (typeof module !== "undefined") module.exports = PTCore;
