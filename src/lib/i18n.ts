import type { LanguageCode } from '../types.ts';

export interface LanguageOption {
  code: LanguageCode;
  name: string;
  nativeName: string;
  rtl: boolean;
}

export const SUPPORTED_LANGUAGES: LanguageOption[] = [
  { code: 'en', name: 'English', nativeName: 'English', rtl: false },
  { code: 'zh', name: 'Mandarin Chinese', nativeName: '中文', rtl: false },
  { code: 'hi', name: 'Hindi', nativeName: 'हिन्दी', rtl: false },
  { code: 'es', name: 'Spanish', nativeName: 'Español', rtl: false },
  { code: 'ar', name: 'Arabic', nativeName: 'العربية', rtl: true },
  { code: 'fr', name: 'French', nativeName: 'Français', rtl: false },
  { code: 'bn', name: 'Bengali', nativeName: 'বাংলা', rtl: false },
  { code: 'pt', name: 'Portuguese', nativeName: 'Português', rtl: false },
  { code: 'ru', name: 'Russian', nativeName: 'Русский', rtl: false },
  { code: 'ur', name: 'Urdu', nativeName: 'اردو', rtl: true },
];

export type TranslationKey =
  | 'nav.explore'
  | 'nav.dealers'
  | 'nav.compare'
  | 'nav.rto'
  | 'nav.ai'
  | 'nav.signin'
  | 'nav.dashboard'
  | 'nav.wishlist'
  | 'nav.payments'
  | 'nav.referrals'
  | 'hero.title'
  | 'hero.subtitle'
  | 'hero.searchPlaceholder'
  | 'hero.searchBtn'
  | 'hero.browseAll'
  | 'hero.dealerCta'
  | 'common.verifiedDealer'
  | 'common.pendingVerification'
  | 'common.sponsored'
  | 'common.demoData'
  | 'common.new'
  | 'common.used'
  | 'common.available'
  | 'common.reserved'
  | 'common.sold'
  | 'common.compare'
  | 'common.save'
  | 'common.saved'
  | 'common.viewDetails'
  | 'common.enquire'
  | 'common.bookNow'
  | 'common.exShowroom'
  | 'common.onRoadEst'
  | 'common.inStock'
  | 'common.units'
  | 'common.resetFilters'
  | 'common.signOut'
  | 'common.language'
  | 'common.currency'
  | 'common.openMaps'
  | 'common.getDirections'
  | 'home.featuredTitle'
  | 'home.featuredSubtitle'
  | 'home.dealerTitle'
  | 'home.dealerSubtitle'
  | 'home.toolsTitle'
  | 'auth.welcomeBack'
  | 'auth.customerReg'
  | 'auth.dealerReg'
  | 'auth.login'
  | 'auth.forgotPassword'
  | 'rto.title'
  | 'rto.subtitle'
  | 'ai.title'
  | 'ai.subtitle'
  | 'ai.placeholder'
  | 'ai.send'
  | 'footer.tagline';

const EN: Record<TranslationKey, string> = {
  'nav.explore': 'Explore',
  'nav.dealers': 'Dealers',
  'nav.compare': 'Compare',
  'nav.rto': 'RTO Lookup',
  'nav.ai': 'AI Advisor',
  'nav.signin': 'Sign In',
  'nav.dashboard': 'Dashboard',
  'nav.wishlist': 'Wishlist',
  'nav.payments': 'Payments',
  'nav.referrals': 'Referrals',
  'hero.title': 'Every Drive Begins With The Right Connection.',
  'hero.subtitle': 'Discover new and inspected pre-owned vehicles from verified dealerships, compare real stock pricing, inspect models in 3D, and connect directly.',
  'hero.searchPlaceholder': 'Search brand, model, variant, or city...',
  'hero.searchBtn': 'Search Vehicles',
  'hero.browseAll': 'Browse Marketplace',
  'hero.dealerCta': 'Register Dealership',
  'common.verifiedDealer': 'Verified Dealer',
  'common.pendingVerification': 'Verification Pending',
  'common.sponsored': 'Sponsored',
  'common.demoData': 'Demo Listing',
  'common.new': 'New',
  'common.used': 'Pre-Owned',
  'common.available': 'Available',
  'common.reserved': 'Reserved',
  'common.sold': 'Sold',
  'common.compare': 'Compare',
  'common.save': 'Save',
  'common.saved': 'Saved',
  'common.viewDetails': 'View Details',
  'common.enquire': 'Send Enquiry',
  'common.bookNow': 'Reserve Vehicle',
  'common.exShowroom': 'Ex-Showroom',
  'common.onRoadEst': 'On-Road Est.',
  'common.inStock': 'In Stock',
  'common.units': 'units',
  'common.resetFilters': 'Reset Filters',
  'common.signOut': 'Sign Out',
  'common.language': 'Language',
  'common.currency': 'Currency',
  'common.openMaps': 'Open in Google Maps',
  'common.getDirections': 'Get Directions',
  'home.featuredTitle': 'Featured & Sponsored Inventory',
  'home.featuredSubtitle': 'Hand-picked and clearly labelled Sponsored listings from verified partner showrooms.',
  'home.dealerTitle': 'Verified Dealership Network',
  'home.dealerSubtitle': 'Every badge requires document review and administrator approval before appearing to buyers.',
  'home.toolsTitle': 'Built for Informed Buying & Selling',
  'auth.welcomeBack': 'Welcome back',
  'auth.customerReg': 'Customer Registration',
  'auth.dealerReg': 'Dealer Registration',
  'auth.login': 'Sign In',
  'auth.forgotPassword': 'Forgot Password',
  'rto.title': 'RTO Vehicle Information',
  'rto.subtitle': 'Validate Indian registration format and jurisdiction using privacy-safe decoding.',
  'ai.title': 'autoNexus AI Assistant',
  'ai.subtitle': 'Grounded in live platform inventory and dealership verification records.',
  'ai.placeholder': 'Ask about cars by budget, specs, EV range, or dealer stock...',
  'ai.send': 'Send',
  'footer.tagline': 'Every Drive Begins With The Right Connection.',
};

const TRANSLATIONS: Record<LanguageCode, Partial<Record<TranslationKey, string>>> = {
  en: EN,
  zh: {
    'nav.explore': '浏览车辆', 'nav.dealers': '经销商', 'nav.compare': '车型对比', 'nav.rto': 'RTO 查询', 'nav.ai': 'AI 顾问',
    'nav.signin': '登录', 'nav.dashboard': '控制台', 'nav.wishlist': '心愿单', 'nav.payments': '支付记录', 'nav.referrals': '推荐奖励',
    'hero.title': '每一次出发，都始于正确的连接。', 'hero.subtitle': '探索来自认证经销商的新车与严选二手车，对比真实库存价格并体验 3D 赏车。',
    'hero.searchPlaceholder': '搜索品牌、车型、配置或城市...', 'hero.searchBtn': '搜索车辆', 'hero.browseAll': '浏览市场', 'hero.dealerCta': '经销商入驻',
    'common.verifiedDealer': '认证经销商', 'common.pendingVerification': '等待审核', 'common.sponsored': '赞助推广', 'common.new': '新车', 'common.used': '二手车',
    'common.available': '有库存', 'common.reserved': '已预订', 'common.sold': '已售出', 'common.compare': '对比', 'common.save': '收藏', 'common.saved': '已收藏',
    'common.viewDetails': '查看详情', 'common.enquire': '发起询价', 'common.bookNow': '预订车辆', 'common.exShowroom': '裸车参考价', 'common.onRoadEst': '落地估算',
    'common.signOut': '退出登录', 'common.language': '语言', 'common.currency': '货币', 'common.openMaps': '在 Google 地图中打开', 'common.getDirections': '获取路线',
    'home.featuredTitle': '精选与推广车源', 'home.dealerTitle': '认证经销商网络', 'auth.welcomeBack': '欢迎回来', 'auth.customerReg': '买家注册',
    'auth.dealerReg': '经销商注册', 'auth.login': '登录', 'rto.title': 'RTO 车辆信息查询', 'ai.title': 'autoNexus AI 顾问', 'ai.send': '发送',
  },
  hi: {
    'nav.explore': 'कारें खोजें', 'nav.dealers': 'डीलर', 'nav.compare': 'तुलना करें', 'nav.rto': 'RTO जानकारी', 'nav.ai': 'AI सलाहकार',
    'nav.signin': 'साइन इन', 'nav.dashboard': 'डैशबोर्ड', 'nav.wishlist': 'पसंदीदा', 'nav.payments': 'भुगतान', 'nav.referrals': 'रेफ़रल',
    'hero.title': 'हर सफ़र की शुरुआत सही कनेक्शन से होती है।', 'hero.subtitle': 'सत्यापित डीलरशिप से नई और जाँची गई पुरानी कारें देखें, कीमतों की तुलना करें और 3D में निरीक्षण करें।',
    'hero.searchPlaceholder': 'ब्रांड, मॉडल, वेरिएंट या शहर खोजें...', 'hero.searchBtn': 'कारें खोजें', 'hero.browseAll': 'मार्केटप्लेस देखें', 'hero.dealerCta': 'डीलरशिप रजिस्टर करें',
    'common.verifiedDealer': 'सत्यापित डीलर', 'common.pendingVerification': 'सत्यापन लंबित', 'common.sponsored': 'प्रायोजित', 'common.new': 'नई', 'common.used': 'पुरानी',
    'common.available': 'उपलब्ध', 'common.reserved': 'आरक्षित', 'common.sold': 'बिक चुकी', 'common.compare': 'तुलना', 'common.save': 'सहेजें', 'common.saved': 'सहेजी गई',
    'common.viewDetails': 'विवरण देखें', 'common.enquire': 'पूछताछ भेजें', 'common.bookNow': 'वाहन आरक्षित करें', 'common.exShowroom': 'एक्स-शोरूम', 'common.onRoadEst': 'ऑन-रोड अनुमान',
    'common.signOut': 'लॉग आउट', 'common.language': 'भाषा', 'common.currency': 'मुद्रा', 'common.openMaps': 'Google Maps में खोलें', 'common.getDirections': 'दिशा-निर्देश',
    'home.featuredTitle': 'प्रमुख और प्रायोजित वाहन', 'home.dealerTitle': 'सत्यापित डीलरशिप नेटवर्क', 'auth.welcomeBack': 'वापसी पर स्वागत है', 'auth.customerReg': 'ग्राहक पंजीकरण',
    'auth.dealerReg': 'डीलर पंजीकरण', 'auth.login': 'लॉग इन', 'rto.title': 'RTO वाहन जानकारी', 'ai.title': 'autoNexus AI सहायक', 'ai.send': 'भेजें',
  },
  es: {
    'nav.explore': 'Explorar', 'nav.dealers': 'Concesionarios', 'nav.compare': 'Comparar', 'nav.rto': 'Consulta RTO', 'nav.ai': 'Asesor IA',
    'nav.signin': 'Iniciar sesión', 'nav.dashboard': 'Panel', 'nav.wishlist': 'Favoritos', 'nav.payments': 'Pagos', 'nav.referrals': 'Referidos',
    'hero.title': 'Cada viaje comienza con la conexión correcta.', 'hero.subtitle': 'Descubre vehículos nuevos y certificados de concesionarios verificados, compara precios e inspecciona en 3D.',
    'hero.searchPlaceholder': 'Buscar marca, modelo, versión o ciudad...', 'hero.searchBtn': 'Buscar vehículos', 'hero.browseAll': 'Ver catálogo', 'hero.dealerCta': 'Registrar concesionario',
    'common.verifiedDealer': 'Concesionario verificado', 'common.pendingVerification': 'Verificación pendiente', 'common.sponsored': 'Patrocinado', 'common.new': 'Nuevo', 'common.used': 'Usado',
    'common.available': 'Disponible', 'common.reserved': 'Reservado', 'common.sold': 'Vendido', 'common.compare': 'Comparar', 'common.save': 'Guardar', 'common.saved': 'Guardado',
    'common.viewDetails': 'Ver detalles', 'common.enquire': 'Enviar consulta', 'common.bookNow': 'Reservar', 'common.signOut': 'Cerrar sesión', 'common.language': 'Idioma', 'common.currency': 'Moneda',
    'common.openMaps': 'Abrir en Google Maps', 'common.getDirections': 'Cómo llegar', 'auth.welcomeBack': 'Bienvenido de nuevo', 'ai.send': 'Enviar',
  },
  ar: {
    'nav.explore': 'استكشف', 'nav.dealers': 'الوكلاء', 'nav.compare': 'مقارنة', 'nav.rto': 'معلومات RTO', 'nav.ai': 'المساعد الذكي',
    'nav.signin': 'تسجيل الدخول', 'nav.dashboard': 'لوحة التحكم', 'nav.wishlist': 'المفضلة', 'nav.payments': 'المدفوعات', 'nav.referrals': 'الإحالات',
    'hero.title': 'كل رحلة تبدأ بالاتصال الصحيح.', 'hero.subtitle': 'اكتشف السيارات الجديدة والمستعملة المعتمدة من وكلاء موثقين وقارن الأسعار واستعرضها بتقنية ثلاثية الأبعاد.',
    'hero.searchPlaceholder': 'ابحث عن الماركة أو الموديل أو المدينة...', 'hero.searchBtn': 'بحث', 'hero.browseAll': 'تصفح السوق', 'hero.dealerCta': 'تسجيل وكالة',
    'common.verifiedDealer': 'وكيل موثق', 'common.pendingVerification': 'بانتظار التحقق', 'common.sponsored': 'إعلان ممول', 'common.new': 'جديدة', 'common.used': 'مستعملة',
    'common.available': 'متوفرة', 'common.reserved': 'محجوزة', 'common.sold': 'مباعة', 'common.compare': 'مقارنة', 'common.save': 'حفظ', 'common.saved': 'محفوظة',
    'common.viewDetails': 'عرض التفاصيل', 'common.enquire': 'إرسال استفسار', 'common.bookNow': 'حجز السيارة', 'common.exShowroom': 'سعر المعرض', 'common.onRoadEst': 'التقدير على الطريق',
    'common.signOut': 'تسجيل الخروج', 'common.language': 'اللغة', 'common.currency': 'العملة', 'common.openMaps': 'فتح في خرائط Google', 'common.getDirections': 'الاتجاهات',
    'home.featuredTitle': 'السيارات المميزة والممولة', 'home.dealerTitle': 'شبكة الوكلاء الموثقين', 'auth.welcomeBack': 'مرحبًا بعودتك', 'ai.title': 'مساعد autoNexus الذكي', 'ai.send': 'إرسال',
  },
  fr: {
    'nav.explore': 'Explorer', 'nav.dealers': 'Concessions', 'nav.compare': 'Comparer', 'nav.rto': 'Info RTO', 'nav.ai': 'Assistant IA',
    'nav.signin': 'Connexion', 'nav.dashboard': 'Tableau de bord', 'nav.wishlist': 'Favoris', 'nav.payments': 'Paiements', 'nav.referrals': 'Parrainage',
    'hero.title': 'Chaque trajet commence par la bonne connexion.', 'hero.searchPlaceholder': 'Rechercher marque, modèle ou ville...', 'hero.searchBtn': 'Rechercher',
    'common.verifiedDealer': 'Concession vérifiée', 'common.pendingVerification': 'En attente', 'common.sponsored': 'Sponsorisé', 'common.new': 'Neuf', 'common.used': 'Occasion',
    'common.available': 'Disponible', 'common.reserved': 'Réservé', 'common.sold': 'Vendu', 'common.viewDetails': 'Voir détails', 'common.signOut': 'Déconnexion',
    'common.language': 'Langue', 'common.currency': 'Devise', 'auth.welcomeBack': 'Bon retour', 'ai.send': 'Envoyer',
  },
  bn: {
    'nav.explore': 'গাড়ি দেখুন', 'nav.dealers': 'ডিলার', 'nav.compare': 'তুলনা', 'nav.rto': 'RTO তথ্য', 'nav.ai': 'AI সহায়ক',
    'nav.signin': 'সাইন ইন', 'nav.dashboard': 'ড্যাশবোর্ড', 'nav.wishlist': 'পছন্দ', 'nav.payments': 'পেমেন্ট', 'nav.referrals': 'রেফারেল',
    'hero.title': 'প্রতিটি যাত্রা শুরু হয় সঠিক সংযোগে।', 'hero.searchPlaceholder': 'ব্র্যান্ড, মডেল বা শহর খুঁজুন...', 'hero.searchBtn': 'খুঁজুন',
    'common.verifiedDealer': 'যাচাইকৃত ডিলার', 'common.sponsored': 'স্পনসরড', 'common.new': 'নতুন', 'common.used': 'ব্যবহৃত', 'common.viewDetails': 'বিস্তারিত',
    'common.signOut': 'লগ আউট', 'common.language': 'ভাষা', 'common.currency': 'মুদ্রা', 'auth.welcomeBack': 'স্বাগতম', 'ai.send': 'পাঠান',
  },
  pt: {
    'nav.explore': 'Explorar', 'nav.dealers': 'Concessionárias', 'nav.compare': 'Comparar', 'nav.rto': 'Consulta RTO', 'nav.ai': 'Assistente IA',
    'nav.signin': 'Entrar', 'nav.dashboard': 'Painel', 'nav.wishlist': 'Favoritos', 'nav.payments': 'Pagamentos', 'nav.referrals': 'Indicações',
    'hero.title': 'Cada viagem começa com a conexão certa.', 'hero.searchPlaceholder': 'Buscar marca, modelo ou cidade...', 'hero.searchBtn': 'Buscar',
    'common.verifiedDealer': 'Concessionária verificada', 'common.sponsored': 'Patrocinado', 'common.new': 'Novo', 'common.used': 'Seminovo',
    'common.viewDetails': 'Ver detalhes', 'common.signOut': 'Sair', 'common.language': 'Idioma', 'common.currency': 'Moeda', 'auth.welcomeBack': 'Bem-vindo de volta', 'ai.send': 'Enviar',
  },
  ru: {
    'nav.explore': 'Каталог', 'nav.dealers': 'Дилеры', 'nav.compare': 'Сравнение', 'nav.rto': 'Проверка RTO', 'nav.ai': 'AI-помощник',
    'nav.signin': 'Войти', 'nav.dashboard': 'Кабинет', 'nav.wishlist': 'Избранное', 'nav.payments': 'Платежи', 'nav.referrals': 'Рефералы',
    'hero.title': 'Каждая поездка начинается с правильного выбора.', 'hero.searchPlaceholder': 'Поиск по марке, модели или городу...', 'hero.searchBtn': 'Найти',
    'common.verifiedDealer': 'Проверенный дилер', 'common.sponsored': 'Реклама', 'common.new': 'Новый', 'common.used': 'С пробегом',
    'common.viewDetails': 'Подробнее', 'common.signOut': 'Выйти', 'common.language': 'Язык', 'common.currency': 'Валюта', 'auth.welcomeBack': 'С возвращением', 'ai.send': 'Отправить',
  },
  ur: {
    'nav.explore': 'گاڑیاں دیکھیں', 'nav.dealers': 'ڈیلرز', 'nav.compare': 'موازنہ', 'nav.rto': 'RTO معلومات', 'nav.ai': 'AI مشیر',
    'nav.signin': 'سائن ان', 'nav.dashboard': 'ڈیش بورڈ', 'nav.wishlist': 'پسندیدہ', 'nav.payments': 'ادائیگیاں', 'nav.referrals': 'ریفرل',
    'hero.title': 'ہر سفر کا آغاز درست رابطے سے ہوتا ہے۔', 'hero.subtitle': 'تصدیق شدہ ڈیلرز سے نئی اور استعمال شدہ گاڑیاں تلاش کریں، قیمتوں کا موازنہ کریں اور 3D میں دیکھیں۔',
    'hero.searchPlaceholder': 'برانڈ، ماڈل یا شہر تلاش کریں...', 'hero.searchBtn': 'تلاش کریں', 'hero.browseAll': 'مارکیٹ دیکھیں', 'hero.dealerCta': 'ڈیلرشپ رجسٹر کریں',
    'common.verifiedDealer': 'تصدیق شدہ ڈیلر', 'common.pendingVerification': 'تصدیق زیرِ التواء', 'common.sponsored': 'اسپانسرڈ', 'common.new': 'نئی', 'common.used': 'استعمال شدہ',
    'common.available': 'دستیاب', 'common.reserved': 'محفوظ', 'common.sold': 'فروخت شدہ', 'common.viewDetails': 'تفصیل دیکھیں', 'common.signOut': 'لاگ آؤٹ',
    'common.language': 'زبان', 'common.currency': 'کرنسی', 'common.openMaps': 'Google Maps میں کھولیں', 'common.getDirections': 'راستہ معلوم کریں',
    'auth.welcomeBack': 'خوش آمدید', 'ai.title': 'autoNexus AI اسسٹنٹ', 'ai.send': 'بھیجیں',
  },
};

export function isRtlLanguage(code: LanguageCode): boolean {
  return code === 'ar' || code === 'ur';
}

export function translate(lang: LanguageCode, key: TranslationKey): string {
  return TRANSLATIONS[lang]?.[key] || EN[key] || key;
}
