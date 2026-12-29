# Prepress Tools cho Photoshop

Tải file cài: **[Cai-Prepress-Tools-Photoshop.exe](https://github.com/hei909/prepress-tools-update/raw/main/photoshop/cai/Cai-Prepress-Tools-Photoshop.exe)** (Windows, Photoshop 2023 trở lên, khoảng 33 MB). Tắt Photoshop, chạy file, xong là bảng nằm trong menu Plugins > Prepress Tools. File chưa có chữ ký số nên Windows có thể hiện bảng xanh "Windows protected your PC": bấm More info rồi Run anyway.

## Máy đã cài rồi
- Bảng tự lên bản mới. Tắt Photoshop, đợi khoảng 1 phút rồi mở lại.
- Máy đang ở bản 0.3.0 cần chạy file cài ở trên thêm **một lần** để có phần AI và nút Cập nhật. Từ đó về sau thì tự cập nhật hết.
- Từ bản 0.14.0 có nút **Cập nhật** ở góc dưới bảng, bấm là hỏi và tải bản mới ngay.

## Phần AI
Làm nét dùng được ngay. Sửa ảnh (khoảng 5 GB) và Ảnh thẻ (khoảng 0,5 GB) cần bấm Tải model trong bảng một lần. Mọi thứ chạy trên máy, ảnh không gửi đi đâu.

## Trong thư mục này
- `manifest.txt`: phiên bản mới nhất, chương trình nền trên mỗi máy đọc file này.
- `files/<phiên bản>/`: các file của từng bản. `app/<số>/`: chương trình nền và AI. Đều được kiểm mã SHA-256 trước khi thay.
- `cai/`: file cài.
- Bản cho Acrobat nằm ở gốc kho, tách riêng với thư mục này.
