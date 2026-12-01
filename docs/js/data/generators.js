// ============================================================
//  MÁY TẠO (generators) — NĂNG LƯỢNG VÔ HẠN, không thời gian chờ.
//  Bấm vào máy tạo → sinh nguyên liệu cấp 1 (máy cấp cao có xác suất ra cấp 2–3).
//  produces: [[idChuỗi, trọng số], ...]
//  items: các cấp của máy (ghép 2 máy cùng cấp → máy cấp cao hơn)
// ============================================================

export const GENERATORS = [
  // Làng Gió
  { id: 'gen_garden', name: 'Luống rau', color: '#BFE5A0', loc: 'home', produces: [['veg', 1]], items: [
    ['🪣', 'Xô tưới cây'], ['🧑‍🌾', 'Luống rau nhỏ'], ['🏡', 'Vườn nhà'], ['🌳', 'Vườn xanh mát'], ['🌈', 'Vườn cầu vồng'],
  ]},
  { id: 'gen_mill', name: 'Cối xay', color: '#F6D58E', loc: 'home', produces: [['grain', 1]], items: [
    ['🧺', 'Giỏ lúa'], ['🪵', 'Cối giã gạo'], ['🛞', 'Cối xay đá'], ['🏭', 'Cối xay gió nhỏ'], ['🌬️', 'Cối xay gió lớn'],
  ]},
  { id: 'gen_dairy', name: 'Chuồng bò sữa', color: '#CFE4F7', loc: 'home', produces: [['dairy', 1]], items: [
    ['🪣', 'Thùng sữa'], ['🐄', 'Bò sữa'], ['🐮', 'Chuồng bò'], ['🛖', 'Trại bò sữa'], ['🏞️', 'Đồng cỏ sữa'],
  ]},
  { id: 'gen_spice', name: 'Kệ gia vị', color: '#FFD49E', loc: 'home', produces: [['spice', 1]], items: [
    ['🧺', 'Rổ gia vị'], ['🗄️', 'Tủ gia vị'], ['🏪', 'Sạp gia vị'], ['🕌', 'Kho gia vị'], ['🌏', 'Chợ gia vị'],
  ]},
  { id: 'gen_fruit', name: 'Vườn cây', color: '#FFC9DC', loc: 'home', produces: [['fruit', 1]], items: [
    ['🌱', 'Gốc cây ăn trái'], ['🌳', 'Cây ăn trái'], ['🏕️', 'Vườn trái cây'], ['🎪', 'Nông trại trái cây'], ['🏝️', 'Đảo trái cây'],
  ]},
  { id: 'gen_meat', name: 'Trại gà', color: '#FFC7B8', loc: 'home', produces: [['meat', 1]], items: [
    ['🐣', 'Gà con'], ['🐔', 'Gà mái'], ['🐓', 'Chuồng gà'], ['🏚️', 'Trại gà'], ['🏘️', 'Trang trại lớn'],
  ]},
  { id: 'gen_drink', name: 'Quầy nước', color: '#DCD0F7', loc: 'home', produces: [['drink', 1]], items: [
    ['🫗', 'Bình rót'], ['🚰', 'Vòi nước'], ['🛒', 'Xe nước'], ['🏬', 'Quầy nước'], ['⛲', 'Đài phun nước'],
  ]},
  { id: 'gen_sea', name: 'Thuyền chài', color: '#B7DEEA', loc: 'home', produces: [['sea', 1]], items: [
    ['🎣', 'Cần câu'], ['🛶', 'Thuyền nan'], ['⛵', 'Thuyền buồm'], ['🚤', 'Ca nô'], ['🚢', 'Tàu đánh cá'],
  ]},
  { id: 'gen_tool', name: 'Hộp đồ nghề', color: '#D9D4CC', loc: 'home', produces: [['tool', 1]], items: [
    ['📦', 'Hộp đồ nghề'], ['🧳', 'Vali dụng cụ'], ['🗃️', 'Tủ dụng cụ'], ['🏪', 'Cửa hàng đồ bếp'], ['🏛️', 'Bảo tàng bếp'],
  ]},

  // Toscana
  { id: 'gen_it_mill', name: 'Máy cán mì', color: '#F5DD9E', loc: 'italy', produces: [['it_pasta', 1]], items: [
    ['🪵', 'Cây cán bột'], ['⚙️', 'Máy cán mì'], ['🏭', 'Xưởng mì nhỏ'], ['🏰', 'Xưởng mì cổ'], ['👨‍🍳', 'Xưởng mì của Nonna'],
  ]},
  { id: 'gen_it_garden', name: 'Vườn cà chua Ý', color: '#FFC2B3', loc: 'italy', produces: [['it_tomato', 1]], items: [
    ['🪴', 'Chậu cà chua'], ['🧑‍🌾', 'Luống cà chua'], ['🏡', 'Vườn Toscana'], ['🌄', 'Đồi cà chua'], ['☀️', 'Thung lũng nắng'],
  ]},
  { id: 'gen_it_olive', name: 'Cây ô liu', color: '#D3E3AE', loc: 'italy', produces: [['it_olive', 1]], items: [
    ['🌱', 'Mầm ô liu'], ['🌳', 'Cây ô liu'], ['🏞️', 'Rừng ô liu'], ['🏛️', 'Ép dầu cổ'],
  ]},
  { id: 'gen_it_cafe', name: 'Máy pha cà phê', color: '#E8CFBF', loc: 'italy', produces: [['it_sweet', 1]], items: [
    ['🫖', 'Ấm moka'], ['☕', 'Máy espresso'], ['🏪', 'Quầy bar Ý'], ['🎠', 'Quán cà phê quảng trường'],
  ]},

  // Kyoto
  { id: 'gen_jp_paddy', name: 'Ruộng lúa', color: '#EDE6CF', loc: 'japan', produces: [['jp_rice', 1]], items: [
    ['🧺', 'Giỏ thóc'], ['🌾', 'Ruộng nhỏ'], ['🏘️', 'Ruộng bậc thang'], ['🏯', 'Kho lúa cổ'], ['🗾', 'Cánh đồng vàng'],
  ]},
  { id: 'gen_jp_tea', name: 'Đồi trà', color: '#C8E5B5', loc: 'japan', produces: [['jp_tea', 1]], items: [
    ['🍂', 'Khay trà'], ['🌿', 'Luống trà'], ['⛰️', 'Đồi trà'], ['🏔️', 'Núi trà sương'],
  ]},
  { id: 'gen_jp_boat', name: 'Thuyền Kyoto', color: '#BCD7EC', loc: 'japan', produces: [['jp_fish', 1]], items: [
    ['🎣', 'Cần câu tre'], ['🛶', 'Thuyền gỗ'], ['⛴️', 'Phà cá'], ['🚢', 'Tàu cá lớn'],
  ]},
  { id: 'gen_jp_sakura', name: 'Cây anh đào', color: '#FFCFE0', loc: 'japan', produces: [['jp_sakura', 1]], items: [
    ['🌱', 'Mầm anh đào'], ['🌸', 'Cây anh đào'], ['🏞️', 'Công viên hoa'], ['🗼', 'Lễ hội hanami'],
  ]},

  // Sự kiện
  { id: 'gen_event', name: 'Giỏ trăng', color: '#3D4A80', dark: true, loc: 'event', produces: [['ev_moon', 3], ['ev_lantern', 2]], items: [
    ['🎐', 'Chuông gió trăng'], ['🧺', 'Giỏ trăng'], ['🐇', 'Thỏ ngọc'],
  ]},
];
