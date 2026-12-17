export interface IraqMapLabel {
  id: string;
  ku: string;
  en: string;
  ar: string;
  lat: number;
  lng: number;
  /** 1 = major cities (zoom >= 6), 2 = secondary cities (zoom >= 8), 3 = towns/districts (zoom >= 10) */
  tier: 1 | 2 | 3;
  minZoom: number;
}

export const IRAQ_MAP_LABELS: IraqMapLabel[] = [
  // Tier 1: Major Cities (visible from zoom 6+)
  { id: 'erbil', ku: 'هەولێر', en: 'Erbil', ar: 'أربيل', lat: 36.1911, lng: 44.0092, tier: 1, minZoom: 6 },
  { id: 'sulaymaniyah', ku: 'سلێمانی', en: 'Sulaymaniyah', ar: 'السليمانية', lat: 35.5613, lng: 45.4304, tier: 1, minZoom: 6 },
  { id: 'duhok', ku: 'دهۆک', en: 'Duhok', ar: 'دهوك', lat: 36.8669, lng: 42.9885, tier: 1, minZoom: 6 },
  { id: 'kirkuk', ku: 'کەرکوک', en: 'Kirkuk', ar: 'كركوك', lat: 35.4681, lng: 44.3922, tier: 1, minZoom: 6 },
  { id: 'mosul', ku: 'مووسڵ', en: 'Mosul', ar: 'الموصل', lat: 36.3489, lng: 43.1577, tier: 1, minZoom: 6 },
  { id: 'baghdad', ku: 'بەغدا', en: 'Baghdad', ar: 'بغداد', lat: 33.3152, lng: 44.3661, tier: 1, minZoom: 6 },
  { id: 'basra', ku: 'بەسڕە', en: 'Basra', ar: 'البصرة', lat: 30.5085, lng: 47.7804, tier: 1, minZoom: 6 },
  { id: 'karbala', ku: 'کەربەلا', en: 'Karbala', ar: 'كربلاء', lat: 32.616, lng: 44.0249, tier: 1, minZoom: 6 },
  { id: 'najaf', ku: 'نەجەف', en: 'Najaf', ar: 'النجف', lat: 32.0, lng: 44.336, tier: 1, minZoom: 6 },

  // Tier 2: Secondary Cities & Large Towns (visible from zoom 8+)
  { id: 'halabja', ku: 'هەڵەبجە', en: 'Halabja', ar: 'حلبجة', lat: 35.1778, lng: 45.9861, tier: 2, minZoom: 8 },
  { id: 'zakho', ku: 'زاخۆ', en: 'Zakho', ar: 'زاخو', lat: 37.1487, lng: 42.6859, tier: 2, minZoom: 8 },
  { id: 'soran', ku: 'سۆران', en: 'Soran', ar: 'سوران', lat: 36.6536, lng: 44.5441, tier: 2, minZoom: 8 },
  { id: 'ranya', ku: 'ڕانیە', en: 'Ranya', ar: 'رانية', lat: 36.2551, lng: 44.8824, tier: 2, minZoom: 8 },
  { id: 'kalar', ku: 'کەلار', en: 'Kalar', ar: 'كلار', lat: 34.629, lng: 45.322, tier: 2, minZoom: 8 },
  { id: 'chamchamal', ku: 'چەمچەماڵ', en: 'Chamchamal', ar: 'جمجمال', lat: 35.5356, lng: 44.8342, tier: 2, minZoom: 8 },
  { id: 'akre', ku: 'ئاکرێ', en: 'Akre', ar: 'عقرة', lat: 36.7414, lng: 43.8933, tier: 2, minZoom: 8 },
  { id: 'koya', ku: 'کۆیە', en: 'Koya', ar: 'كويسنجق', lat: 36.0829, lng: 44.6287, tier: 2, minZoom: 8 },
  { id: 'shaqlawa', ku: 'شەقڵاوە', en: 'Shaqlawa', ar: 'شقلاوة', lat: 36.4044, lng: 44.3256, tier: 2, minZoom: 8 },
  { id: 'dukan', ku: 'دوکان', en: 'Dukan', ar: 'دوكان', lat: 35.9542, lng: 44.9522, tier: 2, minZoom: 8 },
  { id: 'darbandikhan', ku: 'دەربەندیخان', en: 'Darbandikhan', ar: 'دربندخان', lat: 35.1117, lng: 45.6897, tier: 2, minZoom: 8 },
  { id: 'penjwen', ku: 'پێنجوێن', en: 'Penjwen', ar: 'بنجوين', lat: 35.6214, lng: 45.9486, tier: 2, minZoom: 8 },
  { id: 'qaladiza', ku: 'قەڵادزێ', en: 'Qaladiza', ar: 'قلعة دزة', lat: 36.1833, lng: 45.1167, tier: 2, minZoom: 8 },
  { id: 'tikrit', ku: 'تکریت', en: 'Tikrit', ar: 'تكريت', lat: 34.6158, lng: 43.6786, tier: 2, minZoom: 7 },
  { id: 'ramadi', ku: 'ڕومادی', en: 'Ramadi', ar: 'الرمادي', lat: 33.4258, lng: 43.2992, tier: 2, minZoom: 7 },
  { id: 'nasiriyah', ku: 'ناسریە', en: 'Nasiriyah', ar: 'الناصرية', lat: 31.058, lng: 46.2573, tier: 2, minZoom: 7 },
  { id: 'amarah', ku: 'عەمارە', en: 'Amarah', ar: 'العمارة', lat: 31.8356, lng: 47.1448, tier: 2, minZoom: 7 },
  { id: 'baqubah', ku: 'بەعقوبە', en: 'Baqubah', ar: 'بعقوبة', lat: 33.745, lng: 44.6439, tier: 2, minZoom: 8 },
  { id: 'kut', ku: 'کوت', en: 'Kut', ar: 'الكوت', lat: 32.5128, lng: 45.8182, tier: 2, minZoom: 7 },
  { id: 'samawah', ku: 'سەماوە', en: 'Samawah', ar: 'السماوة', lat: 31.332, lng: 45.2944, tier: 2, minZoom: 7 },
  { id: 'hillah', ku: 'حللە', en: 'Hillah', ar: 'الحلة', lat: 32.4637, lng: 44.4196, tier: 2, minZoom: 8 },

  // Tier 3: Districts & Local Towns (visible from zoom 10+)
  { id: 'mawat', ku: 'ماوەت', en: 'Mawat', ar: 'ماوت', lat: 35.8994, lng: 45.4142, tier: 3, minZoom: 10 },
  { id: 'chwarqurna', ku: 'چوارقوڕنە', en: 'Chwarqurna', ar: 'جوارقرنة', lat: 36.2244, lng: 44.8125, tier: 3, minZoom: 10 },
  { id: 'chwarta', ku: 'چوارتا', en: 'Chwarta', ar: 'جوارتا', lat: 35.7244, lng: 45.5731, tier: 3, minZoom: 10 },
  { id: 'kunamasi', ku: 'کونە ماسی', en: 'Kuna Masi', ar: 'كونة ماسي', lat: 35.775, lng: 45.398, tier: 3, minZoom: 10 },
  { id: 'sayidsadiq', ku: 'سەید سادق', en: 'Sayid Sadiq', ar: 'سيد صادق', lat: 35.3511, lng: 45.8644, tier: 3, minZoom: 10 },
  { id: 'kifri', ku: 'کفری', en: 'Kifri', ar: 'كفري', lat: 34.6928, lng: 44.9606, tier: 3, minZoom: 10 },
  { id: 'tuzkhurmatu', ku: 'خورماتوو', en: 'Tuz Khurmatu', ar: 'طوز خورماتو', lat: 34.8881, lng: 44.6325, tier: 3, minZoom: 10 },
  { id: 'makhmur', ku: 'مەخموور', en: 'Makhmur', ar: 'مخمور', lat: 35.7747, lng: 43.5797, tier: 3, minZoom: 10 },
  { id: 'baharka', ku: 'بەحرکە', en: 'Baharka', ar: 'بحركة', lat: 36.3197, lng: 44.0339, tier: 3, minZoom: 10 },
  { id: 'pirmam', ku: 'پیرمام', en: 'Pirmam', ar: 'صلاح الدين', lat: 36.3822, lng: 44.205, tier: 3, minZoom: 10 },
  { id: 'shekhan', ku: 'شێخان', en: 'Shekhan', ar: 'الشيخان', lat: 36.6975, lng: 43.3506, tier: 3, minZoom: 10 },
  { id: 'amedi', ku: 'ئامێدی', en: 'Amedi', ar: 'العمادية', lat: 37.0922, lng: 43.4875, tier: 3, minZoom: 10 },
  { id: 'bardarash', ku: 'بەردەڕەش', en: 'Bardarash', ar: 'بردرش', lat: 36.5044, lng: 43.5831, tier: 3, minZoom: 10 },
  { id: 'semel', ku: 'سمێل', en: 'Semel', ar: 'سميل', lat: 36.8578, lng: 42.8511, tier: 3, minZoom: 10 },
  { id: 'taqtaq', ku: 'تەق تەق', en: 'Taqtaq', ar: 'طق طق', lat: 35.8878, lng: 44.5858, tier: 3, minZoom: 10 },
  { id: 'hajiomaran', ku: 'حاجی ئۆمەران', en: 'Haji Omran', ar: 'حاج عمران', lat: 36.6744, lng: 45.0392, tier: 3, minZoom: 10 },
  { id: 'bazyan', ku: 'بازیان', en: 'Bazyan', ar: 'بازيان', lat: 35.5881, lng: 45.1489, tier: 3, minZoom: 10 },
  { id: 'tasluja', ku: 'تاسڵوجە', en: 'Tasluja', ar: 'طاسلوجة', lat: 35.575, lng: 45.285, tier: 3, minZoom: 11 },
  { id: 'arbat', ku: 'عەربەت', en: 'Arbat', ar: 'عربت', lat: 35.4244, lng: 45.5883, tier: 3, minZoom: 10 },
  { id: 'sinjar', ku: 'شنگال', en: 'Sinjar', ar: 'سنجار', lat: 36.3208, lng: 41.8764, tier: 3, minZoom: 9 },
  { id: 'talafar', ku: 'تەلەعفەر', en: 'Tal Afar', ar: 'تلعفر', lat: 36.3742, lng: 42.4483, tier: 3, minZoom: 9 },
  { id: 'fallujah', ku: 'فەلوجە', en: 'Fallujah', ar: 'الفلوجة', lat: 33.35, lng: 43.7833, tier: 3, minZoom: 9 },
  { id: 'mergasor', ku: 'مێرگەسۆر', en: 'Mergasor', ar: 'ميركسور', lat: 36.8358, lng: 44.3039, tier: 3, minZoom: 10 },
  { id: 'choman', ku: 'چۆمان', en: 'Choman', ar: 'جومان', lat: 36.6386, lng: 44.8889, tier: 3, minZoom: 10 },
  { id: 'khabat', ku: 'خەبات', en: 'Khabat', ar: 'خبات', lat: 36.2719, lng: 43.6714, tier: 3, minZoom: 10 },
];
