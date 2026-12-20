export type Language = 'ar' | 'en';
export type ThemeMode = 'light' | 'dark';

export type UserRole = 'admin' | 'senior_pharmacist' | 'pharmacist' | 'cashier';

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
  | 'units'
  | 'tax-types';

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
  expiryDate: string; // YYYY-MM-DD
  taxId: string;
  dosageDefaultId?: string;
  requiresPrescription?: boolean;
  manufacturer?: string;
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
}

export interface SaleInvoice {
  id: string;
  number: string;
  customerId: string;
  customerName: string;
  date: string; // YYYY-MM-DD
  time: string; // HH:mm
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
}

export interface PurchaseInvoice {
  id: string;
  number: string;
  supplierId: string;
  supplierName: string;
  date: string;
  items: { productId: string; nameAr: string; qty: number; unitCost: number; batchNumber: string; expiryDate: string }[];
  totalCost: number;
  paidAmount: number;
  status: 'paid' | 'partial' | 'credit';
  createdBy: string;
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
  order: number;
  visible: boolean;
}

export interface StoreSettings {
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
}

export interface HeldCart {
  id: string;
  label: string;
  createdAt: string;
  customerId: string;
  items: InvoiceItem[];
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
  rolePermissions: Record<UserRole, ViewId[]>;
  heldCarts: HeldCart[];
}
