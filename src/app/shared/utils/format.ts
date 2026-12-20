import * as XLSX from 'xlsx';

export const DEFAULT_LOGIN_BG = 'assets/images/pharmacy_bg_clean_1797762563202.jpg';
export const ARTECH_LOGO_URL = 'assets/images/artech_emblem_transparent.png';
export const ARTECH_LOGO_DARK_URL = 'assets/images/artech_emblem_dark_transparent.png';
export const ARTECH_ICON_DARK_URL = 'assets/images/artech_icon_dark_transparent.png';

let activeCurrencyAr = 'ج.م';
let activeCurrencyEn = 'EGP';

export const setActiveCurrency = (currencyAr: string, currencyEn: string) => {
  activeCurrencyAr = currencyAr || 'ج.م';
  activeCurrencyEn = currencyEn || 'EGP';
};

export const formatMoney = (
  value: number,
  lang: 'ar' | 'en' = 'ar',
  currency?: { ar: string; en: string }
) => {
  const num = Number.isFinite(value) ? value : 0;
  const formatted = num.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  const ar = currency?.ar || activeCurrencyAr;
  const en = currency?.en || activeCurrencyEn;
  return lang === 'ar' ? `${formatted} ${ar}` : `${en} ${formatted}`;
};

export const formatNumber = (value: number) => {
  const num = Number.isFinite(value) ? value : 0;
  return num.toLocaleString('en-US');
};

export const todayISO = () => '2026-12-19';

export const nowTimeHHMM = () => {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
};

export const nowTimestamp = () => `${todayISO()} ${nowTimeHHMM()}`;

export const daysUntil = (dateStr: string) => {
  const ref = new Date('2026-12-19T00:00:00Z').getTime();
  const target = new Date(`${dateStr}T00:00:00Z`).getTime();
  if (Number.isNaN(target)) return 999;
  return Math.ceil((target - ref) / (1000 * 60 * 60 * 24));
};

export const uid = (prefix: string) =>
  `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;

export const exportToExcel = (
  filename: string,
  headers: string[],
  rows: (string | number)[][],
  sheetName = 'Report',
  rtl = true
) => {
  const aoa: (string | number)[][] = [headers, ...rows];
  const worksheet = XLSX.utils.aoa_to_sheet(aoa);

  const colWidths = headers.map((h, colIdx) => {
    const maxLen = Math.max(
      String(h ?? '').length,
      ...rows.map((r) => String(r[colIdx] ?? '').length)
    );
    return { wch: Math.min(Math.max(maxLen + 4, 12), 45) };
  });
  worksheet['!cols'] = colWidths;

  const workbook = XLSX.utils.book_new();
  if (!workbook.Workbook) workbook.Workbook = {};
  workbook.Workbook.Views = [{ RTL: rtl }];
  XLSX.utils.book_append_sheet(workbook, worksheet, sheetName.slice(0, 31));

  const cleanName = filename.replace(/\.(csv|xlsx)$/i, '') + '.xlsx';
  XLSX.writeFile(workbook, cleanName);
};

export const downloadJson = (filename: string, data: unknown) => {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
};
