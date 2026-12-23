export type Language = 'ar' | 'en';
export type ThemeMode = 'light' | 'dark';

export type CountryCode = 'EG' | 'SA';

export type UserRole = string;

export type ViewId =
  | 'login'
  | 'dashboard'
  | 'shifts'
  | 'pos'
  | 'sales'
  | 'offers'
  | 'purchases'
  | 'treasury'
  | 'dosage-shortcuts'
  | 'rasd-alerts'
  | 'shelves'
  | 'categories'
  | 'products'
  | 'near-expiry'
  | 'active-ingredients'
  | 'stock-in'
  | 'stock-out'
  | 'stock-count'
  | 'damaged-stock'
  | 'customers'
  | 'payment-methods'
  | 'sales-returns'
  | 'suppliers'
  | 'purchase-returns'
  | 'item-barcodes'
  | 'expenses'
  | 'reports'
  | 'reports-purchases'
  | 'reports-sales-returns'
  | 'reports-purchase-returns'
  | 'reports-stock-vouchers'
  | 'reports-item-card'
  | 'reports-profits'
  | 'reports-inventory'
  | 'reports-top-selling'
  | 'reports-cashier'
  | 'reports-treasury'
  | 'reports-batches'
  | 'reports-shifts'
  | 'reports-vouchers-log'
  | 'reports-counts-log'
  | 'store-settings'
  | 'users'
  | 'activity-log'
  | 'menu-structure'
  | 'menu-permissions'
  | 'roles'
  | 'units'
  | 'tax-types'
  | 'integrations'
  | 'backup'
  | 'activation'
  | 'print-templates'
  | 'data-import'
  | 'accounting';

export interface ProductBarcode {
  id: string;
  code: string;
  type: 'internal' | 'gtin' | 'regulatory';
  label?: string;
  isPrimary?: boolean;
}

export interface ProductExtraUnit {
  id: string;
  unitId: string;
  unitName: string;
  relationType: 'larger' | 'smaller';
  factor: number;
  sellPrice?: number;
  buyPrice?: number;
}

export interface ProductBatch {
  id: string;
  batchNumber: string;
  qty: number;
  productionDate: string;
  expiryDate: string;
}

export interface Product {
  id: string;
  barcode: string;
  nameAr: string;
  nameEn: string;
  categoryId: string;
  activeIngredientId: string;
  shelfId: string;
  unitId: string;
  buyPrice: number;
  sellPrice: number;
  stock: number;
  minStock: number;
  batchNumber: string;
  productionDate?: string;
  expiryDate: string;
  taxId: string;
  dosageDefaultId?: string;
  requiresPrescription?: boolean;
  coldStorage?: boolean;
  controlled?: boolean;
  manufacturer?: string;
  strength?: string;
  dosageForm?: string;
  indications?: string;
  gtin?: string;
  itemCode?: string;
  imageUrl?: string;
  active?: boolean;
  extraBarcodes?: ProductBarcode[];
  extraUnits?: ProductExtraUnit[];
  alternativeIds?: string[];
  batches?: ProductBatch[];
}

export interface Category {
  id: string;
  code: string;
  nameAr: string;
  nameEn: string;
  taxRate: number;
  active: boolean;
}

export interface Shelf {
  id: string;
  code: string;
  nameAr: string;
  nameEn: string;
  location: string;
  capacity: number;
  active: boolean;
}

export interface ActiveIngredient {
  id: string;
  name: string;
  therapeuticClass: string;
  pregnancyCategory: 'A' | 'B' | 'C' | 'D' | 'X' | 'N/A';
  alternativesCount: number;
  active: boolean;
}

export interface UnitItem {
  id: string;
  code: string;
  nameAr: string;
  symbol: string;
  allowsSubUnit: boolean;
  active: boolean;
}

export interface TaxType {
  id: string;
  code: string;
  nameAr: string;
  rate: number;
  appliesTo: string;
  active: boolean;
  isDefault?: boolean;
}

export interface PaymentMethod {
  id: string;
  nameAr: string;
  nameEn: string;
  type: 'cash' | 'card' | 'wallet' | 'credit' | 'insurance';
  accountName: string;
  feePercent: number;
  active: boolean;
}

export interface DosageShortcut {
  id: string;
  code: string;
  shortcut: string;
  textAr: string;
  textEn: string;
  active: boolean;
}

export interface OfferItem {
  id: string;
  nameAr: string;
  scope: string;
  discountType: 'percent' | 'fixed';
  discountValue: number;
  endDate: string;
  active: boolean;
}

export interface Customer {
  id: string;
  name: string;
  phone: string;
  email?: string;
  totalPurchases: number;
  balanceDue: number;
  insuranceProvider?: string;
  notes?: string;
  status: 'active' | 'credit' | 'inactive';
}

export interface Supplier {
  id: string;
  name: string;
  contactPerson: string;
  phone: string;
  totalSupplied: number;
  balanceDue: number;
  email?: string;
  city?: string;
}

export interface InvoiceItem {
  productId: string;
  nameAr: string;
  barcode: string;
  qty: number;
  unitPrice: number;
  costPrice: number;
  discount: number;
  dosageNote?: string;
  batchId?: string;
  batchNumber?: string;
  expiryDate?: string;
}

export interface SaleInvoice {
  id: string;
  number: string;
  customerId: string;
  customerName: string;
  date: string;
  time: string;
  items: InvoiceItem[];
  subtotal: number;
  discount: number;
  taxAmount: number;
  total: number;
  profit: number;
  paymentMethodId: string;
  paymentMethodName: string;
  cashierId: string;
  cashierName: string;
  status: 'paid' | 'credit' | 'returned' | 'partial';
  whatsappSent?: boolean;
  emailSent?: boolean;
  sentToPhone?: string;
  sentToEmail?: string;
}

export interface PurchaseInvoice {
  id: string;
  number: string;
  supplierId: string;
  supplierName: string;
  supplierInvoiceRef?: string;
  date: string;
  items: {
    productId: string;
    nameAr: string;
    qty: number;
    unitCost: number;
    batchNumber: string;
    productionDate?: string;
    expiryDate: string;
  }[];
  subtotal?: number;
  discount?: number;
  discountType?: 'fixed' | 'percent';
  taxRate?: number;
  taxAmount?: number;
  totalCost: number;
  paidAmount: number;
  paymentMethod?: string;
  status: 'paid' | 'partial' | 'credit';
  notes?: string;
  createdBy: string;
}

export interface ReturnLineItem {
  productId: string;
  nameAr: string;
  qty: number;
  unitPrice: number;
}

export interface ReturnRecord {
  id: string;
  number: string;
  kind: 'sale' | 'purchase';
  refInvoiceNumber: string;
  partyName: string;
  date: string;
  productId: string;
  productName: string;
  qty: number;
  items?: ReturnLineItem[];
  subtotal?: number;
  discount?: number;
  taxRate?: number;
  taxAmount?: number;
  amount: number;
  reason: string;
  createdBy: string;
}

export interface StockVoucher {
  id: string;
  number: string;
  kind: 'in' | 'out' | 'damaged';
  date: string;
  productId: string;
  productName: string;
  batchNumber: string;
  qty: number;
  value: number;
  reason: string;
  createdBy: string;
}

export interface StockCountRecord {
  id: string;
  number: string;
  date: string;
  scope: string;
  itemsCounted: number;
  varianceUnits: number;
  varianceValue: number;
  notes: string;
  createdBy: string;
  details: { productId: string; nameAr: string; systemQty: number; actualQty: number; diff: number }[];
}

export interface ExpenseRecord {
  id: string;
  number: string;
  date: string;
  category: string;
  description: string;
  amount: number;
  createdBy: string;
}

export interface TreasuryEntry {
  id: string;
  number: string;
  date: string;
  time: string;
  type: 'in' | 'out';
  description: string;
  amount: number;
  balanceAfter: number;
  source: string;
  createdBy: string;
}

export interface ShiftSession {
  id: string;
  userId: string;
  userName: string;
  roleLabel: string;
  openedAt: string;
  closedAt?: string;
  openingCash: number;
  invoicesCount: number;
  totalSales: number;
  cashCollected: number;
  status: 'open' | 'closed';
  actualCash?: number;
  expectedCash?: number;
  cashVariance?: number;
  closeNotes?: string;
}

export interface RasdAlert {
  id: string;
  number: string;
  productName: string;
  batchNumber: string;
  alertType: 'recall' | 'suspicion' | 'expiry_notice' | 'price_update';
  description: string;
  date: string;
  status: 'pending' | 'reviewed' | 'resolved';
}

export interface AppUser {
  id: string;
  name: string;
  email: string;
  password?: string;
  role: UserRole;
  roleLabelAr: string;
  roleLabelEn: string;
  branch: string;
  lastLogin: string;
  active: boolean;
  initials: string;
}

export interface ActivityLog {
  id: string;
  timestamp: string;
  userName: string;
  action: string;
  module: string;
  details: string;
  severity: 'info' | 'success' | 'warning';
}

export interface MenuGroupConfig {
  id: string;
  labelAr: string;
  labelEn: string;
  icon?: string;
  order: number;
  visible: boolean;
  isSystem?: boolean;
}

export interface MenuItemConfig {
  id: string;
  viewId: ViewId;
  groupId: string;
  labelAr: string;
  labelEn: string;
  icon: string;
  routePath: string;
  order: number;
  visible: boolean;
}

export interface RoleDef {
  id: string;
  code: string;
  nameAr: string;
  nameEn: string;
  description: string;
  color: string;
  isSystem: boolean;
  active: boolean;
}

export interface BrandLogosConfig {
  loadingLogo?: string;
  faviconLogo?: string;
  sidebarLogo?: string;
  loginLogo?: string;
  printLogo?: string;
}

export interface LicenseHistoryEntry {
  id: string;
  date: string;
  action: 'activated' | 'renewed' | 'trial_started' | 'plan_changed' | 'expired';
  plan: 'trial' | 'basic' | 'pro' | 'enterprise';
  licenseKey: string;
  expiryDate: string;
  note: string;
}

export interface LicenseActivationState {
  status: 'active' | 'trial' | 'expired' | 'suspended';
  plan: 'trial' | 'basic' | 'pro' | 'enterprise';
  licenseKey: string;
  pharmacyName: string;
  branchName: string;
  ownerName: string;
  phone: string;
  city: string;
  maxBranches: number;
  maxUsers: number;
  issuedAt: string;
  activatedAt: string;
  expiryDate: string;
  deviceId: string;
  lastCheckedAt: string;
  history: LicenseHistoryEntry[];
}

export interface LicenseClient {
  id: string;
  pharmacyName: string;
  ownerName: string;
  phone: string;
  email?: string;
  city: string;
  branchName: string;
  plan: 'trial' | 'basic' | 'pro' | 'enterprise';
  status: 'active' | 'trial' | 'expired' | 'suspended';
  licenseKey: string;
  deviceId: string;
  maxBranches: number;
  maxUsers: number;
  issuedAt: string;
  expiryDate: string;
  pricePaid: number;
  notes?: string;
}

export interface StoreSettings {
  country: CountryCode;
  storeNameAr: string;
  storeNameEn: string;
  branchName: string;
  phone: string;
  address: string;
  taxNumber: string;
  licenseNumber: string;
  currencyAr: string;
  currencyEn: string;
  receiptFooterAr: string;
  receiptFooterEn: string;
  autoPrintReceipt: boolean;
  enableLowStockAlerts: boolean;
  nearExpiryDaysThreshold: number;
  loginBgImage?: string;
  requireReturnPin?: boolean;
  returnPin?: string;
  licenseWarningDays?: number;
  enforceFefo?: boolean;
  logos?: BrandLogosConfig;
}

export interface OtherRevenueRecord {
  id: string;
  number: string;
  date: string;
  category: string;
  description: string;
  amount: number;
  paymentMethod: string;
  notes?: string;
  createdBy: string;
}

export interface EmployeePayrollRecord {
  id: string;
  employeeName: string;
  jobTitle: string;
  month: string; // YYYY-MM
  baseSalary: number;
  bonuses: number;
  deductions: number;
  netSalary: number;
  status: 'paid' | 'pending';
  paidDate?: string;
  notes?: string;
  createdBy: string;
}

export interface FixedAssetRecord {
  id: string;
  name: string;
  category: string;
  purchaseDate: string; // YYYY-MM-DD
  purchaseCost: number;
  salvageValue: number;
  usefulLifeMonths: number;
  notes?: string;
}

export interface PrintTemplatesConfig {
  thermal: {
    paperWidth: '80mm' | '58mm';
    accentColor: string;
    fontSizePx: number;
    showLogo: boolean;
    logoHeightPx: number;
    showBranch: boolean;
    showAddress: boolean;
    showPhone: boolean;
    showTaxNumber: boolean;
    showLicenseNumber: boolean;
    showEInvoiceBadge: boolean;
    showCashier: boolean;
    showCustomer: boolean;
    showDosageNotes: boolean;
    showQrCode: boolean;
    qrCaptionAr: string;
    qrCaptionEn: string;
    footerAr: string;
    footerEn: string;
    thanksAr: string;
    thanksEn: string;
  };
  a4Invoice: {
    accentColor: string;
    secondaryColor: string;
    titleAr: string;
    titleEn: string;
    showLogo: boolean;
    showBranch: boolean;
    showAddress: boolean;
    showPhone: boolean;
    showTaxNumber: boolean;
    showLicenseNumber: boolean;
    showEInvoiceBadge: boolean;
    showQrCode: boolean;
    qrCaptionAr: string;
    qrCaptionEn: string;
    showSignatures: boolean;
    sigRightAr: string;
    sigLeftAr: string;
    footerAr: string;
    footerEn: string;
  };
  reports: {
    accentColor: string;
    tableHeaderColor: string;
    defaultOrientation: 'auto' | 'portrait' | 'landscape';
    fontSizePx: number;
    showLogo: boolean;
    showBranch: boolean;
    showPrintDate: boolean;
    showUserName: boolean;
    showRowCount: boolean;
    showKpis: boolean;
    stripedRows: boolean;
    borderedCells: boolean;
    showSignatures: boolean;
    sigRightAr: string;
    sigLeftAr: string;
    footerAr: string;
    footerEn: string;
  };
  barcodes: {
    columnsPerRow: 2 | 3 | 4;
    showStoreName: boolean;
    showPrice: boolean;
    showExpiryDate: boolean;
    priceColor: string;
  };
  certificate: {
    accentColor: string;
    badgeAr: string;
    badgeEn: string;
    issuerName: string;
    issuerUnitAr: string;
    issuerUnitEn: string;
    noteAr: string;
    noteEn: string;
    showQrCode: boolean;
  };
}

export interface HeldCart {
  id: string;
  label: string;
  createdAt: string;
  customerId: string;
  items: InvoiceItem[];
}

export interface NavIntent {
  search?: string;
  productStatus?: 'all' | 'low' | 'expiry';
  highlightProductId?: string;
  selectedRoleId?: string;
}

export interface ToastMessage {
  id: string;
  text: string;
  tone: 'success' | 'info' | 'warning' | 'error';
}

export type IntegrationCategory = 'payment' | 'einvoice' | 'regulatory' | 'messaging' | 'cloud';

export interface ApiIntegrationConfig {
  id: string;
  country: CountryCode;
  category: IntegrationCategory;
  providerCode: string;
  providerNameAr: string;
  providerNameEn: string;
  descriptionAr: string;
  descriptionEn: string;
  icon: string;
  enabled: boolean;
  environment: 'sandbox' | 'live';
  baseUrl: string;
  apiKey: string;
  apiSecret: string;
  merchantId?: string;
  senderId?: string;
  webhookUrl?: string;
  lastTestedAt?: string;
  lastTestStatus?: 'ok' | 'error';
  lastTestMessage?: string;
}

export interface InvoiceMessagingConfig {
  autoSendWhatsapp: boolean;
  autoSendEmail: boolean;
  whatsappMode: 'web' | 'api';
  whatsappTemplateAr: string;
  emailSubjectAr: string;
  emailTemplateAr: string;
  includeEInvoiceLink: boolean;
}

export interface AutoBackupConfig {
  enabled: boolean;
  frequency: '6h' | '12h' | 'daily' | 'weekly';
  timeHHMM: string;
  dayOfWeek: number; // 0 = Sun .. 6 = Sat
  retentionCount: number;
  includeIntegrations: boolean;
  lastRunAt?: string;
  lastRunSlot?: string;
}

export interface BackupSnapshot {
  id: string;
  timestamp: string;
  type: 'manual' | 'auto';
  sizeBytes: number;
  counts: {
    products: number;
    sales: number;
    customers: number;
    users: number;
  };
  label: string;
  payloadJson: string;
}

export interface PharmacyState {
  storeSettings: StoreSettings;
  products: Product[];
  categories: Category[];
  shelves: Shelf[];
  activeIngredients: ActiveIngredient[];
  units: UnitItem[];
  taxTypes: TaxType[];
  paymentMethods: PaymentMethod[];
  dosageShortcuts: DosageShortcut[];
  offers: OfferItem[];
  customers: Customer[];
  suppliers: Supplier[];
  sales: SaleInvoice[];
  purchases: PurchaseInvoice[];
  returns: ReturnRecord[];
  stockVouchers: StockVoucher[];
  stockCounts: StockCountRecord[];
  expenses: ExpenseRecord[];
  treasury: TreasuryEntry[];
  treasuryBalance: number;
  shifts: ShiftSession[];
  rasdAlerts: RasdAlert[];
  users: AppUser[];
  activityLogs: ActivityLog[];
  menuGroups: MenuGroupConfig[];
  menuItems: MenuItemConfig[];
  roles: RoleDef[];
  rolePermissions: Record<string, ViewId[]>;
  heldCarts: HeldCart[];
  integrations: ApiIntegrationConfig[];
  invoiceMessaging: Record<CountryCode, InvoiceMessagingConfig>;
  autoBackup: AutoBackupConfig;
  backupHistory: BackupSnapshot[];
  licenseState?: LicenseActivationState;
  vendorClients?: LicenseClient[];
  printTemplates?: PrintTemplatesConfig;
  otherRevenues?: OtherRevenueRecord[];
  payrolls?: EmployeePayrollRecord[];
  fixedAssets?: FixedAssetRecord[];
}
