export const DEFAULT_LOGIN_BG = 'assets/images/pharmacy_bg_clean_1797762563202.jpg';
export const ARTECH_LOGO_URL = 'assets/images/artech_emblem_transparent.png';
export const ARTECH_LOGO_DARK_URL = 'assets/images/artech_emblem_dark_transparent.png';
export const ARTECH_ICON_DARK_URL = 'assets/images/artech_icon_dark_transparent.png';

let activeCurrencyAr = 'ج.م';
let activeCurrencyEn = 'EGP';

// Cached Intl formatters to avoid recreating heavy locale objects inside table/chart loops
const MONEY_FMT = new Intl.NumberFormat('en-US', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});
const NUM_FMT = new Intl.NumberFormat('en-US');

const FULL_DATE_AR = new Intl.DateTimeFormat('ar-EG', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  numberingSystem: 'latn',
});
const FULL_DATE_EN = new Intl.DateTimeFormat('en-US', {
  weekday: 'long',
  day: 'numeric',
  month: 'short',
  year: 'numeric',
});
const MONTH_YEAR_AR = new Intl.DateTimeFormat('ar-EG', {
  month: 'long',
  year: 'numeric',
  numberingSystem: 'latn',
});
const MONTH_YEAR_EN = new Intl.DateTimeFormat('en-US', {
  month: 'long',
  year: 'numeric',
});
const CLOCK_AR = new Intl.DateTimeFormat('ar-EG', {
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hour12: true,
  numberingSystem: 'latn',
});
const CLOCK_EN = new Intl.DateTimeFormat('en-US', {
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hour12: true,
});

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
  const formatted = MONEY_FMT.format(num);
  const ar = currency?.ar || activeCurrencyAr;
  const en = currency?.en || activeCurrencyEn;
  return lang === 'ar' ? `${formatted} ${ar}` : `${en} ${formatted}`;
};

export const formatNumber = (value: number) => {
  const num = Number.isFinite(value) ? value : 0;
  return NUM_FMT.format(num);
};

export const todayISO = (offsetDays = 0): string => {
  const d = new Date();
  if (offsetDays !== 0) {
    d.setDate(d.getDate() + offsetDays);
  }
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
};

export const formatFullDate = (date: Date, lang: 'ar' | 'en' = 'ar'): string =>
  lang === 'ar' ? FULL_DATE_AR.format(date) : FULL_DATE_EN.format(date);

export const formatMonthYear = (date: Date, lang: 'ar' | 'en' = 'ar'): string =>
  lang === 'ar' ? MONTH_YEAR_AR.format(date) : MONTH_YEAR_EN.format(date);

export const formatClockTime = (date: Date, lang: 'ar' | 'en' = 'ar'): string =>
  lang === 'ar' ? CLOCK_AR.format(date) : CLOCK_EN.format(date);

export const getGreeting = (date: Date, lang: 'ar' | 'en' = 'ar'): string => {
  const h = date.getHours();
  if (lang === 'ar') {
    return h >= 5 && h < 12 ? 'صباح الخير' : 'مساء الخير';
  }
  if (h >= 5 && h < 12) return 'Good morning';
  if (h >= 12 && h < 18) return 'Good afternoon';
  return 'Good evening';
};

export const nowTimeHHMM = () => {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
};

export const nowTimestamp = () => `${todayISO()} ${nowTimeHHMM()}`;

export const daysUntil = (dateStr: string) => {
  const now = new Date();
  const ref = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const target = new Date(`${dateStr}T00:00:00`).getTime();
  if (Number.isNaN(target)) return 999;
  return Math.ceil((target - ref) / (1000 * 60 * 60 * 24));
};

export const uid = (prefix: string) =>
  `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;

export interface ShelfLifeResult {
  valid: boolean;
  days: number;
  months: number;
  label: string;
  tone: 'ok' | 'warn' | 'danger' | 'neutral';
  remainingDays: number;
}

export const calcShelfLife = (
  productionDate?: string,
  expiryDate?: string,
  lang: 'ar' | 'en' = 'ar'
): ShelfLifeResult => {
  const isAr = lang === 'ar';
  if (!expiryDate) {
    return {
      valid: false,
      days: 0,
      months: 0,
      label: isAr ? 'حدد تاريخ الانتهاء' : 'Set expiry date',
      tone: 'neutral',
      remainingDays: 0,
    };
  }
  const expMs = new Date(`${expiryDate}T00:00:00`).getTime();
  if (Number.isNaN(expMs)) {
    return {
      valid: false,
      days: 0,
      months: 0,
      label: isAr ? 'تاريخ غير صالح' : 'Invalid date',
      tone: 'danger',
      remainingDays: 0,
    };
  }
  const remainingDays = daysUntil(expiryDate);
  if (!productionDate) {
    const label =
      remainingDays < 0
        ? isAr
          ? `منتهي منذ ${Math.abs(remainingDays)} يوم`
          : `Expired ${Math.abs(remainingDays)}d ago`
        : isAr
          ? `متبقي ${remainingDays} يوم`
          : `${remainingDays}d remaining`;
    return {
      valid: remainingDays >= 0,
      days: Math.max(0, remainingDays),
      months: Math.round(Math.max(0, remainingDays) / 30),
      label,
      tone: remainingDays < 0 ? 'danger' : remainingDays <= 90 ? 'warn' : 'ok',
      remainingDays,
    };
  }
  const prodMs = new Date(`${productionDate}T00:00:00`).getTime();
  if (Number.isNaN(prodMs) || expMs <= prodMs) {
    return {
      valid: false,
      days: 0,
      months: 0,
      label: isAr
        ? 'تاريخ الانتهاء يجب أن يكون بعد تاريخ الإنتاج'
        : 'Expiry must be after production date',
      tone: 'danger',
      remainingDays,
    };
  }
  const totalDays = Math.round((expMs - prodMs) / (1000 * 60 * 60 * 24));
  const years = Math.floor(totalDays / 365);
  const remAfterYears = totalDays % 365;
  const months = Math.floor(remAfterYears / 30);
  const days = remAfterYears % 30;
  const totalMonths = Math.max(1, Math.round(totalDays / 30));

  const parts: string[] = [];
  if (years > 0) parts.push(isAr ? (years === 1 ? 'سنة' : years === 2 ? 'سنتان' : `${years} سنوات`) : `${years}y`);
  if (months > 0) parts.push(isAr ? (months === 1 ? 'شهر' : months === 2 ? 'شهران' : `${months} أشهر`) : `${months}m`);
  if (years === 0 && days > 0) parts.push(isAr ? `${days} يوم` : `${days}d`);

  const durationStr = parts.length > 0 ? parts.join(isAr ? ' و ' : ' ') : isAr ? `${totalDays} يوم` : `${totalDays}d`;
  const tone: ShelfLifeResult['tone'] =
    remainingDays < 0 ? 'danger' : remainingDays <= 90 ? 'warn' : 'ok';

  return {
    valid: true,
    days: totalDays,
    months: totalMonths,
    label: isAr ? `مدة الصلاحية: ${durationStr}` : `Shelf life: ${durationStr}`,
    tone,
    remainingDays,
  };
};

export const generateEan13 = (prefix = '622'): string => {
  const base = (prefix + Array.from({ length: 12 - prefix.length }, () => Math.floor(Math.random() * 10)).join('')).slice(0, 12);
  let sum = 0;
  for (let i = 0; i < 12; i++) {
    sum += Number(base[i]) * (i % 2 === 0 ? 1 : 3);
  }
  const check = (10 - (sum % 10)) % 10;
  return base + String(check);
};

export const exportToExcel = async (
  filename: string,
  headers: string[],
  rows: (string | number)[][],
  sheetName = 'Report',
  rtl = true
): Promise<void> => {
  // Dynamically import SheetJS so it is excluded from the initial app bundle
  const XLSX = await import('xlsx');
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
