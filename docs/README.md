# 🍜 Quán Mây – Ghép & Nấu

Game **ghép đồ + nấu ăn + xây nhà hàng** chạy trên trình duyệt, tối ưu cho iPhone/iPad màn hình dọc.
**Năng lượng vô hạn**, không quảng cáo, không mua hàng, không thời gian chờ. Chơi offline được (PWA).

> Cô đầu bếp trẻ **An** cùng chú chó mây **Bánh Bao** về Làng Gió để cứu lại **Quán Mây** của bà Năm,
> đối đầu tập đoàn đồ ăn đông lạnh **MegaMâm**, và đi khắp thế giới tìm những trang sổ công thức bí truyền.

## Cách chơi
| | |
|---|---|
| 🧩 **Bảng ghép** (7×9) | Chạm **máy tạo** (ô viền vàng ✨) để ra nguyên liệu. Kéo 2 món giống nhau vào nhau → món cấp cao hơn. Kéo 1 món vào **nhóm 4 món liền kề** giống nhau → ra **2** món (bật/tắt trong Cài đặt). Ghép 2 máy tạo cùng cấp → máy xịn hơn (ra đồ cấp 2–3). |
| 🔥 **Bếp nấu** | Kéo nguyên liệu vào bếp, chạm bếp → **Nấu** (1,4 giây). Ghép 2 bếp để mở thêm công thức. |
| 📋 **Đơn hàng** | Đủ món trên bảng thì nút **Giao** sáng lên → nhận 🪙 xu, XP và ⭐ sao. Nút ↻ đổi đơn khác. |
| 🎁 / 📦 | Hộp quà chờ (quà lên cấp, máy tạo mới…). Kho chứa: kéo món vào 📦 để cất, mở rộng bằng xu. Nút **Bán** có **Hoàn tác**. |
| 🏠 **Nhà hàng** | Dùng ⭐ để dọn dẹp, sơn tường, lát sàn, đặt bàn ghế… Món có 🎨 chọn được 2–3 kiểu (đổi lại miễn phí bằng cách chạm vào đồ trong cảnh). Xong một khu → mở khu mới + hội thoại. |
| 🐶 **Thú cưng** | Vuốt qua lại để vuốt ve, chạm để chơi, cho ăn bằng món trên bảng. Lên cấp thân thiết → quà & mũ mới. |
| 🏮 **Sự kiện** | Lễ hội Trăng Rằm (mở ở cấp 4) với bảng ghép riêng. Mỗi lần ghép được điểm = cấp món mới. Nhận đủ 10 mốc quà, rồi chơi lại vòng mới. |
| 🗺️ **Bản đồ** | Hoàn thành Quán Mây → Toscana (Ý) → Kyoto (Nhật). Paris, Oaxaca, New Orleans đã có khung dữ liệu, chờ thêm nội dung. |
| 📖 **Bách khoa** | Sổ sưu tập 282 vật phẩm (chưa khám phá hiện bóng mờ), xem lại cốt truyện, thống kê. |

## Thêm nội dung (không cần biết nhiều code)
Tất cả nội dung nằm trong `js/data/`:

| File | Nội dung |
|---|---|
| `chains.js` | Chuỗi ghép (emoji + tên từng cấp), rương quà, bếp nấu |
| `generators.js` | Máy tạo: ra chuỗi nào, các cấp máy |
| `recipes.js` | Công thức nấu ăn |
| `locations.js` | Địa điểm, khách hàng, mốc mở khóa, các khu nhà hàng & nhiệm vụ trang trí |
| `story.js` | Nhân vật & hội thoại |
| `events.js` | Sự kiện & thú cưng |

Ví dụ mở **Paris**: thêm chuỗi `fr_...` trong `chains.js`, máy tạo `gen_fr_...` trong `generators.js`,
rồi trong `locations.js` điền `startGens`, `unlocks`, `customers`, `zones` cho mục `france` và đổi `comingSoon: false`.

⚠️ Sau khi sửa và đưa lên mạng, tăng số trong dòng `const VERSION = 'quanmay-v1'` ở `sw.js` (ví dụ `v2`)
để iPhone tải bản mới. Nếu thêm file `.js` mới, nhớ thêm tên file vào danh sách `FILES` trong `sw.js`.

## Chạy thử trên máy tính
```bash
cd docs
python3 -m http.server 8000
```
Mở `http://localhost:8000`. (Không mở trực tiếp file `index.html` vì trình duyệt chặn ES module từ `file://`.)

## Đưa lên mạng miễn phí & cài vào iPhone

### Cách 1 – GitHub Pages (dễ nhất vì code đã ở GitHub)
1. Gộp nhánh chứa game vào nhánh chính (`main`).
2. Trên GitHub: **Settings → Pages → Build and deployment → Source: Deploy from a branch**.
3. Chọn nhánh `main`, thư mục **`/docs`** → **Save**.
4. Chờ 1–2 phút, game sẽ ở `https://<tên-github>.github.io/<tên-repo>/`.
   Lưu ý: repo riêng tư chỉ dùng được Pages với gói GitHub trả phí. Với tài khoản miễn phí, repo phải công khai.

### Cách 2 – Netlify Drop (không cần tài khoản GitHub)
1. Vào <https://app.netlify.com/drop>.
2. Kéo thả **cả thư mục `docs`** vào trang → có ngay link `https://xxx.netlify.app`.

### Cách 3 – Vercel
1. Vào <https://vercel.com/new>, nhập repo GitHub.
2. Ở **Root Directory** chọn `docs`, Framework: **Other** → Deploy.

### Thêm vào màn hình chính iPhone/iPad
1. Mở link game bằng **Safari**.
2. Bấm nút **Chia sẻ** (ô vuông có mũi tên lên) → **Thêm vào MH chính**.
3. Mở game từ biểu tượng 🐶 trên màn hình chính → chạy toàn màn hình, chơi được cả khi **không có mạng**.

💾 Tiến trình lưu trong máy (localStorage) sau mỗi thao tác. Dùng **Cài đặt → Xuất file save** để sao lưu
hoặc chuyển sang máy khác (**Nhập file save**). Bản cài từ màn hình chính và bản mở trong Safari có bộ nhớ riêng.
