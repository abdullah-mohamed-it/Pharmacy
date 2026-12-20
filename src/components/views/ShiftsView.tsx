import React, { useMemo, useState } from 'react';
import {
  Clock,
  LockOpen,
  Lock,
  Printer,
  ShoppingCart,
  Banknote,
  ReceiptText,
  Wallet,
  AlertCircle,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { ShiftSession } from '../../types/pharmacy';
import { formatMoney } from '../../utils/format';
import {
  BrandLogo,
  KpiCard,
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

export const ShiftsView: React.FC = () => {
  const { state, lang, currentUser, openShift, closeShift, setActiveView, t } = useApp();

  const [openingCash, setOpeningCash] = useState('1500');
  const [zReportShift, setZReportShift] = useState<ShiftSession | null>(null);
  const [confirmClose, setConfirmClose] = useState<ShiftSession | null>(null);

  const openShifts = useMemo(
    () => state.shifts.filter((s) => s.status === 'open'),
    [state.shifts]
  );
  const closedShifts = useMemo(
    () => state.shifts.filter((s) => s.status === 'closed'),
    [state.shifts]
  );

  const handleOpenShift = (e: React.FormEvent) => {
    e.preventDefault();
    const cash = Math.max(0, parseFloat(openingCash) || 0);
    openShift(cash);
    setActiveView('pos');
  };

  const presetAmounts = [500, 1000, 1500, 2000, 3000];

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('إدارة الورديات وفتح الصندوق', 'Shifts & Register Management')}
        subtitle={t(
          'يجب وجود وردية مفتوحة لبدء إصدار الفواتير من شاشة البيع (POS)',
          'An active shift must be open to start processing sales in POS'
        )}
        actions={
          openShifts.length > 0 && (
            <button type="button" onClick={() => setActiveView('pos')} className={btnPrimaryCls}>
              <ShoppingCart className="w-4 h-4" />
              <span>{t('الدخول لشاشة البيع', 'Open POS')}</span>
            </button>
          )
        }
      />

      {/* Alert Banner when NO shift is open */}
      {openShifts.length === 0 && (
        <div className="rounded-2xl border border-[#A14A05]/35 bg-[#FEF3C7] dark:bg-[#A14A05]/20 p-5 flex items-start gap-3.5">
          <AlertCircle className="w-5 h-5 text-[#A14A05] dark:text-[#FCD34D] shrink-0 mt-0.5" />
          <div className="space-y-0.5">
            <h2 className="text-sm font-bold text-[#78350F] dark:text-[#FDE68A]">
              {t('لا توجد وردية مفتوحة حالياً', 'No Active Shift Open')}
            </h2>
            <p className="text-xs text-[#78350F]/90 dark:text-[#FCD34D]/90">
              {t(
                'تم إيقاف الدخول المؤقت إلى شاشة البيع. افتح وردية جديدة وأدخل العهدة الافتتاحية للدرج للبدء فوراً.',
                'Access to POS is paused until a shift is opened. Enter your opening cash balance below to begin.'
              )}
            </p>
          </div>
        </div>
      )}

      {/* Open Shift Card + Active Shifts Summary */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Open New Shift Form */}
        <div className={`${cardCls} p-5 sm:p-6 lg:col-span-5 flex flex-col justify-between`}>
          <form onSubmit={handleOpenShift} className="space-y-4">
            <div className="flex items-center gap-3 pb-3 border-b border-[#DFE2F3] dark:border-[#272C3B]">
              <div className="w-10 h-10 rounded-xl bg-[#0057D9]/10 text-[#0057D9] dark:bg-[#0057D9]/25 dark:text-[#84CFFF] flex items-center justify-center shrink-0">
                <LockOpen className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-base font-bold text-[#191B23] dark:text-[#E1E2ED]">
                  {t('فتح وردية جديدة', 'Open New Shift')}
                </h2>
                <p className="text-xs text-[#737686]">
                  {t('المستخدم الحالي:', 'Current user:')} <strong>{currentUser?.name}</strong>
                </p>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#424654] dark:text-[#C3C6D7] mb-1.5">
                {t('العهدة النقدية الافتتاحية بالدرج (ج.م)', 'Opening Drawer Cash (EGP)')}
              </label>
              <input
                type="number"
                min="0"
                step="50"
                required
                value={openingCash}
                onChange={(e) => setOpeningCash(e.target.value)}
                className={`${inputCls} font-data text-lg font-bold py-2.5`}
              />
              <div className="flex flex-wrap gap-1.5 mt-2">
                {presetAmounts.map((amt) => (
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

            <button type="submit" className={`${btnPrimaryCls} w-full py-2.5 text-sm`}>
              <LockOpen className="w-4 h-4" />
              <span>{t('فتح الوردية والانتقال لشاشة البيع', 'Open Shift & Launch POS')}</span>
            </button>
          </form>
        </div>

        {/* Active Shifts KPIs + List */}
        <div className="lg:col-span-7 flex flex-col gap-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <KpiCard
              label={t('الورديات المفتوحة الآن', 'Open Shifts')}
              value={String(openShifts.length)}
              icon={<Clock className="w-5 h-5" />}
              tone={openShifts.length > 0 ? 'green' : 'amber'}
            />
            <KpiCard
              label={t('إجمالي مبيعات الجلسات المفتوحة', 'Active Shifts Sales')}
              value={formatMoney(openShifts.reduce((s, x) => s + x.totalSales, 0), lang)}
              icon={<Banknote className="w-5 h-5" />}
              tone="blue"
            />
            <KpiCard
              label={t('إجمالي فواتير الجلسات', 'Active Invoices')}
              value={String(openShifts.reduce((s, x) => s + x.invoicesCount, 0))}
              icon={<ReceiptText className="w-5 h-5" />}
              tone="cyan"
            />
          </div>

          <div className={`${cardCls} overflow-hidden flex-1`}>
            <div className="px-5 py-3.5 border-b border-[#DFE2F3] dark:border-[#272C3B] flex items-center justify-between">
              <h2 className="text-sm font-bold text-[#191B23] dark:text-[#E1E2ED]">
                {t('الجلسات المفتوحة حالياً', 'Currently Active Sessions')}
              </h2>
              <span className="text-xs font-data text-[#737686]">{openShifts.length}</span>
            </div>
            {openShifts.length === 0 ? (
              <div className="py-10 px-6 text-center text-xs text-[#737686]">
                {t('لا توجد جلسات نشطة حالياً — افتح وردية جديدة من النموذج المجاور', 'No active shifts — open a new shift to start selling')}
              </div>
            ) : (
              <div className="divide-y divide-[#EDEDF8] dark:divide-[#272C3B]">
                {openShifts.map((s) => (
                  <div key={s.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-sm text-[#191B23] dark:text-[#E1E2ED]">{s.userName}</span>
                        <StatusLabel tone="success" label={t('مفتوحة', 'Open')} />
                      </div>
                      <div className="text-xs font-data text-[#737686]">
                        {t('فتح:', 'Opened:')} {s.openedAt} · {t('عهدة:', 'Opening:')} {formatMoney(s.openingCash, lang)} ·{' '}
                        {t('مبيعات:', 'Sales:')} <strong className="text-[#0F7A43] dark:text-[#6EE7B7]">{formatMoney(s.totalSales, lang)}</strong> ({s.invoicesCount})
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => setZReportShift(s)}
                        className={`${btnSecondaryCls} px-3 py-1.5 text-xs`}
                      >
                        <Wallet className="w-3.5 h-3.5" />
                        <span>{t('تقرير Z', 'Z-Report')}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmClose(s)}
                        className={`${btnDangerCls} px-3 py-1.5 text-xs`}
                      >
                        <Lock className="w-3.5 h-3.5" />
                        <span>{t('إغلاق الوردية', 'Close Shift')}</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Closed Shifts History */}
      <div className={`${cardCls} overflow-hidden`}>
        <div className="px-5 py-4 border-b border-[#DFE2F3] dark:border-[#272C3B]">
          <h2 className="text-base font-bold text-[#191B23] dark:text-[#E1E2ED]">
            {t('سجل الورديات السابقة', 'Closed Shifts History')}
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr>
                <th className={tableThCls}>{t('المستخدم', 'User')}</th>
                <th className={tableThCls}>{t('وقت الفتح', 'Opened')}</th>
                <th className={tableThCls}>{t('وقت الإغلاق', 'Closed')}</th>
                <th className={tableThCls}>{t('العهدة الافتتاحية', 'Opening Cash')}</th>
                <th className={tableThCls}>{t('عدد الفواتير', 'Invoices')}</th>
                <th className={tableThCls}>{t('إجمالي المبيعات', 'Total Sales')}</th>
                <th className={tableThCls}>{t('التفاصيل', 'Report')}</th>
              </tr>
            </thead>
            <tbody>
              {closedShifts.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-xs text-[#737686]">
                    {t('لا توجد ورديات مغلقة مسجلة بعد', 'No closed shifts yet')}
                  </td>
                </tr>
              ) : (
                closedShifts.map((s) => (
                  <tr key={s.id}>
                    <td className={`${tableTdCls} font-semibold`}>{s.userName}</td>
                    <td className={`${tableTdCls} font-data text-xs`}>{s.openedAt}</td>
                    <td className={`${tableTdCls} font-data text-xs`}>{s.closedAt || '—'}</td>
                    <td className={`${tableTdCls} font-data`}>{formatMoney(s.openingCash, lang)}</td>
                    <td className={`${tableTdCls} font-data font-bold`}>{s.invoicesCount}</td>
                    <td className={`${tableTdCls} font-data font-bold text-[#0057D9] dark:text-[#84CFFF]`}>
                      {formatMoney(s.totalSales, lang)}
                    </td>
                    <td className={tableTdCls}>
                      <button
                        type="button"
                        onClick={() => setZReportShift(s)}
                        className={`${btnSecondaryCls} px-3 py-1 text-xs`}
                      >
                        {t('تقرير Z', 'Z-Report')}
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Confirm Close Shift Modal */}
      <Modal
        open={Boolean(confirmClose)}
        onClose={() => setConfirmClose(null)}
        title={t('تأكيد إغلاق الوردية', 'Confirm Close Shift')}
        subtitle={confirmClose?.userName}
        size="sm"
        footer={
          <>
            <button type="button" onClick={() => setConfirmClose(null)} className={btnSecondaryCls}>
              {t('إلغاء', 'Cancel')}
            </button>
            <button
              type="button"
              onClick={() => {
                if (confirmClose) {
                  closeShift(confirmClose.id);
                  setZReportShift({ ...confirmClose, status: 'closed' });
                }
                setConfirmClose(null);
              }}
              className={btnDangerCls}
            >
              {t('تأكيد الإغلاق وعرض تقرير Z', 'Close & Show Z-Report')}
            </button>
          </>
        }
      >
        {confirmClose && (
          <div className="space-y-2.5 text-sm">
            <div className="flex justify-between py-1.5 border-b border-[#EDEDF8] dark:border-[#272C3B]">
              <span className="text-[#737686]">{t('العهدة الافتتاحية', 'Opening Cash')}</span>
              <span className="font-data font-bold">{formatMoney(confirmClose.openingCash, lang)}</span>
            </div>
            <div className="flex justify-between py-1.5 border-b border-[#EDEDF8] dark:border-[#272C3B]">
              <span className="text-[#737686]">{t('المبيعات النقدية المحصلة', 'Cash Collected')}</span>
              <span className="font-data font-bold text-[#0F7A43] dark:text-[#6EE7B7]">
                {formatMoney(confirmClose.cashCollected, lang)}
              </span>
            </div>
            <div className="flex justify-between py-1.5 text-base font-bold">
              <span>{t('النقدي المتوقع بالدرج', 'Expected Cash in Drawer')}</span>
              <span className="font-data text-[#0057D9] dark:text-[#84CFFF]">
                {formatMoney(confirmClose.openingCash + confirmClose.cashCollected, lang)}
              </span>
            </div>
          </div>
        )}
      </Modal>

      {/* Printable Z-Report Modal */}
      <Modal
        open={Boolean(zReportShift)}
        onClose={() => setZReportShift(null)}
        title={t('ملخص إقفال الوردية (Z-Report)', 'Shift Z-Report Summary')}
        subtitle={zReportShift?.userName}
        size="sm"
        footer={
          <>
            <button type="button" onClick={() => setZReportShift(null)} className={btnSecondaryCls}>
              {t('إغلاق', 'Close')}
            </button>
            <button type="button" onClick={() => window.print()} className={btnPrimaryCls}>
              <Printer className="w-4 h-4" />
              <span>{t('طباعة التقرير', 'Print Z-Report')}</span>
            </button>
          </>
        }
      >
        {zReportShift && (
          <div className="space-y-3 text-xs">
            <div className="text-center pb-3 border-b border-dashed border-[#C3C6D7] dark:border-[#323747]">
              <div className="flex justify-center mb-2">
                <BrandLogo size="sm" />
              </div>
              <div className="text-sm font-bold">{state.storeSettings.storeNameAr}</div>
              <div className="text-[#737686]">{t('تقرير جرد وإقفال وردية', 'Shift Closing Report')}</div>
            </div>
            <div className="space-y-2">
              <div className="flex justify-between"><span>{t('الموظف', 'User')}</span><strong>{zReportShift.userName}</strong></div>
              <div className="flex justify-between"><span>{t('وقت الفتح', 'Opened')}</span><span className="font-data">{zReportShift.openedAt}</span></div>
              <div className="flex justify-between"><span>{t('وقت الإغلاق', 'Closed')}</span><span className="font-data">{zReportShift.closedAt || t('مفتوحة الآن', 'Still Open')}</span></div>
              <div className="flex justify-between pt-2 border-t border-[#EDEDF8] dark:border-[#272C3B]"><span>{t('عدد الفواتير', 'Invoices')}</span><span className="font-data font-bold">{zReportShift.invoicesCount}</span></div>
              <div className="flex justify-between"><span>{t('إجمالي المبيعات', 'Total Sales')}</span><span className="font-data font-bold">{formatMoney(zReportShift.totalSales, lang)}</span></div>
              <div className="flex justify-between"><span>{t('العهدة الافتتاحية', 'Opening Cash')}</span><span className="font-data">{formatMoney(zReportShift.openingCash, lang)}</span></div>
              <div className="flex justify-between"><span>{t('النقدي المحصل', 'Cash Collected')}</span><span className="font-data">{formatMoney(zReportShift.cashCollected, lang)}</span></div>
              <div className="flex justify-between pt-2 border-t border-dashed border-[#C3C6D7] dark:border-[#323747] text-sm font-bold">
                <span>{t('إجمالي الدرج المتوقع', 'Expected Drawer')}</span>
                <span className="font-data text-[#0057D9] dark:text-[#84CFFF]">
                  {formatMoney(zReportShift.openingCash + zReportShift.cashCollected, lang)}
                </span>
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
