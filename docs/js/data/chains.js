// ============================================================
//  CHUỖI GHÉP (merge chains)
//  Mỗi chuỗi: id, tên, màu nền ô, địa điểm (loc), danh sách cấp [emoji, tên]
//  Cấp 1 là phần tử đầu tiên. Muốn thêm chuỗi: copy 1 khối và đổi id.
//  id vật phẩm trong game = "<idChuỗi>:<cấp>", ví dụ "veg:3".
// ============================================================

export const CHAINS = [
  // ---------------- LÀNG GIÓ (Việt Nam) ----------------
  { id: 'veg', name: 'Vườn rau', color: '#D9F2C4', loc: 'home', items: [
    ['🌰', 'Hạt giống'], ['🌱', 'Mầm xanh'], ['🌿', 'Cây non'], ['🪴', 'Chậu cà chua'],
    ['🍅', 'Cà chua chín'], ['🧺', 'Giỏ cà chua'], ['🥗', 'Gỏi cà chua'], ['🍲', 'Canh chua'],
    ['🥫', 'Sốt cà chua'], ['🏺', 'Hũ sốt bí truyền của bà'],
  ]},
  { id: 'grain', name: 'Lúa & bột', color: '#FBE7B5', loc: 'home', items: [
    ['🌾', 'Bông lúa'], ['🛍️', 'Túi bột mì'], ['🫓', 'Bột nhào'], ['🥖', 'Bánh mì que'],
    ['🍞', 'Ổ bánh mì'], ['🥐', 'Bánh sừng bò'], ['🧁', 'Bánh nướng nhỏ'], ['🍰', 'Bánh kem lát'],
    ['🎂', 'Bánh sinh nhật'], ['🏰', 'Bánh kem lâu đài'],
  ]},
  { id: 'dairy', name: 'Sữa', color: '#E4F1FB', loc: 'home', items: [
    ['💧', 'Giọt sữa'], ['🥛', 'Ly sữa'], ['🍼', 'Bình sữa'], ['🧈', 'Bơ'],
    ['🧀', 'Phô mai'], ['🍦', 'Kem ốc quế'], ['🍨', 'Kem ly'], ['🍮', 'Bánh flan'],
    ['🥧', 'Bánh phô mai'], ['🍧', 'Kem tuyết thần kỳ'],
  ]},
  { id: 'meat', name: 'Thịt & trứng', color: '#FFD9CF', loc: 'home', items: [
    ['🥚', 'Trứng gà'], ['🍳', 'Trứng ốp la'], ['🥓', 'Thịt ba chỉ'], ['🍗', 'Đùi gà chiên'],
    ['🍢', 'Xiên nướng'], ['🍖', 'Sườn nướng'], ['🥩', 'Bò bít tết'], ['🍔', 'Burger bò'],
    ['🥘', 'Chảo thịt hầm'], ['🍱', 'Mâm cơm sum họp'],
  ]},
  { id: 'sea', name: 'Hải sản', color: '#CDEBF2', loc: 'home', items: [
    ['🐚', 'Vỏ sò'], ['🦐', 'Tôm tép'], ['🐟', 'Cá nhỏ'], ['🦀', 'Cua đồng'],
    ['🦑', 'Mực tươi'], ['🐙', 'Bạch tuộc'], ['🦞', 'Tôm hùm'], ['🍤', 'Tôm tẩm bột'],
    ['🦪', 'Hàu nướng mỡ hành'], ['🫕', 'Lẩu hải sản'],
  ]},
  { id: 'fruit', name: 'Trái cây', color: '#FFE0EC', loc: 'home', items: [
    ['🌸', 'Hoa trái'], ['🍒', 'Anh đào'], ['🍓', 'Dâu tây'], ['🍋', 'Chanh vàng'],
    ['🍊', 'Cam sành'], ['🍎', 'Táo đỏ'], ['🍑', 'Đào tiên'], ['🥭', 'Xoài cát'],
    ['🍍', 'Dứa mật'], ['🍉', 'Dưa hấu khổng lồ'],
  ]},
  { id: 'drink', name: 'Đồ uống', color: '#E9E1FA', loc: 'home', items: [
    ['🍃', 'Lá trà'], ['🫘', 'Hạt cà phê'], ['🍵', 'Chén trà'], ['☕', 'Cà phê phin'],
    ['🧃', 'Hộp nước ép'], ['🥤', 'Sinh tố'], ['🥥', 'Dừa tươi'], ['🧋', 'Trà sữa trân châu'],
    ['🍹', 'Nước trái cây nhiệt đới'], ['🫖', 'Ấm trà thượng hạng'],
  ]},
  { id: 'spice', name: 'Gia vị', color: '#FFE6C2', loc: 'home', items: [
    ['🧂', 'Hạt muối'], ['🧄', 'Tỏi'], ['🧅', 'Hành tím'], ['🫚', 'Gừng'],
    ['🌶️', 'Ớt'], ['🫑', 'Ớt chuông'], ['🍯', 'Mật ong'], ['🫙', 'Hũ gia vị'],
    ['📜', 'Công thức gia vị bí truyền'],
  ]},
  { id: 'tool', name: 'Dụng cụ bếp', color: '#E6E2DC', loc: 'home', items: [
    ['🥄', 'Thìa gỗ'], ['🍴', 'Bộ dao nĩa'], ['🥢', 'Đũa tre'], ['🔪', 'Dao bếp'],
    ['🍽️', 'Bộ bát đĩa'], ['⚖️', 'Cân nhà bếp'], ['🧑‍🍳', 'Mũ đầu bếp'], ['🏅', 'Huy chương bếp'],
    ['🏆', 'Cúp vua đầu bếp'],
  ]},

  // ---------------- TOSCANA (Ý) ----------------
  { id: 'it_pasta', name: 'Mì Ý', color: '#FCEBC4', loc: 'italy', items: [
    ['🌾', 'Lúa mì cứng'], ['🥣', 'Bột semolina'], ['🥚', 'Bột trứng'], ['🫓', 'Lá mì'],
    ['🎀', 'Mì nơ farfalle'], ['🐚', 'Mì vỏ sò'], ['🍝', 'Spaghetti'], ['🥟', 'Ravioli'],
    ['🫕', 'Lasagna'], ['👑', 'Mì Ý hoàng gia'],
  ]},
  { id: 'it_tomato', name: 'Cà chua & pizza', color: '#FFD6CC', loc: 'italy', items: [
    ['🌱', 'Mầm San Marzano'], ['🍅', 'Cà chua Ý'], ['🥫', 'Sốt marinara'], ['🫓', 'Đế bánh'],
    ['🧀', 'Đế phô mai'], ['🍕', 'Lát pizza'], ['🔥', 'Pizza lò củi'], ['🎉', 'Pizza tiệc tùng'],
    ['🌋', 'Pizza núi lửa'],
  ]},
  { id: 'it_olive', name: 'Ô liu', color: '#E3EEC8', loc: 'italy', items: [
    ['🫒', 'Quả ô liu'], ['🌿', 'Cành ô liu'], ['🫙', 'Hũ ô liu'], ['🧴', 'Chai dầu ô liu'],
    ['🥗', 'Salad Caprese'], ['🍞', 'Bánh bruschetta'], ['🧺', 'Giỏ dã ngoại Toscana'],
    ['🏺', 'Vò dầu cổ'],
  ]},
  { id: 'it_sweet', name: 'Ngọt kiểu Ý', color: '#F3E1D3', loc: 'italy', items: [
    ['🫘', 'Hạt cà phê rang'], ['☕', 'Espresso'], ['🥛', 'Cappuccino'], ['🍨', 'Gelato'],
    ['🍪', 'Bánh quy amaretti'], ['🧁', 'Bánh cannoli'], ['🍰', 'Tiramisu'], ['🎂', 'Bánh panettone'],
  ]},

  // ---------------- KYOTO (Nhật) ----------------
  { id: 'jp_rice', name: 'Cơm Nhật', color: '#F5F1E6', loc: 'japan', items: [
    ['🌾', 'Mạ lúa'], ['🍚', 'Bát cơm dẻo'], ['🍙', 'Cơm nắm'], ['🍘', 'Bánh gạo nướng'],
    ['🍥', 'Chả cá naruto'], ['🍣', 'Sushi'], ['🍱', 'Hộp bento'], ['🎎', 'Mâm cơm lễ hội'],
    ['🗻', 'Tiệc sushi núi Phú'],
  ]},
  { id: 'jp_tea', name: 'Trà xanh', color: '#DCEFCF', loc: 'japan', items: [
    ['🍃', 'Lá trà non'], ['🌿', 'Bó trà'], ['🍵', 'Chén matcha'], ['🍡', 'Bánh dango'],
    ['🍧', 'Đá bào matcha'], ['🍦', 'Kem matcha'], ['🧁', 'Bánh bông lan trà'], ['🏯', 'Lâu đài trà đạo'],
  ]},
  { id: 'jp_fish', name: 'Cá & biển', color: '#D3E7F5', loc: 'japan', items: [
    ['🫧', 'Bọt biển'], ['🐟', 'Cá thu'], ['🐠', 'Cá hồng'], ['🍤', 'Tempura'],
    ['🍢', 'Oden'], ['🍜', 'Ramen'], ['🐡', 'Lẩu cá nóc (an toàn!)'], ['🐋', 'Tiệc biển cả'],
  ]},
  { id: 'jp_sakura', name: 'Anh đào', color: '#FFE3EE', loc: 'japan', items: [
    ['🌸', 'Cánh hoa anh đào'], ['💮', 'Đóa anh đào'], ['🍶', 'Siro anh đào'], ['🥮', 'Bánh mochi'],
    ['🍬', 'Kẹo anh đào'], ['🎏', 'Hộp quà cá chép'], ['🎐', 'Chuông gió mùa xuân'], ['⛩️', 'Cổng đền hoa'],
  ]},

  // ---------------- SỰ KIỆN: Lễ hội Trăng Rằm ----------------
  { id: 'ev_moon', name: 'Ánh trăng', color: '#2E3A66', dark: true, loc: 'event', items: [
    ['🌑', 'Trăng non'], ['🌒', 'Trăng lưỡi liềm'], ['🌓', 'Trăng thượng huyền'], ['🌔', 'Trăng khuyết'],
    ['🌕', 'Trăng rằm'], ['🥮', 'Bánh trung thu'], ['🎑', 'Mâm cỗ trông trăng'], ['🌌', 'Dải ngân hà'],
  ]},
  { id: 'ev_lantern', name: 'Lồng đèn', color: '#5A2E4E', dark: true, loc: 'event', items: [
    ['🕯️', 'Ngọn nến'], ['🪔', 'Đèn dầu'], ['🏮', 'Lồng đèn đỏ'], ['⭐', 'Đèn ông sao'],
    ['🎆', 'Pháo hoa'], ['🐉', 'Múa lân rồng'], ['🎇', 'Đêm hội hoa đăng'],
  ]},
];

// Rương quà / hộp bí ẩn (mở ra ra vật phẩm ngẫu nhiên). Ghép 2 rương cùng cấp được rương xịn hơn.
export const CHESTS = [
  { id: 'chest', name: 'Rương quà', color: '#FFE7A8', items: [
    ['🎁', 'Hộp quà nhỏ'], ['🧰', 'Rương gỗ'], ['💎', 'Rương kim cương'],
  ]},
  { id: 'mystery', name: 'Hộp bí ẩn', color: '#E8D5FF', items: [['🔮', 'Hộp bí ẩn']] },
];

// Bếp nấu (station): kéo nguyên liệu vào bếp, đủ công thức thì bấm "Nấu".
// Cấp bếp càng cao, nấu được càng nhiều món.
export const STATIONS = [
  { id: 'station', name: 'Bếp nấu', color: '#FFCDB2', items: [
    ['🔥', 'Bếp củi'], ['♨️', 'Nồi hầm'], ['🛖', 'Lò nướng đất'], ['🌟', 'Bếp vàng'],
  ]},
];
