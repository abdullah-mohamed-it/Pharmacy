import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  LockOpen,
  Minus,
  PauseCircle,
  PlayCircle,
  Plus,
  Printer,
  QrCode,
  ReceiptText,
  ShoppingCart,
  Trash2,
  X,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { InvoiceItem, Product, SaleInvoice } from '../../types/pharmacy';
import { formatMoney } from '../../utils/format';
import {
  BrandLogo,
  Modal,
  btnPrimaryCls,
  btnSecondaryCls,
  cardCls,
  inputCls,
} from '../ui/DataPrimitives';

export const PosView: React.FC = () => {
  const { state, lang, currentUser, openShift, setActiveView, completeSale, holdCart, removeHeldCart, notify, t } = useApp();

  const [openingCash, setOpeningCash] = useState('1500');
  const [query, setQuery] = useState('');
  const [catFilter, setCatFilter] = useState('all');
  const [cart, setCart] = useState<InvoiceItem[]>([]);
  const [customerId, setCustomerId] = useState(state.customers[0]?.id || 'cust-walk');
  const [paymentMethodId, setPaymentMethodId] = useState(state.paymentMethods[0]?.id || 'pm-cash');
  const [invoiceDiscount, setInvoiceDiscount] = useState('0');
  const [receiptInvoice, setReceiptInvoice] = useState<SaleInvoice | null>(null);
  const [heldModalOpen, setHeldModalOpen] = useState(false);

  const hasOpenShift = state.shifts.some((s) => s.status === 'open');

  const filteredProducts = useMemo(() => {
    const q = query.trim().toLowerCase();
    return state.products.filter((p) => {
      const catMatch = catFilter === 'all' || p.categoryId === catFilter;
      if (!catMatch) return false;
      if (!q) return true;
      return (
        p.nameAr.toLowerCase().includes(q) ||
        p.nameEn.toLowerCase().includes(q) ||
        p.barcode.toLowerCase().includes(q) ||
        p.batchNumber.toLowerCase().includes(q)
      );
    });
  }, [state.products, query, catFilter]);

  const addProduct = (product: Product) => {
    if (product.stock <= 0) {
      notify(t(`الرصيد غير متوفر للصنف ${product.nameAr}`, `Out of stock: ${product.nameEn}`), 'warning');
      return;
    }
    const defaultDosage = state.dosageShortcuts.find((d) => d.id === product.dosageDefaultId);
    setCart((prev) => {
      const idx = prev.findIndex((i) => i.productId === product.id);
      if (idx >= 0) {
        if (prev[idx].qty >= product.stock) {
          notify(t('تم الوصول للحد الأقصى للمتاح بالمخزون', 'Max available stock reached'), 'warning');
          return prev;
        }
        return prev.map((it, i) => (i === idx ? { ...it, qty: it.qty + 1 } : it));
      }
      return [
        ...prev,
        {
          productId: product.id,
          nameAr: product.nameAr,
          barcode: product.barcode,
          qty: 1,
          unitPrice: product.sellPrice,
          costPrice: product.buyPrice,
          discount: 0,
          dosageNote: defaultDosage ? (lang === 'ar' ? defaultDosage.textAr : defaultDosage.textEn) : '',
        },
      ];
    });
  };

  const handleBarcodeSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = query.trim();
    if (!q) return;
    const exact = state.products.find((p) => p.barcode === q);
    if (exact) {
      addProduct(exact);
      setQuery('');
    } else if (filteredProducts.length === 1) {
      addProduct(filteredProducts[0]);
      setQuery('');
    }
  };

  const updateQty = (productId: string, delta: number) => {
    const product = state.products.find((p) => p.id === productId);
    setCart((prev) =>
      prev
        .map((it) => {
          if (it.productId !== productId) return it;
          const next = it.qty + delta;
          if (product && next > product.stock) {
            notify(t('الكمية المطلوبة أكبر من المتاح', 'Requested qty exceeds stock'), 'warning');
            return it;
          }
          return { ...it, qty: next };
        })
        .filter((it) => it.qty > 0)
    );
  };

  const updateDosage = (productId: string, note: string) => {
    setCart((prev) => prev.map((it) => (it.productId === productId ? { ...it, dosageNote: note } : it)));
  };

  const removeLine = (productId: string) => {
    setCart((prev) => prev.filter((it) => it.productId !== productId));
  };

  const totals = useMemo(() => {
    const subtotal = cart.reduce((s, it) => s + it.unitPrice * it.qty - it.discount, 0);
    const discount = Math.max(0, Math.min(subtotal, parseFloat(invoiceDiscount) || 0));
    const taxAmount = cart.reduce((s, it) => {
      const p = state.products.find((x) => x.id === it.productId);
      const tx = state.taxTypes.find((x) => x.id === p?.taxId);
      const rate = tx?.rate || 0;
      return s + ((it.unitPrice * it.qty - it.discount) * rate) / 100;
    }, 0);
    const grandTotal = Math.max(0, subtotal - discount + taxAmount);
    return { subtotal, discount, taxAmount, grandTotal };
  }, [cart, invoiceDiscount, state.products, state.taxTypes]);

  const handleCheckout = () => {
    if (cart.length === 0) return;
    const inv = completeSale({
      customerId,
      items: cart,
      discount: totals.discount,
      taxAmount: totals.taxAmount,
      paymentMethodId,
    });
    if (inv) {
      setReceiptInvoice(inv);
      setCart([]);
      setInvoiceDiscount('0');
    }
  };

  const handleHoldCart = () => {
    if (cart.length === 0) return;
    const cust = state.customers.find((c) => c.id === customerId);
    holdCart(cust?.name || t('عميل معلق', 'Held Customer'), customerId, cart);
    setCart([]);
    setInvoiceDiscount('0');
  };

  const activePaymentMethods = state.paymentMethods.filter((pm) => pm.active);
  const presetCash = [500, 1000, 1500, 2000, 3000];

  if (!hasOpenShift) {
    return (
      <div className="min-h-[65vh] flex items-center justify-center p-4">
        <div className={`${cardCls} max-w-md w-full p-6 sm:p-8 space-y-5 shadow-lg`}>
          <div className="flex flex-col items-center text-center gap-3">
            <div className="w-14 h-14 rounded-2xl bg-[#FEF3C7] dark:bg-[#A14A05]/25 text-[#A14A05] dark:text-[#FCD34D] flex items-center justify-center">
              <AlertCircle className="w-7 h-7" />
            </div>
            <div className="space-y-1">
              <h2 className="text-lg font-bold text-[#191B23] dark:text-[#E1E2ED]">
                {t('يجب فتح وردية قبل بدء البيع', 'Open a Shift to Start Selling')}
              </h2>
              <p className="text-xs text-[#737686] dark:text-[#8D90A0] leading-relaxed">
                {t(
                  `لا توجد وردية مفتوحة حالياً. أدخل العهدة النقدية الافتتاحية باسم ${currentUser?.name || ''} لفتح الصندوق فوراً.`,
                  `No active shift is open. Enter the opening drawer cash for ${currentUser?.name || ''} to unlock POS.`
                )}
              </p>
            </div>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              openShift(Math.max(0, parseFloat(openingCash) || 0));
            }}
            className="space-y-4"
          >
            <div>
              <label className="block text-xs font-semibold text-[#424654] dark:text-[#C3C6D7] mb-1.5">
                {t('العهدة النقدية الافتتاحية بالدرج (ج.م)', 'Opening Drawer Cash (EGP)')}
              </label>
              <input
                type="number"
                min="0"
                step="50"
                required
                autoFocus
                value={openingCash}
                onChange={(e) => setOpeningCash(e.target.value)}
                className={`${inputCls} font-data text-lg font-bold py-2.5 text-center`}
              />
              <div className="flex flex-wrap justify-center gap-1.5 mt-2.5">
                {presetCash.map((amt) => (
                  <button
                    key={amt}
                    type="button"
                    onClick={() => setOpeningCash(String(amt))}
                    className={`px-2.5 py-1 text-[11px] font-data font-semibold rounded-lg border transition-colors cursor-pointer ${
                      openingCash === String(amt)
                        ? 'bg-[#0057D9] text-white border-[#0057D9]'
                        : 'border-[#DFE2F3] dark:border-[#323747] text-[#424654] dark:text-[#C3C6D7] hover:border-[#0057D9]'
                    }`}
                  >
                    {amt.toLocaleString('en-US')}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <button type="submit" className={`${btnPrimaryCls} w-full py-2.5 text-sm`}>
                <LockOpen className="w-4 h-4" />
                <span>{t('فتح الوردية والبدء في البيع', 'Open Shift & Start POS')}</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveView('shifts')}
                className={`${btnSecondaryCls} w-full py-2 text-xs`}
              >
                {t('الانتقال إلى شاشة إدارة الورديات', 'Go to Shifts Management')}
              </button>
            </div>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
      {/* Left / Main Catalog Panel */}
      <div className="xl:col-span-7 2xl:col-span-8 space-y-4">
        <div className={`${cardCls} p-4 space-y-3`}>
          <form onSubmit={handleBarcodeSubmit} className="flex gap-2">
            <div className="relative flex-1">
              <QrCode className="w-4 h-4 text-[#0057D9] absolute top-1/2 -translate-y-1/2 start-3 pointer-events-none" />
              <input
                type="search"
                autoFocus
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={t(
                  'امسح الباركود أو اكتب الاسم التجاري واضغط Enter...',
                  'Scan barcode or type medicine name and press Enter...'
                )}
                className={`${inputCls} ps-9 py-2.5`}
              />
            </div>
            {state.heldCarts.length > 0 && (
              <button
                type="button"
                onClick={() => setHeldModalOpen(true)}
                className={btnSecondaryCls}
              >
                <PauseCircle className="w-4 h-4 text-[#A14A05]" />
                <span>{t(`معلقة (${state.heldCarts.length})`, `Held (${state.heldCarts.length})`)}</span>
              </button>
            )}
          </form>

          {/* Category segmented filter */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            <button
              type="button"
              onClick={() => setCatFilter('all')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                catFilter === 'all'
                  ? 'bg-[#0057D9] text-white'
                  : 'bg-[#F2F3FE] dark:bg-[#1D2230] text-[#424654] dark:text-[#C3C6D7] hover:bg-[#DFE2F3] dark:hover:bg-[#272C3B]'
              }`}
            >
              {t('الكل', 'All')}
            </button>
            {state.categories
              .filter((c) => c.active)
              .map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setCatFilter(cat.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    catFilter === cat.id
                      ? 'bg-[#0057D9] text-white'
                      : 'bg-[#F2F3FE] dark:bg-[#1D2230] text-[#424654] dark:text-[#C3C6D7] hover:bg-[#DFE2F3] dark:hover:bg-[#272C3B]'
                  }`}
                >
                  {lang === 'ar' ? cat.nameAr : cat.nameEn}
                </button>
              ))}
          </div>
        </div>

        {/* Products Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
          {filteredProducts.map((p) => {
            const outOfStock = p.stock <= 0;
            const lowStock = !outOfStock && p.stock <= p.minStock;
            return (
              <button
                key={p.id}
                type="button"
                disabled={outOfStock}
                onClick={() => addProduct(p)}
                className={`text-start bg-white dark:bg-[#161B26] border border-[#DFE2F3] dark:border-[#272C3B] rounded-xl p-4 transition-all duration-150 flex flex-col justify-between gap-3 ${
                  outOfStock
                    ? 'opacity-50 cursor-not-allowed'
                    : 'hover:border-[#0057D9] hover:-translate-y-0.5 cursor-pointer'
                }`}
              >
                <div className="space-y-1">
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-sm font-bold text-[#191B23] dark:text-[#E1E2ED] leading-snug">
                      {lang === 'ar' ? p.nameAr : p.nameEn}
                    </span>
                    <span
                      className={`text-xs font-data font-bold shrink-0 ${
                        outOfStock
                          ? 'text-[#BA1A1A] dark:text-[#FFB4AB]'
                          : lowStock
                          ? 'text-[#A14A05] dark:text-[#FCD34D]'
                          : 'text-[#0F7A43] dark:text-[#6EE7B7]'
                      }`}
                    >
                      {p.stock}
                    </span>
                  </div>
                  <div className="text-[11px] font-data text-[#737686] dark:text-[#8D90A0]">
                    {p.barcode} · {p.batchNumber}
                  </div>
                </div>
                <div className="flex items-center justify-between pt-2 border-t border-[#EDEDF8] dark:border-[#272C3B]">
                  <span className="text-base font-bold font-data text-[#0057D9] dark:text-[#84CFFF]">
                    {formatMoney(p.sellPrice, lang)}
                  </span>
                  <span className="w-7 h-7 rounded-lg bg-[#0057D9]/10 text-[#0057D9] dark:bg-[#0057D9]/25 dark:text-[#84CFFF] flex items-center justify-center">
                    <Plus className="w-4 h-4" />
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Right / Cart & Checkout Panel */}
      <div className="xl:col-span-5 2xl:col-span-4 xl:sticky xl:top-20">
        <div className={`${cardCls} overflow-hidden flex flex-col max-h-[calc(100vh-6.5rem)]`}>
          <div className="px-4 py-3.5 border-b border-[#DFE2F3] dark:border-[#272C3B] flex items-center justify-between">
            <div className="flex items-center gap-2">
              <ShoppingCart className="w-4 h-4 text-[#0057D9]" />
              <h2 className="text-sm font-bold text-[#191B23] dark:text-[#E1E2ED]">
                {t('سلة المبيعات', 'Sales Cart')}
              </h2>
              <span className="text-xs font-data text-[#737686]">({cart.reduce((s, i) => s + i.qty, 0)})</span>
            </div>
            {cart.length > 0 && (
              <button
                type="button"
                onClick={() => setCart([])}
                className="text-xs font-semibold text-[#BA1A1A] hover:underline cursor-pointer"
              >
                {t('إفراغ', 'Clear')}
              </button>
            )}
          </div>

          {/* Customer Selector */}
          <div className="px-4 py-3 border-b border-[#EDEDF8] dark:border-[#272C3B] bg-[#F4F6FC]/60 dark:bg-[#0F131D]/60">
            <label className="block text-[11px] font-semibold text-[#737686] mb-1">
              {t('العميل', 'Customer')}
            </label>
            <select value={customerId} onChange={(e) => setCustomerId(e.target.value)} className={inputCls}>
              {state.customers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} {c.balanceDue > 0 ? `(${t('مستحق', 'Due')}: ${c.balanceDue} ${state.storeSettings.currencyAr})` : ''}
                </option>
              ))}
            </select>
          </div>

          {/* Cart Items List */}
          <div className="flex-1 overflow-y-auto divide-y divide-[#EDEDF8] dark:divide-[#272C3B] min-h-[180px]">
            {cart.length === 0 ? (
              <div className="py-12 px-6 text-center text-xs text-[#737686] dark:text-[#8D90A0]">
                {t('اضغط على أي صنف لإضافته إلى السلة أو امسح الباركود', 'Tap any product or scan a barcode to start')}
              </div>
            ) : (
              cart.map((item) => (
                <div key={item.productId} className="p-3.5 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-[#191B23] dark:text-[#E1E2ED] truncate">{item.nameAr}</div>
                      <div className="text-xs font-data text-[#737686]">
                        {formatMoney(item.unitPrice, lang)} × {item.qty}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => removeLine(item.productId)}
                      aria-label={t('حذف', 'Remove')}
                      className="text-[#737686] hover:text-[#BA1A1A] p-1 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <div className="inline-flex items-center rounded-lg border border-[#DFE2F3] dark:border-[#323747] overflow-hidden">
                      <button
                        type="button"
                        onClick={() => updateQty(item.productId, -1)}
                        className="w-8 h-7 flex items-center justify-center hover:bg-[#EDEDF8] dark:hover:bg-[#272C3B] cursor-pointer"
                        aria-label="-"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="w-9 text-center text-xs font-bold font-data">{item.qty}</span>
                      <button
                        type="button"
                        onClick={() => updateQty(item.productId, 1)}
                        className="w-8 h-7 flex items-center justify-center hover:bg-[#EDEDF8] dark:hover:bg-[#272C3B] cursor-pointer"
                        aria-label="+"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <span className="text-sm font-bold font-data text-[#191B23] dark:text-[#E1E2ED]">
                      {formatMoney(item.unitPrice * item.qty - item.discount, lang)}
                    </span>
                  </div>

                  {/* Dosage Shortcut Picker */}
                  <select
                    value={item.dosageNote || ''}
                    onChange={(e) => updateDosage(item.productId, e.target.value)}
                    className="w-full px-2.5 py-1 text-[11px] rounded-md border border-[#EDEDF8] dark:border-[#272C3B] bg-[#F4F6FC] dark:bg-[#0F131D] text-[#424654] dark:text-[#C3C6D7]"
                  >
                    <option value="">{t('بدون تعليمات جرعة مطبوعة', 'No dosage label')}</option>
                    {state.dosageShortcuts
                      .filter((d) => d.active)
                      .map((d) => {
                        const text = lang === 'ar' ? d.textAr : d.textEn;
                        return (
                          <option key={d.id} value={text}>
                            [{d.shortcut}] {text}
                          </option>
                        );
                      })}
                  </select>
                </div>
              ))
            )}
          </div>

          {/* Totals & Payment Footer */}
          <div className="p-4 border-t border-[#DFE2F3] dark:border-[#272C3B] bg-[#F4F6FC]/70 dark:bg-[#0F131D]/70 space-y-3">
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[11px] font-semibold text-[#737686] mb-1">
                  {t('خصم إضافي', 'Extra Discount')}
                </label>
                <input
                  type="number"
                  min="0"
                  step="1"
                  value={invoiceDiscount}
                  onChange={(e) => setInvoiceDiscount(e.target.value)}
                  className={`${inputCls} font-data py-1.5 text-xs`}
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[#737686] mb-1">
                  {t('طريقة الدفع', 'Payment Method')}
                </label>
                <select
                  value={paymentMethodId}
                  onChange={(e) => setPaymentMethodId(e.target.value)}
                  className={`${inputCls} py-1.5 text-xs`}
                >
                  {activePaymentMethods.map((pm) => (
                    <option key={pm.id} value={pm.id}>
                      {lang === 'ar' ? pm.nameAr : pm.nameEn}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="space-y-1 text-xs">
              <div className="flex justify-between text-[#424654] dark:text-[#C3C6D7]">
                <span>{t('الإجمالي الفرعي', 'Subtotal')}</span>
                <span className="font-data">{formatMoney(totals.subtotal, lang)}</span>
              </div>
              <div className="flex justify-between text-[#424654] dark:text-[#C3C6D7]">
                <span>{t('الخصم', 'Discount')}</span>
                <span className="font-data text-[#BA1A1A]">-{formatMoney(totals.discount, lang)}</span>
              </div>
              <div className="flex justify-between text-[#424654] dark:text-[#C3C6D7]">
                <span>{t('الضريبة المضافة', 'Tax')}</span>
                <span className="font-data">{formatMoney(totals.taxAmount, lang)}</span>
              </div>
              <div className="flex justify-between pt-2 border-t border-[#DFE2F3] dark:border-[#323747] text-base font-bold text-[#191B23] dark:text-[#E1E2ED]">
                <span>{t('الصافي المطلوب', 'Grand Total')}</span>
                <span className="font-data text-[#0057D9] dark:text-[#84CFFF]">
                  {formatMoney(totals.grandTotal, lang)}
                </span>
              </div>
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                disabled={cart.length === 0}
                onClick={handleHoldCart}
                className={`${btnSecondaryCls} px-3`}
                title={t('تعليق الفاتورة', 'Hold cart')}
              >
                <PauseCircle className="w-4 h-4" />
              </button>
              <button
                type="button"
                disabled={cart.length === 0}
                onClick={handleCheckout}
                className={`${btnPrimaryCls} flex-1 py-2.5`}
              >
                <ReceiptText className="w-4 h-4" />
                <span>{t('إتمام البيع وإصدار الفاتورة', 'Complete Sale')}</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Printable Thermal Receipt Modal */}
      <Modal
        open={Boolean(receiptInvoice)}
        onClose={() => setReceiptInvoice(null)}
        title={t('إيصال الفاتورة الضريبية', 'Sales Invoice Receipt')}
        subtitle={receiptInvoice?.number}
        size="sm"
        footer={
          <>
            <button type="button" onClick={() => setReceiptInvoice(null)} className={btnSecondaryCls}>
              {t('إغلاق', 'Close')}
            </button>
            <button type="button" onClick={() => window.print()} className={btnPrimaryCls}>
              <Printer className="w-4 h-4" />
              <span>{t('طباعة الإيصال', 'Print Receipt')}</span>
            </button>
          </>
        }
      >
        {receiptInvoice && (
          <div className="text-xs space-y-3 font-medium">
            <div className="text-center pb-3 border-b border-dashed border-[#C3C6D7] dark:border-[#323747]">
              <div className="flex justify-center mb-2">
                <BrandLogo size="sm" />
              </div>
              <div className="text-base font-bold text-[#191B23] dark:text-[#E1E2ED]">
                {lang === 'ar' ? state.storeSettings.storeNameAr : state.storeSettings.storeNameEn}
              </div>
              <div className="text-[#737686]">{state.storeSettings.address}</div>
              <div className="font-data text-[#737686]">
                {t('هاتف:', 'Tel:')} {state.storeSettings.phone} · {t('ضريبي:', 'Tax:')} {state.storeSettings.taxNumber}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-1 text-[11px] pb-2 border-b border-dashed border-[#C3C6D7] dark:border-[#323747]">
              <span>{t('رقم الفاتورة:', 'Invoice:')} <strong className="font-data">{receiptInvoice.number}</strong></span>
              <span className="text-end font-data">{receiptInvoice.date} {receiptInvoice.time}</span>
              <span>{t('العميل:', 'Customer:')} {receiptInvoice.customerName}</span>
              <span className="text-end">{t('الكاشير:', 'Cashier:')} {receiptInvoice.cashierName}</span>
            </div>

            <div className="divide-y divide-[#EDEDF8] dark:divide-[#272C3B]">
              {receiptInvoice.items.map((it) => (
                <div key={it.productId} className="py-2 space-y-0.5">
                  <div className="flex justify-between font-bold text-[#191B23] dark:text-[#E1E2ED]">
                    <span>{it.nameAr}</span>
                    <span className="font-data">{formatMoney(it.qty * it.unitPrice, lang)}</span>
                  </div>
                  <div className="font-data text-[11px] text-[#737686]">
                    {it.qty} × {formatMoney(it.unitPrice, lang)}
                  </div>
                  {it.dosageNote && (
                    <div className="text-[11px] text-[#0057D9] dark:text-[#84CFFF]">
                      {t('الجرعة:', 'Dosage:')} {it.dosageNote}
                    </div>
                  )}
                </div>
              ))}
            </div>

            <div className="pt-2 border-t border-dashed border-[#C3C6D7] dark:border-[#323747] space-y-1">
              <div className="flex justify-between">
                <span>{t('المجموع الفرعي', 'Subtotal')}</span>
                <span className="font-data">{formatMoney(receiptInvoice.subtotal, lang)}</span>
              </div>
              {receiptInvoice.discount > 0 && (
                <div className="flex justify-between text-[#BA1A1A]">
                  <span>{t('الخصم', 'Discount')}</span>
                  <span className="font-data">-{formatMoney(receiptInvoice.discount, lang)}</span>
                </div>
              )}
              {receiptInvoice.taxAmount > 0 && (
                <div className="flex justify-between">
                  <span>{t('الضريبة', 'Tax')}</span>
                  <span className="font-data">{formatMoney(receiptInvoice.taxAmount, lang)}</span>
                </div>
              )}
              <div className="flex justify-between text-sm font-bold pt-1 text-[#191B23] dark:text-[#E1E2ED]">
                <span>{t('الإجمالي المدفوع', 'Total')} ({receiptInvoice.paymentMethodName})</span>
                <span className="font-data">{formatMoney(receiptInvoice.total, lang)}</span>
              </div>
            </div>

            <p className="text-center text-[11px] text-[#737686] pt-2">
              {lang === 'ar' ? state.storeSettings.receiptFooterAr : state.storeSettings.receiptFooterEn}
            </p>
          </div>
        )}
      </Modal>

      {/* Held Carts Modal */}
      <Modal
        open={heldModalOpen}
        onClose={() => setHeldModalOpen(false)}
        title={t('الفواتير المعلقة', 'Held Carts')}
        size="sm"
      >
        <div className="space-y-2.5">
          {state.heldCarts.map((h) => (
            <div key={h.id} className="flex items-center justify-between gap-3 p-3 rounded-lg border border-[#DFE2F3] dark:border-[#272C3B]">
              <div>
                <div className="text-sm font-bold">{h.label}</div>
                <div className="text-xs text-[#737686] font-data">
                  {h.createdAt} · {h.items.length} {t('أصناف', 'items')}
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    const restored = removeHeldCart(h.id);
                    if (restored) {
                      setCart(restored.items);
                      setCustomerId(restored.customerId);
                      setHeldModalOpen(false);
                    }
                  }}
                  className={`${btnPrimaryCls} px-3 py-1.5 text-xs`}
                >
                  <PlayCircle className="w-3.5 h-3.5" />
                  <span>{t('استعادة', 'Resume')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => removeHeldCart(h.id)}
                  className="p-1.5 text-[#BA1A1A] hover:bg-[#BA1A1A]/10 rounded-lg cursor-pointer"
                  aria-label="Delete"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </Modal>
    </div>
  );
};
