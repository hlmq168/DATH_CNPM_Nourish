# Nourish — audit lỗi, các sửa đổi và kịch bản demo

Ngày đánh giá: 23/11/2026. Cơ sở: `DATH_CNPM_Nourish-feature-my-work.zip`. Tài liệu phân biệt **đã chỉnh sửa source** với **đã kiểm thử tích hợp**; không tuyên bố đã chạy backend/MySQL.

## A. Những lỗi được xử lý trong bản source cập nhật

| Vấn đề | Thay đổi | Trạng thái kiểm tra |
|---|---|---|
| Tạo food record tự check | Thêm `FoodRecord.eaten`, bản ghi mới mặc định `false`. Chỉ thao tác check trực tiếp planned meal mới tạo `true`. | Smoke test frontend và kiểm tra source |
| Uncheck xóa bản ghi hoặc mất nội dung chỉnh sửa | Thêm `PATCH /api/food-records/{id}/eaten`; Home gọi API toggle thay vì DELETE. Bản ghi và dinh dưỡng giữ nguyên. | Smoke test frontend; chưa chạy Java integration |
| Xóa record chưa check không được | Nút Delete trong màn hình Edit Record vẫn dùng DELETE độc lập với `eaten`. | Kiểm tra luồng source; cần thử với MySQL |
| Thống kê Home / Progress khi uncheck | Chỉ cộng các record `eaten=true`, cả ở Home, backend Progress và màn hình Daily Detail. | Smoke test Home; backend chưa chạy |
| Ngày tương lai không thấy nút + | Hiển thị nút + mọi ngày; ngày tương lai tạo draft nhưng không được mark eaten trước ngày đó. Empty-state có chỉ dẫn phù hợp. | Kiểm tra source; cần thử UI |
| Disliked food dùng cảnh báo browser | Hiển thị thông báo `.preference-warning` ngay khi chọn; yêu cầu click thêm lần nữa để xác nhận món dislike; allergy bị chặn. | Kiểm tra source; cần thử UI |
| Meal Plans không thêm được món ngoài database | Cho thêm món tùy chọn với tên và calories/protein/carbs/fat; backend lưu nutrition riêng trên `PlannedMeal`, không thêm vào bảng `food`. | Smoke test payload; cần chạy MySQL migration |
| Manual plan bấm Back vẫn bị lưu | Chỉ tạo bản nháp ở editor; gọi `createPlan` khi bấm Save plan. | Smoke test frontend |
| Recommended plan bấm Back vẫn bị lưu | Recommendation được preview trên editor; chưa POST tạo plan đến khi Save. | Kiểm tra source; cần thử UI |
| Nút Retry Home không hoạt động | Bổ sung listener `retryHomeButton` | Kiểm tra source |

**Quan trọng:** Lưu draft và đánh dấu `eaten=false` là hai việc khác nhau. *Meal plan draft* chưa được ghi DB; *food record chưa ăn* đã được lưu DB để người dùng chỉnh sửa và check sau.

## B. Quy tắc dữ liệu đề xuất

- `FoodRecord` là lịch sử lập kế hoạch/ghi món thực tế của một người, có thể `eaten=false` hoặc `eaten=true`.
- Món được người dùng **check** mới đóng góp vào calories, protein, carbohydrates, fat và Progress.
- Uncheck **không được DELETE**. Delete là thao tác riêng trong Edit Record và phải hoạt động dù record chưa ăn.
- Record liên kết planned meal qua `planned_meal_id` giữ lại mọi thay đổi món ăn/dinh dưỡng khi uncheck. Planned meal gốc dùng để so sánh, không tự động ghi đè.
- Có thể tạo record không cần meal plan; kể cả ngày tương lai nhưng không thể check trước ngày đó.
- Manual planned food có `food_id = NULL`, `custom_food_name`, các cột manual nutrition *per serving*; không được tự ý chèn vào catalog công khai.
- Dislike là cảnh báo có thể chấp thuận; Allergy chặn theo ID nếu dùng catalog. Với **món nhập tự do**, kiểm tra tên chỉ là hỗ trợ và **không chứng minh được thực phẩm an toàn với dị ứng** (không biết thành phần thực tế).
- Mọi plan (recommended/manual) chỉ được ghi DB khi nhấn **Save plan**. Không có thao tác lưu ngầm khi Back/Cancel.

## C. Chạy code và thử lại trên Ubuntu/WSL

Tại thư mục dự án sau khi giải nén:

```bash
# Yêu cầu Java 21, MySQL 8+, mạng để Maven Wrapper tải dependency ở lần chạy đầu.
cp -n .env.example .env
# Chỉnh .env: MYSQL_URL, MYSQL_USERNAME, MYSQL_PASSWORD, JWT_SECRET.
# Giữ lại DB nếu chứa dữ liệu cần bảo toàn.

# Nếu dùng DB cũ, backup và chạy db/migrate_existing_mysql.sql theo ghi chú bên dưới.
./mvnw test
node tests/frontend_smoke.cjs
./mvnw spring-boot:run
```

Trên trình duyệt Windows (WSL2) thử `http://localhost:8080` khi backend đã startup thành công. Nếu không truy cập được, kiểm tra backend còn chạy, `ss -lntp | grep 8080`, và WSL localhost forwarding. Không cần chạy server riêng cho thư mục `frontend` vì Spring Boot phục vụ static frontend.

**Migration trên DB cũ:** sao lưu bằng `mysqldump` rồi chạy file `db/migrate_existing_mysql.sql` trong đúng database `nourish` qua MySQL Workbench hoặc CLI. File bảo đảm bổ sung `is_eaten` nếu chưa có, giữ mặc định **TRUE cho các record cũ**, và cho phép `planned_meal.food_id` rỗng. Nếu đang dùng database mới và Hibernate đã tạo bảng đúng schema, không cần chạy migration. **Không DROP DATABASE khi chưa backup**; hành động đó xóa toàn bộ dữ liệu người dùng.

**Kiểm thử tại thời điểm tạo bản này:** chạy `node --check` cho 18 file JS và `node tests/frontend_smoke.cjs` đều thành công. **Chưa chạy `./mvnw test` hay startup Spring Boot/MySQL trong môi trường soạn bản này** vì không có Maven sẵn và không thể kết nối Maven Central. Kết quả các chức năng có tương tác DB vẫn cần xác nhận trên Ubuntu/WSL.

## D. Checklist chấp nhận trước demo

- [ ] Login `user1@nourish.com` / `Password123` (**test account** được seed bởi `data.sql`).
- [ ] Profile → Personal information, Dietary preferences: user1 dislikes **Fresh spring rolls**, allergic to **Boiled egg**; Nutrition goals đọc được thông số.
- [ ] Home ngày hiện tại: tạo food record từ database → xuất hiện **unchecked**, lượng calories trong Home và Progress không tăng.
- [ ] Check record → calories tăng; uncheck → calories trở lại giá trị cũ, record vẫn còn, ID không đổi.
- [ ] Edit record thay món và khẩu phần → uncheck/recheck → phần chỉnh sửa vẫn còn; mở so sánh với planned meal nếu có.
- [ ] Delete **unchecked** record trong Edit Record → chỉ record đó bị xóa, không xóa planned meal.
- [ ] Ngày mai chưa có plan → vẫn có dấu `+`; thêm draft → không thể check là đã ăn cho đến ngày đó.
- [ ] Từ ngày mai chọn Choose a meal plan → New plan → Recommended → xem đề xuất theo goal; Back trước Save không xuất hiện plan mới trong list.
- [ ] Chọn manual → nhập tên/add food, Back trước Save → không xuất hiện plan mới trong database.
- [ ] Tạo recommended và Save → edit: đổi tên, thêm món, thử **Fresh spring rolls** → cảnh báo giao diện và cần xác nhận; thử **Boiled egg** → bị chặn; Save.
- [ ] Ở Meal Plans thêm **Custom food** ngoài database, nhập kcal/P/C/F → Save, mở lại plan → nutrition giữ đúng, áp dụng về Home ngày mai.
- [ ] Home ngày mai sau Save có plan ACTIVE; planned meals hiển thị; test record dự kiến chưa ăn giữ riêng.
- [ ] Trên Home mở tuần trước → xem thống kê. Với **fresh DB seed vào thứ Hai 23/11/2026**, 6 ngày được seed trong tuần trước có calories lần lượt 1,617.5 / 1,508 / 1,665 / 1,597.5 / 1,554 / 1,520; trung bình **1,577 kcal/ngày có record**. Đây là dữ liệu seed, không phải số thực đo được từ DB đang chạy.
- [ ] Progress: This week có thể trống (nếu chưa check record); chuyển Last week → average, Daily intake → detail; View chart → Calories, Protein, Carbs, Fat.
- [ ] Thử refresh mỗi trang và thử lại toàn bộ luồng để xác nhận dữ liệu được lưu đúng, không chỉ giữ ở JS memory.

## E. Những phần thực sự chưa triển khai/để lại backlog

Có 5 trang HTML 0 byte: `change_password.html`, `settings.html`, `help.html`, `privacy.html`, `terms.html`; cùng `frontend/js/user.js` 0 byte. Profile hiện đặt một số menu link thành `href="#"`, nên không nên tuyên bố đã hoàn thiện. Chúng không thuộc luồng demo chính, nhưng cần quyết định làm thật hoặc ẩn khỏi menu.

| Thứ tự | Hạng mục tiếp theo | Tiêu chí xong |
|---|---|---|
| P0 | Chạy Maven unit tests + MySQL integration tests; kiểm tra schema cũ | Full build pass, API status persistence sau reload, không mất record |
| P0 | Xác nhận manual planned meals qua tạo/sửa/áp dụng/xóa plan | Food ngoài database hiển thị và giữ nutrition, không có lỗi FK |
| P1 | UI tests thực tế (Playwright) với nhiều ngày, Back/refresh | Không mất state, không tạo plan ngầm |
| P1 | Thống nhất modal/toast/cảnh báo, không dùng alert/confirm browser | Đồng nhất thiết kế, accessibility |
| P1 | Chống race condition khi đổi ngày rất nhanh | Không hiển thị records sai ngày |
| P2 | Change password | Backend hash mật khẩu, xác nhận mật khẩu cũ, giới hạn request, UI đầy đủ |
| P2 | Settings / Help / Terms / Privacy | Nội dung hợp lệ và các link hoạt động, hoặc ẩn khi chưa có |
| P2 | Chuyển `ddl-auto=update`/`data.sql` sang migration & seed dev rõ ràng | Dữ liệu demo và production tách biệt, upgrade an toàn |

## F. Lưu ý khi trình bày với giảng viên

Tập trung vào nghiệp vụ: "Preferences và Nutrition Goals ảnh hưởng đến recommendation; Home phân biệt planned, logged-but-not-eaten và eaten; chỉ eaten mới vào Progress". Không nên mô tả thuật toán hiện tại là AI cá nhân hóa hay random hoàn toàn: backend đang dùng **quy tắc chọn khẩu phần/món dựa trên nutrition goal và preferences, có tie-break theo seed/ngày**.

Nếu giảng viên thử Change Password/General Settings/Help, hãy nói đây là **phạm vi chưa được triển khai**. Đừng tạo giao diện giả để làm như đã có API xử lý thật.
