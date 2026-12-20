import React, { useMemo, useState } from 'react';
import {
  Copy,
  Edit3,
  Plus,
  Printer,
  Search,
  Trash2,
  AlertTriangle,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { Product } from '../../types/pharmacy';
import { daysUntil, formatMoney, uid } from '../../utils/format';
import {
  CsvExportButton,
  Modal,
  PageHeader,
  PrintButton,
  StatusLabel,
  btnDangerCls,
  btnPrimaryCls,
  btnSecondaryCls,
  cardCls,
  inputCls,
  tableTdCls,
  tableThCls,
} from '../ui/DataPrimitives';

/* ======================== PRODUCTS ======================== */
export const ProductsView: React.FC = () => {
  const { state, lang, navIntent, clearNavIntent, upsertProduct, deleteProduct, t } = useApp();
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [highlightId, setHighlightId] = useState<string | null>(null);
  const [editing, setEditing] = useState<Partial<Product> | null>(null);

  React.useEffect(() => {
    if (!navIntent) return;
    if (navIntent.search !== undefined) setSearch(navIntent.search);
    if (navIntent.productStatus) setStatusFilter(navIntent.productStatus);
    if (navIntent.highlightProductId) setHighlightId(navIntent.highlightProductId);
    clearNavIntent();
  }, [navIntent, clearNavIntent]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return state.products.filter((p) => {
      if (catFilter !== 'all' && p.categoryId !== catFilter) return false;
      const d = daysUntil(p.expiryDate);
      if (statusFilter === 'low' && p.stock > p.minStock) return false;
      if (statusFilter === 'expiry' && d > state.storeSettings.nearExpiryDaysThreshold) return false;
      if (!q) return true;
      return (
        p.nameAr.toLowerCase().includes(q) ||
        p.nameEn.toLowerCase().includes(q) ||
        p.barcode.toLowerCase().includes(q) ||
        p.batchNumber.toLowerCase().includes(q)
      );
    });
  }, [state.products, search, catFilter, statusFilter, state.storeSettings.nearExpiryDaysThreshold]);

  const openNew = () =>
    setEditing({
      barcode: `622${Math.floor(100000000 + Math.random() * 899999999)}`,
      nameAr: '',
      nameEn: '',
      categoryId: state.categories[0]?.id || 'cat-pain',
      activeIngredientId: state.activeIngredients[0]?.id || 'ing-1',
      shelfId: state.shelves[0]?.id || 'sh-a1',
      unitId: state.units[0]?.id || 'u-box',
      buyPrice: 0,
      sellPrice: 0,
      stock: 0,
      minStock: 15,
      batchNumber: 'B-2026-01',
      expiryDate: '2028-06-30',
      taxId: state.taxTypes[0]?.id || 'tax-0',
    });

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing?.nameAr || !editing.barcode) return;
    upsertProduct({
      id: editing.id,
      barcode: editing.barcode,
      nameAr: editing.nameAr,
      nameEn: editing.nameEn || editing.nameAr,
      categoryId: editing.categoryId || state.categories[0]?.id || 'cat-pain',
      activeIngredientId: editing.activeIngredientId || state.activeIngredients[0]?.id || 'ing-1',
      shelfId: editing.shelfId || state.shelves[0]?.id || 'sh-a1',
      unitId: editing.unitId || state.units[0]?.id || 'u-box',
      buyPrice: Number(editing.buyPrice) || 0,
      sellPrice: Number(editing.sellPrice) || 0,
      stock: Number(editing.stock) || 0,
      minStock: Number(editing.minStock) || 10,
      batchNumber: editing.batchNumber || 'B-01',
      expiryDate: editing.expiryDate || '2028-06-30',
      taxId: editing.taxId || state.taxTypes[0]?.id || 'tax-0',
      manufacturer: editing.manufacturer,
    });
    setEditing(null);
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title={t('إدارة الأصناف والأدوية', 'Products Management')}
        subtitle={t(`${filtered.length} صنف معروض من أصل ${state.products.length}`, `${filtered.length} of ${state.products.length} items shown`)}
        actions={
          <>
            <CsvExportButton
              filename="pharmacy-products"
              headers={['الباركود', 'الاسم', 'سعر الشراء', 'سعر البيع', 'المتاح', 'الحد الأدنى', 'التشغيلة', 'الانتهاء']}
              rows={filtered.map((p) => [p.barcode, p.nameAr, p.buyPrice, p.sellPrice, p.stock, p.minStock, p.batchNumber, p.expiryDate])}
            />
            <button type="button" onClick={openNew} className={btnPrimaryCls}>
              <Plus className="w-4 h-4" />
              <span>{t('إضافة صنف جديد', 'Add Product')}</span>
            </button>
          </>
        }
      />

      <div className={`${cardCls} p-4 flex flex-col md:flex-row gap-3`}>
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[#737686] absolute top-1/2 -translate-y-1/2 start-3 pointer-events-none" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t('بحث بالاسم، الباركود، أو رقم التشغيلة...', 'Search by name, barcode, or batch...')}
            className={`${inputCls} ps-9`}
          />
        </div>
        <select value={catFilter} onChange={(e) => setCatFilter(e.target.value)} className={`${inputCls} md:w-52`}>
          <option value="all">{t('جميع التصنيفات', 'All Categories')}</option>
          {state.categories.map((c) => <option key={c.id} value={c.id}>{lang === 'ar' ? c.nameAr : c.nameEn}</option>)}
        </select>
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className={`${inputCls} md:w-44`}>
          <option value="all">{t('كل الحالات', 'All Statuses')}</option>
          <option value="low">{t('منخفض المخزون', 'Low Stock')}</option>
          <option value="expiry">{t('قريب الانتهاء', 'Near Expiry')}</option>
        </select>
      </div>

      <div className={`${cardCls} overflow-hidden`}>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr>
                <th className={tableThCls}>{t('الباركود', 'Barcode')}</th>
                <th className={tableThCls}>{t('اسم الصنف', 'Product')}</th>
                <th className={tableThCls}>{t('التصنيف', 'Category')}</th>
                <th className={tableThCls}>{t('سعر الشراء', 'Buy Price')}</th>
                <th className={tableThCls}>{t('سعر البيع', 'Sell Price')}</th>
                <th className={tableThCls}>{t('المتاح / الأدنى', 'Stock / Min')}</th>
                <th className={tableThCls}>{t('التشغيلة والانتهاء', 'Batch & Expiry')}</th>
                <th className={tableThCls}>{t('الحالة', 'Status')}</th>
                <th className={tableThCls}>{t('إجراءات', 'Actions')}</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((p) => {
                const cat = state.categories.find((c) => c.id === p.categoryId);
                const d = daysUntil(p.expiryDate);
                const isNearExpiry = d <= state.storeSettings.nearExpiryDaysThreshold;
                const isLow = p.stock <= p.minStock;
                return (
                  <tr
                    key={p.id}
                    className={`hover:bg-[#F4F6FC]/60 dark:hover:bg-[#1D2230]/50 ${
                      highlightId === p.id ? 'bg-[#0057D9]/10 dark:bg-[#0057D9]/20' : ''
                    }`}
                  >
                    <td className={`${tableTdCls} font-data text-xs text-[#737686]`}>{p.barcode}</td>
                    <td className={tableTdCls}>
                      <div className="font-bold text-sm">{p.nameAr}</div>
                      <div className="text-[11px] text-[#737686]">{p.nameEn}</div>
                    </td>
                    <td className={`${tableTdCls} text-xs`}>{cat ? (lang === 'ar' ? cat.nameAr : cat.nameEn) : '—'}</td>
                    <td className={`${tableTdCls} font-data text-xs`}>{formatMoney(p.buyPrice, lang)}</td>
                    <td className={`${tableTdCls} font-data font-bold text-[#0057D9] dark:text-[#84CFFF]`}>{formatMoney(p.sellPrice, lang)}</td>
                    <td className={`${tableTdCls} font-data font-bold`}>{p.stock} / {p.minStock}</td>
                    <td className={`${tableTdCls} font-data text-xs`}>{p.batchNumber} · {p.expiryDate}</td>
                    <td className={tableTdCls}>
                      {isNearExpiry ? (
                        <StatusLabel tone="danger" label={t('قريب الانتهاء', 'Near Expiry')} />
                      ) : isLow ? (
                        <StatusLabel tone="warning" label={t('منخفض', 'Low')} />
                      ) : (
                        <StatusLabel tone="success" label={t('متوفر', 'In Stock')} />
                      )}
                    </td>
                    <td className={tableTdCls}>
                      <div className="flex items-center gap-1">
                        <button type="button" onClick={() => setEditing(p)} className="p-1.5 rounded-lg text-[#0057D9] hover:bg-[#0057D9]/10 cursor-pointer" aria-label="Edit">
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button type="button" onClick={() => deleteProduct(p.id)} className="p-1.5 rounded-lg text-[#BA1A1A] hover:bg-[#BA1A1A]/10 cursor-pointer" aria-label="Delete">
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      <Modal
        open={Boolean(editing)}
        onClose={() => setEditing(null)}
        title={editing?.id ? t('تعديل بيانات الصنف', 'Edit Product') : t('إضافة صنف جديد', 'Add New Product')}
        size="lg"
        footer={
          <>
            <button type="button" onClick={() => setEditing(null)} className={btnSecondaryCls}>{t('إلغاء', 'Cancel')}</button>
            <button type="submit" form="prod-form" className={btnPrimaryCls}>{t('حفظ الصنف', 'Save Product')}</button>
          </>
        }
      >
        {editing && (
          <form id="prod-form" onSubmit={handleSave} className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div><label className="block text-xs font-semibold mb-1">{t('الباركود', 'Barcode')}</label><input required value={editing.barcode || ''} onChange={(e) => setEditing({ ...editing, barcode: e.target.value })} className={`${inputCls} font-data`} /></div>
            <div><label className="block text-xs font-semibold mb-1">{t('التصنيف', 'Category')}</label>
              <select value={editing.categoryId || ''} onChange={(e) => setEditing({ ...editing, categoryId: e.target.value })} className={inputCls}>
                {state.categories.map((c) => <option key={c.id} value={c.id}>{lang === 'ar' ? c.nameAr : c.nameEn}</option>)}
              </select>
            </div>
            <div><label className="block text-xs font-semibold mb-1">{t('الاسم بالعربية', 'Arabic Name')}</label><input required value={editing.nameAr || ''} onChange={(e) => setEditing({ ...editing, nameAr: e.target.value })} className={inputCls} /></div>
            <div><label className="block text-xs font-semibold mb-1">{t('الاسم بالإنجليزية', 'English Name')}</label><input value={editing.nameEn || ''} onChange={(e) => setEditing({ ...editing, nameEn: e.target.value })} className={inputCls} /></div>
            <div><label className="block text-xs font-semibold mb-1">{t('سعر الشراء', 'Buy Price')}</label><input type="number" step="0.1" min="0" required value={editing.buyPrice ?? 0} onChange={(e) => setEditing({ ...editing, buyPrice: parseFloat(e.target.value) })} className={`${inputCls} font-data`} /></div>
            <div><label className="block text-xs font-semibold mb-1">{t('سعر البيع', 'Sell Price')}</label><input type="number" step="0.1" min="0" required value={editing.sellPrice ?? 0} onChange={(e) => setEditing({ ...editing, sellPrice: parseFloat(e.target.value) })} className={`${inputCls} font-data`} /></div>
            <div><label className="block text-xs font-semibold mb-1">{t('الكمية المتاحة', 'Stock Qty')}</label><input type="number" min="0" required value={editing.stock ?? 0} onChange={(e) => setEditing({ ...editing, stock: parseInt(e.target.value, 10) })} className={`${inputCls} font-data`} /></div>
            <div><label className="block text-xs font-semibold mb-1">{t('الحد الأدنى للتنبيه', 'Min Stock')}</label><input type="number" min="0" required value={editing.minStock ?? 10} onChange={(e) => setEditing({ ...editing, minStock: parseInt(e.target.value, 10) })} className={`${inputCls} font-data`} /></div>
            <div><label className="block text-xs font-semibold mb-1">{t('رقم التشغيلة', 'Batch #')}</label><input required value={editing.batchNumber || ''} onChange={(e) => setEditing({ ...editing, batchNumber: e.target.value })} className={`${inputCls} font-data`} /></div>
            <div><label className="block text-xs font-semibold mb-1">{t('تاريخ الانتهاء', 'Expiry Date')}</label><input type="date" required value={editing.expiryDate || ''} onChange={(e) => setEditing({ ...editing, expiryDate: e.target.value })} className={`${inputCls} font-data`} /></div>
            <div><label className="block text-xs font-semibold mb-1">{t('الرف', 'Shelf')}</label>
              <select value={editing.shelfId || ''} onChange={(e) => setEditing({ ...editing, shelfId: e.target.value })} className={inputCls}>
                {state.shelves.map((s) => <option key={s.id} value={s.id}>{s.code} — {s.nameAr}</option>)}
              </select>
            </div>
            <div><label className="block text-xs font-semibold mb-1">{t('نوع الضريبة', 'Tax Type')}</label>
              <select value={editing.taxId || ''} onChange={(e) => setEditing({ ...editing, taxId: e.target.value })} className={inputCls}>
                {state.taxTypes.map((tx) => <option key={tx.id} value={tx.id}>{tx.nameAr} ({tx.rate}%)</option>)}
              </select>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
};

/* ======================== CATEGORIES ======================== */
export const CategoriesView: React.FC = () => {
  const { state, updateState, notify, t } = useApp();
  const [open, setOpen] = useState(false);
  const [nameAr, setNameAr] = useState('');
  const [nameEn, setNameEn] = useState('');
  const [taxRate, setTaxRate] = useState('0');

  return (
    <div className="space-y-5">
      <PageHeader
        title={t('التصنيفات الدوائية والأقسام', 'Product Categories')}
        actions={<button type="button" onClick={() => setOpen(true)} className={btnPrimaryCls}><Plus className="w-4 h-4" /><span>{t('إضافة تصنيف', 'Add Category')}</span></button>}
      />
      <div className={`${cardCls} overflow-hidden`}>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr>
                <th className={tableThCls}>{t('الكود', 'Code')}</th>
                <th className={tableThCls}>{t('اسم التصنيف', 'Category Name')}</th>
                <th className={tableThCls}>{t('عدد الأصناف', 'Items Count')}</th>
                <th className={tableThCls}>{t('نسبة الضريبة', 'Tax Rate')}</th>
                <th className={tableThCls}>{t('الحالة', 'Status')}</th>
              </tr>
            </thead>
            <tbody>
              {state.categories.map((c) => {
                const count = state.products.filter((p) => p.categoryId === c.id).length;
                return (
                  <tr key={c.id}>
                    <td className={`${tableTdCls} font-data text-xs`}>{c.code}</td>
                    <td className={`${tableTdCls} font-semibold`}>{c.nameAr} <span className="text-xs text-[#737686] font-normal">· {c.nameEn}</span></td>
                    <td className={`${tableTdCls} font-data font-bold`}>{count}</td>
                    <td className={`${tableTdCls} font-data`}>{c.taxRate === 0 ? t('معفى (0%)', 'Exempt (0%)') : `${c.taxRate}%`}</td>
                    <td className={tableTdCls}><StatusLabel tone={c.active ? 'success' : 'neutral'} label={c.active ? t('نشط', 'Active') : t('موقوف', 'Off')} /></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      <Modal open={open} onClose={() => setOpen(false)} title={t('إضافة تصنيف جديد', 'New Category')} size="sm"
        footer={<><button type="button" onClick={() => setOpen(false)} className={btnSecondaryCls}>{t('إلغاء', 'Cancel')}</button><button type="submit" form="cat-f" className={btnPrimaryCls}>{t('حفظ', 'Save')}</button></>}
      >
        <form id="cat-f" onSubmit={(e) => {
          e.preventDefault();
          updateState((prev) => ({
            ...prev,
            categories: [...prev.categories, { id: uid('cat'), code: `CAT-0${prev.categories.length + 1}`, nameAr, nameEn: nameEn || nameAr, taxRate: Number(taxRate) || 0, active: true }],
          }));
          notify(t('تمت إضافة التصنيف', 'Category added'));
          setNameAr(''); setNameEn(''); setOpen(false);
        }} className="space-y-3">
          <div><label className="block text-xs font-semibold mb-1">{t('الاسم بالعربية', 'Arabic Name')}</label><input required value={nameAr} onChange={(e) => setNameAr(e.target.value)} className={inputCls} /></div>
          <div><label className="block text-xs font-semibold mb-1">{t('الاسم بالإنجليزية', 'English Name')}</label><input value={nameEn} onChange={(e) => setNameEn(e.target.value)} className={inputCls} /></div>
          <div><label className="block text-xs font-semibold mb-1">{t('نسبة الضريبة %', 'Tax Rate %')}</label><input type="number" min="0" max="100" value={taxRate} onChange={(e) => setTaxRate(e.target.value)} className={`${inputCls} font-data`} /></div>
        </form>
      </Modal>
    </div>
  );
};

/* ======================== SHELVES ======================== */
export const ShelvesView: React.FC = () => {
  const { state, updateState, notify, t } = useApp();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ code: '', nameAr: '', location: '', capacity: '50' });

  return (
    <div className="space-y-5">
      <PageHeader
        title={t('إدارة الرفوف ومواقع التخزين', 'Shelves & Locations')}
        actions={<button type="button" onClick={() => setOpen(true)} className={btnPrimaryCls}><Plus className="w-4 h-4" /><span>{t('إضافة رف', 'Add Shelf')}</span></button>}
      />
      <div className={`${cardCls} overflow-hidden`}>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr>
                <th className={tableThCls}>{t('كود الرف', 'Code')}</th>
                <th className={tableThCls}>{t('اسم الرف / القسم', 'Shelf Name')}</th>
                <th className={tableThCls}>{t('الموقع', 'Location')}</th>
                <th className={tableThCls}>{t('عدد الأصناف', 'Items Linked')}</th>
                <th className={tableThCls}>{t('السعة', 'Capacity')}</th>
                <th className={tableThCls}>{t('الحالة', 'Status')}</th>
              </tr>
            </thead>
            <tbody>
              {state.shelves.map((s) => (
                <tr key={s.id}>
                  <td className={`${tableTdCls} font-data font-bold text-[#0057D9] dark:text-[#84CFFF]`}>{s.code}</td>
                  <td className={`${tableTdCls} font-semibold`}>{s.nameAr}</td>
                  <td className={`${tableTdCls} text-xs text-[#737686]`}>{s.location}</td>
                  <td className={`${tableTdCls} font-data font-bold`}>{state.products.filter((p) => p.shelfId === s.id).length}</td>
                  <td className={`${tableTdCls} font-data`}>{s.capacity}</td>
                  <td className={tableTdCls}><StatusLabel tone="success" label={t('نشط', 'Active')} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <Modal open={open} onClose={() => setOpen(false)} title={t('إضافة رف جديد', 'Add Shelf')} size="sm"
        footer={<><button type="button" onClick={() => setOpen(false)} className={btnSecondaryCls}>{t('إلغاء', 'Cancel')}</button><button type="submit" form="sh-f" className={btnPrimaryCls}>{t('حفظ', 'Save')}</button></>}
      >
        <form id="sh-f" onSubmit={(e) => {
          e.preventDefault();
          updateState((prev) => ({
            ...prev,
            shelves: [...prev.shelves, { id: uid('sh'), code: form.code, nameAr: form.nameAr, nameEn: form.nameAr, location: form.location, capacity: Number(form.capacity) || 50, active: true }],
          }));
          notify(t('تمت إضافة الرف', 'Shelf added'));
          setForm({ code: '', nameAr: '', location: '', capacity: '50' }); setOpen(false);
        }} className="space-y-3">
          <div><label className="block text-xs font-semibold mb-1">{t('كود الرف', 'Shelf Code')}</label><input required value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} placeholder="SH-E1" className={`${inputCls} font-data`} /></div>
          <div><label className="block text-xs font-semibold mb-1">{t('اسم الرف', 'Name')}</label><input required value={form.nameAr} onChange={(e) => setForm({ ...form, nameAr: e.target.value })} className={inputCls} /></div>
          <div><label className="block text-xs font-semibold mb-1">{t('الموقع داخل الصيدلية', 'Location')}</label><input required value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} className={inputCls} /></div>
          <div><label className="block text-xs font-semibold mb-1">{t('السعة الاستيعابية', 'Capacity')}</label><input type="number" min="1" value={form.capacity} onChange={(e) => setForm({ ...form, capacity: e.target.value })} className={`${inputCls} font-data`} /></div>
        </form>
      </Modal>
    </div>
  );
};

/* ======================== ACTIVE INGREDIENTS ======================== */
export const ActiveIngredientsView: React.FC = () => {
  const { state, updateState, notify, t } = useApp();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ name: '', therapeuticClass: '', pregnancyCategory: 'B' as const, alternativesCount: '5' });

  return (
    <div className="space-y-5">
      <PageHeader
        title={t('دليل المواد الفعالة والبدائل', 'Active Ingredients Directory')}
        actions={<button type="button" onClick={() => setOpen(true)} className={btnPrimaryCls}><Plus className="w-4 h-4" /><span>{t('إضافة مادة فعالة', 'Add Ingredient')}</span></button>}
      />
      <div className={`${cardCls} overflow-hidden`}>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr>
                <th className={tableThCls}>{t('المادة الفعالة', 'Active Ingredient')}</th>
                <th className={tableThCls}>{t('التصنيف العلاجي', 'Therapeutic Class')}</th>
                <th className={tableThCls}>{t('عدد البدائل', 'Alternatives')}</th>
                <th className={tableThCls}>{t('تحذير الحمل', 'Pregnancy Cat.')}</th>
                <th className={tableThCls}>{t('الحالة', 'Status')}</th>
              </tr>
            </thead>
            <tbody>
              {state.activeIngredients.map((ing) => (
                <tr key={ing.id}>
                  <td className={`${tableTdCls} font-semibold font-data text-xs sm:text-sm`}>{ing.name}</td>
                  <td className={tableTdCls}>{ing.therapeuticClass}</td>
                  <td className={`${tableTdCls} font-data font-bold`}>{ing.alternativesCount}</td>
                  <td className={`${tableTdCls} font-data font-bold text-[#0057D9] dark:text-[#84CFFF]`}>{t('فئة', 'Cat')} {ing.pregnancyCategory}</td>
                  <td className={tableTdCls}><StatusLabel tone="success" label={t('نشط', 'Active')} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <Modal open={open} onClose={() => setOpen(false)} title={t('إضافة مادة فعالة', 'Add Active Ingredient')} size="sm"
        footer={<><button type="button" onClick={() => setOpen(false)} className={btnSecondaryCls}>{t('إلغاء', 'Cancel')}</button><button type="submit" form="ing-f" className={btnPrimaryCls}>{t('حفظ', 'Save')}</button></>}
      >
        <form id="ing-f" onSubmit={(e) => {
          e.preventDefault();
          updateState((prev) => ({
            ...prev,
            activeIngredients: [...prev.activeIngredients, { id: uid('ing'), name: form.name, therapeuticClass: form.therapeuticClass, pregnancyCategory: form.pregnancyCategory, alternativesCount: Number(form.alternativesCount) || 1, active: true }],
          }));
          notify(t('تمت إضافة المادة الفعالة', 'Ingredient added'));
          setForm({ name: '', therapeuticClass: '', pregnancyCategory: 'B', alternativesCount: '5' }); setOpen(false);
        }} className="space-y-3">
          <div><label className="block text-xs font-semibold mb-1">{t('الاسم العلمي', 'Scientific Name')}</label><input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className={inputCls} /></div>
          <div><label className="block text-xs font-semibold mb-1">{t('التصنيف العلاجي', 'Therapeutic Class')}</label><input required value={form.therapeuticClass} onChange={(e) => setForm({ ...form, therapeuticClass: e.target.value })} className={inputCls} /></div>
          <div><label className="block text-xs font-semibold mb-1">{t('عدد البدائل المتوفرة', 'Alternatives')}</label><input type="number" min="0" value={form.alternativesCount} onChange={(e) => setForm({ ...form, alternativesCount: e.target.value })} className={`${inputCls} font-data`} /></div>
        </form>
      </Modal>
    </div>
  );
};

/* ======================== NEAR EXPIRY ======================== */
export const NearExpiryView: React.FC = () => {
  const { state, lang, navIntent, clearNavIntent, createStockVoucher, t } = useApp();
  const [threshold, setThreshold] = useState(state.storeSettings.nearExpiryDaysThreshold);
  const [highlightId, setHighlightId] = useState<string | null>(null);

  React.useEffect(() => {
    if (!navIntent) return;
    if (navIntent.highlightProductId) setHighlightId(navIntent.highlightProductId);
    clearNavIntent();
  }, [navIntent, clearNavIntent]);

  const items = useMemo(
    () =>
      state.products
        .map((p) => ({ ...p, daysLeft: daysUntil(p.expiryDate) }))
        .filter((p) => p.daysLeft <= threshold)
        .sort((a, b) => a.daysLeft - b.daysLeft),
    [state.products, threshold]
  );

  return (
    <div className="space-y-5">
      <PageHeader
        title={t('الأصناف قريبة انتهاء الصلاحية', 'Near Expiry Tracker')}
        subtitle={t('متابعة الدُفعات التي تنتهي قريباً لاتخاذ قرار أولوية البيع أو الإرجاع أو الإتلاف', 'Manage expiring batches for clearance, return, or write-off')}
        actions={
          <>
            <select value={threshold} onChange={(e) => setThreshold(Number(e.target.value))} className={`${inputCls} w-44`}>
              <option value={30}>{t('خلال 30 يوم', 'Within 30 days')}</option>
              <option value={60}>{t('خلال 60 يوم', 'Within 60 days')}</option>
              <option value={180}>{t('خلال 6 أشهر', 'Within 6 months')}</option>
              <option value={365}>{t('خلال سنة', 'Within 1 year')}</option>
            </select>
            <PrintButton />
          </>
        }
      />

      <div className={`${cardCls} overflow-hidden`}>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr>
                <th className={tableThCls}>{t('الصنف', 'Product')}</th>
                <th className={tableThCls}>{t('رقم التشغيلة', 'Batch #')}</th>
                <th className={tableThCls}>{t('تاريخ الانتهاء', 'Expiry')}</th>
                <th className={tableThCls}>{t('الأيام المتبقية', 'Days Left')}</th>
                <th className={tableThCls}>{t('الكمية والقيمة', 'Qty & Value')}</th>
                <th className={tableThCls}>{t('إجراء', 'Action')}</th>
              </tr>
            </thead>
            <tbody>
              {items.map((p) => (
                <tr key={p.id} className={highlightId === p.id ? 'bg-[#BA1A1A]/10 dark:bg-[#BA1A1A]/20' : ''}>
                  <td className={`${tableTdCls} font-semibold`}>{p.nameAr}</td>
                  <td className={`${tableTdCls} font-data text-xs`}>{p.batchNumber}</td>
                  <td className={`${tableTdCls} font-data`}>{p.expiryDate}</td>
                  <td className={tableTdCls}>
                    <StatusLabel tone={p.daysLeft <= 14 ? 'danger' : 'warning'} label={`${p.daysLeft} ${t('يوم', 'days')}`} />
                  </td>
                  <td className={`${tableTdCls} font-data`}>{p.stock} · {formatMoney(p.stock * p.buyPrice, lang)}</td>
                  <td className={tableTdCls}>
                    {p.stock > 0 && (
                      <button
                        type="button"
                        onClick={() => createStockVoucher('damaged', p.id, p.stock, t('تحويل تالف لقرب انتهاء الصلاحية', 'Expired batch write-off'))}
                        className={`${btnDangerCls} px-3 py-1.5 text-xs`}
                      >
                        <AlertTriangle className="w-3.5 h-3.5" />
                        <span>{t('تحويل للتالف', 'Write Off')}</span>
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

/* ======================== ITEM BARCODES ======================== */
export const ItemBarcodesView: React.FC = () => {
  const { state, lang, notify, t } = useApp();
  const [search, setSearch] = useState('');
  const filtered = state.products.filter((p) => !search.trim() || p.nameAr.includes(search) || p.barcode.includes(search));

  const BarsVisual: React.FC<{ code: string }> = ({ code }) => (
    <div className="flex items-end justify-center gap-[1.5px] h-10 px-2" aria-hidden="true">
      {code.split('').map((ch, idx) => {
        const w = (parseInt(ch, 10) % 2 === 0) ? 'w-[2px]' : 'w-[3px]';
        const h = (idx % 5 === 0) ? 'h-10' : 'h-8';
        return <span key={idx} className={`${w} ${h} bg-[#191B23] dark:bg-[#E1E2ED] inline-block`} />;
      })}
      <span className="w-[2px] h-10 bg-[#191B23] dark:bg-[#E1E2ED]" />
      <span className="w-[3px] h-8 bg-[#191B23] dark:bg-[#E1E2ED]" />
      <span className="w-[2px] h-10 bg-[#191B23] dark:bg-[#E1E2ED]" />
    </div>
  );

  return (
    <div className="space-y-5">
      <PageHeader
        title={t('أكواد الأصناف وطباعة الباركود', 'Item Barcodes & Labels')}
        actions={
          <button type="button" onClick={() => window.print()} className={btnPrimaryCls}>
            <Printer className="w-4 h-4" />
            <span>{t('طباعة ملصقات الباركود', 'Print Labels')}</span>
          </button>
        }
      />

      <div className={`${cardCls} p-4 no-print`}>
        <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder={t('بحث باسم الصنف أو الكود...', 'Search product or barcode...')} className={inputCls} />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
        {filtered.map((p) => (
          <div key={p.id} className={`${cardCls} p-4 text-center space-y-2`}>
            <div className="text-[11px] font-semibold text-[#737686] truncate">{state.storeSettings.storeNameAr}</div>
            <div className="text-sm font-bold text-[#191B23] dark:text-[#E1E2ED] truncate">{p.nameAr}</div>
            <BarsVisual code={p.barcode} />
            <div className="font-data text-xs tracking-widest text-[#424654] dark:text-[#C3C6D7]">{p.barcode}</div>
            <div className="flex items-center justify-between pt-2 border-t border-[#EDEDF8] dark:border-[#272C3B] text-xs">
              <span className="font-data font-bold text-[#0057D9] dark:text-[#84CFFF]">{formatMoney(p.sellPrice, lang)}</span>
              <button
                type="button"
                onClick={() => { navigator.clipboard?.writeText(p.barcode); notify(t('تم نسخ الباركود', 'Barcode copied'), 'info'); }}
                className="inline-flex items-center gap-1 text-[#737686] hover:text-[#191B23] dark:hover:text-white cursor-pointer no-print"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>{t('نسخ', 'Copy')}</span>
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
