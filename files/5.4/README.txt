Prepress Tools - thanh phan ben thu ba
=====================================

1. ONNX Runtime 1.20.1 (Microsoft) - giay phep MIT (xem onnxruntime_LICENSE.txt)
   DirectML.dll (Microsoft) - phan phoi kem ONNX Runtime DirectML.

2. Mo hinh AI LaMa (Samsung AI Center, "Resolution-robust Large Mask Inpainting
   with Fourier Convolutions") - giay phep Apache License 2.0.
   Ban ONNX: https://huggingface.co/Carve/LaMa-ONNX

3. Ghostscript 10.06 (Artifex Software) - giay phep GNU AGPL v3.
   Ma nguon: https://github.com/ArtifexSoftware/ghostpdl
   Ban phat hanh: https://ghostscript.com/releases/
   Luu y: dung Ghostscript trong san pham thuong mai phan phoi cho nguoi khac
   can tuan thu AGPL hoac mua giay phep thuong mai cua Artifex.

4. Mo hinh nhan dien chu PP-OCRv6 small det (PaddleOCR, Baidu) - giay phep Apache License 2.0.
   Nhung trong PrepressBleedService.exe, dung de soat chu bi Content-Aware chep ra le bleed.
   Nguon: https://huggingface.co/PaddlePaddle/PP-OCRv6_small_det_onnx

5. Font giao dien "PT Viet UI" = Be Vietnam Pro (Be Vietnam Pro Project Authors, SIL Open Font
   License 1.1) da doi ten va them vai ky hieu (mui ten, dau tich, ngoi sao...) lay tu DejaVu Sans.
   Nhung trong plugin va PrepressBleedService.exe; ban sua doi van theo OFL 1.1.
   Toan van giay phep: BeVietnamPro_OFL.txt (Be Vietnam Pro), DejaVu_LICENSE.txt (DejaVu / Bitstream Vera).
   Nguon: https://github.com/bettergui/BeVietnamPro - https://dejavu-fonts.github.io/

6. Mo hinh ve lai MI-GAN (Picsart AI Research, ICCV 2023) - giay phep MIT (MIGAN_LICENSE.txt).
   File ai\migan.onnx, dung de ve lai nhanh vung bleed bi loi khi soat.
   Nguon: https://github.com/Picsart-AI-Research/MI-GAN - https://huggingface.co/andraniksargsyan/migan

7. Lõi dàn trang TDImpose (In Thành Đạt) - dùng thư viện qpdf 11.9.1 (Apache License 2.0),
   zlib, libjpeg-turbo (liên kết tĩnh trong TDImpose\TDImpose.exe). Chi tiết: TDImpose_thanh_phan.txt.

8. Lõi dàn tem Sticker Pro (DanNhanh\DanNhanhCore.exe) - dùng cùng các thư viện qpdf 11.9.1, zlib, libjpeg-turbo
   như TDImpose (liên kết tĩnh). Chi tiết giấy phép: TDImpose_thanh_phan.txt.

9. Thư viện Clipper2 (Angus Johnson) - Boost Software License 1.0 (Clipper2_BSL-1.0.txt), dùng trong DanNhanhCore.exe.

10. Bộ biểu tượng Lucide - giấy phép ISC (Lucide_LICENSE.txt) và font Inter - SIL Open Font License 1.1, dùng trong giao diện.
