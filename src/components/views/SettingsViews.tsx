import React, { useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Download,
  Image as ImageIcon,
  Plus,
  RotateCcw,
  Save,
  Upload,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { ALL_VIEWS_META, ALL_VIEW_IDS } from '../../data/navConfig';
import { UserRole } from '../../types/pharmacy';
import { DEFAULT_LOGIN_BG, downloadJson, uid } from '../../utils/format';
import {
  Modal,
  PageHeader,
  StatusLabel,
  btnDangerCls,
  btnPrimaryCls,
  btnSecondaryCls,
  cardCls,
  inputCls,
  tableTdCls,
  tableThCls,
} from '../ui/DataPrimitives';

/* ======================== STORE SETTINGS ======================== */
export const StoreSettingsView: React.FC = () => {
  const { state, saveStoreSettings, resetDemoData, importBackupJson, notify, t } = useApp();
  const [form, setForm] = useState(state.storeSettings);
  const fileRef = useRef<HTMLInputElement>(null);
  const bgFileRef = useRef<HTMLInputElement>(null);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    saveStoreSettings(form);
  };

  const handleBgUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      notify(t('يرجى اختيار ملف صورة صالح', 'Please select a valid image file'), 'warning');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        // Resize gently to fit localStorage safely while keeping sharp HD appearance
        const maxW = 1600;
        const scale = img.width > maxW ? maxW / img.width : 1;
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          const dataUrl = canvas.toDataURL('image/jpeg', 0.82);
          setForm((prev) => ({ ...prev, loginBgImage: dataUrl }));
          saveStoreSettings({ loginBgImage: dataUrl });
        }
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      importBackupJson(String(reader.result || ''));
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title={t('إعدادات المتجر والنظام', 'Store & System Settings')}
        subtitle={t('تعديل بيانات الصيدلية الرسمية، تذييل الفاتورة، وإدارة النسخ الاحتياطي', 'Pharmacy profile, receipt settings & backup management')}
      />

      <form onSubmit={handleSave} className={`${cardCls} p-5 sm:p-6 space-y-4`}>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div><label className="block text-xs font-semibold mb-1">{t('اسم المتجر (عربي)', 'Store Name (AR)')}</label><input required value={form.storeNameAr} onChange={(e) => setForm({ ...form, storeNameAr: e.target.value })} className={inputCls} /></div>
          <div><label className="block text-xs font-semibold mb-1">{t('اسم المتجر (إنجليزي)', 'Store Name (EN)')}</label><input required value={form.storeNameEn} onChange={(e) => setForm({ ...form, storeNameEn: e.target.value })} className={inputCls} /></div>
          <div><label className="block text-xs font-semibold mb-1">{t('اسم الفرع', 'Branch')}</label><input value={form.branchName} onChange={(e) => setForm({ ...form, branchName: e.target.value })} className={inputCls} /></div>
          <div><label className="block text-xs font-semibold mb-1">{t('رقم الهاتف', 'Phone')}</label><input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className={`${inputCls} font-data`} /></div>
          <div><label className="block text-xs font-semibold mb-1">{t('الرقم الضريبي', 'Tax Number')}</label><input value={form.taxNumber} onChange={(e) => setForm({ ...form, taxNumber: e.target.value })} className={`${inputCls} font-data`} /></div>
          <div><label className="block text-xs font-semibold mb-1">{t('رقم الترخيص الصيدلي', 'Pharmacy License')}</label><input value={form.licenseNumber} onChange={(e) => setForm({ ...form, licenseNumber: e.target.value })} className={`${inputCls} font-data`} /></div>
          <div className="md:col-span-2"><label className="block text-xs font-semibold mb-1">{t('العنوان التفصيلي', 'Address')}</label><input value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} className={inputCls} /></div>
          <div className="md:col-span-2"><label className="block text-xs font-semibold mb-1">{t('تذييل الإيصال (عربي)', 'Receipt Footer (AR)')}</label><textarea rows={2} value={form.receiptFooterAr} onChange={(e) => setForm({ ...form, receiptFooterAr: e.target.value })} className={inputCls} /></div>
          <div><label className="block text-xs font-semibold mb-1">{t('تنبيه قرب الانتهاء (بالأيام)', 'Near Expiry Alert Threshold (Days)')}</label><input type="number" min="7" max="365" value={form.nearExpiryDaysThreshold} onChange={(e) => setForm({ ...form, nearExpiryDaysThreshold: Number(e.target.value) || 45 })} className={`${inputCls} font-data`} /></div>
        </div>
        <div className="pt-2 flex justify-end">
          <button type="submit" className={btnPrimaryCls}>
            <Save className="w-4 h-4" />
            <span>{t('حفظ الإعدادات', 'Save Settings')}</span>
          </button>
        </div>
      </form>

      {/* Login Background Image Setting */}
      <div className={`${cardCls} p-5 sm:p-6 space-y-4`}>
        <div>
          <h2 className="text-base font-bold flex items-center gap-2">
            <ImageIcon className="w-4 h-4 text-[#0057D9]" />
            <span>{t('خلفية شاشة تسجيل الدخول', 'Login Screen Background')}</span>
          </h2>
          <p className="text-xs text-[#737686] mt-0.5">
            {t(
              'يمكنك رفع صورة صيدليتك من جهازك أو إدخال رابط صورة مباشر أو استعادة الخلفية الافتراضية.',
              'Upload a custom pharmacy photo, paste an image URL, or reset to the default background.'
            )}
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
          <div className="lg:col-span-5 relative aspect-video rounded-xl overflow-hidden border border-[#DFE2F3] dark:border-[#272C3B] bg-[#061A4D]">
            <img
              src={
                form.loginBgImage && !form.loginBgImage.includes('pharmacy_login_bg_1797762198108.jpg')
                  ? form.loginBgImage
                  : DEFAULT_LOGIN_BG
              }
              alt={t('معاينة خلفية تسجيل الدخول', 'Login background preview')}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-[#061A4D]/35 flex items-center justify-center">
              <div className="w-16 h-12 rounded-lg bg-white/90 border border-white/40 shadow-md" />
            </div>
          </div>

          <div className="lg:col-span-7 space-y-3">
            <div>
              <label className="block text-xs font-semibold mb-1">
                {t('رابط الصورة (URL)', 'Image URL')}
              </label>
              <input
                type="text"
                value={form.loginBgImage || ''}
                onChange={(e) => setForm((prev) => ({ ...prev, loginBgImage: e.target.value }))}
                placeholder="https://... or /src/assets/..."
                className={`${inputCls} font-data text-xs`}
                dir="ltr"
              />
            </div>

            <div className="flex flex-wrap gap-2.5">
              <button
                type="button"
                onClick={() => bgFileRef.current?.click()}
                className={btnPrimaryCls}
              >
                <Upload className="w-4 h-4" />
                <span>{t('رفع صورة من الجهاز', 'Upload Image')}</span>
              </button>
              <input
                ref={bgFileRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={handleBgUpload}
              />
              <button
                type="button"
                onClick={() => saveStoreSettings({ loginBgImage: form.loginBgImage || DEFAULT_LOGIN_BG })}
                className={btnSecondaryCls}
              >
                <Save className="w-4 h-4" />
                <span>{t('تطبيق الرابط', 'Apply URL')}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setForm((prev) => ({ ...prev, loginBgImage: DEFAULT_LOGIN_BG }));
                  saveStoreSettings({ loginBgImage: DEFAULT_LOGIN_BG });
                }}
                className={btnSecondaryCls}
              >
                <RotateCcw className="w-4 h-4" />
                <span>{t('استعادة الصورة الافتراضية', 'Reset Default')}</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Data Backup & Restore */}
      <div className={`${cardCls} p-5 sm:p-6`}>
        <h2 className="text-base font-bold mb-1">{t('النسخ الاحتياطي وإدارة البيانات', 'Backup & Restore')}</h2>
        <p className="text-xs text-[#737686] mb-4">
          {t('يمكنك تصدير جميع بيانات الصيدلية في ملف JSON أو استعادتها في أي وقت.', 'Export all pharmacy data as JSON or restore a previous backup.')}
        </p>
        <div className="flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={() => {
              downloadJson('artech-pharmacy-backup.json', state);
              notify(t('تم تنزيل النسخة الاحتياطية بنجاح', 'Backup downloaded'), 'success');
            }}
            className={btnSecondaryCls}
          >
            <Download className="w-4 h-4" />
            <span>{t('تصدير نسخة احتياطية JSON', 'Export JSON Backup')}</span>
          </button>
          <button type="button" onClick={() => fileRef.current?.click()} className={btnSecondaryCls}>
            <Upload className="w-4 h-4" />
            <span>{t('استيراد نسخة احتياطية', 'Import Backup')}</span>
          </button>
          <input ref={fileRef} type="file" accept=".json" className="hidden" onChange={handleImport} />
          <button type="button" onClick={resetDemoData} className={btnDangerCls}>
            <RotateCcw className="w-4 h-4" />
            <span>{t('استعادة البيانات الافتراضية', 'Reset Demo Data')}</span>
          </button>
        </div>
      </div>
    </div>
  );
};

/* ======================== USERS ======================== */
export const UsersView: React.FC = () => {
  const { state, updateState, notify, t } = useApp();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ name: '', email: '', role: 'pharmacist' as UserRole, branch: 'الفرع الرئيسي' });

  const roleLabels: Record<UserRole, { ar: string; en: string }> = {
    admin: { ar: 'مدير النظام', en: 'System Admin' },
    senior_pharmacist: { ar: 'صيدلي أول', en: 'Senior Pharmacist' },
    pharmacist: { ar: 'صيدلي مناوب', en: 'Pharmacist' },
    cashier: { ar: 'كاشير', en: 'Cashier' },
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title={t('المستخدمون والصلاحيات', 'Users & Roles')}
        actions={<button type="button" onClick={() => setOpen(true)} className={btnPrimaryCls}><Plus className="w-4 h-4" /><span>{t('إضافة مستخدم', 'Add User')}</span></button>}
      />
      <div className={`${cardCls} overflow-hidden`}>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr>
                <th className={tableThCls}>{t('المستخدم', 'User')}</th>
                <th className={tableThCls}>{t('البريد الإلكتروني', 'Email')}</th>
                <th className={tableThCls}>{t('الدور الوظيفي', 'Role')}</th>
                <th className={tableThCls}>{t('الفرع', 'Branch')}</th>
                <th className={tableThCls}>{t('آخر دخول', 'Last Login')}</th>
                <th className={tableThCls}>{t('الحالة', 'Status')}</th>
                <th className={tableThCls}>{t('إجراء', 'Action')}</th>
              </tr>
            </thead>
            <tbody>
              {state.users.map((u) => (
                <tr key={u.id}>
                  <td className={`${tableTdCls} font-semibold`}>{u.name}</td>
                  <td className={`${tableTdCls} font-data text-xs`}>{u.email}</td>
                  <td className={tableTdCls}>{t(u.roleLabelAr, u.roleLabelEn)}</td>
                  <td className={tableTdCls}>{u.branch}</td>
                  <td className={`${tableTdCls} text-xs text-[#737686]`}>{u.lastLogin}</td>
                  <td className={tableTdCls}><StatusLabel tone={u.active ? 'success' : 'neutral'} label={u.active ? t('نشط', 'Active') : t('معطل', 'Disabled')} /></td>
                  <td className={tableTdCls}>
                    <button
                      type="button"
                      onClick={() => updateState((prev) => ({
                        ...prev,
                        users: prev.users.map((x) => (x.id === u.id ? { ...x, active: !x.active } : x)),
                      }))}
                      className={`${btnSecondaryCls} px-3 py-1 text-xs`}
                    >
                      {u.active ? t('تعطيل', 'Disable') : t('تفعيل', 'Enable')}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <Modal open={open} onClose={() => setOpen(false)} title={t('إضافة مستخدم جديد', 'Add User')} size="sm"
        footer={<><button type="button" onClick={() => setOpen(false)} className={btnSecondaryCls}>{t('إلغاء', 'Cancel')}</button><button type="submit" form="usr-f" className={btnPrimaryCls}>{t('حفظ', 'Save')}</button></>}
      >
        <form id="usr-f" onSubmit={(e) => {
          e.preventDefault();
          const rl = roleLabels[form.role];
          const initials = form.name.split(' ').filter((w) => !w.includes('.')).slice(0, 2).map((w) => w[0]).join('') || 'AR';
          updateState((prev) => ({
            ...prev,
            users: [...prev.users, { id: uid('u'), name: form.name, email: form.email, role: form.role, roleLabelAr: rl.ar, roleLabelEn: rl.en, branch: form.branch, lastLogin: t('لم يدخل بعد', 'Never'), active: true, initials }],
          }));
          notify(t('تمت إضافة المستخدم', 'User added'));
          setForm({ name: '', email: '', role: 'pharmacist', branch: 'الفرع الرئيسي' }); setOpen(false);
        }} className="space-y-3">
          <div><label className="block text-xs font-semibold mb-1">{t('الاسم الكامل', 'Full Name')}</label><input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className={inputCls} /></div>
          <div><label className="block text-xs font-semibold mb-1">{t('البريد الإلكتروني', 'Email')}</label><input type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className={inputCls} /></div>
          <div><label className="block text-xs font-semibold mb-1">{t('الدور الوظيفي', 'Role')}</label>
            <select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value as UserRole })} className={inputCls}>
              <option value="admin">{t('مدير النظام', 'Admin')}</option>
              <option value="senior_pharmacist">{t('صيدلي أول', 'Senior Pharmacist')}</option>
              <option value="pharmacist">{t('صيدلي مناوب', 'Pharmacist')}</option>
              <option value="cashier">{t('كاشير', 'Cashier')}</option>
            </select>
          </div>
          <div><label className="block text-xs font-semibold mb-1">{t('الفرع', 'Branch')}</label><input value={form.branch} onChange={(e) => setForm({ ...form, branch: e.target.value })} className={inputCls} /></div>
        </form>
      </Modal>
    </div>
  );
};

/* ======================== ACTIVITY LOG ======================== */
export const ActivityLogView: React.FC = () => {
  const { state, t } = useApp();
  const [search, setSearch] = useState('');
  const filtered = state.activityLogs.filter((a) => !search.trim() || a.details.includes(search) || a.action.includes(search) || a.userName.includes(search));

  return (
    <div className="space-y-5">
      <PageHeader title={t('سجل الحركات والمراجعة (Audit Log)', 'Activity & Audit Log')} subtitle={t(`${filtered.length} عملية موثقة`, `${filtered.length} recorded actions`)} />
      <div className={`${cardCls} p-4`}>
        <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder={t('بحث في سجل الحركات...', 'Search activity log...')} className={inputCls} />
      </div>
      <div className={`${cardCls} overflow-hidden`}>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead><tr><th className={tableThCls}>{t('الوقت', 'Timestamp')}</th><th className={tableThCls}>{t('المستخدم', 'User')}</th><th className={tableThCls}>{t('الوحدة', 'Module')}</th><th className={tableThCls}>{t('العملية', 'Action')}</th><th className={tableThCls}>{t('التفاصيل', 'Details')}</th></tr></thead>
            <tbody>
              {filtered.map((a) => (
                <tr key={a.id}>
                  <td className={`${tableTdCls} font-data text-xs text-[#737686]`}>{a.timestamp}</td>
                  <td className={`${tableTdCls} font-semibold`}>{a.userName}</td>
                  <td className={tableTdCls}>{a.module}</td>
                  <td className={tableTdCls}><StatusLabel tone={a.severity === 'success' ? 'success' : a.severity === 'warning' ? 'warning' : 'info'} label={a.action} /></td>
                  <td className={`${tableTdCls} text-xs`}>{a.details}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

/* ======================== MENU STRUCTURE ======================== */
export const MenuStructureView: React.FC = () => {
  const { state, updateState, t } = useApp();
  const sorted = [...state.menuGroups].sort((a, b) => a.order - b.order);

  const move = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= sorted.length) return;
    const copy = [...sorted];
    [copy[idx], copy[target]] = [copy[target], copy[idx]];
    const updated = copy.map((g, i) => ({ ...g, order: i + 1 }));
    updateState((prev) => ({ ...prev, menuGroups: updated }));
  };

  return (
    <div className="space-y-5">
      <PageHeader title={t('إدارة بنية وترتيب القوائم', 'Menu Structure Manager')} subtitle={t('التغييرات تنعكس فوراً على القائمة الجانبية', 'Changes immediately update the sidebar')} />
      <div className={`${cardCls} overflow-hidden`}>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead><tr><th className={tableThCls}>{t('الترتيب', 'Order')}</th><th className={tableThCls}>{t('القسم بالعربية', 'Arabic Name')}</th><th className={tableThCls}>{t('القسم بالإنجليزية', 'English Name')}</th><th className={tableThCls}>{t('الظهور', 'Visibility')}</th><th className={tableThCls}>{t('إعادة الترتيب', 'Reorder')}</th></tr></thead>
            <tbody>
              {sorted.map((g, idx) => (
                <tr key={g.id}>
                  <td className={`${tableTdCls} font-data font-bold`}>{g.order}</td>
                  <td className={`${tableTdCls} font-semibold`}>{g.labelAr}</td>
                  <td className={`${tableTdCls} text-xs text-[#737686]`}>{g.labelEn}</td>
                  <td className={tableTdCls}>
                    <button
                      type="button"
                      onClick={() => updateState((prev) => ({
                        ...prev,
                        menuGroups: prev.menuGroups.map((x) => (x.id === g.id ? { ...x, visible: !x.visible } : x)),
                      }))}
                      className={`${btnSecondaryCls} px-3 py-1 text-xs`}
                    >
                      {g.visible ? t('ظاهر', 'Visible') : t('مخفي', 'Hidden')}
                    </button>
                  </td>
                  <td className={tableTdCls}>
                    <div className="flex items-center gap-1">
                      <button type="button" disabled={idx === 0} onClick={() => move(idx, -1)} className="p-1.5 rounded border border-[#DFE2F3] dark:border-[#323747] disabled:opacity-40 cursor-pointer"><ArrowUp className="w-3.5 h-3.5" /></button>
                      <button type="button" disabled={idx === sorted.length - 1} onClick={() => move(idx, 1)} className="p-1.5 rounded border border-[#DFE2F3] dark:border-[#323747] disabled:opacity-40 cursor-pointer"><ArrowDown className="w-3.5 h-3.5" /></button>
                    </div>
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

/* ======================== MENU PERMISSIONS ======================== */
export const MenuPermissionsView: React.FC = () => {
  const { state, updateState, t } = useApp();
  const [role, setRole] = useState<UserRole>('senior_pharmacist');
  const perms = state.rolePermissions[role] || [];

  const toggle = (viewId: (typeof ALL_VIEW_IDS)[number]) => {
    updateState((prev) => {
      const cur = prev.rolePermissions[role] || [];
      const next = cur.includes(viewId) ? cur.filter((x) => x !== viewId) : [...cur, viewId];
      return { ...prev, rolePermissions: { ...prev.rolePermissions, [role]: next } };
    });
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title={t('صلاحيات القوائم والشاشات', 'Menu Permissions Matrix')}
        subtitle={t('اختر الدور الوظيفي ثم فعّل أو ألغِ الوصول لأي شاشة', 'Toggle module access per user role')}
        actions={
          <select value={role} onChange={(e) => setRole(e.target.value as UserRole)} className={`${inputCls} w-52`}>
            <option value="senior_pharmacist">{t('صيدلي أول', 'Senior Pharmacist')}</option>
            <option value="pharmacist">{t('صيدلي مناوب', 'Pharmacist')}</option>
            <option value="cashier">{t('كاشير', 'Cashier')}</option>
          </select>
        }
      />

      <div className={`${cardCls} p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5`}>
        {ALL_VIEW_IDS.map((id) => {
          const m = ALL_VIEWS_META[id];
          const checked = perms.includes(id);
          return (
            <label
              key={id}
              className={`flex items-center justify-between gap-2 px-3 py-2.5 rounded-lg border cursor-pointer transition-colors ${
                checked
                  ? 'border-[#0057D9]/40 bg-[#0057D9]/5 dark:bg-[#0057D9]/15'
                  : 'border-[#DFE2F3] dark:border-[#272C3B]'
              }`}
            >
              <div className="min-w-0">
                <div className="text-xs font-bold truncate">{t(m.labelAr, m.labelEn)}</div>
                <div className="text-[10px] text-[#737686] truncate">{t(m.groupAr, m.groupEn)}</div>
              </div>
              <input type="checkbox" checked={checked} onChange={() => toggle(id)} className="rounded text-[#0057D9] shrink-0" />
            </label>
          );
        })}
      </div>
    </div>
  );
};

/* ======================== UNITS / TAX / PAYMENT METHODS ======================== */
export const UnitsView: React.FC = () => {
  const { state, updateState, notify, t } = useApp();
  const [nameAr, setNameAr] = useState('');
  const [symbol, setSymbol] = useState('');
  return (
    <div className="space-y-5">
      <PageHeader title={t('وحدات القياس', 'Measurement Units')} />
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!nameAr.trim()) return;
          updateState((prev) => ({
            ...prev,
            units: [...prev.units, { id: uid('u'), code: `U-0${prev.units.length + 1}`, nameAr, symbol: symbol || 'Unit', allowsSubUnit: false, active: true }],
          }));
          notify(t('تمت إضافة الوحدة', 'Unit added'));
          setNameAr(''); setSymbol('');
        }}
        className={`${cardCls} p-4 flex flex-col sm:flex-row gap-3`}
      >
        <input required value={nameAr} onChange={(e) => setNameAr(e.target.value)} placeholder={t('اسم الوحدة (مثال: كرتونة)', 'Unit name')} className={inputCls} />
        <input value={symbol} onChange={(e) => setSymbol(e.target.value)} placeholder={t('الرمز (مثال: Ctn)', 'Symbol')} className={`${inputCls} sm:w-40 font-data`} />
        <button type="submit" className={btnPrimaryCls}><Plus className="w-4 h-4" /><span>{t('إضافة وحدة', 'Add')}</span></button>
      </form>
      <div className={`${cardCls} overflow-hidden`}>
        <table className="w-full">
          <thead><tr><th className={tableThCls}>{t('الكود', 'Code')}</th><th className={tableThCls}>{t('اسم الوحدة', 'Name')}</th><th className={tableThCls}>{t('الرمز', 'Symbol')}</th><th className={tableThCls}>{t('التجزئة', 'Sub-unit')}</th></tr></thead>
          <tbody>
            {state.units.map((u) => (
              <tr key={u.id}><td className={`${tableTdCls} font-data text-xs`}>{u.code}</td><td className={`${tableTdCls} font-semibold`}>{u.nameAr}</td><td className={`${tableTdCls} font-data`}>{u.symbol}</td><td className={tableTdCls}>{u.allowsSubUnit ? t('نعم', 'Yes') : t('لا', 'No')}</td></tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export const TaxTypesView: React.FC = () => {
  const { state, t } = useApp();
  return (
    <div className="space-y-5">
      <PageHeader title={t('أنواع الضرائب والنسب المطبقة', 'Tax Types')} />
      <div className={`${cardCls} overflow-hidden`}>
        <table className="w-full">
          <thead><tr><th className={tableThCls}>{t('الكود', 'Code')}</th><th className={tableThCls}>{t('اسم الضريبة', 'Tax Name')}</th><th className={tableThCls}>{t('النسبة', 'Rate')}</th><th className={tableThCls}>{t('تطبق على', 'Applies To')}</th><th className={tableThCls}>{t('الحالة', 'Status')}</th></tr></thead>
          <tbody>
            {state.taxTypes.map((tx) => (
              <tr key={tx.id}>
                <td className={`${tableTdCls} font-data text-xs`}>{tx.code}</td>
                <td className={`${tableTdCls} font-semibold`}>{tx.nameAr}</td>
                <td className={`${tableTdCls} font-data font-bold text-[#0057D9]`}>{tx.rate}%</td>
                <td className={tableTdCls}>{tx.appliesTo}</td>
                <td className={tableTdCls}><StatusLabel tone="success" label={tx.isDefault ? t('افتراضي', 'Default') : t('نشط', 'Active')} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export const PaymentMethodsView: React.FC = () => {
  const { state, updateState, t } = useApp();
  return (
    <div className="space-y-5">
      <PageHeader title={t('طرق الدفع وبوابات التحصيل', 'Payment Methods')} />
      <div className={`${cardCls} overflow-hidden`}>
        <table className="w-full">
          <thead><tr><th className={tableThCls}>{t('الوسيلة', 'Method')}</th><th className={tableThCls}>{t('الحساب المرتبط', 'Linked Account')}</th><th className={tableThCls}>{t('رسوم الخدمة', 'Fee %')}</th><th className={tableThCls}>{t('الحالة', 'Status')}</th><th className={tableThCls}>{t('تحكم', 'Action')}</th></tr></thead>
          <tbody>
            {state.paymentMethods.map((pm) => (
              <tr key={pm.id}>
                <td className={`${tableTdCls} font-semibold`}>{pm.nameAr}</td>
                <td className={tableTdCls}>{pm.accountName}</td>
                <td className={`${tableTdCls} font-data`}>{pm.feePercent}%</td>
                <td className={tableTdCls}><StatusLabel tone={pm.active ? 'success' : 'neutral'} label={pm.active ? t('مفعل', 'Active') : t('معطل', 'Disabled')} /></td>
                <td className={tableTdCls}>
                  <button
                    type="button"
                    onClick={() => updateState((prev) => ({
                      ...prev,
                      paymentMethods: prev.paymentMethods.map((x) => (x.id === pm.id ? { ...x, active: !x.active } : x)),
                    }))}
                    className={`${btnSecondaryCls} px-3 py-1 text-xs`}
                  >
                    {pm.active ? t('تعطيل', 'Disable') : t('تفعيل', 'Enable')}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
