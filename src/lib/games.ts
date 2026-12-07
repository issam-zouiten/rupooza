export type GameSlug =
  | 'schulte-table'
  | 'stroop-trap'
  | 'memory-rotation'
  | 'color-shade-eye'
  | 'pause-bullseye'
  | 'emoji-blitz'
  | 'speed-math'
  | 'logic-riddles'
  | 'pattern-sequence';

export interface GameConfig {
  slug: GameSlug;
  title: string;
  subtitle: string;
  category: string;
  badge: string;
  poolBadge: string;
  coverImage: string;
  accentHex: string;
  accentSoft: string;
  borderClass: string;
  topBarGradient: string;
  buttonGradient: string;
  rules: string[];
  getRankLabel: (score: number) => {
    label: string;
    tier: 'legend' | 'pro' | 'challenger';
    color: string;
  };
}

export const ARAB_FLAGS = [
  { flag: '🇲🇦', code: 'MA', name: 'المغرب' },
  { flag: '🇸🇦', code: 'SA', name: 'السعودية' },
  { flag: '🇪🇬', code: 'EG', name: 'مصر' },
  { flag: '🇦🇪', code: 'AE', name: 'الإمارات' },
  { flag: '🇩🇿', code: 'DZ', name: 'الجزائر' },
  { flag: '🇹🇳', code: 'TN', name: 'تونس' },
  { flag: '🇯🇴', code: 'JO', name: 'الأردن' },
  { flag: '🇰🇼', code: 'KW', name: 'الكويت' },
  { flag: '🇶🇦', code: 'QA', name: 'قطر' },
  { flag: '🇮🇶', code: 'IQ', name: 'العراق' },
  { flag: '🇱🇧', code: 'LB', name: 'لبنان' },
  { flag: '🇵🇸', code: 'PS', name: 'فلسطين' },
  { flag: '🇴🇲', code: 'OM', name: 'عُمان' },
  { flag: '🇧🇭', code: 'BH', name: 'البحرين' },
];

export const GAMES: GameConfig[] = [
  {
    slug: 'schulte-table',
    title: 'جدول شولت السريع',
    subtitle: 'امسح الأرقام بالترتيب بأقصى سرعة مع وضع تصاعدي حتى 6×6.',
    category: 'سرعة التركيز البصري',
    badge: 'كلاسيك • عاصفة 1.5x • تصاعدي',
    poolBadge: 'احتمالات لا نهائية',
    coverImage: '/games/schulte-table.png',
    accentHex: '#FFE600',
    accentSoft: 'rgba(255, 230, 0, 0.14)',
    borderClass: 'border-arcade-yellow/45',
    topBarGradient: 'from-[#FFE600] to-[#FF9D00]',
    buttonGradient: 'from-[#FFE600] to-[#FFB800] text-[#110538]',
    rules: [
      'اضغط الأرقام بالترتيب الصحيح في أقل وقت ممكن.',
      'كل ضغطة خاطئة تضيف عقوبة زمنية قدرها +0.5 ثانية.',
      'اختر وضع العاصفة (1.5x) أو الوضع التصاعدي 4×4 ← 5×5 ← 6×6.',
    ],
    getRankLabel: (score) =>
      score >= 2800
        ? { label: 'عين صقر خارق', tier: 'legend', color: '#00FF87' }
        : score >= 2000
        ? { label: 'تركيز ناري', tier: 'pro', color: '#FFE600' }
        : { label: 'بداية ذكية', tier: 'challenger', color: '#00E5FF' },
  },
  {
    slug: 'stroop-trap',
    title: 'فخ الألوان ستروب',
    subtitle: '100 تحدي عشوائي عبر 6 ألوان و3 قواعد متصاعدة حتى فخ النفي.',
    category: 'تحدي الدماغ والانتباه',
    badge: '15 جولة • 3 قواعد متصاعدة',
    poolBadge: '100 تحدي متجدد',
    coverImage: '/games/stroop-trap.png',
    accentHex: '#FF1E8E',
    accentSoft: 'rgba(255, 30, 142, 0.14)',
    borderClass: 'border-arcade-pink/45',
    topBarGradient: 'from-[#FF1E8E] to-[#9B1BFF]',
    buttonGradient: 'from-[#FF1E8E] to-[#D60B72] text-white',
    rules: [
      'الجولات الأولى: اضغط لون الحبر الذي كُتبت به الكلمة.',
      'المرحلة الوسطى: تتبدل القاعدة فجأة بين الحبر والكلمة.',
      'الجولات الأخيرة: فخ العكس — اختر لوناً مختلفاً عن الحبر والكلمة!',
    ],
    getRankLabel: (score) =>
      score >= 3000
        ? { label: 'دماغ فولاذي', tier: 'legend', color: '#00FF87' }
        : score >= 2100
        ? { label: 'مناور سريع', tier: 'pro', color: '#FFE600' }
        : { label: 'متدرب الانتباه', tier: 'challenger', color: '#FF1E8E' },
  },
  {
    slug: 'memory-rotation',
    title: 'فخ الذاكرة والدوران',
    subtitle: 'احفظ المربعات قبل دوران الشبكة 90° أو 180° أو الانعكاس المرآتي.',
    category: 'الذاكرة المكانية',
    badge: 'يتوسع من 4×4 إلى 5×5',
    poolBadge: 'أنماط لا تتكرر',
    coverImage: '/games/memory-rotation.png',
    accentHex: '#00E5FF',
    accentSoft: 'rgba(0, 229, 255, 0.14)',
    borderClass: 'border-arcade-cyan/45',
    topBarGradient: 'from-[#00E5FF] to-[#3A6BFF]',
    buttonGradient: 'from-[#00E5FF] to-[#0099CC] text-[#071324]',
    rules: [
      'احفظ المربعات الذهبية كشكل هندسي واحد قبل اختفائها.',
      'تتدرج الشبكة من 4×4 إلى 5×5 مع دوران 90°/180° أو انعكاس أفقي.',
      'حدد المواقع الجديدة بدقة عبر مستويات لا نهائية بـ 3 أرواح.',
    ],
    getRankLabel: (score) =>
      score >= 2800
        ? { label: 'ذاكرة تصويرية', tier: 'legend', color: '#00FF87' }
        : score >= 1600
        ? { label: 'بوصلة ذهنية', tier: 'pro', color: '#FFE600' }
        : { label: 'متدرب الذاكرة', tier: 'challenger', color: '#00E5FF' },
  },
  {
    slug: 'color-shade-eye',
    title: 'اختبار عين الصقر للألوان',
    subtitle: 'تدرجات لونية عشوائية 360° تتصاعد من 2×2 حتى شبكة 8×8.',
    category: 'حساسية البصر والألوان',
    badge: '45 ثانية • ألوان متجددة 360°',
    poolBadge: 'توليد لوني لا نهائي',
    coverImage: '/games/color-shade-eye.png',
    accentHex: '#00FF87',
    accentSoft: 'rgba(0, 255, 135, 0.14)',
    borderClass: 'border-arcade-green/45',
    topBarGradient: 'from-[#00FF87] to-[#00B8D4]',
    buttonGradient: 'from-[#00FF87] to-[#00CC6A] text-[#051F12]',
    rules: [
      'ابحث عن المربع ذي الدرجة اللونية المختلفة في الشبكة.',
      'كل إصابة تمنحك +1.5 ثانية وتصغّر عمر عينك البصري حتى 1%.',
      'الخطأ يخصم 3 ثواني — يتغير الطيف اللوني في كل جولة تلقائياً.',
    ],
    getRankLabel: (score) =>
      score >= 3400
        ? { label: 'عين صقر 1%', tier: 'legend', color: '#00FF87' }
        : score >= 2200
        ? { label: 'نظر حاد (18 سنة)', tier: 'pro', color: '#FFE600' }
        : { label: 'بصر قياسي', tier: 'challenger', color: '#00E5FF' },
  },
  {
    slug: 'pause-bullseye',
    title: 'أوقف البرق في المنتصف',
    subtitle: '7 مراحل متصاعدة بسرعات تصل إلى 4.0x وزوايا تتغير كل مرة.',
    category: 'سرعة رد الفعل العصبي',
    badge: '7 مراحل حتى سرعة 4.0x',
    poolBadge: 'زوايا وسرعات متغيرة',
    coverImage: '/games/pause-bullseye.png',
    accentHex: '#FFE600',
    accentSoft: 'rgba(255, 230, 0, 0.14)',
    borderClass: 'border-arcade-yellow/45',
    topBarGradient: 'from-[#FFE600] to-[#FF1E8E]',
    buttonGradient: 'from-[#FFE600] via-[#FF7A00] to-[#FF1E8E] text-white',
    rules: [
      'اضغط الشاشة أو Spacebar لحظة تطابق البرق داخل الهدف.',
      'تتبدل زوايا الهدف ونقاط البداية في كل جولة لمنع الحفظ.',
      'الدقة تمنحك حتى 1,000 نقطة للجولة عبر 7 مراحل متصاعدة.',
    ],
    getRankLabel: (score) =>
      score >= 5400
        ? { label: 'رد فعل برقي', tier: 'legend', color: '#00FF87' }
        : score >= 3800
        ? { label: 'قنّاص التوقيت', tier: 'pro', color: '#FFE600' }
        : { label: 'توقيت متوسط', tier: 'challenger', color: '#FF1E8E' },
  },
  {
    slug: 'emoji-blitz',
    title: 'خَمِّن بالإيموجي',
    subtitle: 'بنك من 100 لغز أفلام وأنمي وثقافة عربية تُسحب عشوائياً دون تكرار.',
    category: 'الذكاء الثقافي والرمزي',
    badge: '10 جولات متصاعدة + 50/50',
    poolBadge: '100 لغز متجدد',
    coverImage: '/games/emoji-blitz.png',
    accentHex: '#A855F7',
    accentSoft: 'rgba(168, 85, 247, 0.16)',
    borderClass: 'border-purple-400/45',
    topBarGradient: 'from-[#8B4DFF] to-[#FF1E8E]',
    buttonGradient: 'from-[#8B4DFF] to-[#FF1E8E] text-white',
    rules: [
      'كل جولة تسحب لك 10 ألغاز مختلفة متدرجة من السهل للمستحيل.',
      'أجب قبل انتهاء 8.5 ثواني للحصول على نقاط السرعة الإضافية.',
      'استخدم مساعدة 50/50 مرة واحدة لحذف خيارين خاطئين.',
    ],
    getRankLabel: (score) =>
      score >= 2400
        ? { label: 'أسطورة فك الشفرات', tier: 'legend', color: '#00FF87' }
        : score >= 1600
        ? { label: 'خبير الألغاز', tier: 'pro', color: '#FFE600' }
        : { label: 'منافس صاعد', tier: 'challenger', color: '#00E5FF' },
  },
  {
    slug: 'speed-math',
    title: 'برق الحساب الذهني',
    subtitle: 'تحدي 45 ثانية بمعادلات تتولد لا نهائياً وتتصاعد نحو الجبر السريع.',
    category: 'السرعة الذهنية والرياضيات',
    badge: '45 ثانية • 4 مستويات صعوبة',
    poolBadge: 'معادلات لا نهائية',
    coverImage: '/games/speed-math.png',
    accentHex: '#00E5FF',
    accentSoft: 'rgba(0, 229, 255, 0.14)',
    borderClass: 'border-arcade-cyan/45',
    topBarGradient: 'from-[#00E5FF] to-[#FFE600]',
    buttonGradient: 'from-[#00E5FF] to-[#00A8FF] text-[#071324]',
    rules: [
      'اختر الناتج الصحيح للمعادلة أو الرقم المفقود بأسرع وقت.',
      'كل إصابة تضيف +1.5 ثانية وتضاعف سلسلة التتابع (Streak).',
      'تتطور المعادلات من الجمع والطرح إلى الضرب والعمليات المركبة.',
    ],
    getRankLabel: (score) =>
      score >= 3800
        ? { label: 'حاسوب بشري', tier: 'legend', color: '#00FF87' }
        : score >= 2400
        ? { label: 'ذهن متقد', tier: 'pro', color: '#FFE600' }
        : { label: 'حساب سريع', tier: 'challenger', color: '#00E5FF' },
  },
  {
    slug: 'logic-riddles',
    title: 'أفخاخ الذكاء والمنطق',
    subtitle: '100 لغز منطقي ومقابلات ذكاء ومسائل نجاة متدرجة حتى المستوى المستحيل.',
    category: 'التفكير النقدي والمنطق',
    badge: '10 ألغاز + شرح فوري + 50/50',
    poolBadge: '100 لغز منطقي',
    coverImage: '/games/logic-riddles.png',
    accentHex: '#FF1E8E',
    accentSoft: 'rgba(255, 30, 142, 0.14)',
    borderClass: 'border-arcade-pink/45',
    topBarGradient: 'from-[#FF1E8E] to-[#FFE600]',
    buttonGradient: 'from-[#FF1E8E] to-[#B8085E] text-white',
    rules: [
      'اقرأ التفاصيل الدقيقة بعناية — معظم الألغاز تحتوي على فخ خفي.',
      'تتدرج الصعوبة من السهل حتى ألغاز الاحتمالات والمفارقات المستحيلة.',
      'يظهر التفسير المنطقي مباشرة بعد كل إجابة لتعلّم الخدعة.',
    ],
    getRankLabel: (score) =>
      score >= 2600
        ? { label: 'عقل تحليلي خارق', tier: 'legend', color: '#00FF87' }
        : score >= 1700
        ? { label: 'محقق ذكي', tier: 'pro', color: '#FFE600' }
        : { label: 'مفكر مبتدئ', tier: 'challenger', color: '#00E5FF' },
  },
  {
    slug: 'pattern-sequence',
    title: 'شفرة الأنماط والـ IQ',
    subtitle: 'متواليات رقمية وهندسية متجددة تتصاعد بلا نهاية لاختبار معدل ذكائك.',
    category: 'اختبار الذكاء المنطقي IQ',
    badge: 'لا نهائي • أرقام وأشكال هندسية',
    poolBadge: 'توليد IQ لا نهائي',
    coverImage: '/games/pattern-sequence.png',
    accentHex: '#00FF87',
    accentSoft: 'rgba(0, 255, 135, 0.14)',
    borderClass: 'border-arcade-green/45',
    topBarGradient: 'from-[#00FF87] to-[#8B4DFF]',
    buttonGradient: 'from-[#00FF87] to-[#00B894] text-[#051F12]',
    rules: [
      'اكتشف القاعدة الرياضية أو التحوّل الهندسي الذي يربط العناصر.',
      'تتنوع الأنماط تلقائياً بين فيبوناتشي والمربعات والدوران الهندسي.',
      'لديك 3 أرواح فقط — كل مستوى أعلى يمنح نقاطاً مضاعفة.',
    ],
    getRankLabel: (score) =>
      score >= 3000
        ? { label: 'عبقري الأنماط', tier: 'legend', color: '#00FF87' }
        : score >= 1800
        ? { label: 'محلل منطقي', tier: 'pro', color: '#FFE600' }
        : { label: 'مستكشف الشفرة', tier: 'challenger', color: '#00E5FF' },
  },
];

export const GAME_MAP: Record<GameSlug, GameConfig> = GAMES.reduce(
  (acc, game) => {
    acc[game.slug] = game;
    return acc;
  },
  {} as Record<GameSlug, GameConfig>
);

export function isValidGameSlug(slug: string): slug is GameSlug {
  return slug in GAME_MAP;
}
