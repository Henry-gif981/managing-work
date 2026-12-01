// ============================================================
//  SỰ KIỆN — bảng ghép riêng + thanh mốc phần thưởng.
//  Điểm: mỗi lần ghép trên bảng sự kiện được điểm = cấp của món mới tạo ra.
//  Phần thưởng: { coins, stars, gift: [idVậtPhẩm...], hat: idMũ }
//  Năng lượng vô hạn → chắc chắn nhận được tất cả.
// ============================================================

export const EVENTS = [
  {
    id: 'moon', name: 'Lễ hội Trăng Rằm', icon: '🏮', intro: 'eventIntro', unlockLevel: 4,
    desc: 'Ghép ánh trăng & lồng đèn để thắp sáng đêm hội Trung thu!',
    board: { cols: 7, rows: 9 },
    startItems: ['gen_event:1', 'gen_event:1', 'ev_moon:1', 'ev_lantern:1'],
    milestones: [
      { pts: 10, reward: { coins: 30 } },
      { pts: 25, reward: { gift: ['chest:1'] } },
      { pts: 45, reward: { stars: 3 } },
      { pts: 70, reward: { coins: 80, gift: ['gen_event:1'] } },
      { pts: 100, reward: { hat: 'lantern' } },
      { pts: 140, reward: { gift: ['chest:2'] } },
      { pts: 190, reward: { stars: 6, coins: 120 } },
      { pts: 250, reward: { gift: ['mystery:1', 'mystery:1'] } },
      { pts: 320, reward: { coins: 200, gift: ['chest:2'] } },
      { pts: 400, reward: { stars: 10, gift: ['chest:3'], hat: 'moon' } },
    ],
  },
];

// ============================================================
//  THÚ CƯNG
// ============================================================
export const PET = {
  name: 'Bánh Bao',
  species: 'Chó mây',
  favorite: ['meat', 'dairy', 'jp_fish', 'it_pasta'], // chuỗi khoái khẩu (x2 thân thiết)
  // thân thiết cần để lên cấp tiếp theo
  levelNeed: (lv) => 20 + lv * 15,
  // phần thưởng khi lên cấp thân thiết
  levelReward: (lv) => ({ coins: 15 + lv * 10, gift: lv % 2 === 0 ? ['chest:1'] : [], hat: { 2: 'bow', 4: 'chef', 6: 'flower', 8: 'crown' }[lv] }),
  hats: {
    none:    { name: 'Không đội', e: '' },
    bow:     { name: 'Nơ hồng', e: '🎀' },
    chef:    { name: 'Mũ đầu bếp', e: '👨‍🍳' },
    flower:  { name: 'Vòng hoa', e: '🌼' },
    crown:   { name: 'Vương miện', e: '👑' },
    lantern: { name: 'Lồng đèn Trung thu', e: '🏮' },
    moon:    { name: 'Thỏ ngọc', e: '🐇' },
  },
  lines: {
    pet: ['Gâu~ 💕', 'Hì hì, nhột quá!', '(lim dim mắt)', 'Thêm nữa đi chị!', '(lăn ra cho gãi bụng)'],
    tap: ['Gâu!', 'Chơi với em đi!', '(nhảy tưng tưng)', 'Gâu gâu?'],
    eat: ['Ngon quá trời!', 'Măm măm~', '(liếm mép)', 'Cho em thêm nha?'],
    fav: ['MÓN KHOÁI KHẨU!!!', 'Ôi ngon tuyệt cú mèo… à cú chó!', '(vẫy đuôi như chong chóng)'],
  },
};
