// ============================================================
//  ĐỊA ĐIỂM, KHU NHÀ HÀNG & NHIỆM VỤ TRANG TRÍ
//
//  Mỗi địa điểm:
//   - unlocks: theo "cấp địa phương" (cấp người chơi - cấp lúc đến + 1)
//       { lv, gens: [idMáyTạo], station: true, customers: [...], dialogue }
//   - customers: [emoji, tên]
//   - zones: các khu nhà hàng. Mỗi khu có tường (wall), sàn (floor), đồ bừa bộn (clutter)
//       và tasks (nhiệm vụ). Mỗi task tốn ⭐, có thể:
//         remove: [id đồ bừa bộn cần dọn]
//         add:    [{ id, e (emoji) hoặc shape, x, y (% vị trí đáy-giữa), s (cỡ), label, c (màu) }]
//         wall / floor: đổi tường / sàn
//         styles: [{ name, e?, c?, wall?, floor? }]  → cho người chơi chọn 2–3 kiểu
//         dialogue: id hội thoại khi hoàn thành
//   - shape có sẵn: table, counter, window, rug, shelf, stove, pond, lights, awning, fence, bench, lantern
//   - wall có sẵn: sky, night, hoặc mã màu (#xxxxxx)
//   - floor có sẵn: dust, grass, wood, checker, tile, stone, terracotta, tatami, path, sand
// ============================================================

export const LOCATIONS = [
  {
    id: 'home', name: 'Làng Gió', country: 'Việt Nam', flag: '🇻🇳', restaurant: 'Quán Mây',
    desc: 'Quê nhà của An, nơi có Quán Mây của bà Năm.',
    mapPos: [72, 52], board: { cols: 7, rows: 9 },
    startGens: ['gen_garden', 'gen_mill'],
    startItems: ['veg:1', 'veg:1', 'grain:1', 'veg:2'],
    arriveDialogue: 'intro',
    customers: [['👨‍🦳', 'Bác Tư'], ['👩‍🌾', 'Thảo']],
    unlocks: [
      { lv: 1, gens: ['gen_garden', 'gen_mill'] },
      { lv: 2, gens: ['gen_dairy'], customers: [['👧', 'Bé Na']], text: 'Chuồng bò sữa' },
      { lv: 3, station: true, gens: ['gen_spice'], customers: [['🧑‍🔧', 'Khang']], text: 'Bếp củi & Kệ gia vị – giờ có thể NẤU món!' },
      { lv: 4, gens: ['gen_fruit'], customers: [['👵', 'Bà Sáu']], text: 'Vườn cây ăn trái' },
      { lv: 5, gens: ['gen_meat'], customers: [['👮', 'Chú công an xã']], text: 'Trại gà' },
      { lv: 7, gens: ['gen_drink'], customers: [['🧑‍🎓', 'Sinh viên về quê']], text: 'Quầy nước' },
      { lv: 9, gens: ['gen_sea'], customers: [['🧔', 'Ông chài Sáu Bé']], text: 'Thuyền chài' },
      { lv: 11, gens: ['gen_tool'], customers: [['👩‍🏫', 'Cô giáo Hạnh']], text: 'Hộp đồ nghề' },
    ],
    zones: [
      {
        id: 'h1', name: 'Sân trước', wall: 'sky', floor: 'dust', endDialogue: 'z_home1_end',
        clutter: [
          { id: 'leaf', e: '🍂', x: 22, y: 82, s: 3 }, { id: 'leaf2', e: '🍂', x: 78, y: 92, s: 2.5 },
          { id: 'trash', e: '🗑️', x: 85, y: 75, s: 3.2 }, { id: 'rock', e: '🪨', x: 15, y: 96, s: 4 },
          { id: 'box', e: '📦', x: 60, y: 88, s: 3.2 }, { id: 'web', e: '🕸️', x: 50, y: 30, s: 4 },
          { id: 'oldsign', e: '🪧', x: 50, y: 56, s: 4, label: '???' },
        ],
        tasks: [
          { id: 'h1_leaf', name: 'Quét lá khô', stars: 1, remove: ['leaf', 'leaf2'] },
          { id: 'h1_trash', name: 'Dọn thùng rác cũ', stars: 1, remove: ['trash', 'box'] },
          { id: 'h1_rock', name: 'Dời tảng đá', stars: 2, remove: ['rock'], req: ['h1_leaf'] },
          { id: 'h1_ground', name: 'Trồng cỏ xanh', stars: 2, floor: 'grass', req: ['h1_leaf', 'h1_trash'] },
          { id: 'h1_sign', name: 'Sửa biển hiệu', stars: 2, remove: ['oldsign', 'web'], req: ['h1_trash'],
            add: [{ id: 'sign', e: '🪧', x: 50, y: 56, s: 4.5, label: 'Quán Mây' }],
            styles: [{ name: 'Biển gỗ', e: '🪧' }, { name: 'Lồng đèn', e: '🏮' }, { name: 'Biển ngôi sao', e: '⭐' }] },
          { id: 'h1_flower', name: 'Trồng chậu hoa', stars: 2, req: ['h1_ground'],
            add: [{ id: 'fl1', e: '🌷', x: 30, y: 74, s: 3 }, { id: 'fl2', e: '🌷', x: 70, y: 74, s: 3 }],
            styles: [{ name: 'Tulip', e: '🌷' }, { name: 'Hướng dương', e: '🌻' }, { name: 'Dâm bụt', e: '🌺' }] },
          { id: 'h1_bench', name: 'Đặt ghế chờ', stars: 3, req: ['h1_ground'], add: [{ id: 'bench', shape: 'bench', x: 24, y: 90, w: 26, h: 9, c: '#B7804E' }],
            styles: [{ name: 'Gỗ nâu', c: '#B7804E' }, { name: 'Sơn trắng', c: '#F4EDE2' }, { name: 'Xanh mint', c: '#8FD6BE' }] },
          { id: 'h1_lantern', name: 'Treo đèn lồng', stars: 3, req: ['h1_sign'],
            add: [{ id: 'lan1', shape: 'lantern', x: 30, y: 30, w: 7, h: 11, c: '#FF6B5B' }, { id: 'lan2', shape: 'lantern', x: 70, y: 30, w: 7, h: 11, c: '#FF6B5B' }],
            styles: [{ name: 'Đỏ', c: '#FF6B5B' }, { name: 'Vàng', c: '#FFC64B' }, { name: 'Hồng', c: '#FF8FC2' }] },
          { id: 'h1_tree', name: 'Trồng cây xanh', stars: 3, req: ['h1_rock'], add: [{ id: 'tree', e: '🌳', x: 12, y: 64, s: 7 }],
            styles: [{ name: 'Cây bàng', e: '🌳' }, { name: 'Cây dừa', e: '🌴' }, { name: 'Cây thông', e: '🌲' }] },
          { id: 'h1_door', name: 'Sơn lại cửa chính', stars: 4, req: ['h1_sign', 'h1_flower'], add: [{ id: 'door', e: '🚪', x: 50, y: 74, s: 5 }] },
        ],
      },
      {
        id: 'h2', name: 'Phòng ăn', wall: '#B9A99A', floor: 'dust', startDialogue: 'z_home2_start', endDialogue: 'z_home2_end',
        clutter: [
          { id: 'web1', e: '🕸️', x: 12, y: 22, s: 4 }, { id: 'web2', e: '🕸️', x: 88, y: 18, s: 3.5 },
          { id: 'box1', e: '📦', x: 70, y: 86, s: 4 }, { id: 'box2', e: '📦', x: 78, y: 78, s: 3 },
          { id: 'bucket', e: '🪣', x: 28, y: 90, s: 3 }, { id: 'broom', e: '🧹', x: 90, y: 92, s: 3.5 },
        ],
        tasks: [
          { id: 'h2_web', name: 'Quét mạng nhện', stars: 1, remove: ['web1', 'web2'] },
          { id: 'h2_box', name: 'Dọn thùng đồ cũ', stars: 2, remove: ['box1', 'box2', 'bucket', 'broom'] },
          { id: 'h2_wall', name: 'Sơn tường', stars: 3, req: ['h2_web'], wall: '#FFE6C4',
            styles: [{ name: 'Kem bơ', wall: '#FFE6C4' }, { name: 'Hồng đào', wall: '#FFD3C4' }, { name: 'Xanh bạc hà', wall: '#CDEFE0' }] },
          { id: 'h2_floor', name: 'Lát sàn mới', stars: 3, req: ['h2_box'], floor: 'wood',
            styles: [{ name: 'Sàn gỗ', floor: 'wood' }, { name: 'Gạch caro', floor: 'checker' }, { name: 'Gạch bông', floor: 'tile' }] },
          { id: 'h2_window', name: 'Lắp cửa sổ', stars: 3, req: ['h2_wall'], add: [{ id: 'win', shape: 'window', x: 30, y: 46, w: 22, h: 26, c: '#FF9E9E' }],
            styles: [{ name: 'Rèm hồng', c: '#FF9E9E' }, { name: 'Rèm xanh', c: '#8EC5FF' }, { name: 'Rèm vàng', c: '#FFD36E' }] },
          { id: 'h2_paint', name: 'Treo tranh', stars: 2, req: ['h2_wall'], add: [{ id: 'paint', e: '🖼️', x: 72, y: 40, s: 4.5 }] },
          { id: 'h2_table', name: 'Đặt bàn ăn', stars: 4, req: ['h2_floor'],
            add: [{ id: 'tb1', shape: 'table', x: 30, y: 86, w: 22, h: 14, c: '#C68B59' }, { id: 'tb2', shape: 'table', x: 70, y: 86, w: 22, h: 14, c: '#C68B59' }],
            styles: [{ name: 'Gỗ sồi', c: '#C68B59' }, { name: 'Gỗ trắng', c: '#EFE4D6' }, { name: 'Gỗ đỏ', c: '#A0523D' }] },
          { id: 'h2_chair', name: 'Kê ghế', stars: 3, req: ['h2_table'],
            add: [{ id: 'ch1', e: '🪑', x: 15, y: 90, s: 3.2 }, { id: 'ch2', e: '🪑', x: 45, y: 92, s: 3.2 }, { id: 'ch3', e: '🪑', x: 55, y: 92, s: 3.2 }, { id: 'ch4', e: '🪑', x: 85, y: 90, s: 3.2 }] },
          { id: 'h2_light', name: 'Treo đèn trần', stars: 3, req: ['h2_wall'], add: [{ id: 'lamp', e: '💡', x: 50, y: 16, s: 3.5 }],
            styles: [{ name: 'Bóng đèn', e: '💡' }, { name: 'Đèn dầu', e: '🪔' }, { name: 'Lồng đèn', e: '🏮' }] },
          { id: 'h2_plant', name: 'Đặt chậu cây', stars: 2, req: ['h2_floor'], add: [{ id: 'plant', e: '🪴', x: 92, y: 76, s: 4 }] },
          { id: 'h2_counter', name: 'Sửa quầy thu ngân', stars: 4, req: ['h2_chair', 'h2_light'],
            add: [{ id: 'counter', shape: 'counter', x: 50, y: 68, w: 30, h: 10, c: '#E08E5B' }, { id: 'bell', e: '🛎️', x: 56, y: 60, s: 2.4 }] },
        ],
      },
      {
        id: 'h3', name: 'Gian bếp', wall: '#A89A8C', floor: 'dust', startDialogue: 'z_home3_start', endDialogue: 'z_home3_end',
        clutter: [
          { id: 'brick', e: '🧱', x: 20, y: 90, s: 4 }, { id: 'brick2', e: '🧱', x: 28, y: 84, s: 3 },
          { id: 'barrel', e: '🛢️', x: 82, y: 86, s: 4 }, { id: 'web', e: '🕸️', x: 86, y: 20, s: 4 },
          { id: 'oldshelf', e: '🗄️', x: 60, y: 62, s: 4 },
        ],
        tasks: [
          { id: 'h3_brick', name: 'Dọn gạch vỡ', stars: 2, remove: ['brick', 'brick2'] },
          { id: 'h3_barrel', name: 'Lăn thùng dầu cũ đi', stars: 2, remove: ['barrel', 'web'] },
          { id: 'h3_notebook', name: 'Dọn kệ mục', stars: 2, remove: ['oldshelf'], req: ['h3_brick'], dialogue: 't_notebook',
            add: [{ id: 'book', e: '📔', x: 60, y: 64, s: 2.6 }] },
          { id: 'h3_wall', name: 'Ốp gạch tường bếp', stars: 3, req: ['h3_barrel'], wall: '#E9F2EC',
            styles: [{ name: 'Trắng xanh', wall: '#E9F2EC' }, { name: 'Vàng chanh', wall: '#FFF1BF' }, { name: 'Cam đất', wall: '#F6CDAE' }] },
          { id: 'h3_floor', name: 'Lát sàn bếp', stars: 3, req: ['h3_brick', 'h3_barrel'], floor: 'terracotta',
            styles: [{ name: 'Gạch nung', floor: 'terracotta' }, { name: 'Đá xám', floor: 'stone' }, { name: 'Caro', floor: 'checker' }] },
          { id: 'h3_stove', name: 'Xây lại bếp lò', stars: 4, req: ['h3_floor'], add: [{ id: 'stove', shape: 'stove', x: 30, y: 80, w: 26, h: 20, c: '#8C6E5D' }, { id: 'pot', e: '🍲', x: 30, y: 62, s: 3 }] },
          { id: 'h3_shelf', name: 'Lắp kệ chén bát', stars: 3, req: ['h3_wall', 'h3_notebook'], add: [{ id: 'shelf', shape: 'shelf', x: 68, y: 40, w: 30, h: 16, c: '#C08A5B' }, { id: 'jar', e: '🫙', x: 60, y: 31, s: 2.2 }, { id: 'jar2', e: '🧂', x: 74, y: 31, s: 2.2 }] },
          { id: 'h3_pan', name: 'Treo nồi chảo', stars: 3, req: ['h3_wall'], add: [{ id: 'pan', e: '🍳', x: 20, y: 36, s: 3 }, { id: 'pan2', e: '🥘', x: 34, y: 34, s: 3 }] },
          { id: 'h3_sink', name: 'Lắp bồn rửa', stars: 3, req: ['h3_floor'], add: [{ id: 'sink', shape: 'counter', x: 74, y: 82, w: 28, h: 12, c: '#D6E4EA' }, { id: 'tap', e: '🚰', x: 74, y: 72, s: 2.6 }],
            styles: [{ name: 'Inox', c: '#D6E4EA' }, { name: 'Gỗ', c: '#C08A5B' }, { name: 'Đá hồng', c: '#F2C2C8' }] },
          { id: 'h3_herb', name: 'Trồng chậu rau thơm', stars: 2, req: ['h3_sink'], add: [{ id: 'herb', e: '🌿', x: 90, y: 64, s: 3 }] },
          { id: 'h3_light', name: 'Lắp đèn bếp', stars: 3, req: ['h3_stove', 'h3_shelf'], add: [{ id: 'lamp', e: '💡', x: 50, y: 14, s: 3.2 }] },
        ],
      },
      {
        id: 'h4', name: 'Vườn sau', wall: 'sky', floor: 'dust', startDialogue: 'z_home4_start', endDialogue: 'z_home4_end',
        clutter: [
          { id: 'weed', e: '🌾', x: 20, y: 80, s: 4 }, { id: 'weed2', e: '🌾', x: 70, y: 86, s: 4 }, { id: 'weed3', e: '🌾', x: 45, y: 94, s: 3.5 },
          { id: 'wood', e: '🪵', x: 85, y: 92, s: 4 }, { id: 'rock', e: '🪨', x: 10, y: 96, s: 3.5 },
        ],
        tasks: [
          { id: 'h4_weed', name: 'Nhổ cỏ dại', stars: 2, remove: ['weed', 'weed2', 'weed3'] },
          { id: 'h4_wood', name: 'Dọn củi mục', stars: 2, remove: ['wood', 'rock'] },
          { id: 'h4_floor', name: 'Lát lối đi', stars: 3, req: ['h4_weed', 'h4_wood'], floor: 'path',
            styles: [{ name: 'Sỏi & cỏ', floor: 'path' }, { name: 'Cỏ xanh', floor: 'grass' }, { name: 'Đá lát', floor: 'stone' }] },
          { id: 'h4_fence', name: 'Dựng hàng rào', stars: 3, req: ['h4_floor'], add: [{ id: 'fence', shape: 'fence', x: 50, y: 60, w: 100, h: 8, c: '#F2E3CF' }],
            styles: [{ name: 'Trắng kem', c: '#F2E3CF' }, { name: 'Tre', c: '#C9B26B' }, { name: 'Gỗ nâu', c: '#9A6A44' }] },
          { id: 'h4_veg', name: 'Làm luống rau', stars: 3, req: ['h4_weed'], add: [{ id: 'v1', e: '🥬', x: 12, y: 74, s: 2.6 }, { id: 'v2', e: '🥕', x: 20, y: 76, s: 2.6 }, { id: 'v3', e: '🌽', x: 28, y: 74, s: 2.6 }] },
          { id: 'h4_pond', name: 'Đào ao cá nhỏ', stars: 4, req: ['h4_floor'], add: [{ id: 'pond', shape: 'pond', x: 80, y: 80, w: 28, h: 12, c: '#7CC6E8' }, { id: 'koi', e: '🐟', x: 80, y: 77, s: 2 }] },
          { id: 'h4_table', name: 'Bàn ngoài trời', stars: 4, req: ['h4_floor'], add: [{ id: 'otb', shape: 'table', x: 46, y: 88, w: 24, h: 14, c: '#FFFFFF' }, { id: 'um', e: '⛱️', x: 46, y: 76, s: 6 }],
            styles: [{ name: 'Dù sọc', e: '⛱️' }, { name: 'Lồng đèn', e: '🏮' }, { name: 'Cây dù hoa', e: '💐' }] },
          { id: 'h4_flower', name: 'Giàn hoa', stars: 3, req: ['h4_fence'], add: [{ id: 'arch', e: '💐', x: 60, y: 62, s: 4 }, { id: 'arch2', e: '🌸', x: 36, y: 60, s: 3.5 }] },
          { id: 'h4_lights', name: 'Giăng dây đèn', stars: 3, req: ['h4_flower'], add: [{ id: 'lights', shape: 'lights', x: 50, y: 22, w: 96, h: 8, c: '#FFD36E' }] },
          { id: 'h4_stage', name: 'Dựng sân khấu lễ hội', stars: 5, req: ['h4_lights', 'h4_table', 'h4_pond'], dialogue: 't_stage',
            add: [{ id: 'stage', e: '🎪', x: 20, y: 58, s: 6 }, { id: 'flag', e: '🎏', x: 88, y: 40, s: 3.5 }] },
        ],
      },
    ],
  },

  // ======================================================
  {
    id: 'italy', name: 'Toscana', country: 'Ý', flag: '🇮🇹', restaurant: 'Trattoria Giulia',
    desc: 'Đồi vàng, ô liu và lò pizza củi của Nonna Giulia.',
    mapPos: [50, 30], requires: 'home', board: { cols: 7, rows: 9 },
    startGens: ['gen_it_mill', 'gen_it_garden'], startItems: ['it_pasta:1', 'it_tomato:1'],
    arriveDialogue: 'arrive_italy',
    customers: [['👩‍🦳', 'Nonna Giulia'], ['👨‍🍳', 'Marco']],
    unlocks: [
      { lv: 1, gens: ['gen_it_mill', 'gen_it_garden'] },
      { lv: 2, gens: ['gen_it_olive'], customers: [['🧑‍🎨', 'Họa sĩ Luca']], text: 'Cây ô liu' },
      { lv: 3, station: true, customers: [['🚴', 'Anh đưa thư']], text: 'Bếp nấu Ý' },
      { lv: 4, gens: ['gen_it_cafe'], customers: [['👩‍💼', 'Cô du khách']], text: 'Máy pha cà phê' },
    ],
    zones: [
      {
        id: 'i1', name: 'Sân hiên quảng trường', wall: 'sky', floor: 'dust', endDialogue: 'z_italy1_end',
        clutter: [
          { id: 'crate', e: '📦', x: 20, y: 86, s: 4 }, { id: 'leaf', e: '🍂', x: 60, y: 92, s: 3 },
          { id: 'poster', e: '📰', x: 75, y: 48, s: 3.5 }, { id: 'trash', e: '🗑️', x: 88, y: 80, s: 3.2 },
        ],
        tasks: [
          { id: 'i1_clean', name: 'Dọn thùng gỗ', stars: 2, remove: ['crate', 'leaf'] },
          { id: 'i1_poster', name: 'Gỡ tờ rơi MegaMâm', stars: 2, remove: ['poster', 'trash'] },
          { id: 'i1_floor', name: 'Lát đá quảng trường', stars: 3, req: ['i1_clean'], floor: 'stone',
            styles: [{ name: 'Đá cổ', floor: 'stone' }, { name: 'Gạch nung', floor: 'terracotta' }, { name: 'Caro', floor: 'checker' }] },
          { id: 'i1_awning', name: 'Căng mái hiên', stars: 3, req: ['i1_poster'], add: [{ id: 'awn', shape: 'awning', x: 50, y: 36, w: 80, h: 12, c: '#E85D5D' }],
            styles: [{ name: 'Đỏ trắng', c: '#E85D5D' }, { name: 'Xanh trắng', c: '#4F9FE0' }, { name: 'Xanh lá', c: '#5DBB73' }] },
          { id: 'i1_table', name: 'Bàn ăn ngoài trời', stars: 4, req: ['i1_floor'],
            add: [{ id: 't1', shape: 'table', x: 28, y: 88, w: 22, h: 13, c: '#FFFFFF' }, { id: 't2', shape: 'table', x: 72, y: 88, w: 22, h: 13, c: '#FFFFFF' }],
            styles: [{ name: 'Khăn trắng', c: '#FFFFFF' }, { name: 'Khăn caro đỏ', c: '#F5A3A3' }, { name: 'Khăn vàng', c: '#FFE08A' }] },
          { id: 'i1_plant', name: 'Chậu ô liu', stars: 2, req: ['i1_floor'], add: [{ id: 'olive', e: '🪴', x: 8, y: 72, s: 4.5 }, { id: 'olive2', e: '🪴', x: 92, y: 72, s: 4.5 }] },
          { id: 'i1_sign', name: 'Biển hiệu Trattoria', stars: 3, req: ['i1_awning'], add: [{ id: 'sign', e: '🪧', x: 50, y: 56, s: 4, label: 'Trattoria' }] },
          { id: 'i1_fountain', name: 'Sửa đài phun nước', stars: 4, req: ['i1_table', 'i1_sign'], add: [{ id: 'fount', e: '⛲', x: 50, y: 74, s: 5 }] },
        ],
      },
      {
        id: 'i2', name: 'Lò pizza củi', wall: '#C9A98C', floor: 'dust', endDialogue: 'z_italy2_end',
        clutter: [
          { id: 'ash', e: '🌫️', x: 50, y: 70, s: 5 }, { id: 'web', e: '🕸️', x: 15, y: 22, s: 4 }, { id: 'box', e: '📦', x: 80, y: 88, s: 4 },
        ],
        tasks: [
          { id: 'i2_ash', name: 'Cào tro lò cũ', stars: 2, remove: ['ash'] },
          { id: 'i2_web', name: 'Dọn mạng nhện', stars: 2, remove: ['web', 'box'] },
          { id: 'i2_wall', name: 'Quét vôi tường', stars: 3, req: ['i2_web'], wall: '#F7E3C6',
            styles: [{ name: 'Vàng Toscana', wall: '#F7E3C6' }, { name: 'Cam đất', wall: '#F2C29E' }, { name: 'Trắng sữa', wall: '#FBF4EA' }] },
          { id: 'i2_floor', name: 'Lát gạch nung', stars: 3, req: ['i2_ash'], floor: 'terracotta' },
          { id: 'i2_oven', name: 'Xây lò pizza', stars: 5, req: ['i2_floor', 'i2_wall'], add: [{ id: 'oven', shape: 'stove', x: 50, y: 74, w: 34, h: 26, c: '#B5694A' }, { id: 'fire', e: '🔥', x: 50, y: 66, s: 3 }] },
          { id: 'i2_shelf', name: 'Kệ hũ cà chua', stars: 3, req: ['i2_wall'], add: [{ id: 'shelf', shape: 'shelf', x: 18, y: 42, w: 26, h: 14, c: '#9C6B45' }, { id: 'can', e: '🥫', x: 12, y: 33, s: 2.2 }, { id: 'can2', e: '🫙', x: 24, y: 33, s: 2.2 }] },
          { id: 'i2_herb', name: 'Treo bó húng quế', stars: 2, req: ['i2_wall'], add: [{ id: 'basil', e: '🌿', x: 82, y: 32, s: 3 }, { id: 'garlic', e: '🧄', x: 90, y: 34, s: 2.4 }] },
          { id: 'i2_counter', name: 'Bàn nhào bột', stars: 4, req: ['i2_oven'], add: [{ id: 'cnt', shape: 'counter', x: 80, y: 88, w: 30, h: 12, c: '#E7CFAE' }, { id: 'dough', e: '🫓', x: 80, y: 79, s: 2.6 }],
            styles: [{ name: 'Gỗ sáng', c: '#E7CFAE' }, { name: 'Đá cẩm thạch', c: '#F1F1EE' }] },
          { id: 'i2_pizza', name: 'Mẻ pizza đầu tiên', stars: 4, req: ['i2_counter', 'i2_shelf', 'i2_herb'], add: [{ id: 'pz', e: '🍕', x: 20, y: 86, s: 3.5 }] },
        ],
      },
    ],
  },

  // ======================================================
  {
    id: 'japan', name: 'Kyoto', country: 'Nhật Bản', flag: '🇯🇵', restaurant: 'Quán trà Hiroshi',
    desc: 'Quán trà gỗ cổ dưới tán hoa anh đào.',
    mapPos: [88, 34], requires: 'italy', board: { cols: 7, rows: 9 },
    startGens: ['gen_jp_paddy', 'gen_jp_boat'], startItems: ['jp_rice:1', 'jp_fish:1'],
    arriveDialogue: 'arrive_japan',
    customers: [['👴', 'Ông Hiroshi'], ['👩', 'Yumi']],
    unlocks: [
      { lv: 1, gens: ['gen_jp_paddy', 'gen_jp_boat'] },
      { lv: 2, gens: ['gen_jp_tea'], customers: [['🧑‍🎤', 'Ca sĩ đường phố']], text: 'Đồi trà' },
      { lv: 3, station: true, customers: [['👘', 'Cô Sakura']], text: 'Bếp nấu Nhật' },
      { lv: 4, gens: ['gen_jp_sakura'], customers: [['🧒', 'Bé Kenta']], text: 'Cây anh đào' },
    ],
    zones: [
      {
        id: 'j1', name: 'Phòng trà', wall: '#B8A58C', floor: 'dust', endDialogue: 'z_japan1_end',
        clutter: [
          { id: 'dust', e: '🌫️', x: 50, y: 80, s: 5 }, { id: 'box', e: '📦', x: 18, y: 88, s: 4 }, { id: 'web', e: '🕸️', x: 86, y: 18, s: 4 },
        ],
        tasks: [
          { id: 'j1_dust', name: 'Lau bụi', stars: 2, remove: ['dust'] },
          { id: 'j1_box', name: 'Dọn thùng cũ', stars: 2, remove: ['box', 'web'] },
          { id: 'j1_floor', name: 'Trải chiếu tatami', stars: 3, req: ['j1_dust'], floor: 'tatami' },
          { id: 'j1_wall', name: 'Dán giấy cửa shoji', stars: 3, req: ['j1_box'], wall: '#F6EEDC',
            styles: [{ name: 'Giấy kem', wall: '#F6EEDC' }, { name: 'Hồng anh đào', wall: '#FBE1E6' }, { name: 'Xanh trà', wall: '#E2EDD3' }] },
          { id: 'j1_table', name: 'Bàn trà thấp', stars: 4, req: ['j1_floor'], add: [{ id: 'tb', shape: 'table', x: 50, y: 90, w: 30, h: 10, c: '#7A4E32' }, { id: 'tea', e: '🍵', x: 50, y: 80, s: 2.4 }] },
          { id: 'j1_lantern', name: 'Đèn giấy', stars: 3, req: ['j1_wall'], add: [{ id: 'lan', shape: 'lantern', x: 22, y: 30, w: 8, h: 13, c: '#FFF3D6' }, { id: 'lan2', shape: 'lantern', x: 78, y: 30, w: 8, h: 13, c: '#FFF3D6' }],
            styles: [{ name: 'Giấy trắng', c: '#FFF3D6' }, { name: 'Đỏ son', c: '#E05A4E' }] },
          { id: 'j1_scroll', name: 'Treo tranh thư pháp', stars: 2, req: ['j1_wall'], add: [{ id: 'scroll', e: '🎴', x: 50, y: 42, s: 4 }] },
          { id: 'j1_bonsai', name: 'Chậu bonsai', stars: 3, req: ['j1_table'], add: [{ id: 'bonsai', e: '🪴', x: 88, y: 80, s: 4 }],
            styles: [{ name: 'Bonsai', e: '🪴' }, { name: 'Hoa ikebana', e: '💐' }, { name: 'Tre', e: '🎍' }] },
        ],
      },
      {
        id: 'j2', name: 'Vườn thiền & quầy sushi', wall: 'sky', floor: 'dust', endDialogue: 'z_japan2_end',
        clutter: [
          { id: 'leaf', e: '🍂', x: 30, y: 86, s: 3.5 }, { id: 'leaf2', e: '🍂', x: 74, y: 92, s: 3 }, { id: 'rock', e: '🪨', x: 85, y: 82, s: 4 },
        ],
        tasks: [
          { id: 'j2_leaf', name: 'Quét lá', stars: 2, remove: ['leaf', 'leaf2'] },
          { id: 'j2_sand', name: 'Cào sỏi vườn thiền', stars: 3, req: ['j2_leaf'], floor: 'sand' },
          { id: 'j2_rock', name: 'Xếp đá thiền', stars: 2, req: ['j2_sand'], remove: ['rock'], add: [{ id: 'zr', e: '🪨', x: 80, y: 86, s: 3 }, { id: 'zr2', e: '🪨', x: 88, y: 90, s: 2 }] },
          { id: 'j2_tree', name: 'Trồng anh đào', stars: 4, req: ['j2_leaf'], add: [{ id: 'sakura', e: '🌸', x: 15, y: 60, s: 7 }] },
          { id: 'j2_gate', name: 'Dựng cổng torii nhỏ', stars: 4, req: ['j2_sand'], add: [{ id: 'gate', e: '⛩️', x: 50, y: 62, s: 6 }] },
          { id: 'j2_pond', name: 'Ao cá koi', stars: 4, req: ['j2_rock'], add: [{ id: 'pond', shape: 'pond', x: 66, y: 94, w: 30, h: 10, c: '#7CC6E8' }, { id: 'koi', e: '🐠', x: 66, y: 92, s: 2 }] },
          { id: 'j2_counter', name: 'Quầy sushi', stars: 4, req: ['j2_gate'], add: [{ id: 'cnt', shape: 'counter', x: 30, y: 90, w: 34, h: 11, c: '#D9B98F' }, { id: 'sushi', e: '🍣', x: 30, y: 81, s: 2.6 }],
            styles: [{ name: 'Gỗ bách', c: '#D9B98F' }, { name: 'Sơn mài đen', c: '#3A2E2A' }] },
          { id: 'j2_noren', name: 'Treo rèm noren', stars: 3, req: ['j2_counter', 'j2_tree', 'j2_pond'], add: [{ id: 'noren', e: '🎏', x: 84, y: 40, s: 3.5 }] },
        ],
      },
    ],
  },

  // ======================================================
  //  CÁC ĐỊA ĐIỂM SẮP RA MẮT — đã có khung dữ liệu, chỉ cần thêm zones/unlocks/chuỗi ghép.
  //  Đổi comingSoon: false khi đã có nội dung.
  // ======================================================
  { id: 'france', name: 'Paris', country: 'Pháp', flag: '🇫🇷', restaurant: 'Bistro bên sông', desc: 'Bánh sừng bò, phô mai và tiệm bánh góc phố.',
    mapPos: [40, 24], requires: 'japan', comingSoon: true, board: { cols: 7, rows: 9 }, startGens: [], startItems: [], customers: [], unlocks: [], zones: [] },
  { id: 'mexico', name: 'Oaxaca', country: 'Mexico', flag: '🇲🇽', restaurant: 'Cantina sắc màu', desc: 'Bánh taco, ớt và sô-cô-la nóng.',
    mapPos: [18, 50], requires: 'france', comingSoon: true, board: { cols: 7, rows: 9 }, startGens: [], startItems: [], customers: [], unlocks: [], zones: [] },
  { id: 'usa', name: 'New Orleans', country: 'Mỹ', flag: '🇺🇸', restaurant: 'Quán jazz Bayou', desc: 'Gumbo, bánh beignet và nhạc jazz.',
    mapPos: [14, 32], requires: 'mexico', comingSoon: true, board: { cols: 7, rows: 9 }, startGens: [], startItems: [], customers: [], unlocks: [], zones: [] },
];
