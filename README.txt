EXAMSMART V0.3 BETA — SMART EXAM & GRADING
Bản thử nghiệm ngày 28/11/2026 | Windows, iOS, iPadOS, Android

QUAN TRỌNG: Gói này mặc định là DEMO, chưa bật xác thực email. Chỉ dùng dữ liệu giả lập. Không sử dụng dữ liệu sinh viên thật hoặc chấm điểm chính thức khi chưa kiểm thử OMR và xác thực. Đây là PWA, không phải tệp IPA.

1. NÂNG CẤP VÀ CÀI ĐẶT
• Sao lưu dữ liệu V0.1 trước khi nâng cấp. Giải nén ZIP. Thư mục ExamSmart chứa index.html, app.js, style.css, sw.js, config.js, vendor/, demo/ và các tài nguyên.
• Windows: nhấn Start_Windows.bat (cần Python 3); mở http://localhost:8000. Nếu trình duyệt mở trước máy chủ, tải lại trang. Có thể dùng GitHub Pages thay cho Python.
• GitHub Pages: vào repository ExamSmart đã tạo. Code → Add file → Upload files. Đưa các tệp và thư mục BÊN TRONG ExamSmart vào thư mục gốc của repository, giữ nguyên vendor/ và demo/. Ghi đè các tệp V0.1 cùng tên. Không tải riêng file ZIP, không lồng thêm thư mục ExamSmart. Không đưa auth.sql đã điền email quản trị, dữ liệu thi, dữ liệu sinh viên hoặc khóa bí mật lên repository công khai. Commit changes.
• Settings → Pages → Deploy from a branch → main / (root). Sau khi triển khai thành công, mở lại URL GitHub Pages cũ. Nếu vẫn thấy V0.1, đóng/mở PWA hoặc tải lại trang để Service Worker cập nhật. Không xóa dữ liệu trình duyệt nếu chưa sao lưu.
• iPhone 13/iPad: mở địa chỉ HTTPS bằng Safari → Chia sẻ → Thêm vào màn hình chính. Mở biểu tượng ExamSmart để sử dụng. Android: Chrome → Thêm vào màn hình chính/Cài đặt. Windows: Edge/Chrome → Cài đặt ứng dụng nếu có.
• DEMO sử dụng được ngoại tuyến sau khi tải và cache đầy đủ. Trong chế độ xác thực email, thao tác cần Internet để kiểm tra quyền; chưa có giấy phép ngoại tuyến 7 ngày.
• DEMO có thể đọc dữ liệu V0.1 ở cùng origin/trình duyệt, nhưng lưu vào kho dữ liệu V0.3 riêng, không ghi đè dữ liệu V0.1. Bản xác thực cần khôi phục file sao lưu V0.1 thủ công sau khi đăng nhập.

2. KIỂM THỬ NHANH — KHÔNG CẦN TẠO DỮ LIỆU THẬT
• Trang chủ → Tạo dữ liệu mẫu. Ứng dụng tạo một học phần, 50 câu hỏi mẫu, hai kỳ thi 40 và 50 câu, mã 101. Các file demo/ cũng có sẵn Excel và ảnh phiếu tổng hợp.
• Chấm thi → chọn Thi thử 40 câu → chọn mẫu 40 → chọn ảnh Phieu_mau_40.jpg. Kỳ vọng MSSV 20260001, mã đề 101, 35 câu đúng, 3 sai, 2 bỏ trống, 8,75 điểm.
• Chấm thi → chọn Thi thử 50 câu → chọn mẫu 50 → chọn ảnh Phieu_mau_50.jpg. Kỳ vọng MSSV 20260001, mã đề 101, 45 câu đúng, 3 sai, 2 bỏ trống, 9,00 điểm.
• Xác nhận kết quả nhận dạng, lưu; vào Kết quả → Xuất Excel. Kiểm tra điểm là kiểu số, định dạng 0,00 theo vùng ngôn ngữ Excel.
• Các ảnh mẫu là ảnh được tô bằng chương trình trên bản phiếu trắng, không phải ảnh chụp từ camera. Hãy in phiếu trắng, tô thật và thử bằng iPhone 13 trước khi sử dụng chính thức.

3. QUY TRÌNH SỬ DỤNG
A. Học phần: thêm/sửa học phần. Ngân hàng: nhập câu thủ công, thêm hình, hoặc tải Excel mẫu, điền và nhập lại. Excel chỉ đọc sheet đầu tiên và các cột theo đúng thứ tự mẫu. Ảnh chèn trực tiếp trong ô Excel chưa được đọc; hãy thêm ảnh trong màn hình sửa câu hỏi. Công thức TeX nhập dạng $...$ hoặc \(...\), hiển thị qua MathJax trên giao diện ngân hàng và trang in PDF; bản Word lưu công thức dưới dạng mã TeX để chỉnh sửa, không chuyển thành Equation.
B. Kỳ thi: tạo tên, ngày, thời gian, số câu 1–50. Có thể dùng mẫu F40 cho đề ≤40 câu và F50 cho đề ≤50 câu. Nhập đáp án bằng chuỗi A–D hoặc Excel dạng Câu | 101 | 102 | ... (mỗi hàng một câu). Mã đề 001–999, một đáp án đúng mỗi câu. Đề thủ công: mỗi dòng Câu hỏi | A | B | C | D | Đáp án. Đề Excel dùng cấu trúc mẫu ngân hàng. Không sửa thứ tự câu/đáp án bên ngoài ứng dụng sau khi trộn nếu không cập nhật lại khóa đáp án.
C. Trộn đề: chọn kỳ thi, chương hoặc số câu từng chương (ví dụ 1:10,2:15,3:15 cho đề 40 câu), mã đề bắt đầu, số mã đề, đảo câu/đảo phương án, tập câu hỏi giống nhau hoặc khác nhau. Không đảo đáp án của câu đã đánh dấu NO. Khuyến nghị dùng cùng tập câu hỏi. Độ khó chỉ là thông tin tham khảo, không ảnh hưởng điểm. Word xuất từng mã đề (hình raster được nhúng nếu đọc được); PDF dùng nút In / Lưu PDF trên trình duyệt.
D. QR bảo mật: sau khi nhập đáp án từ Excel hoặc trộn đề, chọn QR bảo mật, mật khẩu tối thiểu 8 ký tự (nên dùng mật khẩu dài và riêng), chọn chỉ đáp án hoặc toàn bộ nội dung. File .examsmart mã hóa luôn được tải xuống; nếu QR quá lớn, dùng file. Điện thoại chọn Nhập QR / dữ liệu mã hóa, nhập mật khẩu và chọn ảnh QR, hoặc dán chuỗi đọc được từ QR, hoặc chọn file. Bộ đọc QR thử nghiệm có dự phòng JS cho ảnh rõ/chụp gần vuông góc, không sửa lỗi Reed-Solomon; nếu ảnh không đọc được, chụp lại hoặc dùng file mã hóa. Không chia sẻ mật khẩu và QR cho sinh viên.
E. Chấm thi: chọn đúng kỳ thi và mẫu F40/F50. Chụp phiếu đứng, đủ sáng, đầy đủ 4 ô vuông đen. Nếu điểm đỏ không trùng tâm ô vuông, chạm lại 4 tâm theo thứ tự trên trái → trên phải → dưới phải → dưới trái. Kiểm tra MSSV, mã đề và toàn bộ chuỗi đáp án trước khi lưu. ? = ô nghi ngờ, phải sửa; X = tô nhiều; - = bỏ trống. Chưa hỗ trợ quét liên tục hoặc tự chọn mẫu từ QR trên phiếu. Cảnh báo chấm trùng MSSV trong cùng kỳ thi. Lưu ảnh JPEG đã thu nhỏ để đối soát.
F. Điểm = 10 × số câu đúng / tổng số câu thực tế; làm tròn kết quả cuối cùng đến 2 chữ số thập phân; sai, bỏ trống, tô nhiều = 0 điểm, không trừ điểm. Kết quả → Đối soát, Xóa, Xuất Excel. Khi sửa khóa đáp án nhập thủ công, ứng dụng tính lại các bài liên quan.
G. Cài đặt → Sao lưu mã hóa: lưu toàn bộ dữ liệu thành .es3. Khôi phục: thay thế toàn bộ dữ liệu tài khoản hiện tại; nên sao lưu trước. Có thể khôi phục JSON V0.1. Giữ mật khẩu an toàn; không thể khôi phục dữ liệu mã hóa nếu quên mật khẩu.

4. BẬT XÁC THỰC EMAIL VÀ QUẢN TRỊ (CHƯA TRIỂN KHAI)
1) Tạo project Supabase. Mở SQL Editor → New query. Mở auth.sql bằng trình soạn thảo, thay REPLACE_WITH_ADMIN_EMAIL bằng email của quản trị viên viết thường; chạy toàn bộ SQL. Không công khai SQL đã điền email.
2) Authentication: bật Email provider và xác nhận email. Trong email template Magic Link dùng {{ .Token }} để gửi mã OTP thay vì chỉ gửi liên kết. Kiểm tra cấu hình SMTP và hạn mức Supabase; có thể cần SMTP riêng để gửi đến các giảng viên ngoài nhóm dự án. Không tắt xác minh email.
3) Mở config.js. Điền demo:false, url là Project URL, key là public anon/publishable key. Tuyệt đối không dùng service_role/secret key. Ví dụ cấu trúc: window.ES_CONFIG={demo:false,url:'https://PROJECT.supabase.co',key:'PUBLIC_KEY'};
4) Đổi tên CACHE trong sw.js sang giá trị mới (ví dụ examsmart-v03-auth-1), tải lại config.js và sw.js lên GitHub Pages. Đóng/mở PWA, kiểm tra giao diện đăng nhập. Nếu chưa thấy giao diện đăng nhập, không nhập dữ liệu thật.
5) Đăng nhập bằng email admin và OTP. Cài đặt → Cấp / thu hồi email, nhập chính xác email giảng viên. Danh sách email để kiểm tra người đang được cấp quyền. Email không có trong allowlist không vào được giao diện sau khi xác thực. Hệ thống hiện có thể gửi OTP trước khi kiểm tra allowlist; không cấp quyền sử dụng cho email chưa duyệt.
6) Kiểm thử ít nhất 3 trường hợp: email admin, email được cấp quyền, email không được cấp quyền; thử thu hồi một email rồi thao tác lại. Chế độ xác thực gọi RPC kiểm tra quyền khi bấm chức năng và lưu dữ liệu. Chưa có tự gia hạn phiên/giấy phép ngoại tuyến. Khi token hết hạn, cần tải lại và đăng nhập.

Giới hạn bảo mật: GitHub Pages là trang tĩnh công khai. Supabase bảo vệ bảng quyền bằng RLS/RPC, nhưng người có kỹ năng có thể sao chép mã nguồn JS và sửa ứng dụng chạy riêng. Không phải DRM/chống sao chép tuyệt đối. Dữ liệu cục bộ được phân vùng theo tài khoản nhưng IndexedDB chưa mã hóa tại chỗ; QR và file sao lưu sử dụng AES-256-GCM, PBKDF2-SHA256 (250.000 vòng). Không gửi ngân hàng, ảnh bài thi và điểm lên Supabase. Muốn kiểm soát quyền tuyệt đối cần dịch vụ nghiệp vụ xác thực phía máy chủ và chấp nhận giới hạn ngoại tuyến.

5. GIỚI HẠN BETA VÀ KẾT QUẢ KIỂM TRA
• Đã kiểm tra cú pháp JS, thuật toán tính điểm/trộn đề, khóa đảo đáp án, AES-GCM, tạo/đọc QR từ ảnh tổng hợp, đọc/ghi XLSX mẫu, Word có hình, nhận dạng hai phiếu tổng hợp F40/F50.
• Chưa kiểm thử toàn bộ giao diện trong trình duyệt do môi trường kiểm thử chặn truy cập máy chủ localhost; chưa kiểm thử PWA thực tế trên iPhone 13/Windows, camera thật, Supabase hay triển khai GitHub Pages.
• OMR dùng thuật toán JavaScript tự phát triển, không phải OpenCV. Chưa xác nhận độ chính xác thực tế và chưa có quét liên tục. Luôn xác nhận thủ công kết quả nhận dạng.
• Chưa có nhập ảnh nhúng Excel, Equation trong Word, ma trận theo độ khó/CLO, khóa vị trí câu hỏi, tự nhận dạng mẫu F40/F50, đồng bộ cloud, phiên ngoại tuyến xác thực 7 ngày.
• Dùng các thư viện đóng gói nội bộ JSZip, QRCode for JavaScript, MathJax; không phụ thuộc CDN. Giấy phép thư viện trong vendor/.
