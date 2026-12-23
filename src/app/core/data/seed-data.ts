import { MenuGroupConfig, MenuItemConfig, PharmacyState, RoleDef, ViewId } from '../models/pharmacy.models';
import { DEFAULT_AUTO_BACKUP, DEFAULT_INTEGRATIONS, DEFAULT_INVOICE_MESSAGING } from './integrations-data';
import { ALL_VIEW_IDS, NAV_GROUPS, QUICK_NAV_ITEMS } from './nav-config';
import { todayISO } from '../../shared/utils/format';

const TODAY_SEED = todayISO();

const DEFAULT_ROUTE_PATHS: Partial<Record<ViewId, string>> = {
  dashboard: 'Reports/Dashboard',
  shifts: 'Shifts/Index',
  pos: 'Sales/Index',
  sales: 'Sales/History',
  offers: 'Offers/Index',
  purchases: 'Purchases/Index',
  treasury: 'Reports/DailyTreasuryReport',
  'dosage-shortcuts': 'DosageShortcuts/Index',
  'rasd-alerts': 'RasdReports/Index',
  shelves: 'ShelfLocations/Index',
  categories: 'Categories/Index',
  products: 'Products/Index',
  'near-expiry': 'ProductBatches/Index',
  'active-ingredients': 'ActiveIngredients/Index',
  'stock-in': 'StockVouchers/In',
  'stock-out': 'StockVouchers/Out',
  'stock-count': 'StockCount/Index',
  'damaged-stock': 'StockVouchers/Damaged',
  customers: 'Customers/Index',
  'payment-methods': 'PaymentMethods/Index',
  'sales-returns': 'Returns/Sales',
  suppliers: 'Suppliers/Index',
  'purchase-returns': 'Returns/Purchases',
  'item-barcodes': 'Products/Barcodes',
  expenses: 'Expenses/Index',
  accounting: 'Finance/Accounting',
  'data-import': 'Settings/DataImport',
  'print-templates': 'Settings/PrintTemplates',
  reports: 'Reports/Analytics',
  'reports-purchases': 'Reports/Purchases',
  'reports-sales-returns': 'Reports/SalesReturns',
  'reports-purchase-returns': 'Reports/PurchaseReturns',
  'reports-stock-vouchers': 'Reports/StockVouchers',
  'reports-item-card': 'Reports/ItemCard',
  'reports-profits': 'Reports/Profits',
  'reports-inventory': 'Reports/Inventory',
  'reports-top-selling': 'Reports/TopSelling',
  'reports-cashier': 'Reports/Cashier',
  'reports-treasury': 'Reports/Treasury',
  'reports-batches': 'Reports/Batches',
  'reports-shifts': 'Reports/Shifts',
  'reports-vouchers-log': 'Reports/VouchersLog',
  'reports-counts-log': 'Reports/CountsLog',
  'store-settings': 'Settings/Store',
  integrations: 'Settings/Integrations',
  backup: 'Settings/Backup',
  activation: 'Settings/Activation',
  users: 'Users/Index',
  roles: 'Permissions/Roles',
  'activity-log': 'Users/ActivityLog',
  'menu-structure': 'Settings/MenuStructure',
  'menu-permissions': 'Permissions/MenuPermissions',
  units: 'Settings/Units',
  'tax-types': 'Settings/TaxTypes',
};

export const DEFAULT_MENU_GROUPS: MenuGroupConfig[] = [
  { id: 'quick', labelAr: 'روابط سريعة', labelEn: 'Quick Links', icon: 'LayoutDashboard', order: 0, visible: true, isSystem: true },
  { id: 'catalog', labelAr: 'الأصناف', labelEn: 'Catalog', icon: 'Package', order: 1, visible: true },
  { id: 'inventory', labelAr: 'الحركات المخزنية', labelEn: 'Inventory Movements', icon: 'Warehouse', order: 2, visible: true },
  { id: 'sales', labelAr: 'المبيعات', labelEn: 'Sales', icon: 'TrendingUp', order: 3, visible: true },
  { id: 'purchases', labelAr: 'المشتريات', labelEn: 'Purchases', icon: 'Truck', order: 4, visible: true },
  { id: 'expenses', labelAr: 'المصروفات', labelEn: 'Expenses', icon: 'Banknote', order: 5, visible: true },
  { id: 'reports', labelAr: 'التقارير', labelEn: 'Reports', icon: 'BarChart3', order: 6, visible: true },
  { id: 'users_mgmt', labelAr: 'المستخدمون', labelEn: 'Users', icon: 'Users', order: 7, visible: true },
  { id: 'permissions', labelAr: 'الصلاحيات', labelEn: 'Permissions', icon: 'ShieldCheck', order: 8, visible: true },
  { id: 'settings', labelAr: 'الإعدادات', labelEn: 'Settings', icon: 'Settings', order: 9, visible: true },
];

export const DEFAULT_MENU_ITEMS: MenuItemConfig[] = [
  ...QUICK_NAV_ITEMS.map((it, idx) => ({
    id: `mi-quick-${it.id}`,
    viewId: it.id,
    groupId: 'quick',
    labelAr: it.labelAr,
    labelEn: it.labelEn,
    icon: it.icon,
    routePath: DEFAULT_ROUTE_PATHS[it.id] || it.id,
    order: idx + 1,
    visible: true,
  })),
  ...NAV_GROUPS.flatMap((g) =>
    g.items.map((it, idx) => ({
      id: `mi-${g.id}-${it.id}`,
      viewId: it.id,
      groupId: g.id,
      labelAr: it.labelAr,
      labelEn: it.labelEn,
      icon: it.icon,
      routePath: DEFAULT_ROUTE_PATHS[it.id] || it.id,
      order: idx + 1,
      visible: true,
    }))
  ),
];

export const DEFAULT_ROLES: RoleDef[] = [
  {
    id: 'admin',
    code: 'ROLE-ADMIN',
    nameAr: 'مدير النظام',
    nameEn: 'System Admin',
    description: 'صلاحية كاملة على جميع شاشات النظام والإعدادات والتقارير المالية',
    color: '#0057D9',
    isSystem: true,
    active: true,
  },
  {
    id: 'senior_pharmacist',
    code: 'ROLE-SR-PH',
    nameAr: 'صيدلي أول',
    nameEn: 'Senior Pharmacist',
    description: 'إدارة المبيعات والمخزون والمشتريات والتقارير التشغيلية',
    color: '#007FB2',
    isSystem: false,
    active: true,
  },
  {
    id: 'pharmacist',
    code: 'ROLE-PH',
    nameAr: 'صيدلي مناوب',
    nameEn: 'Pharmacist',
    description: 'نقطة البيع وصرف الأدوية وإدارة الأصناف والصلاحية',
    color: '#0F7A43',
    isSystem: false,
    active: true,
  },
  {
    id: 'cashier',
    code: 'ROLE-CASH',
    nameAr: 'كاشير',
    nameEn: 'Cashier',
    description: 'الورديات ونقطة البيع وسجل الفواتير والعملاء والمرتجعات',
    color: '#A14A05',
    isSystem: false,
    active: true,
  },
];

const pharmacistViews: ViewId[] = [
  'dashboard', 'shifts', 'pos', 'sales', 'offers', 'purchases', 'dosage-shortcuts', 'rasd-alerts',
  'shelves', 'categories', 'products', 'near-expiry', 'active-ingredients',
  'stock-in', 'stock-out', 'stock-count', 'damaged-stock',
  'customers', 'sales-returns', 'suppliers', 'purchase-returns', 'item-barcodes',
  'reports', 'reports-inventory', 'reports-top-selling', 'reports-batches', 'reports-item-card',
];

const cashierViews: ViewId[] = [
  'dashboard', 'shifts', 'pos', 'sales', 'offers', 'customers', 'sales-returns', 'dosage-shortcuts', 'reports-shifts',
];

export const INITIAL_PHARMACY_STATE: PharmacyState = {
  storeSettings: {
    country: 'EG',
    storeNameAr: 'صيدلية ARTech الحديثة',
    storeNameEn: 'ARTech Modern Pharmacy',
    branchName: 'الفرع الرئيسي — القاهرة',
    phone: '01002348912',
    address: 'شارع التحرير، وسط البلد، القاهرة، مصر',
    taxNumber: '482-991-014',
    licenseNumber: 'PH-EG-2026-4410',
    currencyAr: 'ج.م',
    currencyEn: 'EGP',
    receiptFooterAr: 'شكراً لتعاملكم معنا — نتمنى لكم دوام الصحة والعافية. الأدوية المباعة لا تسترد إلا خلال 14 يوماً وبحالتها الأصلية.',
    receiptFooterEn: 'Thank you for visiting — wishing you good health. Returns accepted within 14 days in original condition.',
    autoPrintReceipt: false,
    enableLowStockAlerts: true,
    nearExpiryDaysThreshold: 45,
    enforceFefo: true,
    loginBgImage: 'assets/images/pharmacy_bg_clean_1797762563202.jpg',
  },
  categories: [
    { id: 'cat-pain', code: 'CAT-01', nameAr: 'مسكنات وخافضات حرارة', nameEn: 'Analgesics & Pain', taxRate: 0, active: true },
    { id: 'cat-abx', code: 'CAT-02', nameAr: 'مضادات حيوية', nameEn: 'Antibiotics', taxRate: 0, active: true },
    { id: 'cat-chronic', code: 'CAT-03', nameAr: 'أدوية مزمنة', nameEn: 'Chronic Care', taxRate: 0, active: true },
    { id: 'cat-vit', code: 'CAT-04', nameAr: 'فيتامينات ومكملات', nameEn: 'Vitamins & Supplements', taxRate: 5, active: true },
    { id: 'cat-allergy', code: 'CAT-05', nameAr: 'أدوية حساسية وجهاز تنفسي', nameEn: 'Allergy & Respiratory', taxRate: 0, active: true },
    { id: 'cat-derma', code: 'CAT-06', nameAr: 'عناية وتجميل', nameEn: 'Derma & Cosmetics', taxRate: 14, active: true },
    { id: 'cat-gi', code: 'CAT-07', nameAr: 'الجهاز الهضمي', nameEn: 'Gastrointestinal', taxRate: 0, active: true },
  ],
  shelves: [
    { id: 'sh-a1', code: 'SH-A1', nameAr: 'رف المسكنات والخافضات', nameEn: 'Pain Relief Shelf', location: 'الممر الأول - يمين', capacity: 60, active: true },
    { id: 'sh-a2', code: 'SH-A2', nameAr: 'رف المضادات الحيوية', nameEn: 'Antibiotics Shelf', location: 'الممر الأول - يسار', capacity: 50, active: true },
    { id: 'sh-b1', code: 'SH-B1', nameAr: 'رف الأدوية المزمنة', nameEn: 'Chronic Care Rack', location: 'الممر الثاني - يمين', capacity: 80, active: true },
    { id: 'sh-b2', code: 'SH-B2', nameAr: 'رف الفيتامينات والمكملات', nameEn: 'Vitamins Rack', location: 'واجهة الصالة', capacity: 45, active: true },
    { id: 'sh-c1', code: 'SH-C1', nameAr: 'رف الحساسية والشراب', nameEn: 'Allergy & Syrups', location: 'الممر الثالث - وسط', capacity: 55, active: true },
    { id: 'sh-d1', code: 'SH-D1', nameAr: 'ركن العناية والتجميل', nameEn: 'Cosmetics Corner', location: 'القسم الأمامي', capacity: 70, active: true },
  ],
  activeIngredients: [
    { id: 'ing-1', name: 'Paracetamol + Caffeine', therapeuticClass: 'مسكن وخافض حرارة', pregnancyCategory: 'B', alternativesCount: 12, active: true },
    { id: 'ing-2', name: 'Amoxicillin + Clavulanic Acid', therapeuticClass: 'مضاد حيوي واسع المجال', pregnancyCategory: 'B', alternativesCount: 7, active: true },
    { id: 'ing-3', name: 'Bisoprolol Fumarate', therapeuticClass: 'حاصر بيتا - ضغط وقلب', pregnancyCategory: 'C', alternativesCount: 5, active: true },
    { id: 'ing-4', name: 'Diclofenac Diethylamine', therapeuticClass: 'مضاد التهاب موضعي', pregnancyCategory: 'C', alternativesCount: 9, active: true },
    { id: 'ing-5', name: 'Cetirizine Dihydrochloride', therapeuticClass: 'مضاد هيستامين للحساسية', pregnancyCategory: 'B', alternativesCount: 8, active: true },
    { id: 'ing-6', name: 'Esomeprazole Magnesium', therapeuticClass: 'مثبط مضخة البروتون - معدة', pregnancyCategory: 'B', alternativesCount: 6, active: true },
    { id: 'ing-7', name: 'Multivitamin + Minerals', therapeuticClass: 'مكمل غذائي شامل', pregnancyCategory: 'A', alternativesCount: 14, active: true },
    { id: 'ing-8', name: 'Metformin HCl', therapeuticClass: 'منظم سكر الدم', pregnancyCategory: 'B', alternativesCount: 10, active: true },
  ],
  units: [
    { id: 'u-box', code: 'U-01', nameAr: 'علبة / عبوة', symbol: 'Box', allowsSubUnit: true, active: true },
    { id: 'u-strip', code: 'U-02', nameAr: 'شريط', symbol: 'Strip', allowsSubUnit: true, active: true },
    { id: 'u-bottle', code: 'U-03', nameAr: 'زجاجة', symbol: 'Btl', allowsSubUnit: false, active: true },
    { id: 'u-tube', code: 'U-04', nameAr: 'أنبوبة / كريم', symbol: 'Tube', allowsSubUnit: false, active: true },
    { id: 'u-vial', code: 'U-05', nameAr: 'أمبول / حقنة', symbol: 'Vial', allowsSubUnit: false, active: true },
  ],
  taxTypes: [
    { id: 'tax-0', code: 'TAX-00', nameAr: 'معفى من الضريبة (أدوية)', rate: 0, appliesTo: 'الأدوية واللقاحات الأساسية', active: true, isDefault: true },
    { id: 'tax-5', code: 'TAX-05', nameAr: 'ضريبة مخفضة (مكملات)', rate: 5, appliesTo: 'الفيتامينات والمكملات الغذائية', active: true },
    { id: 'tax-14', code: 'TAX-14', nameAr: 'ضريبة القيمة المضافة', rate: 14, appliesTo: 'مستحضرات التجميل والعناية الشخصية', active: true },
  ],
  paymentMethods: [
    { id: 'pm-cash', nameAr: 'نقدي (كاش)', nameEn: 'Cash', type: 'cash', accountName: 'الخزينة الرئيسية', feePercent: 0, active: true },
    { id: 'pm-card', nameAr: 'بطاقة بنكية (فيزا / ميزة)', nameEn: 'Bank Card / Visa', type: 'card', accountName: 'حساب البنك الأهلي', feePercent: 1.2, active: true },
    { id: 'pm-wallet', nameAr: 'محفظة إلكترونية (فودافون كاش)', nameEn: 'Mobile Wallet', type: 'wallet', accountName: 'محفظة الصيدلية', feePercent: 0.5, active: true },
    { id: 'pm-ins', nameAr: 'تأمين طبي (تعاقدات)', nameEn: 'Medical Insurance', type: 'insurance', accountName: 'ذمم شركات التأمين', feePercent: 0, active: true },
    { id: 'pm-credit', nameAr: 'آجل (حساب عميل)', nameEn: 'Customer Credit', type: 'credit', accountName: 'حسابات الآجل', feePercent: 0, active: true },
  ],
  dosageShortcuts: [
    { id: 'ds-1', code: 'D-01', shortcut: '1x3', textAr: 'قرص واحد 3 مرات يومياً بعد الأكل', textEn: '1 tab 3 times daily after meals', active: true },
    { id: 'ds-2', code: 'D-02', shortcut: '1x2', textAr: 'قرص كل 12 ساعة لمدة 7 أيام', textEn: '1 tab every 12 hours for 7 days', active: true },
    { id: 'ds-3', code: 'D-03', shortcut: '1x1m', textAr: 'قرص واحد صباحاً قبل الإفطار بـ 30 دقيقة', textEn: '1 tab once daily before breakfast', active: true },
    { id: 'ds-4', code: 'D-04', shortcut: '1x1n', textAr: 'قرص واحد مساءً قبل النوم', textEn: '1 tab once daily at bedtime', active: true },
    { id: 'ds-5', code: 'D-05', shortcut: '5ml3', textAr: '5 مل شراب 3 مرات يومياً', textEn: '5 ml syrup 3 times daily', active: true },
    { id: 'ds-6', code: 'D-06', shortcut: 'prn', textAr: 'عند اللزوم بحد أقصى 4 مرات يومياً', textEn: 'As needed, max 4 times daily', active: true },
  ],
  offers: [
    { id: 'off-1', nameAr: 'خصم مستحضرات التجميل والعناية', scope: 'قسم العناية والتجميل', discountType: 'percent', discountValue: 15, endDate: '2026-12-31', active: true },
    { id: 'off-2', nameAr: 'عرض الشتاء للفيتامينات', scope: 'فيتامينات ومكملات', discountType: 'percent', discountValue: 10, endDate: '2027-01-31', active: true },
    { id: 'off-3', nameAr: 'قسيمة عملاء الولاء', scope: 'فواتير فوق 500 ج.م', discountType: 'fixed', discountValue: 35, endDate: '2027-02-15', active: true },
    { id: 'off-4', nameAr: 'تصفية قرب الانتهاء (ديسمبر)', scope: 'دفعات أقل من 30 يوم', discountType: 'percent', discountValue: 25, endDate: '2026-12-29', active: false },
  ],
  products: [
    {
      id: 'p-1', barcode: '622100450112', nameAr: 'بانادول إكسترا 500 مجم', nameEn: 'Panadol Extra 500mg', categoryId: 'cat-pain', activeIngredientId: 'ing-1', shelfId: 'sh-a1', unitId: 'u-box', buyPrice: 34.5, sellPrice: 45, stock: 120, minStock: 25, batchNumber: 'B-9010', productionDate: '2025-05-01', expiryDate: '2027-02-28', taxId: 'tax-0', dosageDefaultId: 'ds-6', manufacturer: 'GSK',
      batches: [
        { id: 'bt-p1-1', batchNumber: 'B-9010', qty: 30, productionDate: '2025-05-01', expiryDate: '2027-02-28' },
        { id: 'bt-p1-2', batchNumber: 'B-9012', qty: 90, productionDate: '2026-04-01', expiryDate: '2028-04-15' },
      ],
    },
    {
      id: 'p-2', barcode: '622300112980', nameAr: 'أوجمنتين 1 جم (14 قرص)', nameEn: 'Augmentin 1g (14 Tabs)', categoryId: 'cat-abx', activeIngredientId: 'ing-2', shelfId: 'sh-a2', unitId: 'u-box', buyPrice: 78, sellPrice: 98.5, stock: 6, minStock: 20, batchNumber: 'B490-26', productionDate: '2025-01-15', expiryDate: '2027-01-15', taxId: 'tax-0', dosageDefaultId: 'ds-2', requiresPrescription: true, manufacturer: 'GSK',
      batches: [
        { id: 'bt-p2-1', batchNumber: 'B490-26', qty: 2, productionDate: '2025-01-15', expiryDate: '2027-01-15' },
        { id: 'bt-p2-2', batchNumber: 'B510-26', qty: 4, productionDate: '2026-02-01', expiryDate: '2028-01-31' },
      ],
    },
    { id: 'p-3', barcode: '622400881234', nameAr: 'زيرتك شراب 100 مل', nameEn: 'Zyrtec Syrup 100ml', categoryId: 'cat-allergy', activeIngredientId: 'ing-5', shelfId: 'sh-c1', unitId: 'u-bottle', buyPrice: 28, sellPrice: 39, stock: 14, minStock: 10, batchNumber: 'B-4092', expiryDate: '2026-12-28', taxId: 'tax-0', dosageDefaultId: 'ds-5', manufacturer: 'UCB Pharma' },
    { id: 'p-4', barcode: '622100559102', nameAr: 'كونكور 5 مجم (30 قرص)', nameEn: 'Concor 5mg (30 Tabs)', categoryId: 'cat-chronic', activeIngredientId: 'ing-3', shelfId: 'sh-b1', unitId: 'u-box', buyPrice: 49, sellPrice: 65, stock: 84, minStock: 20, batchNumber: 'CN-2214', expiryDate: '2028-09-10', taxId: 'tax-0', dosageDefaultId: 'ds-3', requiresPrescription: true, manufacturer: 'Merck' },
    { id: 'p-5', barcode: '622200334109', nameAr: 'فولتارين جل 50 جم', nameEn: 'Voltaren Emulgel 50g', categoryId: 'cat-pain', activeIngredientId: 'ing-4', shelfId: 'sh-a1', unitId: 'u-tube', buyPrice: 64, sellPrice: 85, stock: 42, minStock: 15, batchNumber: 'VL-8821', expiryDate: '2027-11-30', taxId: 'tax-0', dosageDefaultId: 'ds-6', manufacturer: 'Novartis' },
    {
      id: 'p-6', barcode: '622900441802', nameAr: 'سنتروم بلس 30 قرص', nameEn: 'Centrum Plus 30 Tabs', categoryId: 'cat-vit', activeIngredientId: 'ing-7', shelfId: 'sh-b2', unitId: 'u-box', buyPrice: 185, sellPrice: 240, stock: 31, minStock: 12, batchNumber: 'CT-4980', productionDate: '2025-03-01', expiryDate: '2027-03-10', taxId: 'tax-5', dosageDefaultId: 'ds-3', manufacturer: 'Haleon',
      batches: [
        { id: 'bt-p6-1', batchNumber: 'CT-4980', qty: 8, productionDate: '2025-03-01', expiryDate: '2027-03-10' },
        { id: 'bt-p6-2', batchNumber: 'CT-5011', qty: 23, productionDate: '2026-02-20', expiryDate: '2028-02-20' },
      ],
    },
    { id: 'p-7', barcode: '622300776412', nameAr: 'كلافوكس 625 مجم', nameEn: 'Klavox 625mg', categoryId: 'cat-abx', activeIngredientId: 'ing-2', shelfId: 'sh-a2', unitId: 'u-box', buyPrice: 58, sellPrice: 76, stock: 9, minStock: 18, batchNumber: 'KV-3190', expiryDate: '2027-06-15', taxId: 'tax-0', dosageDefaultId: 'ds-2', requiresPrescription: true, manufacturer: 'Spimaco' },
    { id: 'p-8', barcode: '622500918231', nameAr: 'نيكسيوم 40 مجم (14 قرص)', nameEn: 'Nexium 40mg (14 Tabs)', categoryId: 'cat-gi', activeIngredientId: 'ing-6', shelfId: 'sh-b1', unitId: 'u-box', buyPrice: 112, sellPrice: 145, stock: 27, minStock: 15, batchNumber: 'NX-7720', expiryDate: '2028-01-12', taxId: 'tax-0', dosageDefaultId: 'ds-3', requiresPrescription: true, manufacturer: 'AstraZeneca' },
    { id: 'p-9', barcode: '622600319901', nameAr: 'جلوكوفاج 1000 مجم', nameEn: 'Glucophage 1000mg', categoryId: 'cat-chronic', activeIngredientId: 'ing-8', shelfId: 'sh-b1', unitId: 'u-box', buyPrice: 36, sellPrice: 48, stock: 95, minStock: 30, batchNumber: 'GL-1042', expiryDate: '2028-07-01', taxId: 'tax-0', dosageDefaultId: 'ds-1', requiresPrescription: true, manufacturer: 'Merck' },
    { id: 'p-10', barcode: '622700182734', nameAr: 'لاروش بوزيه أنثيليوس SPF50', nameEn: 'La Roche-Posay Anthelios', categoryId: 'cat-derma', activeIngredientId: 'ing-7', shelfId: 'sh-d1', unitId: 'u-tube', buyPrice: 410, sellPrice: 540, stock: 11, minStock: 8, batchNumber: 'LR-6021', expiryDate: '2027-09-18', taxId: 'tax-14', manufacturer: 'L’Oreal' },
    { id: 'p-11', barcode: '622100774120', nameAr: 'كتافلام 50 مجم (20 قرص)', nameEn: 'Cataflam 50mg (20 Tabs)', categoryId: 'cat-pain', activeIngredientId: 'ing-4', shelfId: 'sh-a1', unitId: 'u-box', buyPrice: 42, sellPrice: 56, stock: 8, minStock: 25, batchNumber: 'CF-2201', expiryDate: '2027-01-08', taxId: 'tax-0', dosageDefaultId: 'ds-1', manufacturer: 'Novartis' },
    { id: 'p-12', barcode: '622400129044', nameAr: 'فيتامين د3 5000 وحدة', nameEn: 'Vitamin D3 5000 IU', categoryId: 'cat-vit', activeIngredientId: 'ing-7', shelfId: 'sh-b2', unitId: 'u-box', buyPrice: 92, sellPrice: 128, stock: 54, minStock: 15, batchNumber: 'VD-9940', expiryDate: '2028-05-30', taxId: 'tax-5', dosageDefaultId: 'ds-3', manufacturer: 'Limitless' },
    { id: 'p-13', barcode: '622400991105', nameAr: 'تلفاست 180 مجم (20 قرص)', nameEn: 'Telfast 180mg', categoryId: 'cat-allergy', activeIngredientId: 'ing-5', shelfId: 'sh-c1', unitId: 'u-box', buyPrice: 52, sellPrice: 68, stock: 33, minStock: 15, batchNumber: 'TF-4418', expiryDate: '2027-01-22', taxId: 'tax-0', dosageDefaultId: 'ds-4', manufacturer: 'Sanofi' },
    { id: 'p-14', barcode: '622500881209', nameAr: 'أوميبرازول 20 مجم (14 كبسولة)', nameEn: 'Omeprazole 20mg', categoryId: 'cat-gi', activeIngredientId: 'ing-6', shelfId: 'sh-b1', unitId: 'u-box', buyPrice: 29, sellPrice: 41, stock: 7, minStock: 20, batchNumber: 'OM-1180', expiryDate: '2027-03-14', taxId: 'tax-0', dosageDefaultId: 'ds-3', manufacturer: 'EIPICO' },
    { id: 'p-15', barcode: '622700654321', nameAr: 'سيرافي مرطب للبشرة 236 مل', nameEn: 'CeraVe Moisturizing Lotion', categoryId: 'cat-derma', activeIngredientId: 'ing-7', shelfId: 'sh-d1', unitId: 'u-bottle', buyPrice: 335, sellPrice: 445, stock: 19, minStock: 6, batchNumber: 'CV-3081', expiryDate: '2028-10-05', taxId: 'tax-14', manufacturer: 'CeraVe' },
  ],
  customers: [
    { id: 'cust-walk', name: 'عميل نقدي عام', phone: '-', totalPurchases: 148900, balanceDue: 0, status: 'active' },
    { id: 'cust-1', name: 'أ. محمد عبد الرحمن', phone: '01012345678', totalPurchases: 12450, balanceDue: 320, insuranceProvider: 'أليانز للتأمين', status: 'credit' },
    { id: 'cust-2', name: 'د. هالة الشريف', phone: '01229876543', totalPurchases: 28900, balanceDue: 0, insuranceProvider: 'أكسا مصر', status: 'active' },
    { id: 'cust-3', name: 'م. عمر فاروق', phone: '01114567890', totalPurchases: 7620, balanceDue: 540, status: 'credit' },
    { id: 'cust-4', name: 'أ. ريم حسام الدين', phone: '01099887766', totalPurchases: 19400, balanceDue: 0, insuranceProvider: 'بوبا جلوبال', status: 'active' },
    { id: 'cust-5', name: 'الحاج مصطفى كامل', phone: '01552341190', totalPurchases: 34200, balanceDue: 1120, status: 'credit' },
  ],
  suppliers: [
    { id: 'sup-1', name: 'الشركة المتحدة للصيادلة', contactPerson: 'أ. طارق السعيد', phone: '01002348912', totalSupplied: 312000, balanceDue: 94500, city: 'القاهرة', email: 'orders@ucp-egypt.com' },
    { id: 'sup-2', name: 'فارما أوفرسيز للتوزيع', contactPerson: 'أ. ياسر جمال', phone: '01223344556', totalSupplied: 198500, balanceDue: 42000, city: 'الجيزة', email: 'sales@pharmaoverseas.com' },
    { id: 'sup-3', name: 'مخازن ابن سينا فارما', contactPerson: 'م. وليد حسن', phone: '01118899002', totalSupplied: 265000, balanceDue: 68200, city: 'العاشر من رمضان', email: 'b2b@ibnsina-pharma.com' },
    { id: 'sup-4', name: 'الشركة المصرية لتجارة الأدوية', contactPerson: 'أ. خالد محمود', phone: '01066554433', totalSupplied: 144000, balanceDue: 0, city: 'الإسكندرية', email: 'supply@egydrug.com' },
  ],
  sales: [
    {
      id: 'inv-1', number: 'INV-2026-8412', customerId: 'cust-1', customerName: 'أ. محمد عبد الرحمن', date: TODAY_SEED, time: '19:45',
      items: [
        { productId: 'p-1', nameAr: 'بانادول إكسترا 500 مجم', barcode: '622100450112', qty: 2, unitPrice: 45, costPrice: 34.5, discount: 0 },
        { productId: 'p-6', nameAr: 'سنتروم بلس 30 قرص', barcode: '622900441802', qty: 1, unitPrice: 240, costPrice: 185, discount: 15 },
        { productId: 'p-4', nameAr: 'كونكور 5 مجم (30 قرص)', barcode: '622100559102', qty: 2, unitPrice: 65, costPrice: 49, discount: 0 },
      ],
      subtotal: 460, discount: 15, taxAmount: 12, total: 457, profit: 118, paymentMethodId: 'pm-cash', paymentMethodName: 'نقدي (كاش)', cashierId: 'u-3', cashierName: 'أ. كريم نبيل', status: 'paid',
    },
    {
      id: 'inv-2', number: 'INV-2026-8411', customerId: 'cust-2', customerName: 'د. هالة الشريف', date: TODAY_SEED, time: '18:20',
      items: [
        { productId: 'p-10', nameAr: 'لاروش بوزيه أنثيليوس SPF50', barcode: '622700182734', qty: 1, unitPrice: 540, costPrice: 410, discount: 0 },
        { productId: 'p-15', nameAr: 'سيرافي مرطب للبشرة 236 مل', barcode: '622700654321', qty: 1, unitPrice: 445, costPrice: 335, discount: 45 },
      ],
      subtotal: 985, discount: 45, taxAmount: 131.6, total: 1071.6, profit: 195, paymentMethodId: 'pm-card', paymentMethodName: 'بطاقة بنكية (فيزا / ميزة)', cashierId: 'u-2', cashierName: 'د. سلمى طارق', status: 'paid',
    },
    {
      id: 'inv-3', number: 'INV-2026-8410', customerId: 'cust-walk', customerName: 'عميل نقدي عام', date: TODAY_SEED, time: '17:05',
      items: [
        { productId: 'p-2', nameAr: 'أوجمنتين 1 جم (14 قرص)', barcode: '622300112980', qty: 2, unitPrice: 98.5, costPrice: 78, discount: 0 },
        { productId: 'p-5', nameAr: 'فولتارين جل 50 جم', barcode: '622200334109', qty: 1, unitPrice: 85, costPrice: 64, discount: 0 },
      ],
      subtotal: 282, discount: 0, taxAmount: 0, total: 282, profit: 62, paymentMethodId: 'pm-cash', paymentMethodName: 'نقدي (كاش)', cashierId: 'u-3', cashierName: 'أ. كريم نبيل', status: 'paid',
    },
    {
      id: 'inv-4', number: 'INV-2026-8409', customerId: 'cust-5', customerName: 'الحاج مصطفى كامل', date: TODAY_SEED, time: '15:40',
      items: [
        { productId: 'p-8', nameAr: 'نيكسيوم 40 مجم (14 قرص)', barcode: '622500918231', qty: 2, unitPrice: 145, costPrice: 112, discount: 0 },
        { productId: 'p-9', nameAr: 'جلوكوفاج 1000 مجم', barcode: '622600319901', qty: 3, unitPrice: 48, costPrice: 36, discount: 0 },
      ],
      subtotal: 434, discount: 0, taxAmount: 0, total: 434, profit: 102, paymentMethodId: 'pm-credit', paymentMethodName: 'آجل (حساب عميل)', cashierId: 'u-2', cashierName: 'د. سلمى طارق', status: 'credit',
    },
    {
      id: 'inv-5', number: 'INV-2026-8408', customerId: 'cust-4', customerName: 'أ. ريم حسام الدين', date: '2026-12-18', time: '21:10',
      items: [
        { productId: 'p-12', nameAr: 'فيتامين د3 5000 وحدة', barcode: '622400129044', qty: 2, unitPrice: 128, costPrice: 92, discount: 0 },
        { productId: 'p-13', nameAr: 'تلفاست 180 مجم (20 قرص)', barcode: '622400991105', qty: 1, unitPrice: 68, costPrice: 52, discount: 0 },
      ],
      subtotal: 324, discount: 0, taxAmount: 12.8, total: 336.8, profit: 88, paymentMethodId: 'pm-wallet', paymentMethodName: 'محفظة إلكترونية (فودافون كاش)', cashierId: 'u-3', cashierName: 'أ. كريم نبيل', status: 'paid',
    },
    {
      id: 'inv-6', number: 'INV-2026-8407', customerId: 'cust-walk', customerName: 'عميل نقدي عام', date: '2026-12-18', time: '14:30',
      items: [
        { productId: 'p-11', nameAr: 'كتافلام 50 مجم (20 قرص)', barcode: '622100774120', qty: 3, unitPrice: 56, costPrice: 42, discount: 0 },
        { productId: 'p-7', nameAr: 'كلافوكس 625 مجم', barcode: '622300776412', qty: 2, unitPrice: 76, costPrice: 58, discount: 0 },
      ],
      subtotal: 320, discount: 0, taxAmount: 0, total: 320, profit: 78, paymentMethodId: 'pm-cash', paymentMethodName: 'نقدي (كاش)', cashierId: 'u-2', cashierName: 'د. سلمى طارق', status: 'paid',
    },
  ],
  purchases: [
    {
      id: 'pur-1', number: 'PUR-2026-4410', supplierId: 'sup-1', supplierName: 'الشركة المتحدة للصيادلة', date: TODAY_SEED,
      items: [
        { productId: 'p-1', nameAr: 'بانادول إكسترا 500 مجم', qty: 100, unitCost: 34.5, batchNumber: 'B-9012', expiryDate: '2028-04-15' },
        { productId: 'p-4', nameAr: 'كونكور 5 مجم (30 قرص)', qty: 60, unitCost: 49, batchNumber: 'CN-2214', expiryDate: '2028-09-10' },
      ],
      totalCost: 6390, paidAmount: 6390, status: 'paid', createdBy: 'د. أحمد المنصور',
    },
    {
      id: 'pur-2', number: 'PUR-2026-4409', supplierId: 'sup-2', supplierName: 'فارما أوفرسيز للتوزيع', date: '2026-12-17',
      items: [
        { productId: 'p-6', nameAr: 'سنتروم بلس 30 قرص', qty: 30, unitCost: 185, batchNumber: 'CT-5011', expiryDate: '2028-02-20' },
        { productId: 'p-10', nameAr: 'لاروش بوزيه أنثيليوس SPF50', qty: 15, unitCost: 410, batchNumber: 'LR-6021', expiryDate: '2027-09-18' },
      ],
      totalCost: 11700, paidAmount: 5000, status: 'partial', createdBy: 'د. أحمد المنصور',
    },
    {
      id: 'pur-3', number: 'PUR-2026-4408', supplierId: 'sup-3', supplierName: 'مخازن ابن سينا فارما', date: '2026-12-15',
      items: [
        { productId: 'p-8', nameAr: 'نيكسيوم 40 مجم (14 قرص)', qty: 40, unitCost: 112, batchNumber: 'NX-7720', expiryDate: '2028-01-12' },
        { productId: 'p-9', nameAr: 'جلوكوفاج 1000 مجم', qty: 80, unitCost: 36, batchNumber: 'GL-1042', expiryDate: '2028-07-01' },
      ],
      totalCost: 7360, paidAmount: 0, status: 'credit', createdBy: 'د. سلمى طارق',
    },
  ],
  returns: [
    { id: 'ret-1', number: 'SR-2026-204', kind: 'sale', refInvoiceNumber: 'INV-2026-8402', partyName: 'أ. محمد عبد الرحمن', date: '2026-12-18', productId: 'p-1', productName: 'بانادول إكسترا 500 مجم', qty: 1, amount: 45, reason: 'خطأ في صرف التركيز المطلوب', createdBy: 'د. سلمى طارق' },
    { id: 'ret-2', number: 'PR-2026-119', kind: 'purchase', refInvoiceNumber: 'PUR-2026-4402', partyName: 'فارما أوفرسيز للتوزيع', date: '2026-12-16', productId: 'p-3', productName: 'زيرتك شراب 100 مل', qty: 4, amount: 112, reason: 'قرب انتهاء الصلاحية عند الاستلام', createdBy: 'د. أحمد المنصور' },
  ],
  stockVouchers: [
    { id: 'sv-1', number: 'IN-2026-308', kind: 'in', date: TODAY_SEED, productId: 'p-1', productName: 'بانادول إكسترا 500 مجم', batchNumber: 'B-9012', qty: 50, value: 1725, reason: 'توريد إضافي من المخزن الاحتياطي', createdBy: 'د. أحمد المنصور' },
    { id: 'sv-2', number: 'OUT-2026-114', kind: 'out', date: '2026-12-18', productId: 'p-5', productName: 'فولتارين جل 50 جم', batchNumber: 'VL-8821', qty: 5, value: 320, reason: 'تحويل إلى فرع المعادي', createdBy: 'د. سلمى طارق' },
    { id: 'sv-3', number: 'DMG-108', kind: 'damaged', date: '2026-12-17', productId: 'p-3', productName: 'زيرتك شراب 100 مل', batchNumber: 'B-4092', qty: 2, value: 56, reason: 'كسر الزجاجة أثناء الاستلام', createdBy: 'أ. كريم نبيل' },
  ],
  stockCounts: [
    {
      id: 'sc-1', number: 'CNT-2026-041', date: '2026-12-15', scope: 'رف المسكنات والخافضات',
      itemsCounted: 3, varianceUnits: -1, varianceValue: -34.5, notes: 'تمت المطابقة وتسوية علبة واحدة مفقودة', createdBy: 'د. سلمى طارق',
      details: [
        { productId: 'p-1', nameAr: 'بانادول إكسترا 500 مجم', systemQty: 121, actualQty: 120, diff: -1 },
        { productId: 'p-5', nameAr: 'فولتارين جل 50 جم', systemQty: 42, actualQty: 42, diff: 0 },
        { productId: 'p-11', nameAr: 'كتافلام 50 مجم (20 قرص)', systemQty: 8, actualQty: 8, diff: 0 },
      ],
    },
  ],
  expenses: [
    { id: 'exp-1', number: 'EXP-904', date: TODAY_SEED, category: 'إيجار ومرافق', description: 'فاتورة كهرباء الصيدلية — ديسمبر', amount: 2150, createdBy: 'د. أحمد المنصور' },
    { id: 'exp-2', number: 'EXP-903', date: '2026-12-18', category: 'صيانة وتشغيل', description: 'صيانة طابعة الفواتير وقارئ الباركود', amount: 650, createdBy: 'د. أحمد المنصور' },
    { id: 'exp-3', number: 'EXP-902', date: '2026-12-16', category: 'نقل وتوصيل', description: 'مصاريف مندوب توصيل الطلبات المنزلية', amount: 480, createdBy: 'د. سلمى طارق' },
    { id: 'exp-4', number: 'EXP-901', date: '2026-12-10', category: 'رواتب وأجور', description: 'سلفة موظفي الوردية المسائية', amount: 3500, createdBy: 'د. أحمد المنصور' },
  ],
  treasuryBalance: 84250,
  treasury: [
    { id: 'tr-1', number: 'TR-4412', date: TODAY_SEED, time: '19:45', type: 'in', description: 'توريد مبيعات وردية الصباح — د. سلمى', amount: 14200, balanceAfter: 84250, source: 'مبيعات POS', createdBy: 'د. سلمى طارق' },
    { id: 'tr-2', number: 'TR-4411', date: TODAY_SEED, time: '16:10', type: 'out', description: 'فاتورة كهرباء الصيدلية — ديسمبر', amount: 2150, balanceAfter: 70050, source: 'مصروفات', createdBy: 'د. أحمد المنصور' },
    { id: 'tr-3', number: 'TR-4410', date: TODAY_SEED, time: '13:05', type: 'out', description: 'سداد فاتورة شراء PUR-2026-4410', amount: 6390, balanceAfter: 72200, source: 'مشتريات', createdBy: 'د. أحمد المنصور' },
    { id: 'tr-4', number: 'TR-4409', date: '2026-12-18', time: '22:00', type: 'in', description: 'إقفال وردية المساء — أ. كريم نبيل', amount: 11850, balanceAfter: 78590, source: 'مبيعات POS', createdBy: 'أ. كريم نبيل' },
  ],
  shifts: [
    { id: 'shf-1', userId: 'u-2', userName: 'سارة محمود (كاشير 1)', roleLabel: 'صيدلي أول', openedAt: `${TODAY_SEED} 14:00`, openingCash: 1500, invoicesCount: 42, totalSales: 14850, cashCollected: 11200, status: 'open' },
    { id: 'shf-2', userId: 'u-3', userName: 'أ. كريم نبيل', roleLabel: 'كاشير', openedAt: `${TODAY_SEED} 16:00`, openingCash: 1000, invoicesCount: 26, totalSales: 9830, cashCollected: 7450, status: 'open' },
    { id: 'shf-3', userId: 'u-2', userName: 'د. سلمى طارق', roleLabel: 'صيدلي أول', openedAt: '2026-12-18 09:00', closedAt: '2026-12-18 17:00', openingCash: 1000, invoicesCount: 51, totalSales: 18420, cashCollected: 14200, status: 'closed' },
  ],
  rasdAlerts: [
    { id: 'rsd-1', number: 'RSD-881', productName: 'أوجمنتين 1 جم', batchNumber: 'B490-26', alertType: 'recall', description: 'سحب تشغيلة احترازي من هيئة الدواء — يرجى عزل العبوات وإيقاف الصرف لحين الفحص.', date: TODAY_SEED, status: 'pending' },
    { id: 'rsd-2', number: 'RSD-880', productName: 'زيرتك شراب 100 مل', batchNumber: 'B-4092', alertType: 'expiry_notice', description: 'تنبيه بقرب انتهاء صلاحية التشغيلة خلال أقل من 10 أيام.', date: '2026-12-18', status: 'pending' },
    { id: 'rsd-3', number: 'RSD-879', productName: 'كتافلام 50 مجم', batchNumber: 'CF-2201', alertType: 'price_update', description: 'تحديث التسعيرة الجبرية المعتمدة اعتباراً من مطلع الشهر القادم.', date: '2026-12-17', status: 'pending' },
    { id: 'rsd-4', number: 'RSD-878', productName: 'نيكسيوم 40 مجم', batchNumber: 'NX-7720', alertType: 'suspicion', description: 'مطابقة الباركود الثنائي للتأكد من سلامة التوريد.', date: '2026-12-12', status: 'resolved' },
  ],
  users: [
    { id: 'u-1', name: 'د. أحمد المنصور', email: 'admin@artech-pharma.com', role: 'admin', roleLabelAr: 'مدير النظام', roleLabelEn: 'System Admin', branch: 'الفرع الرئيسي', lastLogin: 'اليوم 08:06 م', active: true, initials: 'أم' },
    { id: 'u-2', name: 'د. سلمى طارق', email: 'salma@artech-pharma.com', role: 'senior_pharmacist', roleLabelAr: 'صيدلي أول', roleLabelEn: 'Senior Pharmacist', branch: 'الفرع الرئيسي', lastLogin: 'اليوم 06:30 م', active: true, initials: 'سط' },
    { id: 'u-3', name: 'أ. كريم نبيل', email: 'karim@artech-pharma.com', role: 'cashier', roleLabelAr: 'كاشير', roleLabelEn: 'Cashier', branch: 'الفرع الرئيسي', lastLogin: 'أمس 11:00 م', active: true, initials: 'كن' },
    { id: 'u-4', name: 'د. يوسف إبراهيم', email: 'youssef@artech-pharma.com', role: 'pharmacist', roleLabelAr: 'صيدلي مناوب', roleLabelEn: 'Pharmacist', branch: 'فرع المعادي', lastLogin: 'منذ يومين', active: true, initials: 'يإ' },
  ],
  activityLogs: [
    { id: 'act-1', timestamp: `${TODAY_SEED} 19:45`, userName: 'أ. كريم نبيل', action: 'إصدار فاتورة مبيعات', module: 'شاشة البيع', details: 'فاتورة INV-2026-8412 بقيمة 457.00 ج.م (نقدي)', severity: 'success' },
    { id: 'act-2', timestamp: `${TODAY_SEED} 16:10`, userName: 'د. أحمد المنصور', action: 'تسجيل مصروف', module: 'المصروفات', details: 'EXP-904 كهرباء ديسمبر بقيمة 2,150.00 ج.م', severity: 'warning' },
    { id: 'act-3', timestamp: `${TODAY_SEED} 13:05`, userName: 'د. أحمد المنصور', action: 'اعتماد فاتورة شراء', module: 'المشتريات', details: 'PUR-2026-4410 من الشركة المتحدة بقيمة 6,390.00 ج.م', severity: 'info' },
    { id: 'act-4', timestamp: '2026-12-18 22:00', userName: 'أ. كريم نبيل', action: 'توريد خزينة', module: 'الخزينة', details: 'TR-4409 إقفال وردية المساء بقيمة 11,850.00 ج.م', severity: 'success' },
    { id: 'act-5', timestamp: '2026-12-17 14:20', userName: 'أ. كريم نبيل', action: 'تسجيل محضر تالف', module: 'المخزون التالف', details: 'DMG-108 زيرتك شراب (2 زجاجة)', severity: 'warning' },
  ],
  menuGroups: DEFAULT_MENU_GROUPS,
  menuItems: DEFAULT_MENU_ITEMS,
  roles: DEFAULT_ROLES,
  rolePermissions: {
    admin: ALL_VIEW_IDS,
    senior_pharmacist: pharmacistViews,
    pharmacist: pharmacistViews.filter((v) => v !== 'purchases' && v !== 'purchase-returns'),
    cashier: cashierViews,
  },
  heldCarts: [],
  integrations: DEFAULT_INTEGRATIONS,
  invoiceMessaging: DEFAULT_INVOICE_MESSAGING,
  autoBackup: DEFAULT_AUTO_BACKUP,
  backupHistory: [],
  otherRevenues: [
    { id: 'rev-1', number: 'REV-101', date: TODAY_SEED, category: 'رسوم توصيل', description: 'إيرادات خدمات توصيل الطلبات المنزلية', amount: 1250, paymentMethod: 'نقدي', createdBy: 'د. أحمد المنصور' },
    { id: 'rev-2', number: 'REV-102', date: '2026-12-15', category: 'خدمات صيدلانية', description: 'قياس ضغط وسكر واستشارات عناية بالبشرة', amount: 850, paymentMethod: 'نقدي', createdBy: 'د. سلمى طارق' },
  ],
  payrolls: [
    { id: 'pay-1', employeeName: 'د. سلمى طارق', jobTitle: 'صيدلي أول', month: TODAY_SEED.slice(0, 7), baseSalary: 11500, bonuses: 1200, deductions: 0, netSalary: 12700, status: 'paid', paidDate: TODAY_SEED, createdBy: 'د. أحمد المنصور' },
    { id: 'pay-2', employeeName: 'أ. كريم نبيل', jobTitle: 'كاشير ومسؤول وردية', month: TODAY_SEED.slice(0, 7), baseSalary: 6800, bonuses: 500, deductions: 200, netSalary: 7100, status: 'pending', createdBy: 'د. أحمد المنصور' },
    { id: 'pay-3', employeeName: 'د. يوسف إبراهيم', jobTitle: 'صيدلي مناوب', month: TODAY_SEED.slice(0, 7), baseSalary: 9500, bonuses: 800, deductions: 0, netSalary: 10300, status: 'paid', paidDate: TODAY_SEED, createdBy: 'د. أحمد المنصور' },
  ],
  fixedAssets: [
    { id: 'ast-1', name: 'ثلاجة حفظ الأدوية واللقاحات الطبية', category: 'أجهزة تبريد', purchaseDate: '2025-06-01', purchaseCost: 48000, salvageValue: 6000, usefulLifeMonths: 60, notes: 'ضمان 5 سنوات' },
    { id: 'ast-2', name: 'أجهزة كمبيوتر ونقاط بيع وقارئات باركود (3 وحدات)', category: 'أجهزة إلكترونية', purchaseDate: '2025-09-01', purchaseCost: 66000, salvageValue: 6000, usefulLifeMonths: 36 },
    { id: 'ast-3', name: 'ديكورات وتجهيزات الرفوف وواجهة الصيدلية', category: 'تجهيزات وديكور', purchaseDate: '2024-12-01', purchaseCost: 140000, salvageValue: 20000, usefulLifeMonths: 120 },
  ],
};

export const WEEKLY_SALES_BASELINE = [
  { dayAr: 'الأحد', dayEn: 'Sun', sales: 18400, profit: 4620, expenses: 900 },
  { dayAr: 'الإثنين', dayEn: 'Mon', sales: 21300, profit: 5380, expenses: 750 },
  { dayAr: 'الثلاثاء', dayEn: 'Tue', sales: 19850, profit: 4910, expenses: 1200 },
  { dayAr: 'الأربعاء', dayEn: 'Wed', sales: 23100, profit: 5940, expenses: 680 },
  { dayAr: 'الخميس', dayEn: 'Thu', sales: 27400, profit: 7120, expenses: 1100 },
  { dayAr: 'الجمعة', dayEn: 'Fri', sales: 16900, profit: 4180, expenses: 450 },
];

export const HOURLY_TRAFFIC_BASELINE = [
  { hour: '09:00', sales: 1850, invoices: 6 },
  { hour: '11:00', sales: 3200, invoices: 9 },
  { hour: '13:00', sales: 4100, invoices: 11 },
  { hour: '15:00', sales: 2950, invoices: 8 },
  { hour: '17:00', sales: 4680, invoices: 13 },
  { hour: '19:00', sales: 5400, invoices: 15 },
  { hour: '21:00', sales: 2500, invoices: 6 },
];
