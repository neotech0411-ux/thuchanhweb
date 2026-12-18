# Tất Tần Tật Về Cầu Lông

Website chia sẻ kiến thức, video hướng dẫn từ kênh TikTok [@neoneocutewa](https://www.tiktok.com/@neoneocutewa) và cộng đồng, review dụng cụ thực tế, tin tức và diễn đàn hỏi đáp dành cho người Việt mới học cầu lông từ con số 0 (hoàn toàn miễn phí).

## Tính năng chính

- **Giao diện người dùng (`/`):**
  - Lộ trình kiến thức cầu lông 4 chặng từ con số 0
  - Thư viện video ngắn TikTok (`@neoneocutewa` & đóng góp cộng đồng) + form đề xuất video
  - Review dụng cụ cầu lông (vợt, giày, cước) kèm phân khúc giá, đánh giá người mới, ưu/nhược điểm
  - Tin tức cầu lông & tìm kiếm toàn trang theo từ khóa/hashtag
  - Cộng đồng hỏi đáp tương tác (đăng câu hỏi, thích, phản hồi)
  - Objection Buster / FAQ giải tỏa rào cản người mới
- **Giao diện Quản trị Admin (`/admin`):**
  - Quản lý danh mục nội dung (Thêm / Sửa / Ẩn-Hiện / Xóa)
  - Quản lý kho video TikTok (Thêm / Sửa / Xóa link, ghim trang chủ, kiểm duyệt đề xuất cộng đồng)
  - Trình soạn thảo bài viết Kiến thức, Tin tức & Review Dụng cụ

## Chạy dự án tại máy cá nhân (Local)

Yêu cầu: Node.js (v18+ khuyến nghị).

```bash
node server.js
```

Truy cập:
- Trang người dùng: `http://localhost:3000/`
- Trang quản trị Admin: `http://localhost:3000/admin` (Tài khoản mẫu: `admin@tattantatcaulong.vn` / `neo2026`)
