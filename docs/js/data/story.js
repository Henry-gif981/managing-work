// ============================================================
//  NHÂN VẬT & HỘI THOẠI
//  Mỗi đoạn hội thoại: { title, chapter, lines: [[idNhânVật, 'lời thoại'], ...] }
//  Gọi đoạn hội thoại bằng id ở locations.js (startDialogue / endDialogue / task.dialogue)
//  {name} trong lời thoại = tên thú cưng.
// ============================================================

export const CHARACTERS = {
  an:     { name: 'An', avatar: '👩‍🍳', color: '#FF9E7A', role: 'Cô đầu bếp trẻ' },
  pet:    { name: 'Bánh Bao', avatar: 'pet', color: '#FFFFFF', role: 'Chú chó mây' },
  thao:   { name: 'Thảo', avatar: '👩‍🌾', color: '#9ED9A0', role: 'Bạn thân, bán rau ở chợ' },
  khang:  { name: 'Khang', avatar: '🧑‍🔧', color: '#8EC5FF', role: 'Thợ mộc trong làng' },
  bacTu:  { name: 'Bác Tư', avatar: '👨‍🦳', color: '#D9C6A5', role: 'Hàng xóm, khách quen của bà' },
  ba:     { name: 'Bà Năm', avatar: '👵', color: '#F5C6E0', role: 'Bà của An (qua cuốn sổ)' },
  manh:   { name: 'Mạnh', avatar: '🕴️', color: '#9AA0AE', role: 'Nhân viên MegaMâm' },
  loi:    { name: 'Ông Đinh Lợi', avatar: '🤵', color: '#7D6E9E', role: 'Chủ tịch tập đoàn MegaMâm' },
  giulia: { name: 'Nonna Giulia', avatar: '👩‍🦳', color: '#FFB3A1', role: 'Bà chủ quán Trattoria' },
  marco:  { name: 'Marco', avatar: '👨‍🍳', color: '#F7D57A', role: 'Cháu trai Nonna Giulia' },
  hiroshi:{ name: 'Ông Hiroshi', avatar: '👴', color: '#B9D7A8', role: 'Nghệ nhân quán trà' },
  yumi:   { name: 'Yumi', avatar: '👩', color: '#FFC2DA', role: 'Cháu gái ông Hiroshi' },
  narr:   { name: '', avatar: '📖', color: '#EDE3D3', role: 'Người kể chuyện' },
};

export const DIALOGUES = {
  // ======================= CHƯƠNG 1 =======================
  intro: { chapter: 1, title: 'Chương 1 – Về lại Làng Gió', lines: [
    ['narr', 'Làng Gió, một buổi sáng đầu mùa. Chiếc xe khách dừng lại bên con đường đất đỏ.'],
    ['an', 'Ba năm rồi… Làng vẫn thơm mùi lúa non như hồi mình còn bé.'],
    ['an', 'Bà ơi, con về rồi đây. Con sẽ mở lại Quán Mây của bà.'],
    ['narr', 'Trước cổng quán, lá khô phủ kín, biển hiệu đã bạc màu. Bỗng có tiếng sủa nhỏ xíu.'],
    ['pet', 'Gâu! Gâu gâu!'],
    ['an', 'Ơ… một chú cún trắng như cục bông? Không, như… cái bánh bao!'],
    ['an', 'Em canh quán cho bà suốt thời gian qua đấy à? Từ giờ em tên là {name} nhé!'],
    ['pet', 'Gâu! (vẫy đuôi tít mù)'],
    ['thao', 'An! Trời ơi An về thật rồi! Cả chợ đồn mà tao không tin!'],
    ['an', 'Thảo! Mày vẫn bán rau ở chợ hả?'],
    ['thao', 'Chứ còn gì. Nè, cầm lấy xô tưới với giỏ lúa này. Muốn nấu ăn thì phải có nguyên liệu đã!'],
    ['narr', 'Mẹo: Chạm vào MÁY TẠO (ô có viền vàng) để nhận nguyên liệu. Kéo 2 món giống nhau vào nhau để GHÉP thành món cấp cao hơn. Năng lượng vô hạn – cứ thoải mái nhé!'],
  ]},
  firstOrder: { chapter: 1, title: 'Vị khách đầu tiên', lines: [
    ['bacTu', 'Ối chà, con bé An đấy à? Quán mở lại thật hả con?'],
    ['an', 'Dạ bác Tư! Con đang dọn dẹp, nhưng bác cần gì con làm liền!'],
    ['bacTu', 'Bác chỉ cần ít rau tươi thôi. Hồi đó bà Năm hay để phần bác lắm.'],
    ['narr', 'Đơn hàng hiện ở phía trên bảng. Khi đủ món, nút "Giao" sẽ sáng lên. Giao đơn để nhận xu, kinh nghiệm và ⭐ sao dùng để sửa nhà hàng.'],
  ]},
  z_home1_end: { chapter: 1, title: 'Sân trước sạch bong', lines: [
    ['an', 'Phù… cuối cùng sân trước cũng gọn gàng rồi!'],
    ['pet', 'Gâu gâu! (lăn một vòng trên bãi cỏ mới)'],
    ['khang', 'Xin lỗi… cái biển hiệu này là cô tự sửa à? Bắt vít hơi lỏng đó.'],
    ['an', 'Anh là…?'],
    ['khang', 'Khang, thợ mộc đầu làng. Hồi nhỏ tôi hay ghé đây ăn chè của bà Năm. Để tôi siết lại giúp.'],
    ['an', '(Cái người này… sao nhìn quen quen? À, thằng nhóc hay giành chè với mình hồi xưa!)'],
    ['khang', 'Bên trong chắc còn bừa bộn lắm. Cần đóng bàn ghế thì cứ gọi tôi.'],
    ['an', 'Cảm ơn anh. Vậy… mai gặp nhé?'],
    ['khang', '(gãi đầu) Ừ… mai gặp.'],
    ['thao', '(thì thầm) Ố ồ… có mùi gì đó thơm thơm mà không phải đồ ăn nha An!'],
  ]},
  z_home2_start: { chapter: 1, title: 'Phòng ăn ngày xưa', lines: [
    ['narr', 'Cánh cửa gỗ kẽo kẹt mở ra. Bụi bay lấp lánh trong nắng.'],
    ['an', 'Đây là nơi cả làng từng ngồi ăn tối, cười nói rôm rả…'],
    ['pet', 'Gâu… (khịt khịt chiếc ghế cũ của bà)'],
    ['an', 'Mình sẽ làm nó ấm áp như xưa. Không – còn đẹp hơn xưa!'],
  ]},
  z_home2_end: { chapter: 1, title: 'Lá thư lạ', lines: [
    ['narr', 'Phòng ăn sáng bừng. Những vị khách đầu tiên đã ngồi kín bàn.'],
    ['bacTu', 'Y như hồi bà Năm còn đứng bếp. Bác cảm ơn con, An.'],
    ['manh', 'Xin chào. Tôi là Mạnh, đại diện tập đoàn MegaMâm – "Ăn nhanh, sống nhanh!"'],
    ['manh', 'Tập đoàn muốn mua lại mảnh đất này để xây nhà máy đồ ăn đông lạnh. Giá rất hời.'],
    ['an', 'Quán này không bán. Đây là nhà của bà tôi.'],
    ['manh', 'Cô nghĩ kỹ đi. Một quán nhỏ thì làm sao cạnh tranh nổi với MegaMâm? Đây là danh thiếp.'],
    ['thao', 'Đồ đông lạnh mà đòi so với cơm nhà? Xì!'],
    ['an', 'Bánh Bao, cắn cái danh thiếp đó giúp chị.'],
    ['pet', 'Gâu! (xé tan tành)'],
    ['narr', '— Hết Chương 1 —'],
  ]},

  // ======================= CHƯƠNG 2 =======================
  z_home3_start: { chapter: 2, title: 'Chương 2 – Gian bếp của bà', lines: [
    ['narr', 'Chương 2 – Gian bếp của bà'],
    ['an', 'Gian bếp… nơi bà dạy mình nêm nếm lần đầu tiên.'],
    ['an', '"Nêm bằng lưỡi, nấu bằng lòng" – bà hay nói vậy.'],
    ['khang', 'Bếp lò này cũ quá, phải xây lại. Tôi mang gạch tới rồi.'],
    ['an', 'Anh tới sớm vậy?'],
    ['khang', '(đỏ mặt) Thì… gạch nặng, đi sớm cho mát.'],
  ]},
  t_notebook: { chapter: 2, title: 'Cuốn sổ của bà', lines: [
    ['narr', 'Sau chiếc kệ mục, An tìm thấy một cuốn sổ bọc vải hoa, góc đã sờn.'],
    ['an', 'Đây là… sổ công thức của bà!'],
    ['ba', '"An của bà, nếu con đọc được những dòng này thì con đã về nhà rồi."'],
    ['ba', '"Bí quyết của Quán Mây không nằm trong một công thức. Bà đã chia nó thành nhiều trang, gửi cho những người bạn bếp khắp thế giới."'],
    ['ba', '"Khi nào con nấu cho người khác bằng cả trái tim, con sẽ hiểu vì sao."'],
    ['an', 'Nhiều trang bị xé mất thật… Bà ơi, bà gửi cho ai vậy?'],
    ['pet', 'Gâu? (dụi đầu vào tay An)'],
  ]},
  z_home3_end: { chapter: 2, title: 'Vị khách mặc vest', lines: [
    ['narr', 'Bếp lò đỏ lửa lần đầu sau nhiều năm. Mùi nước dùng lan khắp con ngõ.'],
    ['loi', 'Thơm thật. Vẫn là mùi của bếp bà Năm.'],
    ['an', 'Ông là ai? Sao ông biết bà tôi?'],
    ['loi', 'Đinh Lợi, chủ tịch MegaMâm. Tôi đến để trả giá gấp đôi cho mảnh đất này… và cuốn sổ.'],
    ['an', 'Sao ông biết về cuốn sổ?!'],
    ['loi', '(mỉm cười lạnh) Công thức của bà Năm, đóng hộp, đông lạnh, bán cả triệu suất. Đó mới là tương lai.'],
    ['an', 'Món ăn của bà là để người ta ngồi lại với nhau, không phải để nhét vào tủ đông!'],
    ['loi', 'Rồi cô sẽ đổi ý. Lễ hội ẩm thực làng sắp tới, MegaMâm cũng tham gia. Hẹn gặp ở đó.'],
    ['khang', '(bước lên đứng chắn trước An) Ông về được rồi.'],
    ['an', '…Cảm ơn anh, Khang.'],
    ['narr', '— Hết Chương 2 —'],
  ]},

  // ======================= CHƯƠNG 3 =======================
  z_home4_start: { chapter: 3, title: 'Chương 3 – Lễ hội Làng Gió', lines: [
    ['narr', 'Chương 3 – Lễ hội Làng Gió'],
    ['thao', 'An ơi! Ban tổ chức chọn sân vườn nhà mày làm nơi thi nấu ăn đó!'],
    ['an', 'Hả?! Vườn sau còn toàn cỏ dại!'],
    ['thao', 'Thì dọn! Cả chợ sẽ phụ mày. Tao lo rau, Khang lo bàn ghế, Bánh Bao lo… dễ thương.'],
    ['pet', 'Gâu! (tạo dáng)'],
  ]},
  t_stage: { chapter: 3, title: 'Đêm trước lễ hội', lines: [
    ['narr', 'Đêm trước lễ hội. Dây đèn lấp lánh trên giàn hoa.'],
    ['khang', 'An này… mai dù thắng hay thua, tôi vẫn thấy món của cô ngon nhất.'],
    ['an', 'Anh chưa ăn hết mà đã nói vậy à?'],
    ['khang', 'Tôi ăn từ hồi tám tuổi rồi. Chè của cô hồi đó… mặn chát.'],
    ['an', 'Này!! (cười) …Cảm ơn anh. Vì đã ở đây.'],
    ['pet', 'Gâu… (nằm giữa hai người, ngáp dài)'],
  ]},
  z_home4_end: { chapter: 3, title: 'Trang sổ cuối cùng', lines: [
    ['narr', 'Ngày hội. Gian MegaMâm bày hàng trăm hộp đồ đông lạnh sáng bóng. Gian Quán Mây chỉ có một nồi canh chua.'],
    ['bacTu', 'Canh chua này… y như hồi bà Năm nấu. Chua thanh, ngọt hậu, ấm bụng.'],
    ['thao', 'Ban giám khảo tuyên bố: Quán Mây thắng giải nhất!!!'],
    ['loi', '(lặng người khi nếm thử) …Vị này. Vẫn y như năm đó.'],
    ['an', 'Ông Lợi… ông từng ăn món của bà?'],
    ['loi', 'Chuyện cũ thôi. Cô thắng hôm nay, nhưng thế giới rộng lắm. Chúng ta sẽ gặp lại.'],
    ['narr', 'Tối đó, An mở cuốn sổ. Ở trang cuối có một tấm bản đồ nhỏ vẽ tay.'],
    ['ba', '"Toscana – Giulia. Kyoto – Hiroshi. Paris, Oaxaca, New Orleans… Những người bạn giữ hộ bà từng trang công thức."'],
    ['an', 'Bánh Bao, mình đi du lịch thôi!'],
    ['pet', 'GÂU!!! (chạy đi lấy cái vali)'],
    ['narr', '— Hết Chương 3 — Bản đồ thế giới đã mở!'],
  ]},

  // ======================= CHƯƠNG 4: TOSCANA =======================
  arrive_italy: { chapter: 4, title: 'Chương 4 – Nắng Toscana', lines: [
    ['narr', 'Chương 4 – Nắng Toscana. Những ngọn đồi vàng óng, hàng cây bách thẳng tắp.'],
    ['marco', 'Ciao! Cô là An phải không? Nonna nhà tôi đợi cô cả tuần rồi.'],
    ['giulia', 'Bambina! Con có đôi mắt y hệt bà Năm. Lại đây, ăn đã rồi nói chuyện!'],
    ['an', 'Bà biết bà con sao ạ?'],
    ['giulia', 'Năm đó bà Năm và ta cùng học nấu ở Napoli. Bà ấy dạy ta nấu nước dùng, ta dạy bà ấy cán mì.'],
    ['giulia', 'Trang sổ của bà con ta giữ kỹ lắm. Nhưng quán ta đang… gặp chuyện.'],
    ['marco', 'MegaMâm muốn mua quán để làm pizza đông lạnh. Nonna không chịu nên họ mở quán đối diện, bán rẻ như cho.'],
    ['an', 'Lại là họ! Được, mình cùng làm cho quán đông khách trở lại!'],
  ]},
  z_italy1_end: { chapter: 4, title: 'Quảng trường rộn ràng', lines: [
    ['marco', 'Mamma mia! Khách xếp hàng tới tận đài phun nước!'],
    ['giulia', 'Con bé này nấu như có phép. Marco, học hỏi đi!'],
    ['marco', '(nhỏ giọng) An này… cái anh thợ mộc nhắn tin cho cô suốt kìa.'],
    ['an', 'Khang hỏi Bánh Bao có ăn uống đầy đủ không thôi mà!'],
    ['pet', 'Gâu! (miệng dính đầy sốt cà chua)'],
  ]},
  z_italy2_end: { chapter: 4, title: 'Trang sổ Toscana', lines: [
    ['giulia', 'Lò pizza đỏ lửa trở lại rồi. Đây, trang sổ của bà con.'],
    ['ba', '"Trang Toscana: Bột phải nhào bằng sự kiên nhẫn. Món ngon không bao giờ vội."'],
    ['manh', '(từ quán đối diện) Ông chủ tịch nói… quán MegaMâm ở đây đóng cửa. Không ai mua.'],
    ['giulia', 'Bảo ông Lợi của cậu: muốn bán đồ ăn thì phải biết nấu đã!'],
    ['manh', '…Thật ra tôi cũng thích ăn pizza ở quán bà hơn.'],
    ['an', 'Kyoto là điểm tiếp theo trên bản đồ. Ông Hiroshi…'],
    ['giulia', 'Hiroshi khó tính lắm, nhưng tim ông ấy mềm như mochi. Đi đi bambina!'],
    ['narr', '— Hết Chương 4 — Kyoto đã mở trên bản đồ!'],
  ]},

  // ======================= CHƯƠNG 5: KYOTO =======================
  arrive_japan: { chapter: 5, title: 'Chương 5 – Hương trà Kyoto', lines: [
    ['narr', 'Chương 5 – Hương trà Kyoto. Hoa anh đào rơi trên mái ngói cổ.'],
    ['yumi', 'Konnichiwa! Chị là An? Ông em đang… giận dỗi trong bếp.'],
    ['hiroshi', 'Hừm. Cháu gái bà Năm. Muốn trang sổ thì phải chứng minh tay nghề.'],
    ['an', 'Dạ, con sẵn sàng!'],
    ['hiroshi', 'Quán trà này sắp đóng cửa. Khách trẻ chỉ thích đồ ăn nhanh MegaMâm. Làm nó sống lại đi.'],
    ['yumi', '(nháy mắt) Ông nói vậy chứ ông mong chị lắm. Ông đã lau cái bàn này mỗi ngày đó.'],
  ]},
  z_japan1_end: { chapter: 5, title: 'Lời thú nhận', lines: [
    ['hiroshi', 'Trà pha được. Cơm nắm vừa tay. …Khá lắm.'],
    ['yumi', 'Ông khen đó! Cả năm ông mới khen một lần!'],
    ['loi', 'Hiroshi-san. Lâu rồi không gặp.'],
    ['hiroshi', 'Lợi. Cậu vẫn còn đeo đuổi cái tủ đông đó sao?'],
    ['an', 'Hai người quen nhau?'],
    ['hiroshi', 'Hắn từng là học trò của bà Năm. Học trò giỏi nhất.'],
    ['loi', '…Tôi từng nghĩ, nếu đóng hộp được món của bà thì cả thế giới sẽ được ăn. Nhưng nó không bao giờ ra đúng vị.'],
    ['an', 'Vì món của bà cần người nấu ở đó, và người ăn ở đó.'],
    ['loi', '(im lặng thật lâu) …Có lẽ vậy.'],
  ]},
  z_japan2_end: { chapter: 5, title: 'Trang sổ Kyoto', lines: [
    ['hiroshi', 'Đây. Trang sổ Kyoto. Bà con nhờ ta giữ đến khi con đủ lớn.'],
    ['ba', '"Trang Kyoto: Một chén trà mời người lạ là khởi đầu của một người bạn."'],
    ['an', 'Kiên nhẫn… chia sẻ… những người bạn. Bà ơi, con bắt đầu hiểu rồi.'],
    ['yumi', 'Chị An, còn Paris, Oaxaca, New Orleans nữa đó! Em đi theo được không?'],
    ['khang', '(gọi video) An ơi, Bánh Bao có nhớ anh không? À… ý anh là… em có nhớ… quán không?'],
    ['an', '(cười) Có. Cả hai.'],
    ['narr', '— Hết Chương 5 — Những điểm đến tiếp theo đang được chuẩn bị… Hẹn gặp lại!'],
  ]},

  // ======================= PHỤ =======================
  petIntro: { chapter: 0, title: 'Góc của {name}', lines: [
    ['pet', 'Gâu! (nhảy cẫng lên)'],
    ['an', 'Đây là góc riêng của {name}. Vuốt ve, chơi đùa và cho bé ăn những món trên bảng nhé!'],
    ['an', '{name} càng thân thiết thì càng hay tha quà về cho chị đó.'],
  ]},
  eventIntro: { chapter: 0, title: 'Lễ hội Trăng Rằm', lines: [
    ['thao', 'An ơi, Tết Trung thu tới rồi! Làng làm hội trông trăng, mày phụ làm lồng đèn với bánh nha!'],
    ['an', 'Vui quá! Ghép ánh trăng và lồng đèn để tích điểm hội nào.'],
    ['narr', 'Sự kiện có bảng ghép riêng. Mỗi lần ghép được điểm = cấp món mới. Đạt mốc để nhận quà. Năng lượng vô hạn nên bạn chắc chắn nhận được HẾT phần thưởng!'],
  ]},
  mapIntro: { chapter: 0, title: 'Bản đồ thế giới', lines: [
    ['an', 'Bản đồ của bà! Mỗi chấm là một người bạn bếp đang giữ trang sổ.'],
    ['pet', 'Gâu gâu! (chỉ mũi vào nước Ý)'],
    ['narr', 'Chạm vào một địa điểm để du lịch. Mỗi nơi có bảng ghép, máy tạo, khách và nhà hàng riêng. Bạn có thể quay về Làng Gió bất cứ lúc nào.'],
  ]},
};
