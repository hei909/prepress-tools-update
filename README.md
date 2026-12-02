# Prepress Tools – cập nhật tự động

Kho này chứa bản cập nhật cho Prepress Tools (plugin prepress cho Adobe Acrobat Pro + chương trình bù bleed AI chạy nền).

- `manifest.txt`: phiên bản mới nhất. Chương trình nền trên mỗi máy đọc file này mỗi khi mở hoặc đóng Acrobat và mỗi giờ một lần (bản 4.8 trở lên; bản cũ hơn: 4 giờ một lần). Tải xong lúc Acrobat đang đóng thì lần mở sau dùng bản mới luôn.
- `files/<phiên bản>/`: các file của từng bản (đã kiểm tra mã SHA-256 trước khi thay).
- `files/shared/`: file dùng chung nhiều bản (mô hình AI MI-GAN cho AI soát lỗi, từ bản 4.9). Máy nào đã có đúng file thì không tải lại.

Bộ cài đầy đủ (PrepressTools_Setup) được phát riêng, không đặt trong kho này.
