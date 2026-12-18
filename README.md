# Lịch Vạn Niên

Ứng dụng lịch vạn niên cho Windows: lịch âm — dương, Can Chi, tiết khí, giờ hoàng đạo, ngày lễ Việt Nam, ghi chú theo ngày và nhắc việc có thông báo hệ thống, chạy nền ở khay hệ thống (system tray).

## Tính năng

- **Lịch tháng** đẹp, có chuyển đổi sáng/tối, hiển thị song song dương lịch và âm lịch.
- **Âm lịch chính xác** (thuật toán thiên văn của Hồ Ngọc Đức, đã kiểm tra khớp các mốc Tết 2023–2026).
- **Can Chi** năm/tháng/ngày, **24 tiết khí**, **Trực**, **ngày/giờ hoàng đạo** (có ghi chú đây là thông tin tham khảo dân gian).
- **Ngày lễ, Tết Việt Nam** (dương lịch + âm lịch), hiệu ứng pháo hoa khi xem ngày Tết.
- **Ghi chú theo từng ngày.**
- **Nhắc việc / công việc**: lặp lại hằng ngày/tuần/tháng/năm (dương) hoặc hằng năm theo **âm lịch** (giỗ, sinh nhật âm) — có thông báo hệ thống (toast Windows) kể cả khi thu nhỏ xuống khay.
- **Đổi lịch Âm ⇄ Dương** nhanh.
- Chạy ở khay hệ thống, tuỳ chọn khởi động cùng Windows.

## Chạy thử (chế độ phát triển)

Yêu cầu: [Node.js](https://nodejs.org) 18+ (khuyến nghị 20+).

```bash
npm install
npm start
```

## Đóng gói ra file cài đặt Windows (.exe)

```bash
npm install
npm run dist
```

Kết quả nằm trong thư mục `release/`: file cài đặt NSIS (`Lich Van Nien Setup x.x.x.exe`) và bản portable không cần cài đặt.

> **Lưu ý quan trọng:** hãy chạy `npm run dist` **trên Windows** (hoặc dùng GitHub Actions bên dưới) để có file cài đặt NSIS đầy đủ (icon gắn vào .exe, trình cài đặt, shortcut...). Việc build ứng dụng Windows từ Linux cần giả lập qua Wine; trong môi trường sandbox dùng để phát triển dự án này, Wine bị lỗi ở mức hệ thống (crash ngay cả với lệnh Wine đơn giản nhất) nên không thể chạy `rcedit`/NSIS qua Wine — đây là giới hạn của môi trường sandbox đó, không phải lỗi mã nguồn ứng dụng.
>
> Để vẫn có bản chạy được ngay, mục `build.win.signAndEditExecutable: false` trong `package.json` cho phép tạo **bản portable không cần cài đặt** (`electron-builder --win --dir`) mà không cần Wine — đây chính là bản đã gửi kèm. Hạn chế của cách này: file .exe sẽ không được gắn icon tuỳ chỉnh ở lớp tài nguyên Windows (icon mặc định của Electron khi xem trong File Explorer), nhưng khi chạy, cửa sổ và icon trên taskbar vẫn hiển thị đúng icon lịch đã thiết kế (Electron tự đặt icon lúc chạy). Nếu build trên Windows thật hoặc CI, có thể bỏ dòng `signAndEditExecutable` để có icon đầy đủ trên file .exe.

### Build tự động bằng GitHub Actions (khuyến nghị nếu không có máy Windows)

Repo đã kèm sẵn workflow `.github/workflows/build-windows.yml`: chỉ cần đẩy mã nguồn lên GitHub, Actions sẽ tự build trên máy Windows thật và cho tải file `.exe` về ở mục *Actions → Artifacts*.

## Cấu trúc dự án

```
main.js            Tiến trình chính Electron: cửa sổ, khay hệ thống, lưu dữ liệu, hẹn giờ nhắc việc
preload.js         Cầu nối an toàn giữa main process và giao diện
src/index.html     Giao diện
src/styles.css     Giao diện (CSS)
src/app.js         Logic giao diện
src/lunar.js       Thuật toán chuyển đổi Âm lịch/Dương lịch, Can Chi, tiết khí, giờ hoàng đạo
src/holidays.js    Danh sách ngày lễ/Tết Việt Nam
scripts/make-icon.js   Script tạo icon ứng dụng (assets/icon.ico, tray.png...)
scripts/test-lunar.js  Script kiểm tra nhanh độ chính xác thuật toán âm lịch (node scripts/test-lunar.js)
```

Dữ liệu người dùng (ghi chú, nhắc việc, cài đặt) được lưu tại thư mục dữ liệu ứng dụng của Windows, ví dụ:
`%APPDATA%\lich-van-nien\data.json`

## Giấy phép & miễn trừ trách nhiệm

Thông tin Trực, ngày/giờ hoàng đạo chỉ mang tính tham khảo dân gian phổ thông, không phải căn cứ pháp lý hay khoa học tuyệt đối.
