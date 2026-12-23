import { Routes } from '@angular/router';
import { authGuard } from './core/guards/auth.guard';
import { shiftGuard } from './core/guards/shift.guard';
import { AppShellComponent } from './layout/app-shell.component';

export const routes: Routes = [
  {
    path: 'login',
    loadComponent: () => import('./features/auth/login.component').then((m) => m.LoginComponent),
  },
  {
    path: 'vendor-license-console',
    loadComponent: () =>
      import('./features/settings/vendor-license-console.component').then((m) => m.VendorLicenseConsoleComponent),
  },
  {
    path: '',
    component: AppShellComponent,
    canActivate: [authGuard],
    children: [
      { path: '', redirectTo: 'dashboard', pathMatch: 'full' },
      {
        path: 'dashboard',
        loadComponent: () => import('./features/dashboard/dashboard.component').then((m) => m.DashboardComponent),
      },
      {
        path: 'shifts',
        loadComponent: () => import('./features/shifts/shifts.component').then((m) => m.ShiftsComponent),
      },
      {
        path: 'pos',
        canActivate: [shiftGuard],
        loadComponent: () => import('./features/pos/pos.component').then((m) => m.PosComponent),
      },
      {
        path: 'sales',
        loadComponent: () => import('./features/operations/sales.component').then((m) => m.SalesComponent),
      },
      {
        path: 'offers',
        loadComponent: () => import('./features/operations/offers.component').then((m) => m.OffersComponent),
      },
      {
        path: 'purchases',
        loadComponent: () => import('./features/operations/purchases.component').then((m) => m.PurchasesComponent),
      },
      {
        path: 'treasury',
        loadComponent: () => import('./features/inventory/treasury.component').then((m) => m.TreasuryComponent),
      },
      {
        path: 'dosage-shortcuts',
        loadComponent: () => import('./features/operations/dosage-shortcuts.component').then((m) => m.DosageShortcutsComponent),
      },
      {
        path: 'rasd-alerts',
        loadComponent: () => import('./features/operations/rasd-alerts.component').then((m) => m.RasdAlertsComponent),
      },
      {
        path: 'shelves',
        loadComponent: () => import('./features/catalog/shelves.component').then((m) => m.ShelvesComponent),
      },
      {
        path: 'categories',
        loadComponent: () => import('./features/catalog/categories.component').then((m) => m.CategoriesComponent),
      },
      {
        path: 'products',
        loadComponent: () => import('./features/catalog/products.component').then((m) => m.ProductsComponent),
      },
      {
        path: 'near-expiry',
        loadComponent: () => import('./features/catalog/near-expiry.component').then((m) => m.NearExpiryComponent),
      },
      {
        path: 'active-ingredients',
        loadComponent: () => import('./features/catalog/active-ingredients.component').then((m) => m.ActiveIngredientsComponent),
      },
      {
        path: 'stock-in',
        data: { kind: 'in' },
        loadComponent: () => import('./features/inventory/stock-voucher.component').then((m) => m.StockVoucherComponent),
      },
      {
        path: 'stock-out',
        data: { kind: 'out' },
        loadComponent: () => import('./features/inventory/stock-voucher.component').then((m) => m.StockVoucherComponent),
      },
      {
        path: 'damaged-stock',
        data: { kind: 'damaged' },
        loadComponent: () => import('./features/inventory/stock-voucher.component').then((m) => m.StockVoucherComponent),
      },
      {
        path: 'stock-count',
        loadComponent: () => import('./features/inventory/stock-count.component').then((m) => m.StockCountComponent),
      },
      {
        path: 'customers',
        loadComponent: () => import('./features/operations/customers.component').then((m) => m.CustomersComponent),
      },
      {
        path: 'suppliers',
        loadComponent: () => import('./features/operations/suppliers.component').then((m) => m.SuppliersComponent),
      },
      {
        path: 'sales-returns',
        data: { kind: 'sale' },
        loadComponent: () => import('./features/operations/returns.component').then((m) => m.ReturnsComponent),
      },
      {
        path: 'purchase-returns',
        data: { kind: 'purchase' },
        loadComponent: () => import('./features/operations/returns.component').then((m) => m.ReturnsComponent),
      },
      {
        path: 'item-barcodes',
        loadComponent: () => import('./features/catalog/item-barcodes.component').then((m) => m.ItemBarcodesComponent),
      },
      {
        path: 'expenses',
        loadComponent: () => import('./features/inventory/expenses.component').then((m) => m.ExpensesComponent),
      },
      {
        path: 'payment-methods',
        loadComponent: () => import('./features/settings/payment-methods.component').then((m) => m.PaymentMethodsComponent),
      },
      // 15 Report routes powered by single data-driven ReportsComponent
      { path: 'reports', data: { view: 'reports' }, loadComponent: () => import('./features/reports/reports.component').then((m) => m.ReportsComponent) },
      { path: 'reports-purchases', data: { view: 'reports-purchases' }, loadComponent: () => import('./features/reports/reports.component').then((m) => m.ReportsComponent) },
      { path: 'reports-sales-returns', data: { view: 'reports-sales-returns' }, loadComponent: () => import('./features/reports/reports.component').then((m) => m.ReportsComponent) },
      { path: 'reports-purchase-returns', data: { view: 'reports-purchase-returns' }, loadComponent: () => import('./features/reports/reports.component').then((m) => m.ReportsComponent) },
      { path: 'reports-stock-vouchers', data: { view: 'reports-stock-vouchers' }, loadComponent: () => import('./features/reports/reports.component').then((m) => m.ReportsComponent) },
      { path: 'reports-item-card', data: { view: 'reports-item-card' }, loadComponent: () => import('./features/reports/reports.component').then((m) => m.ReportsComponent) },
      { path: 'reports-profits', data: { view: 'reports-profits' }, loadComponent: () => import('./features/reports/reports.component').then((m) => m.ReportsComponent) },
      { path: 'reports-inventory', data: { view: 'reports-inventory' }, loadComponent: () => import('./features/reports/reports.component').then((m) => m.ReportsComponent) },
      { path: 'reports-top-selling', data: { view: 'reports-top-selling' }, loadComponent: () => import('./features/reports/reports.component').then((m) => m.ReportsComponent) },
      { path: 'reports-cashier', data: { view: 'reports-cashier' }, loadComponent: () => import('./features/reports/reports.component').then((m) => m.ReportsComponent) },
      { path: 'reports-treasury', data: { view: 'reports-treasury' }, loadComponent: () => import('./features/reports/reports.component').then((m) => m.ReportsComponent) },
      { path: 'reports-batches', data: { view: 'reports-batches' }, loadComponent: () => import('./features/reports/reports.component').then((m) => m.ReportsComponent) },
      { path: 'reports-shifts', data: { view: 'reports-shifts' }, loadComponent: () => import('./features/reports/reports.component').then((m) => m.ReportsComponent) },
      { path: 'reports-vouchers-log', data: { view: 'reports-vouchers-log' }, loadComponent: () => import('./features/reports/reports.component').then((m) => m.ReportsComponent) },
      { path: 'reports-counts-log', data: { view: 'reports-counts-log' }, loadComponent: () => import('./features/reports/reports.component').then((m) => m.ReportsComponent) },
      // System & Settings
      {
        path: 'store-settings',
        loadComponent: () => import('./features/settings/store-settings.component').then((m) => m.StoreSettingsComponent),
      },
      {
        path: 'users',
        loadComponent: () => import('./features/settings/users.component').then((m) => m.UsersComponent),
      },
      {
        path: 'roles',
        loadComponent: () => import('./features/settings/roles.component').then((m) => m.RolesComponent),
      },
      {
        path: 'activity-log',
        loadComponent: () => import('./features/settings/activity-log.component').then((m) => m.ActivityLogComponent),
      },
      {
        path: 'menu-structure',
        loadComponent: () => import('./features/settings/menu-structure.component').then((m) => m.MenuStructureComponent),
      },
      {
        path: 'menu-permissions',
        loadComponent: () => import('./features/settings/menu-permissions.component').then((m) => m.MenuPermissionsComponent),
      },
      {
        path: 'units',
        loadComponent: () => import('./features/settings/units.component').then((m) => m.UnitsComponent),
      },
      {
        path: 'tax-types',
        loadComponent: () => import('./features/settings/tax-types.component').then((m) => m.TaxTypesComponent),
      },
      {
        path: 'integrations',
        loadComponent: () => import('./features/settings/integrations.component').then((m) => m.IntegrationsComponent),
      },
      {
        path: 'backup',
        loadComponent: () => import('./features/settings/backup.component').then((m) => m.BackupComponent),
      },
      {
        path: 'activation',
        loadComponent: () => import('./features/settings/activation.component').then((m) => m.ActivationComponent),
      },
      {
        path: 'print-templates',
        loadComponent: () =>
          import('./features/settings/print-templates.component').then((m) => m.PrintTemplatesComponent),
      },
      {
        path: 'data-import',
        loadComponent: () =>
          import('./features/settings/data-import.component').then((m) => m.DataImportComponent),
      },
      {
        path: 'accounting',
        loadComponent: () =>
          import('./features/finance/accounting.component').then((m) => m.AccountingComponent),
      },
    ],
  },
  { path: '**', redirectTo: 'dashboard' },
];
