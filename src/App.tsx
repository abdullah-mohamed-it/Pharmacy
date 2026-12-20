import React from 'react';
import { AppProvider, useApp } from './context/AppContext';
import { AppShell } from './components/layout/AppShell';
import { ToastContainer } from './components/ui/DataPrimitives';
import { LoginView } from './components/views/LoginView';
import { DashboardView } from './components/views/DashboardView';
import { PosView } from './components/views/PosView';
import { ShiftsView } from './components/views/ShiftsView';
import {
  SalesView,
  PurchasesView,
  ReturnsView,
  CustomersView,
  SuppliersView,
  OffersView,
  DosageShortcutsView,
  RasdAlertsView,
} from './components/views/OperationsViews';
import {
  ProductsView,
  CategoriesView,
  ShelvesView,
  ActiveIngredientsView,
  NearExpiryView,
  ItemBarcodesView,
} from './components/views/CatalogViews';
import {
  StockVoucherView,
  StockCountView,
  TreasuryView,
  ExpensesView,
} from './components/views/InventoryTreasuryViews';
import { ReportsRouterView } from './components/views/ReportsViews';
import {
  StoreSettingsView,
  UsersView,
  ActivityLogView,
  MenuStructureView,
  MenuPermissionsView,
  UnitsView,
  TaxTypesView,
  PaymentMethodsView,
} from './components/views/SettingsViews';

const AppRouter: React.FC = () => {
  const { activeView, currentUser } = useApp();

  if (activeView === 'login' || !currentUser) {
    return (
      <>
        <LoginView />
        <ToastContainer />
      </>
    );
  }

  const renderView = () => {
    switch (activeView) {
      case 'dashboard':
        return <DashboardView />;
      case 'pos':
        return <PosView />;
      case 'shifts':
        return <ShiftsView />;
      case 'sales':
        return <SalesView />;
      case 'purchases':
        return <PurchasesView />;
      case 'sales-returns':
        return <ReturnsView kind="sale" />;
      case 'purchase-returns':
        return <ReturnsView kind="purchase" />;
      case 'customers':
        return <CustomersView />;
      case 'suppliers':
        return <SuppliersView />;
      case 'offers':
        return <OffersView />;
      case 'dosage-shortcuts':
        return <DosageShortcutsView />;
      case 'rasd-alerts':
        return <RasdAlertsView />;
      case 'products':
        return <ProductsView />;
      case 'categories':
        return <CategoriesView />;
      case 'shelves':
        return <ShelvesView />;
      case 'active-ingredients':
        return <ActiveIngredientsView />;
      case 'near-expiry':
        return <NearExpiryView />;
      case 'item-barcodes':
        return <ItemBarcodesView />;
      case 'stock-in':
        return <StockVoucherView kind="in" />;
      case 'stock-out':
        return <StockVoucherView kind="out" />;
      case 'damaged-stock':
        return <StockVoucherView kind="damaged" />;
      case 'stock-count':
        return <StockCountView />;
      case 'treasury':
        return <TreasuryView />;
      case 'expenses':
        return <ExpensesView />;
      case 'reports':
      case 'reports-purchases':
      case 'reports-sales-returns':
      case 'reports-purchase-returns':
      case 'reports-stock-vouchers':
      case 'reports-item-card':
      case 'reports-profits':
      case 'reports-inventory':
      case 'reports-top-selling':
      case 'reports-cashier':
      case 'reports-treasury':
      case 'reports-batches':
      case 'reports-shifts':
      case 'reports-vouchers-log':
      case 'reports-counts-log':
        return <ReportsRouterView view={activeView} />;
      case 'store-settings':
        return <StoreSettingsView />;
      case 'users':
        return <UsersView />;
      case 'activity-log':
        return <ActivityLogView />;
      case 'menu-structure':
        return <MenuStructureView />;
      case 'menu-permissions':
        return <MenuPermissionsView />;
      case 'units':
        return <UnitsView />;
      case 'tax-types':
        return <TaxTypesView />;
      case 'payment-methods':
        return <PaymentMethodsView />;
      default:
        return <DashboardView />;
    }
  };

  return (
    <AppShell>
      {renderView()}
      <ToastContainer />
    </AppShell>
  );
};

export default function App() {
  return (
    <AppProvider>
      <AppRouter />
    </AppProvider>
  );
}
