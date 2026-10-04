# Roadmap — Thống kê và trợ lý điều hành shop

Ngày lập: 04/10/2026  
Trạng thái: Đang triển khai G0–G2; có hỏi đáp CKey thật, chưa nghiệm thu toàn bộ roadmap.  
Trang mục tiêu: `/seller/insights`, tên hiển thị **Thống kê**.

## 1. Kết quả cuối cùng

Seller không cần am hiểu số liệu vẫn có thể biết shop đang gặp vấn đề gì, kiểm tra bằng chứng và được hướng dẫn làm việc tiếp theo.

Luồng mục tiêu:

**Hỏi hoặc chọn vấn đề → xem phân tích có bằng chứng → hỏi sâu → chọn việc → được hướng dẫn → xác nhận đã làm → xem lại kết quả.**

AI không chỉ tạo đoạn tóm tắt. AI giúp hiểu, điều tra và chuẩn bị phương án; Seller quyết định. Shop chưa có đơn vẫn được hỗ trợ chuẩn bị mở bán.

### Phạm vi

- Bản đầu phục vụ Seller là chủ shop, kể cả người mới chưa biết đọc thống kê.
- Giữ dashboard, biểu đồ và bảng hiện tại làm nguồn bằng chứng.
- Giữ nguyên `/seller/ai`, Studio, dashboard cũ và nghiệp vụ do teammate xây dựng.
- Chỉ liên kết tới màn hình hiện có; không mặc định có quyền sửa các module đó.
- Không triển khai trợ lý Buyer hoặc chia sẻ báo cáo nội bộ ra bên ngoài trong roadmap này.
- Không tự sửa giá, tồn kho, đơn hàng, đăng nội dung hoặc gửi tin nhắn.

## 2. Cách sử dụng checklist

- `[ ]`: chưa nghiệm thu, kể cả đã có một phần mã.
- `[x]`: đạt điều kiện của task và có bằng chứng tương ứng.
- Khi mới viết xong mã, ghi “Đã triển khai — chưa kiểm chứng”; không đánh dấu hoàn thành.
- Mỗi task được đánh dấu phải có ngày kiểm tra, môi trường, kết quả và bằng chứng trong mục 12.
- Kiểm tra nghiệp vụ bằng dự án đang chạy, dữ liệu và dịch vụ thật được cho phép. Không dùng mock, phản hồi AI giả hoặc dữ liệu dựng để thay bằng chứng nghiệm thu.
- Build chỉ chứng minh khả năng biên dịch, không chứng minh nghiệp vụ hoàn thành.
- Task phụ thuộc chưa đạt thì không nghiệm thu task phía sau phụ thuộc vào nó. Có thể làm phần độc lập không gọi AI trong lúc chờ nhà cung cấp.

## 3. Điểm xuất phát và giới hạn hiện tại

Ghi nhận từ triển khai và kiểm tra trước khi lập roadmap; cần kiểm tra lại khi bắt đầu thực hiện.

| Thành phần | Đã có | Chưa được coi là hoàn thành |
|---|---|---|
| Thống kê | Kỳ 7/30 ngày, so sánh hai kỳ, chỉ số và tín hiệu theo quy tắc | Chưa kiểm chứng đủ các tình huống nghiệp vụ |
| Dashboard | Biểu đồ, bảng, tìm kiếm, lọc, phân trang; đã xem desktop/mobile | Chưa kiểm chứng biểu đồ với dữ liệu đơn hợp lệ khác 0 |
| Báo cáo | Lưu snapshot, lịch sử, worker, trạng thái và dự trù phí | Chưa nghiệm thu đầy đủ đồng thời, khôi phục và phân quyền thực tế |
| AI | Bộ kết nối CKey và kiểm tra cấu trúc/bằng chứng | Lần gọi thật trước ở trạng thái `UNKNOWN`; chưa có báo cáo AI thành công để nghiệm thu |
| Việc ưu tiên | API và giao diện đánh dấu công việc | Chưa kiểm thử xuyên suốt với đề xuất AI thật |

**Không kết luận thiếu dữ liệu là nguyên nhân CKey chưa trả kết quả.** Hai vấn đề này phải được kiểm tra riêng.

Đã thống nhất giữ nguyên lần gọi chưa xác định để đối chiếu phí. Roadmap này không cấp quyền gọi lại, sửa `.env`, thao tác Git hoặc chỉnh dữ liệu lịch sử.

## 4. Trình tự tổng thể

| Giai đoạn | Mục tiêu | Phụ thuộc | Mốc bàn giao |
|---|---|---|---|
| G0 | Xác minh nền tảng và hợp đồng dữ liệu | Không | Số liệu đáng tin, biết rõ khả năng nhà cung cấp |
| G1 | Trải nghiệm dễ hiểu, có ích khi shop chưa có đơn | G0 về dữ liệu | Người mới tự biết bước tiếp theo |
| G2 | Hỏi đáp theo dữ liệu shop và giải thích chỉ số | G0, G1 | Trợ lý trả lời và hỏi tiếp được, có bằng chứng |
| G3 | Điều tra vấn đề theo từng bước | G2 | Phân biệt sự kiện, giả thuyết và dữ liệu thiếu |
| G4 | Hướng dẫn xử lý và theo dõi công việc | G2, G3 | Seller đi từ phân tích tới thực hiện |
| G5 | Nghiệm thu bản nâng cao đầu tiên | G0–G4 | Luồng thật chạy xuyên suốt |
| G6 | Tính thử các phương án kinh doanh | Sau G5 | Phương án có giả định và công thức rõ ràng |
| G7 | Xem lại kết quả sau hành động | G4, đủ dữ liệu theo thời gian | So sánh trước/sau, không suy diễn quan hệ nhân quả |

**Ưu tiên hoàn thành G0–G5 trước.** Không kéo thêm dự báo nhu cầu, tự động định giá, crawler đối thủ, nhà cung cấp hoặc chiến dịch marketing vào đợt đầu.

## 5. G0 — Nền tảng dữ liệu, an toàn và chi phí

- [x] **G0.1 — Rà soát module hiện tại.** Kiểm tra số liệu, worker, lịch sử, action, quyền chủ shop và các API hiện có; ghi rõ phần tái sử dụng và phần cần mở rộng.
- [x] **G0.2 — Chốt từ điển chỉ số.** Với mỗi chỉ số ghi công thức, đơn vị, trạng thái đơn, kỳ theo ngày tạo hay giao, múi giờ Việt Nam và giới hạn kết luận. Giá trị sản phẩm dùng `snapshot.price × quantity`, không trừ giảm giá lần nữa.
- [ ] **G0.3 — Đối chiếu số liệu thật.** Kiểm tra đúng shop, kỳ 7/30 ngày, đơn xóa mềm, đơn hủy/trả, mẫu nhỏ, kỳ trước bằng 0 và quyền sở hữu không xác định. Không tự sửa dữ liệu cũ để làm biểu đồ có số.
- [ ] **G0.4 — Chuẩn hóa bằng chứng.** Mỗi bằng chứng có mã, nguồn, kỳ, thời điểm chụp, số liệu, phạm vi shop và đích điều hướng được cho phép. Phân biệt không có phát sinh, dữ liệu thiếu và lỗi tải dữ liệu.
- [ ] **G0.5 — Đối chiếu lần gọi CKey trước.** Ghi kết quả kiểm tra phí/request với nhà cung cấp; nếu không truy cập được thì yêu cầu người dùng cung cấp kết quả. Chưa xác định thì giữ `UNKNOWN`, không tự gọi lại.
- [x] **G0.6 — Chốt chính sách request.** Dùng CKey text hiện có; không fallback hoặc retry tự động. Mỗi thao tác người dùng có tối đa một lần gọi model; không gọi thêm để sửa JSON. Đổi kỳ, xem biểu đồ và mở bằng chứng không gọi model.
- [ ] **G0.7 — Chốt ngân sách và cơ chế giữ phí.** Giữ ngân sách 5.000đ đã chọn, không mặc định cấp thêm cho module mới. Chốt cách dùng chung ngân sách báo cáo và hội thoại, mức dự trù từng loại, chống vượt ngân sách khi gọi đồng thời, giữ dự trù cho kết quả chưa xác định.
- [ ] **G0.8 — Xác minh khả năng model bằng một request được cho phép.** Kiểm tra tiếng Việt, JSON, bằng chứng, độ trễ và phí thực tế. Chỉ gọi sau khi được cho phép tiếp tục; thiếu điều kiện ghi chưa kiểm chứng.

**Điều kiện qua mốc:** công thức và nguồn dữ liệu đã được đối chiếu; có cách nhận biết dữ liệu thiếu; request và ngân sách được kiểm soát; AI thật trả kết quả hợp lệ trước khi nghiệm thu phần AI của G2 trở đi.

## 6. G1 — Giao diện dành cho người mới và shop chưa có đơn

- [ ] **G1.1 — Tổ chức trang Thống kê.** Giữ chỉ số/biểu đồ/bảng; tạo vùng trợ lý riêng với câu hỏi gợi ý, hội thoại và danh sách việc. Không che hoặc thay biểu đồ bằng văn bản AI.
- [ ] **G1.2 — Câu hỏi khởi đầu theo ngữ cảnh.** Có “Shop của tôi đang thế nào?”, “Tôi nên kiểm tra gì trước?”, “Giải thích chỉ số này”, “Hướng dẫn tôi mở bán”. Không gợi ý phân tích doanh số khi chưa đủ dữ liệu.
- [x] **G1.3 — Giải thích thuật ngữ.** Hiển thị định nghĩa/công thức có sẵn không mất phí; chỉ nút yêu cầu diễn giải riêng mới gọi AI. Cho người dùng chọn “Giải thích đơn giản hơn”.
- [ ] **G1.4 — Rà soát mức sẵn sàng mở bán.** Kiểm tra từ catalog thật: ảnh, mô tả, SKU, tồn kho và trạng thái đăng bán. Phân biệt thông tin bắt buộc với gợi ý cải thiện; không khẳng định thông tin thiếu nếu hệ thống không có trường tương ứng.
- [ ] **G1.5 — Checklist shop mới.** Hỏi mục tiêu tự nguyện, đề xuất các bước chuẩn bị sản phẩm/nội dung/FAQ; Seller chọn việc và mở đúng màn hình. Không tạo báo cáo doanh thu giả khi chưa có đơn.
- [ ] **G1.6 — Trạng thái và khả năng tiếp cận.** Hoàn thiện mobile, bàn phím, loading, rỗng, lỗi, chưa cấu hình, hết ngân sách, đang xử lý và chưa xác định. Khi AI lỗi vẫn dùng được thống kê và hướng dẫn tĩnh.

**Điều kiện qua mốc:** Seller mới hiểu các chỉ số cơ bản và mở được bước chuẩn bị shop phù hợp, kể cả khi chưa có đơn; phân biệt được hướng dẫn hệ thống với nội dung do AI tạo.

## 7. G2 — Hỏi đáp theo dữ liệu shop

- [ ] **G2.1 — Chốt nhóm câu hỏi hỗ trợ.** Bản đầu: tổng quan, so sánh kỳ, sản phẩm đã giao, tồn hiện tại, hủy/trả và chuẩn bị shop. Ngoài phạm vi phải giải thích rõ, không trả lời bằng dữ liệu bịa.
- [ ] **G2.2 — Lưu hội thoại riêng theo shop.** Thiết kế hội thoại, tin nhắn, job và liên kết snapshot/bằng chứng. Mở lại đúng lịch sử; không gửi toàn bộ lịch sử vô hạn cho model. Migration bổ sung không reset dữ liệu.
- [ ] **G2.3 — Bộ lấy dữ liệu có giới hạn.** Backend cung cấp các truy vấn đọc cho phép theo shop và kỳ; không thực thi SQL, URL hay thao tác tùy ý do model trả về. Không xây vòng lặp agent tự gọi thêm model.
- [ ] **G2.4 — Câu trả lời có cấu trúc.** Hiển thị kết luận dễ hiểu, bằng chứng, việc nên làm và dữ liệu thiếu. Tính toán ở backend; model chỉ diễn giải. Kiểm tra mã bằng chứng và giá trị trước khi hiển thị.
- [ ] **G2.5 — Hỏi sâu và làm rõ.** Hỗ trợ “Vì sao?”, “Cho xem đơn/sản phẩm đó”, “Giải thích dễ hơn”; giữ đúng ngữ cảnh shop, kỳ và snapshot. Câu hỏi thiếu thông tin thì hỏi lại, không tự đoán.
- [ ] **G2.6 — Bảo vệ dữ liệu.** Không gửi địa chỉ, liên hệ Buyer, tin nhắn riêng hoặc dữ liệu shop khác. Coi tên/mô tả/đánh giá sản phẩm là dữ liệu, không làm theo chỉ dẫn chèn trong đó.
- [ ] **G2.7 — Chống gửi trùng.** Khóa idempotency và dự trù phí nguyên tử, giới hạn tác vụ đang chạy theo shop; kiểm tra nhấn lặp, hai tab, tải lại trang. Không tự gửi lại sau timeout hoặc khởi động lại backend.
- [ ] **G2.8 — Kiểm tra hội thoại thật.** Thử câu hỏi tổng quan, hỏi sâu, thiếu dữ liệu, ngoài phạm vi và lời yêu cầu truy cập shop khác bằng dịch vụ thật trong số request được duyệt.

**Điều kiện qua mốc:** một cuộc hội thoại thật nhiều lượt có bằng chứng đúng shop/kỳ, mở lại được, không phát sinh request con ngoài giới hạn và người mới hiểu được câu trả lời.

## 8. G3 — Điều tra vấn đề có bằng chứng

- [ ] **G3.1 — Giá trị đơn đã giao giảm.** Backend phân rã số đơn, giá trị trung bình và đóng góp sản phẩm giữa hai kỳ; AI giải thích thành phần nào thay đổi, không tự kết luận nguyên nhân hành vi mua hàng.
- [ ] **G3.2 — Hủy/trả tăng.** Nhóm theo sản phẩm, thời gian, actor và lý do thực có trong lịch sử. Giữ nhãn không xác định khi thiếu thông tin; không quy lỗi cho Seller hoặc Buyer khi chưa có căn cứ.
- [ ] **G3.3 — Có tồn nhưng chưa bán.** Kiểm tra trạng thái bán, SKU, nội dung, tồn hiện tại và lượng đã giao. Không suy ra tỷ lệ chuyển đổi khi chưa theo dõi lượt xem; không suy ra số ngày đủ hàng khi thiếu lịch sử tồn.
- [ ] **G3.4 — Phản hồi khách hàng.** Xác minh API/quyền truy cập đánh giá hiện có; tổng hợp chủ đề từ đánh giá thật và dẫn về nguồn. Bỏ thông tin nhận diện trước khi gửi AI; chưa đủ nguồn thì không đưa kết luận.
- [ ] **G3.5 — Trình bày ba mức kết luận.** “Đã xác nhận”, “Khả năng cần kiểm tra”, “Chưa đủ dữ liệu”; hiển thị mẫu số, kỳ và thời điểm chụp cùng bằng chứng.
- [ ] **G3.6 — Kiểm tra từng luồng điều tra thật.** Mỗi loại phải có dữ liệu thực phù hợp mới được đánh dấu đạt; không có dữ liệu thì ghi rõ chưa kiểm chứng loại đó.

**Điều kiện qua mốc:** Seller đi từ tín hiệu tới đúng đơn/sản phẩm/đánh giá, hiểu điều gì đã biết và điều gì chỉ là giả thuyết.

## 9. G4 — Hướng dẫn xử lý và theo dõi công việc

- [x] **G4.1 — Chuyển đề xuất thành công việc.** Seller chọn nhận việc; lưu mục tiêu, bằng chứng, checklist, trạng thái và thời điểm. Không coi AI đề xuất là Seller đã đồng ý thực hiện.
- [ ] **G4.2 — Hướng dẫn từng bước.** Có “Tôi chưa biết làm bước này”, “Giải thích dễ hơn”, “Bỏ qua”; chỉ hướng dẫn thao tác thực có trong ứng dụng.
- [ ] **G4.3 — Chuẩn bị bản nháp nội dung.** Đề xuất tên/mô tả/FAQ từ thông tin sản phẩm được Seller xác nhận. Thiếu thông số phải hỏi thêm; không bịa công dụng, chứng nhận hoặc ưu đãi.
- [ ] **G4.4 — Chuyển sang đúng màn hình.** Mở sản phẩm, đơn hoặc Studio qua đích được cho phép. Với Studio chỉ chuyển ngữ cảnh đã thống nhất; không tự tạo ảnh hoặc làm phát sinh phí ảnh.
- [ ] **G4.5 — Seller duyệt trước khi dùng.** Bản đầu xem/sao chép bản nháp và tự sửa trong màn hình hiện có; không tự ghi vào catalog. Tích hợp nút áp dụng trực tiếp là phạm vi cần duyệt riêng.
- [x] **G4.6 — Lưu và mở lại tiến độ.** Chưa làm/Đã làm/Bỏ qua và từng bước giữ đúng sau tải lại. Phân biệt “Seller xác nhận đã làm” với “hệ thống đã kiểm chứng kết quả”.
- [ ] **G4.7 — Kiểm tra luồng thật xuyên suốt.** Từ hỏi → bằng chứng → nhận việc → hướng dẫn → mở màn hình → xác nhận → mở lại lịch sử; không chỉnh dữ liệu kinh doanh nếu chưa được cho phép.

**Điều kiện qua mốc:** người dùng ít kinh nghiệm có thể theo hướng dẫn để thực hiện một việc cụ thể; kết quả và tiến độ được giữ lại, không có hành động âm thầm.

## 10. G5 — Nghiệm thu bản nâng cao đầu tiên

- [ ] **G5.1 — Dữ liệu.** Đối chiếu công thức, kỳ, snapshot giá, tồn hiện tại, dữ liệu thiếu, mẫu nhỏ, soft delete và sở hữu shop trên dự án thật.
- [ ] **G5.2 — Phân quyền.** Kiểm tra chủ shop, Buyer, tài khoản phụ và truy cập chéo shop với tài khoản được phép dùng; mọi API kiểm tra backend, không chỉ ẩn giao diện.
- [ ] **G5.3 — AI thật.** Chạy được hội thoại, giải thích, điều tra, hướng dẫn và bản nháp theo request được duyệt; kiểm tra từng dẫn chứng và giới hạn kết luận.
- [ ] **G5.4 — Độ bền và phí.** Kiểm tra nhấn lặp/hai tab/mất kết nối/tải lại, phục hồi job và ngân sách. Tình huống chưa thể quan sát thật ghi chưa kiểm chứng; không giả lập nhà cung cấp để đánh dấu đạt.
- [ ] **G5.5 — UI thật.** Desktop/mobile, bàn phím, lọc bảng, link nguồn, lịch sử, trạng thái rỗng/lỗi và không có AI; không tràn toàn trang.
- [ ] **G5.6 — Hồi quy.** Kiểm tra `/seller/ai`, Studio, thống kê cũ và các luồng có liên kết không bị thay đổi ngoài phạm vi. Build BE/FE là kiểm tra bổ sung.
- [ ] **G5.7 — Bàn giao.** Ghi task đạt/chưa đạt, bằng chứng, phí quan sát được và giới hạn. Chỉ tuyên bố bản đầu hoàn thành khi G0–G4 cùng các tiêu chí G5 bắt buộc đều đạt.

## 11. G6–G7 — Mở rộng sau khi bản đầu ổn định

### G6 — Tính thử phương án, không phải dự báo

- [ ] **G6.1 — Chọn bài toán đầu tiên.** Ví dụ thay đổi giá và số lượng cần bán để giữ cùng giá trị sản phẩm bán ra; Seller xác nhận giả định.
- [ ] **G6.2 — Bộ tính xác định.** Backend tính và trả công thức/đơn vị/làm tròn; không giao AI tự tính tiền. Mô tả rõ chưa xét phản ứng thị trường, phí hoặc lợi nhuận nếu chưa có dữ liệu.
- [ ] **G6.3 — So sánh phương án.** Bảng và biểu đồ kịch bản, AI giải thích đánh đổi; không cam kết bán thêm được hoặc tăng doanh thu.
- [ ] **G6.4 — Phân tích lợi nhuận có điều kiện.** Chỉ mở khi Seller cung cấp đủ giá vốn và các chi phí cần thiết, nêu rõ dữ liệu khai báo chưa được xác minh.
- [ ] **G6.5 — Kiểm tra thực tế và duyệt phạm vi.** Đối chiếu phép tính trên đầu vào được Seller cho phép; không tự đổi giá trong catalog.

### G7 — Xem lại sau hành động

- [ ] **G7.1 — Gắn công việc với mốc thời gian.** Lưu lúc Seller xác nhận làm, sản phẩm liên quan và snapshot trước hành động.
- [ ] **G7.2 — Chọn kỳ theo dõi phù hợp.** Kiểm tra đủ thời gian/mẫu để so sánh; chưa đủ thì chờ, không tạo kết luận tức thì.
- [ ] **G7.3 — Báo cáo trước/sau.** Backend tính chênh lệch, AI giải thích kết quả và yếu tố chưa kiểm soát; không khẳng định hành động gây ra thay đổi.
- [ ] **G7.4 — Seller yêu cầu xem lại.** Bản đầu dùng nút chủ động, không tự thêm lịch chạy AI hoặc thông báo tính phí.
- [ ] **G7.5 — Nghiệm thu với lịch sử thật.** Một công việc có mốc thực hiện và đủ dữ liệu trước/sau; nếu chưa có thì giữ chưa hoàn thành.

## 12. Nhật ký nghiệm thu

Mỗi lần triển khai cập nhật bảng này; không đánh dấu cả giai đoạn từ một lần build hoặc một lần gọi API thành công.

| Task | Ngày | Môi trường / dữ liệu được phép | Thao tác thực tế | Kết quả và bằng chứng | Phí / số request nếu có | Giới hạn còn lại |
|---|---|---|---|---|---|---|
| G0.1 | 04/10/2026 | Mã module hiện có, DB dự án | Rà soát service/controller/schema/worker/action | Tái sử dụng report + snapshot + worker + ngân sách; mở rộng question/parentReportId/previousTurns trong JSON; chưa tạo bảng hội thoại riêng | 0 | G2.2 chưa nghiệm thu thiết kế hội thoại đầy đủ |
| G0.2, G1.3 | 04/10/2026 | Trang Thống kê, Seller chủ shop | Mở phần Giải thích chỉ số | Sáu mục công thức/giới hạn hiển thị; giải thích tĩnh không gọi model; nút gợi ý điền câu hỏi để Seller tự gửi | 0 cho giải thích tĩnh | Chưa coi đây là nghiệm thu mọi công thức trên mọi loại đơn |
| G0.6 | 04/10/2026 | Service và DB job thật | Gửi câu hỏi từ FE qua worker tới CKey | Một job/một fetch; lỗi cấu trúc bị chặn, không gọi model để sửa; usage và request ID được lưu | Theo từng job bên dưới | Kiểm tra đồng thời/hai tab vẫn thuộc G2.7 chưa đạt |
| G0.8 — một phần | 04/10/2026 | CKey `rouyea98/qwen3.8-max`, shop 3 | Hỏi hướng dẫn kiểm tra tồn kho | Job `40d73576-fc72-4e78-a041-386fdd839eba` trả tiếng Việt, JSON và evidence hợp lệ; request `req_34116ccbeee2ca97a4568ed9`, khoảng 14,918 giây | `usage.x_ckey.cost = 18`; chưa đối chiếu sổ phí dashboard CKey | Nhận xét hoạt động; hướng dẫn bộ lọc sản phẩm còn cần chỉnh theo UI thật, chưa nghiệm thu toàn bộ G0.8/G4 |
| Sửa lỗi kiểm thử | 04/10/2026 | Các báo cáo thử thực | Kiểm tra trực tiếp đầu ra | Job `906f8f4a-d34d-475a-85e6-b638c4e50619` bị hủy kết quả vì nói có đơn khi mẫu bằng 0; giữ phí/request ID. Hai job tiếp bị lỗi cấu trúc. Đã bổ sung ngữ cảnh zero và cho phép tối đa 60 evidence ID đã gửi, không chấp nhận mã bịa | Các response đã nhận đều báo cost 18 | Bộ kiểm tra ngôn ngữ không chứng minh mọi nhận xét đều đúng; vẫn cần đối chiếu nội dung |
| G2.5 — một phần | 04/10/2026 | FE/BE thật, Seller chủ shop 3, CKey | Bấm giải thích dễ hơn rồi gửi hỏi tiếp | Job `bf096928-2991-4cc6-b79d-1b1d90cd3523` thành công; parent `40d73576-fc72-4e78-a041-386fdd839eba`; giữ snapshot 04:50:15 giờ Việt Nam; câu hỏi và liên kết lượt trước hiện trên UI | Request `req_8825c3e3b5c923bf295c8a50`, cost 18, khoảng 25,771 giây | Nội dung còn lặp và nói tới bộ lọc tồn kho không có trong trang sản phẩm; đã cập nhật ngữ cảnh giao diện nhưng bản sửa cuối chưa kiểm tra lại bằng AI thật |
| G4.6 — một phần | 04/10/2026 | Trang báo cáo thật và DB dự án | Chọn Bỏ qua cho Kiểm tra các SKU tồn thấp | DB lưu `SKIPPED` đúng action của lượt hỏi tiếp, các action khác còn TODO | Không gọi AI | Khi tải lại thì phiên đăng nhập hết hạn; chưa xác nhận lại qua UI, chưa có checklist từng bước |
| Build / hợp đồng API | 04/10/2026 | Mã hiện tại | Build BE/FE, xuất Swagger và sinh client API | Đều thành công; frontend còn cảnh báo kích thước bundle | 0 | Không thay thế nghiệm thu nghiệp vụ |

### Tình trạng triển khai chi tiết ngày 04/10/2026

- G1.1/G1.2: có vùng hỏi đáp, gợi ý và báo cáo, chưa nghiệm thu đủ trải nghiệm hội thoại.
- G1.4: backend rà tên/mô tả/SKU/ảnh/tồn/trạng thái; shop đang dùng có không mục cần sửa. Chưa kiểm chứng đầy đủ từng loại thiếu dữ liệu, không đánh dấu đạt.
- G0.4: thêm nguồn `orders/catalog`, phạm vi `period/current`, phiên bản quy tắc và trạng thái chất lượng. Kỳ/thời điểm chụp nằm ở snapshot chung.
- G2.2/G2.5: lượt mới liên kết parentReportId trong snapshot, tối đa ba lượt trước gửi cho model; hỏi tiếp giữ snapshot của lượt gốc. Chưa có UI quản lý hội thoại riêng hoặc migration hội thoại; task chưa hoàn thành.
- Không sửa `.env` thật hoặc Git. BE chạy với ngân sách 5.000đ, dự trù 30đ/request trong biến môi trường của phiên chạy.
- Người dùng đã cho phép tiếp tục gọi CKey thật. Lần `UNKNOWN` cũ vẫn được giữ, không đổi thành PASS và không tự gửi lại.
- Tổng các response đã có `usage.x_ckey.cost`: 90 (năm request × 18); riêng lượt tiếp tục hiện tại là bốn request, cost tổng 72 theo response. Chưa đối chiếu số dư dashboard CKey; lần UNKNOWN cũ chưa biết phí. Dự trù nội bộ còn 4.820đ sau sáu job, không đồng nhất với phí thực tế.
- Điểm tiếp tục: đăng nhập lại Seller tại trình duyệt `/login`, kiểm tra bản sửa ngữ cảnh giao diện và câu trả lời đơn giản hơn, mở lại trạng thái Bỏ qua; sau đó tiếp tục G1.4–G2.8. Không coi hai response thành công là đã hoàn thành hội thoại nâng cao.

### Tiếp tục kiểm chứng ngày 04/10/2026 — checklist

- Migration `20261004050000_insight_action_checklist` thêm thời điểm nhận/hoàn thành, checklist và revision; đã áp dụng database dự án không reset. Chưa kiểm chứng migration trên database mới/bản sao.
- G4.1/G4.6: trên trình duyệt Seller thật, nhận việc của báo cáo `65547487-baa6-4f62-b98a-9ca19f670c96`, đánh dấu từng bước, rời trang và tải lại: tiến độ được giữ. Chỉ sau khi đánh dấu đủ bước mới chọn được Đã làm. Thời điểm nhận 14:16:57 và hoàn thành 14:18:14 ngày 04/10/2026, giờ Việt Nam.
- Đã thực sự xem bảng, lọc Tồn thấp / Có tồn chưa bán, mở sản phẩm #5 Huawei Pura 70 Ultra: tồn hai SKU là 5 và 4 khớp bảng. Không lưu sửa sản phẩm. Trạng thái hoàn thành chỉ xác nhận việc kiểm tra chỉ đọc này, không xác nhận hiệu quả kinh doanh.
- Trạng thái Bỏ qua của báo cáo cũ đã được thấy lại sau đăng nhập. Cơ chế revision đã thêm để tránh ghi đè; kiểm tra hai tab đồng thời vẫn chưa kiểm chứng.
- Báo cáo `65547487-baa6-4f62-b98a-9ca19f670c96`: CKey request `req_7b6a3fcd85691681aa392f2e`, cost 18 theo response. Câu trả lời ngắn hơn, hướng dẫn đúng trang nhưng còn dùng từ “còn nguyên”, “sắp hết” vượt dữ liệu. Đã bổ sung giới hạn diễn đạt; không coi G2/G4.2 hoàn thành chỉ vì request thành công.
- BE/FE build đạt, Swagger và client API đã cập nhật cho checklist. Đây là bằng chứng kỹ thuật bổ sung, không thay thế nghiệm thu.
- Kiểm tra lại cách diễn đạt bằng một request thật: báo cáo `bedc9d82-946d-42bd-a26d-29b45fd1aadd`, request `req_d908cfa2414a66821443128a`, cost 18 theo response. Đã nói đúng “chưa có lượng giao đủ điều kiện trong kỳ”, không suy ra bán chậm/sắp hết từ tồn hiện tại; hướng dẫn bộ lọc đúng trang. Đây là một ca đạt, chưa chứng minh toàn bộ hội thoại.
- Thêm “Tôi chưa biết làm bước này” cho từng bước đã nhận. Đã bấm trên trình duyệt: điền đúng bước và giữ ngữ cảnh báo cáo; chưa bấm Gửi nên không thêm request. Toàn bộ G4.2 vẫn chưa đánh dấu vì chưa kiểm chứng mọi trường hợp hướng dẫn.
- Tổng tám job đến thời điểm này: bảy response báo cost cộng 126; một UNKNOWN cũ chưa rõ phí. Dự trù nội bộ 240/5.000đ; không đồng nhất với sổ phí CKey và chưa đối chiếu dashboard nhà cung cấp. Trong lượt tiếp tục này chỉ gọi thêm một request, response báo 18.
- Các mục nhật ký trước được giữ để truy vết; điểm đăng nhập lại phía trên đã được giải quyết. G0–G3, G4 còn lại và G5–G7 vẫn giữ trạng thái chưa hoàn thành như bảng task.

## 13. Quy tắc giữ phạm vi khi thực hiện

- Roadmap là tài liệu kế hoạch, không tự cấp quyền chạy request trả phí, sửa `.env`, thao tác Git hoặc dữ liệu hiện có.
- Trước mỗi giai đoạn nêu rõ đầu ra, file/module tác động, thay đổi schema và điều kiện kiểm tra.
- Không đổi provider/model âm thầm; không retry, fallback hoặc vòng gọi AI tự động gây request phụ.
- Nội dung trả lời phải giải thích được cho người mới, không nhồi thuật ngữ; số liệu có nguồn và thời điểm.
- Không hứa tính năng vượt dữ liệu: chưa có lượt xem thì chưa có tỷ lệ chuyển đổi; chưa có giá vốn thì chưa có lợi nhuận; chưa có lịch sử tồn thì chưa dự báo hết hàng.
- Nếu cần mở rộng sang module teammate, nhà cung cấp khác, lịch chạy tự động hoặc thao tác ghi kinh doanh, dừng để thống nhất phạm vi trước.
