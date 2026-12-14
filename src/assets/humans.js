// Realistic-proportion human characters (Quaternius Universal Base Characters,
// Modular Outfits - Fantasy and Universal Animation Library 1+2, all CC0).
const H = '/assets/humans/';
export const HUMAN_PARTS = {
  head_m: H + 'head_m.glb', head_f: H + 'head_f.glb',
  outfit_male_ranger: H + 'outfit_male_ranger.glb', outfit_female_ranger: H + 'outfit_female_ranger.glb',
  outfit_male_peasant: H + 'outfit_male_peasant.glb', outfit_female_peasant: H + 'outfit_female_peasant.glb',
  hair_simpleparted: H + 'hair_simpleparted.glb', hair_long: H + 'hair_long.glb', hair_buns: H + 'hair_buns.glb',
  hair_buzzed: H + 'hair_buzzed.glb', hair_buzzedfemale: H + 'hair_buzzedfemale.glb', hair_beard: H + 'hair_beard.glb',
  hair_eyebrows_regular: H + 'hair_eyebrows_regular.glb', hair_eyebrows_female: H + 'hair_eyebrows_female.glb',
};
export const HUMAN_ANIMS = [H + 'anims1.glb', H + 'anims2.glb'];
export const HUMAN_TEX = {
  skin_m: H + 'skin_m.webp', skin_f: H + 'skin_f.webp', skin_m_dark: H + 'skin_m_dark.webp', skin_f_dark: H + 'skin_f_dark.webp',
  ranger_alt: H + 'ranger_alt.webp', peasant_alt: H + 'peasant_alt.webp',
};
export const HAIRSTYLES = {
  m: ['simpleparted', 'buzzed', 'long'],
  f: ['long', 'buns', 'buzzedfemale', 'simpleparted'],
};
export const HAIR_NAMES = { simpleparted: 'Taralgan', buzzed: 'Kalta', long: 'Uzun', buns: 'Tugunchali', buzzedfemale: 'Kalta (ayol)' };
export const HAIR_COLORS = ['#2a1d14', '#5a3a22', '#8a5a2b', '#c9a26a', '#b5541c', '#1a1a1e', '#d8d2c4'];
// legacy body ids (saved games, NPC data) -> realistic presets
export const BODY_PRESETS = {
  knight:       { gender: 'm', outfit: 'ranger', alt: false, hair: 'simpleparted', beard: false, hood: false },
  barbarian:    { gender: 'm', outfit: 'ranger', alt: true, hair: 'buzzed', beard: true, hood: false },
  mage:         { gender: 'm', outfit: 'ranger', alt: false, hair: 'long', beard: true, hood: true, tint: '#a89ad0' },
  rogue:        { gender: 'f', outfit: 'ranger', alt: false, hair: 'long', hood: false },
  rogue_hooded: { gender: 'f', outfit: 'ranger', alt: true, hair: 'buns', hood: true },
  peasant_m:    { gender: 'm', outfit: 'peasant', alt: false, hair: 'simpleparted', beard: false },
  peasant_f:    { gender: 'f', outfit: 'peasant', alt: false, hair: 'buns' },
};
export const BODY_NAMES = { knight: 'Jangchi', barbarian: 'Soqolli jangchi', mage: 'Sehrgar', rogue: 'Sayyoh (ayol)', rogue_hooded: 'Kapyushonli (ayol)', peasant_m: 'Oddiy kiyim (erkak)', peasant_f: 'Oddiy kiyim (ayol)' };
