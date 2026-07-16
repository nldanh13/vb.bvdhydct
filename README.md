# Web biểu mẫu văn bản hành chính

Website tĩnh tạo file DOCX trực tiếp trên trình duyệt, phù hợp để chạy bằng GitHub Pages. Dữ liệu nhập không gửi lên máy chủ và bản nháp được lưu trong `localStorage` của trình duyệt.

## Đưa lên GitHub Pages

1. Tạo repository mới và tải toàn bộ nội dung thư mục này lên nhánh `main`.
2. Vào **Settings → Pages**.
3. Tại **Build and deployment**, chọn **Source: GitHub Actions**.
4. Mỗi lần đẩy code lên GitHub, workflow sẽ tự cài thư viện, build `assets/app.bundle.js` và deploy website.

Website thường có địa chỉ dạng:

```text
https://TEN_TAI_KHOAN.github.io/TEN_REPOSITORY/
```

## Chạy thử trên máy

```bash
npm install
npm run build
npm run preview
```

Sau đó mở `http://localhost:8080`.

## Khi sửa mã nguồn

- Sửa giao diện: `index.html`, `assets/styles.css`.
- Sửa logic: `src/app.js`, `src/schemas.js`, `src/docx-builder.js`.
- GitHub Actions tự chạy `npm run build`; không cần tải thư mục `node_modules` lên repository.
