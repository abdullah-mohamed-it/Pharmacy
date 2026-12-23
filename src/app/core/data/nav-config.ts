import { ViewId } from '../models/pharmacy.models';

export interface NavItem {
  id: ViewId;
  labelAr: string;
  labelEn: string;
  icon: string;
  groupId: string;
}

export interface NavGroup {
  id: string;
  labelAr: string;
  labelEn: string;
  icon: string;
  items: NavItem[];
}

export const QUICK_NAV_ITEMS: NavItem[] = [
  { id: 'dashboard', labelAr: 'الرئيسية', labelEn: 'Dashboard', icon: 'LayoutDashboard', groupId: 'quick' },
  { id: 'shifts', labelAr: 'الورديات وفتح وردية', labelEn: 'Shifts & Register', icon: 'Clock', groupId: 'quick' },
  { id: 'pos', labelAr: 'شاشة البيع', labelEn: 'Point of Sale', icon: 'ShoppingCart', groupId: 'quick' },
  { id: 'sales', labelAr: 'سجل فواتير المبيعات', labelEn: 'Sales Invoices', icon: 'ReceiptText', groupId: 'quick' },
  { id: 'offers', labelAr: 'عروض وتخفيضات', labelEn: 'Offers & Discounts', icon: 'Percent', groupId: 'quick' },
  { id: 'purchases', labelAr: 'إضافة فاتورة شراء', labelEn: 'Purchases', icon: 'ShoppingBag', groupId: 'quick' },
  { id: 'treasury', labelAr: 'يومية الخزينة', labelEn: 'Treasury Journal', icon: 'Wallet', groupId: 'quick' },
  { id: 'dosage-shortcuts', labelAr: 'اختصارات الجرعة', labelEn: 'Dosage Shortcuts', icon: 'Pill', groupId: 'quick' },
  { id: 'rasd-alerts', labelAr: 'تبليغات رصد', labelEn: 'Rasd Alerts', icon: 'Radar', groupId: 'quick' },
];

export const NAV_GROUPS: NavGroup[] = [
  {
    id: 'catalog',
    labelAr: 'الأصناف',
    labelEn: 'Catalog',
    icon: 'Package',
    items: [
      { id: 'shelves', labelAr: 'إدارة الرفوف', labelEn: 'Shelves', icon: 'Layers', groupId: 'catalog' },
      { id: 'categories', labelAr: 'التصنيفات', labelEn: 'Categories', icon: 'Tags', groupId: 'catalog' },
      { id: 'products', labelAr: 'إدارة الأصناف', labelEn: 'Products', icon: 'Pill', groupId: 'catalog' },
      { id: 'near-expiry', labelAr: 'قرب انتهاء الصلاحية', labelEn: 'Near Expiry', icon: 'CalendarClock', groupId: 'catalog' },
      { id: 'active-ingredients', labelAr: 'المواد الفعالة', labelEn: 'Active Ingredients', icon: 'FlaskConical', groupId: 'catalog' },
    ],
  },
  {
    id: 'inventory',
    labelAr: 'الحركات المخزنية',
    labelEn: 'Inventory Movements',
    icon: 'Warehouse',
    items: [
      { id: 'stock-in', labelAr: 'إذن إضافة جديد', labelEn: 'Stock In Voucher', icon: 'PackagePlus', groupId: 'inventory' },
      { id: 'stock-out', labelAr: 'إذن صرف جديد', labelEn: 'Stock Out Voucher', icon: 'PackageMinus', groupId: 'inventory' },
      { id: 'stock-count', labelAr: 'جرد جديد', labelEn: 'New Stock Count', icon: 'ClipboardCheck', groupId: 'inventory' },
      { id: 'damaged-stock', labelAr: 'المخزون التالف', labelEn: 'Damaged Stock', icon: 'AlertTriangle', groupId: 'inventory' },
    ],
  },
  {
    id: 'sales',
    labelAr: 'المبيعات',
    labelEn: 'Sales',
    icon: 'TrendingUp',
    items: [
      { id: 'customers', labelAr: 'العملاء', labelEn: 'Customers', icon: 'Users', groupId: 'sales' },
      { id: 'shifts', labelAr: 'الورديات وفتح وردية', labelEn: 'Shifts & Register', icon: 'Clock', groupId: 'sales' },
      { id: 'pos', labelAr: 'شاشة البيع', labelEn: 'Point of Sale', icon: 'ShoppingCart', groupId: 'sales' },
      { id: 'sales', labelAr: 'سجل فواتير المبيعات', labelEn: 'Sales Invoices', icon: 'ReceiptText', groupId: 'sales' },
      { id: 'treasury', labelAr: 'يومية الخزينة', labelEn: 'Treasury Journal', icon: 'Wallet', groupId: 'sales' },
      { id: 'offers', labelAr: 'عروض وتخفيضات', labelEn: 'Offers & Discounts', icon: 'Percent', groupId: 'sales' },
      { id: 'sales-returns', labelAr: 'مرتجعات المبيعات', labelEn: 'Sales Returns', icon: 'Undo2', groupId: 'sales' },
    ],
  },
  {
    id: 'purchases',
    labelAr: 'المشتريات',
    labelEn: 'Purchases',
    icon: 'Truck',
    items: [
      { id: 'suppliers', labelAr: 'الموردين', labelEn: 'Suppliers', icon: 'Truck', groupId: 'purchases' },
      { id: 'purchases', labelAr: 'فواتير الشراء', labelEn: 'Purchase Invoices', icon: 'ShoppingBag', groupId: 'purchases' },
      { id: 'purchase-returns', labelAr: 'مرتجعات المشتريات', labelEn: 'Purchase Returns', icon: 'RotateCcw', groupId: 'purchases' },
      { id: 'item-barcodes', labelAr: 'أكواد الأصناف', labelEn: 'Item Barcodes', icon: 'QrCode', groupId: 'purchases' },
    ],
  },
  {
    id: 'expenses',
    labelAr: 'المالية والحسابات',
    labelEn: 'Finance & Accounting',
    icon: 'Banknote',
    items: [
      { id: 'accounting', labelAr: 'الحسابات والأرباح', labelEn: 'Accounting & P&L', icon: 'Scale', groupId: 'expenses' },
      { id: 'expenses', labelAr: 'إدارة المصروفات', labelEn: 'Expenses', icon: 'Banknote', groupId: 'expenses' },
    ],
  },
  {
    id: 'reports',
    labelAr: 'التقارير',
    labelEn: 'Reports',
    icon: 'BarChart3',
    items: [
      { id: 'reports', labelAr: 'التقارير والتحليلات', labelEn: 'Sales Analytics', icon: 'LineChart', groupId: 'reports' },
      { id: 'reports-purchases', labelAr: 'تقرير المشتريات', labelEn: 'Purchases Report', icon: 'ShoppingBag', groupId: 'reports' },
      { id: 'reports-sales-returns', labelAr: 'تقرير مرتجع المبيعات', labelEn: 'Sales Returns Report', icon: 'Undo2', groupId: 'reports' },
      { id: 'reports-purchase-returns', labelAr: 'تقرير مرتجع المشتريات', labelEn: 'Purchase Returns Report', icon: 'RotateCcw', groupId: 'reports' },
      { id: 'reports-stock-vouchers', labelAr: 'تقرير أذون الإضافة والصرف', labelEn: 'Stock Vouchers Report', icon: 'FileSpreadsheet', groupId: 'reports' },
      { id: 'reports-item-card', labelAr: 'حركة الجرد (كارت الصنف)', labelEn: 'Item Card Ledger', icon: 'ArrowLeftRight', groupId: 'reports' },
      { id: 'reports-profits', labelAr: 'تقرير الأرباح', labelEn: 'Profits Report', icon: 'BadgeDollarSign', groupId: 'reports' },
      { id: 'reports-inventory', labelAr: 'تقرير المخزون', labelEn: 'Inventory Report', icon: 'Boxes', groupId: 'reports' },
      { id: 'reports-top-selling', labelAr: 'الأصناف الأكثر مبيعاً', labelEn: 'Top Selling Items', icon: 'Trophy', groupId: 'reports' },
      { id: 'reports-cashier', labelAr: 'تقرير أداء الكاشير', labelEn: 'Cashier Performance', icon: 'UserCheck', groupId: 'reports' },
      { id: 'reports-treasury', labelAr: 'تقرير الخزينة', labelEn: 'Treasury Report', icon: 'Wallet', groupId: 'reports' },
      { id: 'reports-batches', labelAr: 'تقرير الدُفعات والصلاحية', labelEn: 'Batches & Expiry', icon: 'CalendarRange', groupId: 'reports' },
      { id: 'reports-shifts', labelAr: 'سجل الورديات', labelEn: 'Shifts Log', icon: 'Clock', groupId: 'reports' },
      { id: 'reports-vouchers-log', labelAr: 'سجل الأذون', labelEn: 'Vouchers Log', icon: 'FileText', groupId: 'reports' },
      { id: 'reports-counts-log', labelAr: 'سجل الجرد', labelEn: 'Counts Log', icon: 'ClipboardList', groupId: 'reports' },
    ],
  },
  {
    id: 'users_mgmt',
    labelAr: 'المستخدمون',
    labelEn: 'Users',
    icon: 'Users',
    items: [
      { id: 'users', labelAr: 'إدارة المستخدمين', labelEn: 'Users', icon: 'UserCog', groupId: 'users_mgmt' },
      { id: 'activity-log', labelAr: 'سجل نشاط المستخدمين', labelEn: 'Activity Log', icon: 'History', groupId: 'users_mgmt' },
    ],
  },
  {
    id: 'permissions',
    labelAr: 'الصلاحيات',
    labelEn: 'Permissions',
    icon: 'ShieldCheck',
    items: [
      { id: 'roles', labelAr: 'الأدوار الوظيفية', labelEn: 'Job Roles', icon: 'UserCheck', groupId: 'permissions' },
      { id: 'menu-permissions', labelAr: 'صلاحيات القوائم', labelEn: 'Menu Permissions', icon: 'Shield', groupId: 'permissions' },
    ],
  },
  {
    id: 'settings',
    labelAr: 'الإعدادات',
    labelEn: 'Settings',
    icon: 'Settings',
    items: [
      { id: 'store-settings', labelAr: 'إعدادات المتجر والدولة', labelEn: 'Store Settings', icon: 'Settings', groupId: 'settings' },
      { id: 'integrations', labelAr: 'بوابة التكاملات وواجهات الربط', labelEn: 'API Integrations', icon: 'Plug', groupId: 'settings' },
      { id: 'menu-structure', labelAr: 'إدارة بنية القوائم', labelEn: 'Menu Structure', icon: 'GitFork', groupId: 'settings' },
      { id: 'units', labelAr: 'وحدات القياس', labelEn: 'Measurement Units', icon: 'Ruler', groupId: 'settings' },
      { id: 'tax-types', labelAr: 'أنواع الضرائب', labelEn: 'Tax Types', icon: 'Receipt', groupId: 'settings' },
      { id: 'payment-methods', labelAr: 'طرق الدفع', labelEn: 'Payment Methods', icon: 'CreditCard', groupId: 'settings' },
      { id: 'backup', labelAr: 'النسخ الاحتياطي والاستعادة', labelEn: 'Backup & Restore', icon: 'Database', groupId: 'settings' },
      { id: 'data-import', labelAr: 'استيراد البيانات ونقل الأصناف', labelEn: 'Data Import & Migration', icon: 'FileSpreadsheet', groupId: 'settings' },
      { id: 'print-templates', labelAr: 'قوالب الطباعة والتقارير', labelEn: 'Print & Report Templates', icon: 'Printer', groupId: 'settings' },
      { id: 'activation', labelAr: 'التفعيل', labelEn: 'Activation', icon: 'KeyRound', groupId: 'settings' },
    ],
  },
];

export const ALL_VIEWS_META: Record<ViewId, { labelAr: string; labelEn: string; groupAr: string; groupEn: string }> = {
  login: { labelAr: 'تسجيل الدخول', labelEn: 'Login', groupAr: 'النظام', groupEn: 'System' },
  dashboard: { labelAr: 'لوحة التحكم الرئيسية', labelEn: 'Dashboard Overview', groupAr: 'الرئيسية', groupEn: 'Home' },
  shifts: { labelAr: 'إدارة الورديات وفتح وردية', labelEn: 'Shifts & Register', groupAr: 'المبيعات', groupEn: 'Sales' },
  pos: { labelAr: 'شاشة البيع (POS)', labelEn: 'Point of Sale', groupAr: 'المبيعات', groupEn: 'Sales' },
  sales: { labelAr: 'سجل فواتير المبيعات', labelEn: 'Sales Invoices', groupAr: 'المبيعات', groupEn: 'Sales' },
  offers: { labelAr: 'عروض وتخفيضات', labelEn: 'Offers & Discounts', groupAr: 'المبيعات', groupEn: 'Sales' },
  purchases: { labelAr: 'إدارة المشتريات', labelEn: 'Purchase Invoices', groupAr: 'المشتريات', groupEn: 'Purchases' },
  treasury: { labelAr: 'يومية الخزينة', labelEn: 'Treasury Journal', groupAr: 'المالية', groupEn: 'Finance' },
  'dosage-shortcuts': { labelAr: 'اختصارات الجرعة', labelEn: 'Dosage Shortcuts', groupAr: 'الأصناف', groupEn: 'Catalog' },
  'rasd-alerts': { labelAr: 'تبليغات رصد', labelEn: 'Rasd Alerts', groupAr: 'التنبيهات', groupEn: 'Alerts' },
  shelves: { labelAr: 'إدارة الرفوف', labelEn: 'Shelves', groupAr: 'الأصناف', groupEn: 'Catalog' },
  categories: { labelAr: 'التصنيفات', labelEn: 'Categories', groupAr: 'الأصناف', groupEn: 'Catalog' },
  products: { labelAr: 'إدارة الأصناف', labelEn: 'Products', groupAr: 'الأصناف', groupEn: 'Catalog' },
  'near-expiry': { labelAr: 'قرب انتهاء الصلاحية', labelEn: 'Near Expiry', groupAr: 'الأصناف', groupEn: 'Catalog' },
  'active-ingredients': { labelAr: 'المواد الفعالة', labelEn: 'Active Ingredients', groupAr: 'الأصناف', groupEn: 'Catalog' },
  'stock-in': { labelAr: 'إذن إضافة جديد', labelEn: 'Stock In Voucher', groupAr: 'الحركات المخزنية', groupEn: 'Inventory' },
  'stock-out': { labelAr: 'إذن صرف جديد', labelEn: 'Stock Out Voucher', groupAr: 'الحركات المخزنية', groupEn: 'Inventory' },
  'stock-count': { labelAr: 'جرد جديد', labelEn: 'New Stock Count', groupAr: 'الحركات المخزنية', groupEn: 'Inventory' },
  'damaged-stock': { labelAr: 'المخزون التالف', labelEn: 'Damaged Stock', groupAr: 'الحركات المخزنية', groupEn: 'Inventory' },
  customers: { labelAr: 'إدارة العملاء', labelEn: 'Customers', groupAr: 'المبيعات', groupEn: 'Sales' },
  'payment-methods': { labelAr: 'طرق الدفع', labelEn: 'Payment Methods', groupAr: 'الإعدادات', groupEn: 'Settings' },
  'sales-returns': { labelAr: 'مرتجعات المبيعات', labelEn: 'Sales Returns', groupAr: 'المبيعات', groupEn: 'Sales' },
  suppliers: { labelAr: 'إدارة الموردين', labelEn: 'Suppliers', groupAr: 'المشتريات', groupEn: 'Purchases' },
  'purchase-returns': { labelAr: 'مرتجعات المشتريات', labelEn: 'Purchase Returns', groupAr: 'المشتريات', groupEn: 'Purchases' },
  'item-barcodes': { labelAr: 'أكواد الأصناف', labelEn: 'Item Barcodes', groupAr: 'المشتريات', groupEn: 'Purchases' },
  accounting: { labelAr: 'الحسابات والأرباح', labelEn: 'Accounting & P&L', groupAr: 'المالية', groupEn: 'Finance' },
  expenses: { labelAr: 'إدارة المصروفات', labelEn: 'Expenses', groupAr: 'المالية', groupEn: 'Finance' },
  reports: { labelAr: 'التقارير والتحليلات', labelEn: 'Sales Analytics', groupAr: 'التقارير', groupEn: 'Reports' },
  'reports-purchases': { labelAr: 'تقرير المشتريات', labelEn: 'Purchases Report', groupAr: 'التقارير', groupEn: 'Reports' },
  'reports-sales-returns': { labelAr: 'تقرير مرتجع المبيعات', labelEn: 'Sales Returns Report', groupAr: 'التقارير', groupEn: 'Reports' },
  'reports-purchase-returns': { labelAr: 'تقرير مرتجع المشتريات', labelEn: 'Purchase Returns Report', groupAr: 'التقارير', groupEn: 'Reports' },
  'reports-stock-vouchers': { labelAr: 'تقرير أذون الإضافة والصرف', labelEn: 'Stock Vouchers Report', groupAr: 'التقارير', groupEn: 'Reports' },
  'reports-item-card': { labelAr: 'حركة الجرد (كارت الصنف)', labelEn: 'Item Card Ledger', groupAr: 'التقارير', groupEn: 'Reports' },
  'reports-profits': { labelAr: 'تقرير الأرباح', labelEn: 'Profits Report', groupAr: 'التقارير', groupEn: 'Reports' },
  'reports-inventory': { labelAr: 'تقرير المخزون', labelEn: 'Inventory Report', groupAr: 'التقارير', groupEn: 'Reports' },
  'reports-top-selling': { labelAr: 'الأصناف الأكثر مبيعاً', labelEn: 'Top Selling Items', groupAr: 'التقارير', groupEn: 'Reports' },
  'reports-cashier': { labelAr: 'تقرير أداء الكاشير', labelEn: 'Cashier Performance', groupAr: 'التقارير', groupEn: 'Reports' },
  'reports-treasury': { labelAr: 'تقرير الخزينة', labelEn: 'Treasury Report', groupAr: 'التقارير', groupEn: 'Reports' },
  'reports-batches': { labelAr: 'تقرير الدُفعات والصلاحية', labelEn: 'Batches & Expiry', groupAr: 'التقارير', groupEn: 'Reports' },
  'reports-shifts': { labelAr: 'سجل الورديات', labelEn: 'Shifts Log', groupAr: 'التقارير', groupEn: 'Reports' },
  'reports-vouchers-log': { labelAr: 'سجل الأذون', labelEn: 'Vouchers Log', groupAr: 'التقارير', groupEn: 'Reports' },
  'reports-counts-log': { labelAr: 'سجل الجرد', labelEn: 'Counts Log', groupAr: 'التقارير', groupEn: 'Reports' },
  'store-settings': { labelAr: 'إعدادات المتجر والدولة', labelEn: 'Store Settings', groupAr: 'الإعدادات', groupEn: 'Settings' },
  integrations: { labelAr: 'بوابة التكاملات وواجهات الربط', labelEn: 'API Integrations', groupAr: 'الإعدادات', groupEn: 'Settings' },
  backup: { labelAr: 'النسخ الاحتياطي والاستعادة', labelEn: 'Backup & Restore', groupAr: 'الإعدادات', groupEn: 'Settings' },
  'data-import': { labelAr: 'استيراد البيانات ونقل الأصناف', labelEn: 'Data Import & Migration', groupAr: 'الإعدادات', groupEn: 'Settings' },
  'print-templates': { labelAr: 'قوالب الطباعة والتقارير', labelEn: 'Print & Report Templates', groupAr: 'الإعدادات', groupEn: 'Settings' },
  activation: { labelAr: 'التفعيل', labelEn: 'Activation', groupAr: 'الإعدادات', groupEn: 'Settings' },
  users: { labelAr: 'إدارة المستخدمين', labelEn: 'Users', groupAr: 'المستخدمون', groupEn: 'Users' },
  roles: { labelAr: 'الأدوار الوظيفية', labelEn: 'Job Roles', groupAr: 'الصلاحيات', groupEn: 'Permissions' },
  'activity-log': { labelAr: 'سجل نشاط المستخدمين', labelEn: 'Activity Log', groupAr: 'المستخدمون', groupEn: 'Users' },
  'menu-structure': { labelAr: 'إدارة بنية القوائم', labelEn: 'Menu Structure', groupAr: 'الإعدادات', groupEn: 'Settings' },
  'menu-permissions': { labelAr: 'صلاحيات القوائم', labelEn: 'Menu Permissions', groupAr: 'الصلاحيات', groupEn: 'Permissions' },
  units: { labelAr: 'وحدات القياس', labelEn: 'Measurement Units', groupAr: 'الإعدادات', groupEn: 'Settings' },
  'tax-types': { labelAr: 'أنواع الضرائب', labelEn: 'Tax Types', groupAr: 'الإعدادات', groupEn: 'Settings' },
};

export const ALL_VIEW_IDS: ViewId[] = Object.keys(ALL_VIEWS_META).filter((k) => k !== 'login') as ViewId[];
