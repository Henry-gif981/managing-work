// ============================================================
//  CÔNG THỨC NẤU ĂN
//  Kéo đủ nguyên liệu vào Bếp nấu (cấp >= station) rồi bấm "Nấu" (vài giây animation).
//  needs: danh sách id vật phẩm, mỗi loại 1 cái.
//  Món nấu xong là vật phẩm "dish_<id>:1", dùng để giao đơn hoặc cho thú cưng ăn.
// ============================================================

export const RECIPES = [
  // Làng Gió
  { id: 'banhmi', e: '🥪', name: 'Bánh mì kẹp', loc: 'home', station: 1, needs: ['grain:4', 'meat:2', 'veg:3'] },
  { id: 'che', e: '🍧', name: 'Chè trái cây', loc: 'home', station: 1, needs: ['fruit:3', 'dairy:2'] },
  { id: 'trungchien', e: '🍳', name: 'Trứng chiên hành', loc: 'home', station: 1, needs: ['meat:2', 'spice:3'] },
  { id: 'pho', e: '🍜', name: 'Phở bò', loc: 'home', station: 2, needs: ['meat:4', 'spice:4', 'veg:3'] },
  { id: 'goicuon', e: '🌯', name: 'Gỏi cuốn', loc: 'home', station: 1, needs: ['sea:2', 'veg:3', 'grain:2'] },
  { id: 'comtam', e: '🍛', name: 'Cơm tấm sườn', loc: 'home', station: 2, needs: ['meat:5', 'grain:3', 'spice:2'] },
  { id: 'banhxeo', e: '🥞', name: 'Bánh xèo', loc: 'home', station: 2, needs: ['grain:3', 'sea:3', 'veg:2'] },
  { id: 'cakho', e: '🐟', name: 'Cá kho tộ', loc: 'home', station: 2, needs: ['sea:3', 'spice:5'] },
  { id: 'banhflan', e: '🍮', name: 'Bánh flan caramen', loc: 'home', station: 3, needs: ['dairy:4', 'meat:1', 'spice:7'] },
  { id: 'canhchua', e: '🥣', name: 'Canh chua của bà', loc: 'home', station: 3, needs: ['veg:6', 'sea:4', 'fruit:4'] },

  // Toscana
  { id: 'margherita', e: '🍕', name: 'Pizza Margherita', loc: 'italy', station: 1, needs: ['it_tomato:3', 'it_olive:2', 'it_pasta:2'] },
  { id: 'carbonara', e: '🍝', name: 'Mì carbonara', loc: 'italy', station: 1, needs: ['it_pasta:4', 'it_olive:3'] },
  { id: 'minestrone', e: '🥣', name: 'Súp minestrone', loc: 'italy', station: 2, needs: ['it_tomato:4', 'it_pasta:3', 'it_olive:2'] },
  { id: 'affogato', e: '🍨', name: 'Kem affogato', loc: 'italy', station: 1, needs: ['it_sweet:2', 'it_sweet:4'] },
  { id: 'risotto', e: '🍚', name: 'Cơm risotto nấm', loc: 'italy', station: 2, needs: ['it_pasta:2', 'it_olive:4', 'it_sweet:3'] },

  // Kyoto
  { id: 'onigiri', e: '🍙', name: 'Cơm nắm cá hồi', loc: 'japan', station: 1, needs: ['jp_rice:3', 'jp_fish:2'] },
  { id: 'misosoup', e: '🥣', name: 'Súp miso', loc: 'japan', station: 1, needs: ['jp_fish:3', 'jp_tea:2'] },
  { id: 'katsu', e: '🍛', name: 'Cà ri katsu', loc: 'japan', station: 2, needs: ['jp_rice:4', 'jp_fish:4', 'jp_sakura:2'] },
  { id: 'sakuramochi', e: '🍡', name: 'Mochi anh đào', loc: 'japan', station: 1, needs: ['jp_sakura:3', 'jp_rice:2'] },
  { id: 'matchaparfait', e: '🍨', name: 'Parfait matcha', loc: 'japan', station: 2, needs: ['jp_tea:4', 'jp_sakura:4'] },
];
