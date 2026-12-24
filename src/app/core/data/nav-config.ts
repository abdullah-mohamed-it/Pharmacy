// Navigation metadata and view ID registry for sidebar, search, and permissions.
import { ViewId } from '../models/pharmacy.models';

export interface ViewMeta {
  labelAr: string;
  labelEn: string;
  groupAr: string;
  groupEn: string;
}

export const ALL_VIEWS_META: Record<ViewId, ViewMeta> = {
  "login": {
    "labelAr": "تسجيل الدخول",
    "labelEn": "Login",
    "groupAr": "النظام",
    "groupEn": "System"
  },
  "dashboard": {
    "labelAr": "لوحة التحكم الرئيسية",
    "labelEn": "Dashboard Overview",
    "groupAr": "الرئيسية",
    "groupEn": "Home"
  },
  "shifts": {
    "labelAr": "إدارة الورديات وفتح وردية",
    "labelEn": "Shifts & Register",
    "groupAr": "المبيعات",
    "groupEn": "Sales"
  },
  "pos": {
    "labelAr": "شاشة البيع (POS)",
    "labelEn": "Point of Sale",
    "groupAr": "المبيعات",
    "groupEn": "Sales"
  },
  "sales": {
    "labelAr": "سجل فواتير المبيعات",
    "labelEn": "Sales Invoices",
    "groupAr": "المبيعات",
    "groupEn": "Sales"
  },
  "offers": {
    "labelAr": "عروض وتخفيضات",
    "labelEn": "Offers & Discounts",
    "groupAr": "المبيعات",
    "groupEn": "Sales"
  },
  "purchases": {
    "labelAr": "إدارة المشتريات",
    "labelEn": "Purchase Invoices",
    "groupAr": "المشتريات",
    "groupEn": "Purchases"
  },
  "treasury": {
    "labelAr": "يومية الخزينة",
    "labelEn": "Treasury Journal",
    "groupAr": "المالية",
    "groupEn": "Finance"
  },
  "dosage-shortcuts": {
    "labelAr": "اختصارات الجرعة",
    "labelEn": "Dosage Shortcuts",
    "groupAr": "الأصناف",
    "groupEn": "Catalog"
  },
  "rasd-alerts": {
    "labelAr": "تبليغات رصد",
    "labelEn": "Rasd Alerts",
    "groupAr": "التنبيهات",
    "groupEn": "Alerts"
  },
  "shelves": {
    "labelAr": "إدارة الرفوف",
    "labelEn": "Shelves",
    "groupAr": "الأصناف",
    "groupEn": "Catalog"
  },
  "categories": {
    "labelAr": "التصنيفات",
    "labelEn": "Categories",
    "groupAr": "الأصناف",
    "groupEn": "Catalog"
  },
  "products": {
    "labelAr": "إدارة الأصناف",
    "labelEn": "Products",
    "groupAr": "الأصناف",
    "groupEn": "Catalog"
  },
  "near-expiry": {
    "labelAr": "قرب انتهاء الصلاحية",
    "labelEn": "Near Expiry",
    "groupAr": "الأصناف",
    "groupEn": "Catalog"
  },
  "active-ingredients": {
    "labelAr": "المواد الفعالة",
    "labelEn": "Active Ingredients",
    "groupAr": "الأصناف",
    "groupEn": "Catalog"
  },
  "stock-in": {
    "labelAr": "إذن إضافة جديد",
    "labelEn": "Stock In Voucher",
    "groupAr": "الحركات المخزنية",
    "groupEn": "Inventory"
  },
  "stock-out": {
    "labelAr": "إذن صرف جديد",
    "labelEn": "Stock Out Voucher",
    "groupAr": "الحركات المخزنية",
    "groupEn": "Inventory"
  },
  "stock-count": {
    "labelAr": "جرد جديد",
    "labelEn": "New Stock Count",
    "groupAr": "الحركات المخزنية",
    "groupEn": "Inventory"
  },
  "damaged-stock": {
    "labelAr": "المخزون التالف",
    "labelEn": "Damaged Stock",
    "groupAr": "الحركات المخزنية",
    "groupEn": "Inventory"
  },
  "customers": {
    "labelAr": "إدارة العملاء",
    "labelEn": "Customers",
    "groupAr": "المبيعات",
    "groupEn": "Sales"
  },
  "payment-methods": {
    "labelAr": "طرق الدفع",
    "labelEn": "Payment Methods",
    "groupAr": "الإعدادات",
    "groupEn": "Settings"
  },
  "sales-returns": {
    "labelAr": "مرتجعات المبيعات",
    "labelEn": "Sales Returns",
    "groupAr": "المبيعات",
    "groupEn": "Sales"
  },
  "suppliers": {
    "labelAr": "إدارة الموردين",
    "labelEn": "Suppliers",
    "groupAr": "المشتريات",
    "groupEn": "Purchases"
  },
  "purchase-returns": {
    "labelAr": "مرتجعات المشتريات",
    "labelEn": "Purchase Returns",
    "groupAr": "المشتريات",
    "groupEn": "Purchases"
  },
  "item-barcodes": {
    "labelAr": "أكواد الأصناف",
    "labelEn": "Item Barcodes",
    "groupAr": "المشتريات",
    "groupEn": "Purchases"
  },
  "accounting": {
    "labelAr": "الحسابات والأرباح",
    "labelEn": "Accounting & P&L",
    "groupAr": "المالية",
    "groupEn": "Finance"
  },
  "expenses": {
    "labelAr": "إدارة المصروفات",
    "labelEn": "Expenses",
    "groupAr": "المالية",
    "groupEn": "Finance"
  },
  "reports": {
    "labelAr": "التقارير والتحليلات",
    "labelEn": "Sales Analytics",
    "groupAr": "التقارير",
    "groupEn": "Reports"
  },
  "reports-purchases": {
    "labelAr": "تقرير المشتريات",
    "labelEn": "Purchases Report",
    "groupAr": "التقارير",
    "groupEn": "Reports"
  },
  "reports-sales-returns": {
    "labelAr": "تقرير مرتجع المبيعات",
    "labelEn": "Sales Returns Report",
    "groupAr": "التقارير",
    "groupEn": "Reports"
  },
  "reports-purchase-returns": {
    "labelAr": "تقرير مرتجع المشتريات",
    "labelEn": "Purchase Returns Report",
    "groupAr": "التقارير",
    "groupEn": "Reports"
  },
  "reports-stock-vouchers": {
    "labelAr": "تقرير أذون الإضافة والصرف",
    "labelEn": "Stock Vouchers Report",
    "groupAr": "التقارير",
    "groupEn": "Reports"
  },
  "reports-item-card": {
    "labelAr": "حركة الجرد (كارت الصنف)",
    "labelEn": "Item Card Ledger",
    "groupAr": "التقارير",
    "groupEn": "Reports"
  },
  "reports-profits": {
    "labelAr": "تقرير الأرباح",
    "labelEn": "Profits Report",
    "groupAr": "التقارير",
    "groupEn": "Reports"
  },
  "reports-inventory": {
    "labelAr": "تقرير المخزون",
    "labelEn": "Inventory Report",
    "groupAr": "التقارير",
    "groupEn": "Reports"
  },
  "reports-top-selling": {
    "labelAr": "الأصناف الأكثر مبيعاً",
    "labelEn": "Top Selling Items",
    "groupAr": "التقارير",
    "groupEn": "Reports"
  },
  "reports-cashier": {
    "labelAr": "تقرير أداء الكاشير",
    "labelEn": "Cashier Performance",
    "groupAr": "التقارير",
    "groupEn": "Reports"
  },
  "reports-treasury": {
    "labelAr": "تقرير الخزينة",
    "labelEn": "Treasury Report",
    "groupAr": "التقارير",
    "groupEn": "Reports"
  },
  "reports-batches": {
    "labelAr": "تقرير الدُفعات والصلاحية",
    "labelEn": "Batches & Expiry",
    "groupAr": "التقارير",
    "groupEn": "Reports"
  },
  "reports-shifts": {
    "labelAr": "سجل الورديات",
    "labelEn": "Shifts Log",
    "groupAr": "التقارير",
    "groupEn": "Reports"
  },
  "reports-vouchers-log": {
    "labelAr": "سجل الأذون",
    "labelEn": "Vouchers Log",
    "groupAr": "التقارير",
    "groupEn": "Reports"
  },
  "reports-counts-log": {
    "labelAr": "سجل الجرد",
    "labelEn": "Counts Log",
    "groupAr": "التقارير",
    "groupEn": "Reports"
  },
  "store-settings": {
    "labelAr": "إعدادات المتجر والدولة",
    "labelEn": "Store Settings",
    "groupAr": "الإعدادات",
    "groupEn": "Settings"
  },
  "integrations": {
    "labelAr": "بوابة التكاملات وواجهات الربط",
    "labelEn": "API Integrations",
    "groupAr": "الإعدادات",
    "groupEn": "Settings"
  },
  "backup": {
    "labelAr": "النسخ الاحتياطي والاستعادة",
    "labelEn": "Backup & Restore",
    "groupAr": "الإعدادات",
    "groupEn": "Settings"
  },
  "data-import": {
    "labelAr": "استيراد البيانات ونقل الأصناف",
    "labelEn": "Data Import & Migration",
    "groupAr": "الإعدادات",
    "groupEn": "Settings"
  },
  "print-templates": {
    "labelAr": "قوالب الطباعة والتقارير",
    "labelEn": "Print & Report Templates",
    "groupAr": "الإعدادات",
    "groupEn": "Settings"
  },
  "activation": {
    "labelAr": "التفعيل",
    "labelEn": "Activation",
    "groupAr": "الإعدادات",
    "groupEn": "Settings"
  },
  "users": {
    "labelAr": "إدارة المستخدمين",
    "labelEn": "Users",
    "groupAr": "المستخدمون",
    "groupEn": "Users"
  },
  "roles": {
    "labelAr": "الأدوار الوظيفية",
    "labelEn": "Job Roles",
    "groupAr": "الصلاحيات",
    "groupEn": "Permissions"
  },
  "activity-log": {
    "labelAr": "سجل نشاط المستخدمين",
    "labelEn": "Activity Log",
    "groupAr": "المستخدمون",
    "groupEn": "Users"
  },
  "menu-structure": {
    "labelAr": "إدارة بنية القوائم",
    "labelEn": "Menu Structure",
    "groupAr": "الإعدادات",
    "groupEn": "Settings"
  },
  "menu-permissions": {
    "labelAr": "صلاحيات القوائم",
    "labelEn": "Menu Permissions",
    "groupAr": "الصلاحيات",
    "groupEn": "Permissions"
  },
  "units": {
    "labelAr": "وحدات القياس",
    "labelEn": "Measurement Units",
    "groupAr": "الإعدادات",
    "groupEn": "Settings"
  },
  "tax-types": {
    "labelAr": "أنواع الضرائب",
    "labelEn": "Tax Types",
    "groupAr": "الإعدادات",
    "groupEn": "Settings"
  }
};

export const ALL_VIEW_IDS: ViewId[] = Object.keys(ALL_VIEWS_META) as ViewId[];
