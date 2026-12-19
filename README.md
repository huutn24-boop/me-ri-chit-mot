# 🎄 Merry Christmas — Web Giáng Sinh Kỷ Niệm

Một trang web tĩnh ấm áp lãng mạn (đỏ nhung, vàng kim, tuyết rơi lung linh) để gửi tặng người yêu dịp Giáng sinh, có sẵn:

- **Cây thông Giáng sinh treo ảnh kỷ niệm** (ảnh đung đưa nhẹ, nhấn vào từng ảnh để phóng to xem chi tiết).
- **Album ảnh Polaroid** có phân loại, thả tim lưu yêu thích (`localStorage`), và **khung xem phóng to (Lightbox)** hỗ trợ mũi tên, phím tắt bàn phím & vuốt trên điện thoại.
- **Nút chọn thêm ảnh từ máy để xem thử** (kéo thả hoặc chọn nhiều ảnh cùng lúc, lưu tạm trên trình duyệt bằng IndexedDB và có nút **Tạo mã `config.js`** để gắn ảnh vĩnh viễn).
- **Phong bì thư Giáng sinh** đóng dấu sáp vàng mở ra đọc lời chúc.
- **Giao diện tối ưu cho điện thoại (mobile-first)** gọn gàng, vuốt mượt, không còn thanh điều hướng nổi phía trên.
- **Nhạc nền hộp nhạc Giáng sinh luôn bật** (tự động phát khi mở trang; nếu trình duyệt điện thoại chặn autoplay thì tự phát ngay khi chạm lần đầu vào màn hình; có thể thay bằng file MP3 riêng trong `config.js`).

## 1. Mở xem thử ngay

Mở trực tiếp file `index.html` bằng trình duyệt (Chrome, Edge, Safari...).
Nếu muốn xem giống hệt khi đưa lên GitHub Pages, có thể chạy server tĩnh nhỏ trong thư mục này:

```powershell
python -m http.server 5500
```

Sau đó mở `http://localhost:5500`.

## 2. Cách thay ảnh thật của hai bạn

1. Chép ảnh của hai bạn vào thư mục `images/` (có thể xóa hoặc giữ 6 ảnh mẫu `memory-01.jpg` ... `memory-06.jpg`).
2. Mở file `config.js` bằng Notepad / VS Code rồi sửa lại mảng `photos`:
   - `src`: đường dẫn ảnh, ví dụ `"images/anh-hen-ho.jpg"`
   - `title`: tiêu đề ngắn hiện dưới khung Polaroid
   - `caption`: lời nhắn hiện khi phóng to ảnh
   - `date`: ngày chụp hoặc dịp kỷ niệm
   - `tag`: nhóm phân loại trong album (`"Noel"`, `"Kỷ niệm"`, `"Khoảnh khắc"`, ...)
   - `pinnedOnTree`: `true` để treo thêm ảnh đó lên cây thông (đẹp nhất 6–8 ảnh)

> Mẹo nhanh: Bạn có thể bấm **Chọn ảnh từ máy** ngay trên trang web để xem bố cục trước, sau đó nhấn **Tạo mã `config.js`** để sao chép đoạn cấu hình dán vào file `config.js`.

## 3. Cách sửa lời chúc, tên & ngày yêu nhau

Mở `config.js` và chỉnh các mục:

- `heroTitle`, `heroSubtitle`, `heroMessage`: tiêu đề và lời mở đầu trang.
- `anniversaryDate`: điền ngày bắt đầu yêu theo dạng `"YYYY-MM-DD"` (ví dụ `"2024-02-14"`) để hiện bộ đếm ngày bên nhau. Để `""` nếu muốn ẩn.
- `letter`: sửa `heading`, `paragraphs`, `closing`, `signature` của bức thư Giáng sinh.
- `musicUrl`: nếu muốn dùng bài hát MP3 riêng, tạo thư mục `audio/`, chép file vào rồi điền `"audio/ten-bai-hat.mp3"`. Để `""` sẽ tự phát giai điệu hộp nhạc Noel.

## 4. Đưa lên GitHub Pages để gửi link cho người yêu

1. Commit và push toàn bộ file (bao gồm thư mục `images/` chứa ảnh thật):
   ```powershell
   git add .
   git commit -m "Them trang web Giang sinh ky niem"
   git push origin main
   ```
2. Vào repository trên GitHub → **Settings** → **Pages**.
3. Mục **Source**, chọn **Deploy from a branch** → nhánh `main`, thư mục `/ (root)` → **Save**.
4. Chờ 1–2 phút, GitHub sẽ cung cấp link dạng:
   `https://huutn24-boop.github.io/me-ri-chit-mot/`

Gửi link đó cho người yêu để cô ấy mở xem trên cả điện thoại lẫn máy tính!
