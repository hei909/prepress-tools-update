// Phan xu ly, khong dinh giao dien. Dung chung cho bang cong cu va lenh trong menu.
var PTCore = (() => {
  const ps = require("photoshop");
  const { app, core, action, constants } = ps;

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
  const cm = (px, dpi) => num((px / dpi) * 2.54);
  const cmText = (w, h, dpi) => `${cm(w, dpi)} x ${cm(h, dpi)} cm`;

  function info() {
    if (!app.documents.length) return null;
    const d = app.activeDocument;
    if (!d) return null;
    return { id: d.id, name: d.name, w: d.width, h: d.height, dpi: d.resolution, mode: modeName(d),
      size: cmText(d.width, d.height, d.resolution) };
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

  async function chuanFileIn(o) {
    if (!app.documents.length) throw new Error("Chưa mở file nào trong Photoshop.");
    const src = app.activeDocument;
    const p = plan(src, o);
    let warn = "";
    const before = { w: src.width, h: src.height, dpi: src.resolution };

    if (o.cmyk && !p.toCmyk && p.mode !== "CMYKColorMode") warn = `Ảnh ${modeName(src)} giữ nguyên hệ màu.`;
    if (p.toCmyk && constants.BitsPerChannelType && src.bitsPerChannel === constants.BitsPerChannelType.THIRTYTWO)
      throw new Error("Ảnh 32 bit không đổi thẳng sang CMYK được. Vào Image > Mode chọn 8 Bits/Channel rồi chạy lại.");
    if (!p.needRes && !p.toCmyk) return { changed: false, name: src.name, warn };
    if (p.resample && p.needRes && before.dpi < p.dpi * 0.75)
      warn = `Ảnh gốc chỉ ${num(before.dpi)} dpi, nâng lên không nét hơn.`;
    if (!p.resample && p.needRes) warn = `Khổ in đổi thành ${cmText(before.w, before.h, p.dpi)}.`;

    return run(src, { name: baseName(src.name) + "_IN", history: "Chuẩn file in", copy: o.copy }, async (doc) => {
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
      return { warn };
    });
  }

  async function toCmyk(doc) {
    await play({ _obj: "convertMode", to: { _class: "CMYKColorMode" }, merge: false, rasterize: false });
    if (modeKey(doc) !== "CMYKColorMode") throw new Error("Photoshop chưa đổi được sang CMYK.");
  }

  // Lam tren ban sao, hoac tren file goc voi 1 buoc Undo. Loi giua chung thi tra lai nhu cu.
  async function run(src, opt, work) {
    let result;
    await core.executeAsModal(async (ctx) => {
      let doc = src, susp = null;
      if (opt.copy) {
        doc = await src.duplicate(opt.name);
        app.activeDocument = doc;
      } else {
        susp = await ctx.hostControl.suspendHistory({ documentID: src.id, name: opt.history });
      }
      try {
        const r = await work(doc);
        result = Object.assign({ changed: true, name: doc.name, w: doc.width, h: doc.height, dpi: doc.resolution,
          mode: modeName(doc), copy: !!opt.copy }, r);
        if (susp) { await ctx.hostControl.resumeHistory(susp, true); susp = null; }
      } catch (e) {
        if (susp) await ctx.hostControl.resumeHistory(susp, false);
        else if (opt.copy) { try { await doc.closeWithoutSaving(); } catch (_) {} }
        throw e;
      }
    }, { commandName: opt.history });
    return result;
  }

  const INSET_MM = 0.65; // lan vao trong thanh pham de xoa vien trang o mep, giong Prepress Tools
  const px = (mm, dpi) => Math.round((mm / 25.4) * dpi);
  const pxu = (v) => ({ _unit: "pixelsUnit", _value: v });
  const SEL = [{ _ref: "channel", _property: "selection" }];

  async function themBleed(o) {
    if (!app.documents.length) throw new Error("Chưa mở file nào trong Photoshop.");
    const src = app.activeDocument, mm = Number(o.mm), mode = modeKey(src), dpi = src.resolution;
    if (!(mm >= 0.5 && mm <= 20)) throw new Error("Bleed phải từ 0,5 đến 20 mm.");
    if (mode === "bitmapMode" || mode === "multichannelMode") throw new Error(`Ảnh hệ ${modeName(src)} không tô Content-Aware được.`);
    if (constants.BitsPerChannelType && src.bitsPerChannel === constants.BitsPerChannelType.THIRTYTWO)
      throw new Error("Ảnh 32 bit chưa làm được. Vào Image > Mode chọn 8 Bits/Channel rồi chạy lại.");
    const b = px(mm, dpi), e = Math.max(1, px(INSET_MM, dpi)), w = src.width, h = src.height;
    if (b < 1) throw new Error(`Ảnh ${num(dpi)} dpi quá thấp để thêm bleed ${num(mm)} mm.`);
    if (w <= 4 * e || h <= 4 * e) throw new Error("Ảnh quá nhỏ để thêm bleed.");
    let warn = dpi < 200 ? `Ảnh chỉ ${num(dpi)} dpi, in có thể không nét.` : "";

    return run(src, { name: `${baseName(src.name)}_bleed_${num(mm)}mm`, history: `Thêm bleed ${num(mm)} mm`, copy: o.copy }, async (doc) => {
      if (mode === "indexedColorMode") await toCmyk(doc);
      const ls = Array.from(doc.layers);
      if (ls.length > 1 || !ls[0].isBackgroundLayer) await play({ _obj: "flattenImage" });
      await play({ _obj: "canvasSize", relative: true, width: pxu(2 * b), height: pxu(2 * b),
        horizontal: { _enum: "horizontalLocation", _value: "center" }, vertical: { _enum: "verticalLocation", _value: "center" },
        canvasExtensionColorType: { _enum: "canvasExtensionColorType", _value: "white" } });
      if (doc.width !== w + 2 * b || doc.height !== h + 2 * b) throw new Error("Photoshop chưa nới được khổ file.");
      // Chon phan ruot da thut vao, roi dao vung chon thanh khung vien
      await play({ _obj: "set", _target: SEL, to: { _obj: "rectangle", top: pxu(b + e), left: pxu(b + e), bottom: pxu(b + h - e), right: pxu(b + w - e) } });
      await play({ _obj: "inverse" });
      await play({ _obj: "fill", using: { _enum: "fillContents", _value: "contentAware" }, contentAwareColorAdaptationFill: true,
        contentAwareRotateFill: false, contentAwareScaleFill: false, contentAwareMirrorFill: false,
        opacity: { _unit: "percentUnit", _value: 100 }, mode: { _enum: "blendMode", _value: "normal" } });
      await play({ _obj: "set", _target: SEL, to: { _enum: "ordinal", _value: "none" } });
      if (CONVERTIBLE.includes(modeKey(doc))) await toCmyk(doc);
      if (o.guides) {
        try {
          const D = constants.Direction;
          [b, b + h].forEach((y) => doc.guides.add(D.HORIZONTAL, y));
          [b, b + w].forEach((x) => doc.guides.add(D.VERTICAL, x));
        } catch (_) { warn = warn || "Chưa đặt được guide."; }
      }
      return { warn };
    });
  }

  return { info, chuanFileIn, themBleed, num };
})();
if (typeof module !== "undefined") module.exports = PTCore;
