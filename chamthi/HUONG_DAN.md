# ExamSmart – Chấm trắc nghiệm, ngân hàng câu hỏi, mẫu phiếu

Ứng dụng web chạy trên GitHub Pages; mọi dữ liệu (kỳ thi, đáp án, kết quả, ảnh bài làm, ngân hàng câu hỏi, mẫu phiếu)
nằm trong Google Drive của chủ ứng dụng, đọc ghi qua Google Apps Script. Mã nguồn công khai **không** chứa đáp án,
khoá truy cập hay địa chỉ máy chủ.

| Trang | Dùng để |
|---|---|
| `index.html` | Chấm bài bằng camera hoặc ảnh, xem kết quả, thống kê, quản lý kỳ thi |
| `nganhang.html` | Ngân hàng câu hỏi theo học phần, nhập/xuất Excel, trộn đề, xuất Word, tạo kỳ thi kèm đáp án |
| `mauphieu.html` | Thêm loại phiếu trả lời mới từ PDF/ảnh phiếu trắng, thử với phiếu đã tô |

## Cài trên máy mới
Mở liên kết cài đặt riêng (chủ ứng dụng giữ) một lần trên mỗi máy. Liên kết có dạng
`.../chamthi/#s=<mã triển khai>&key=<khoá>`. Không đưa liên kết này lên repo hay nhóm lớp.

## Thêm học phần mới
1. `nganhang.html` → **Thêm học phần** (mã, tên, đơn vị in trên đề, 4 hay 5 phương án).
2. **Tải file Excel mẫu**, điền câu hỏi (mỗi dòng một câu; cột Phần/chương dùng để chia khung đề), rồi **Nhập từ Excel**.
   Hình minh hoạ thêm bằng nút **Sửa** của từng câu.
3. Tab **Trộn đề**: nhập số câu mỗi phần (và số câu NB/TH/VD nếu cần), số mã đề, mã bắt đầu, mẫu phiếu → **Trộn đề**.
4. **Tải bộ đề Word + ma trận đáp án (.zip)** để in; **Tạo kỳ thi ở trang chấm bài** để có sẵn đáp án khi chấm.

## Thêm loại phiếu trả lời mới
Yêu cầu phiếu: 4 ô vuông đen đặc ở 4 góc vùng tô; ô tô là hình tròn rỗng; khối số báo danh và mã đề có 10 hàng (0–9).
1. `mauphieu.html` → **Chọn file phiếu trắng** (PDF gốc là tốt nhất).
2. Kiểm tra vai trò từng khối (Số báo danh / Mã đề / Câu trả lời / Bỏ qua) và thứ tự đánh số câu.
3. **Chọn ảnh phiếu đã tô để thử** → so kết quả đọc với phiếu thật.
4. **Lưu mẫu lên Google Drive**. Sau đó chọn mẫu cho kỳ thi ở tab **Kỳ thi** của trang chấm bài.

Mẫu có sẵn: Phiếu A4-40-Ngang (CH2007), ExamSmart F40, ExamSmart F50 (file PDF trong thư mục `phieu/`).

## Cấu trúc mã
- `omr-core.js` – nhận dạng phiếu theo mẫu (homography từ 4 ô góc, đo độ đậm từng ô tròn)
- `mau-tool.js` – tự dò bố cục phiếu trắng; `mau-co-san.js` – các mẫu có sẵn
- `tron-de.js` – trộn đề, xuất Word (thư viện docx), ma trận đáp án
- `api.js` – gọi Apps Script (`getState, saveExam, …, getDocs, putDoc, delDoc`)
- Phía Google: dự án Apps Script “Cham trac nghiem CH2007”, triển khai “API cho trang GitHub”.
  Tài liệu JSON lưu ở thư mục Drive `Cham trac nghiem CH2007/Du lieu ung dung`.

Bản ExamSmart V0.4 cũ (không cần đăng nhập, dữ liệu trên thiết bị) nằm ở `../v03/`.
