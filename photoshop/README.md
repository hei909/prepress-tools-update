# Prepress Tools cho Photoshop – cập nhật tự động

Thư mục này tách riêng với bản cho Acrobat ở gốc kho.

- `manifest.txt`: phiên bản mới nhất. Chương trình nền trên mỗi máy đọc file này lúc mở máy, mỗi giờ một lần, và mỗi khi mở hoặc đóng Photoshop.
- `files/<phiên bản>/`: các file của từng bản. Chương trình nền kiểm mã SHA-256 rồi mới thay, và chỉ thay khi Photoshop đang đóng.

Bộ cài được phát riêng, không đặt trong kho này.
