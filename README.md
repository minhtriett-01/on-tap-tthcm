# Ôn tập Tư tưởng Hồ Chí Minh

Web trắc nghiệm ôn tập môn **Tư tưởng Hồ Chí Minh**, biên soạn từ giáo trình của Bộ Giáo dục và Đào tạo (NXB Chính trị quốc gia Sự thật, 2021). Ngoài ngân hàng câu hỏi theo chương còn có **Đề 1** - đề thi mã 357 (48/50 câu) cùng **Đề 2**, **Đề 3** - các đề tham khảo tổng hợp 50 câu (xem mục quy ước).

**Bản chạy trực tuyến:** https://minhtriett-01.github.io/on-tap-tthcm/

## Tính năng

- **500 câu hỏi** chia theo 6 chương và từng mục/tiểu mục.
- **Đề 1 (mã đề 357)**: 48/50 câu số hóa từ ảnh chụp đề thi học kỳ 1 năm học 2023-2024, giữ nguyên thứ tự phương án A-D như đề in, làm cả đề hoặc thi thử 60 phút, lưu tiến độ chung với ngân hàng câu hỏi.
- **Đề 2, Đề 3**: mỗi đề 50 câu tự soạn theo phong cách Đề 1 (đề tham khảo tổng hợp, không phải đề thi chính thức), thi thử 60 phút, cùng chung tiến độ và xuất/nhập.
- Luyện theo chương hoặc theo mục, **lọc theo mức độ** (Nhớ – Hiểu & phân tích – Vận dụng).
- **Chấm ngay** sau mỗi câu: hiện lời giải thích cho từng đáp án và trang nguồn của giáo trình.
- **Thi thử**: 40 câu ngẫu nhiên từ cả 6 chương, 45 phút, nộp bài tự động khi hết giờ.
- Chương, mục và đề thi thử **làm lại không giới hạn**; mỗi lần đều xáo lại thứ tự câu và đáp án.
- **Làm lại riêng câu sai**, **đánh dấu câu khó**, thống kê **mục đang yếu**, lưu **lịch sử điểm**.
- **Xóa tiến độ** (có hộp thoại xác nhận) và **Xuất/Nhập tiến độ** ra file JSON để mang tiến độ sang thiết bị khác.
- Tiến độ lưu bằng `localStorage`; giao diện sáng/tối, dùng tốt trên điện thoại.

## Chạy thử ở máy

Không cần build, không cần server:

```bash
# mở trực tiếp
open index.html

# hoặc chạy một server tĩnh nếu muốn
python3 -m http.server 8000
```

## Cấu trúc

```
index.html
css/style.css
js/app.js              # toàn bộ logic ứng dụng
js/data/ch1.js ... ch6.js  # ngân hàng câu hỏi nhúng theo chương
js/data/de1.js            # Đề 1 (mã đề 357, 48 câu)
js/data/de2.js            # Đề 2 (đề tham khảo tổng hợp, 50 câu)
js/data/de3.js            # Đề 3 (đề tham khảo tổng hợp, 50 câu)
js/data/de3.js            # Đề 3 (đề tham khảo tổng hợp, 50 câu)
```

Mỗi câu trong file dữ liệu có: `id`, `section`, `sectionTitle`, `page`, `level`, `quote`, `question`, `options` (mỗi đáp án gồm `text`, `correct`, `why`).

## Cách biên soạn ngân hàng câu hỏi

- Nguồn: bản scan giáo trình 271 trang. Toàn bộ sách được OCR tiếng Việt (tesseract, gói `vie`) và giữ nguyên số trang PDF cho từng đoạn.
- Bản đồ kiến thức từng chương được lập trước khi soạn câu: mọi mục/tiểu mục, luận điểm, mốc thời gian, tác phẩm, trích dẫn quan trọng đều được ghi lại.
- Câu hỏi được soạn theo từng mục, mỗi đợt tối đa 20 câu, sau đó rà lại với trang nguồn.
- Bộ câu hỏi hiện tại là bản nâng cấp độ khó: ưu tiên câu phải suy luận, đáp án nhiễu "gần đúng" (cùng chủ đề, cùng độ dài, khác một chi tiết nhỏ), hạn chế câu chỉ cần đọc một câu là thấy đáp án.
- Phân bố mức độ toàn bộ 500 câu: khoảng 20% nhớ, 45% hiểu & phân tích, 35% vận dụng.
- Mỗi câu có 4 đáp án, đúng 1 đáp án; đáp án nhiễu lấy từ những ý dễ nhầm trong chính giáo trình.
- Lời giải thích gắn với nội dung từng đáp án (không gọi theo chữ A/B/C/D vì đáp án được xáo trộn khi chạy).

## Quy ước và những chỗ chưa rõ

Đây là các quyết định được tự chọn khi đề bài chưa nói rõ:

1. **Số trang**: số trang hiển thị và lưu trong dữ liệu là **trang PDF**, đúng theo yêu cầu. Trang in trên sách nhỏ hơn 2 đơn vị (trang in 11 = PDF trang 9). Trên web chỉ hiện "Trang PDF N".
2. **Chia mục**: các mục được chia theo tiêu đề gốc của sách (cấp La Mã và cấp số), có tham khảo mục lục. Tiêu đề bị OCR sai đã được sửa tối thiểu theo ngữ cảnh; phần nào không đọc được chắc chắn thì ghi chú trong bản đồ chương chứ không đoán bừa.
3. **Mức độ**: Nhớ = sự kiện, mốc, khái niệm; Hiểu & phân tích = giải thích, phân biệt, sắp xếp, phát hiện sai; Vận dụng = liên hệ mục/chương, tình huống thực tế. Bản hiện tại theo tỉ lệ 20/45/35 để câu hỏi khó hơn.
4. **Đề thi thử 40 câu**: lấy ngẫu nhiên theo tỉ lệ số câu từng chương (3/6/8/7/6/10), sau đó xáo lại toàn bộ; thời gian 45 phút; hết giờ tự nộp.
5. **Lưu trữ**: dùng một khóa `localStorage` duy nhất là `tthcm_progress_v1` (tiến độ từng câu, câu đánh dấu, lịch sử điểm, bài thi đang dở, giao diện sáng/tối). Trên trang chủ có **Xuất tiến độ** (tải file JSON) và **Nhập tiến độ** (nạp file JSON, thay thế tiến độ hiện có sau khi xác nhận) để chuyển tiến độ giữa các thiết bị/trình duyệt; không có đồng bộ tự động vì web chạy tĩnh, không có tài khoản hay máy chủ.
6. **Trích dẫn căn cứ**: đoạn `quote` được giữ **nguyên văn theo bản OCR** (kể cả khi OCR có lỗi chính tả) để bảo đảm đối chiếu được với nguồn; phần câu hỏi và đáp án dùng tiếng Việt đã chuẩn hóa theo nội dung giáo trình.
7. **Đề tham khảo**: mỗi đề có một thẻ riêng ở trang chủ, lưu tiến độ từng câu trong cùng khóa `tthcm_progress_v1` (id dạng `D1-xx`, `D2-xx`). Đề 2, Đề 3 là đề do web tự soạn theo phong cách Đề 1, **không phải đề thi chính thức**; câu hỏi và đáp án đều đối chiếu với giáo trình.
8. **Đề 1**: giữ đúng thứ tự phương án A-D như đề in (không xáo) để đối chiếu với ảnh đề. Ảnh chụp chỉ có trang 1-6/7 nên web có 48/50 câu; Câu 49-50 sẽ bổ sung khi có ảnh trang 7/7. Chỗ ảnh bị watermark che (Câu 3, 9, 27) hoặc dòng đầu bị cắt (Câu 8) đã đối chiếu với giáo trình và ghi chú ngay trong câu. **Câu 24**: đề in nhầm Đại hội VIII thay vì XIII - web hiển thị “XIII (đề in nhầm thành VIII)” và ghi chú rõ; ảnh khoanh D là sai. **Câu 40**: ảnh đề khoanh 1925-1927 nhưng giáo trình chỉ xác nhận Hội Việt Nam Cách mạng Thanh niên thành lập tháng 6/1925, không nêu mốc kết thúc - web giữ đáp án của đề kèm cảnh báo.

## Lưu ý về chất lượng OCR

Bản PDF là ảnh scan nên bản OCR không hoàn hảo. Những lỗi thường gặp (đã ghi nhận trong quá trình làm):

- Nhầm chữ có dấu: "Đẳng" thay "Đảng", "Hề" thay "Hồ", "tỉnh thần" thay "tinh thần"...
- Nhầm số thứ tự: "9." thay "2.", "8." thay "3.", chữ La Mã "IIH-" thay "III-", "TV-" thay "IV-".
- Dòng số trang in ở chân trang đôi khi bị đọc thành số liệu trong câu.

Cách xử lý: nội dung nào cần độ chính xác (số liệu, tên tác phẩm, mốc thời gian) đều được đối chiếu lại với ảnh trang khi có nghi ngờ; chỗ không kiểm chứng được thì **không đưa vào câu hỏi** và ghi chú, không đoán.

## Kiểm định dữ liệu

Script kiểm tra (chạy trong quá trình biên soạn, không nằm trên web):

- Đủ 500 câu, đúng phân bổ 40/80/100/90/70/120 theo chương.
- Mỗi câu đúng 4 đáp án, đúng 1 đáp án đúng, mọi đáp án có giải thích.
- Không trùng câu hỏi, không gần trùng.
- `quote` khớp với text OCR của đúng trang nguồn.
- Mọi mục trong bản đồ chương đều có câu hỏi.
- Đề 1: đủ 48 câu có trong ảnh, mỗi câu 4 đáp án/đúng 1 đáp án, `quote` khớp đúng trang OCR của giáo trình, mục/trang phân loại đúng chương.
- Test giao diện Đề 1 (`smoke-de1.js`): luyện cả 48 câu, chấm ngay + giải thích, đánh dấu, câu sai, thi thử 48 câu/60 phút, thoát giữa chừng và làm tiếp, xuất/nhập tiến độ giữ các câu `D1-xx`.
- Test giao diện Đề 2 (`smoke-de2.js`): 50 câu, 0 trùng id với Đề 1, luyện cả đề 50/50, thi thử 50 câu/60 phút, xuất tiến độ giữ các câu `D2-xx`.
- Test giao diện Đề 3 (`smoke-de3.js`): 50 câu, luyện cả đề 50/50, thi thử 50 câu/60 phút, lịch sử ghi đúng Đề 3.
- Kiểm tra dữ liệu 3 đề (`check-exams.js`): chạy độc lập, xác nhận quote khớp trang OCR, không trùng câu giữa các đề và với ngân hàng 500 câu.
- Test giao diện Đề 3 (`smoke-de3.js`): 50 câu, 0 trùng id với Đề 1, luyện cả đề 50/50, thi thử 50 câu/60 phút.
- Kiểm tra dữ liệu cả 3 đề (`check-exams.js`): đúng 4 đáp án/1 đáp án đúng, `quote` khớp đúng trang OCR, mục/trang/chương nhất quán, không trùng câu với ngân hàng 500 câu và giữa các đề.

## Giấy phép và nguồn

Nội dung câu hỏi dựa trên giáo trình lý luận chính trị do Bộ Giáo dục và Đào tạo và NXB Chính trị quốc gia Sự thật xuất bản. Trang web này là sản phẩm học tập, phi thương mại, không đại diện cho nhà xuất bản hay trường đại học nào. Mã nguồn web có thể dùng cho mục đích học tập.
