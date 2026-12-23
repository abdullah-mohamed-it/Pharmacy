import { LicenseActivationState, LicenseClient } from '../../core/models/pharmacy.models';
import { todayISO } from './format';

export type LicensePlan = 'trial' | 'basic' | 'pro' | 'enterprise';

export const LICENSE_PLAN_META: Record<
  LicensePlan,
  {
    code: string;
    labelAr: string;
    labelEn: string;
    defaultDays: number;
    defaultBranches: number;
    defaultUsers: number;
    defaultPrice: number;
    color: string;
  }
> = {
  trial: {
    code: 'T',
    labelAr: 'تجريبي',
    labelEn: 'Trial',
    defaultDays: 14,
    defaultBranches: 1,
    defaultUsers: 3,
    defaultPrice: 0,
    color: '#D97706',
  },
  basic: {
    code: 'B',
    labelAr: 'أساسي',
    labelEn: 'Basic',
    defaultDays: 365,
    defaultBranches: 1,
    defaultUsers: 5,
    defaultPrice: 3500,
    color: '#0284C7',
  },
  pro: {
    code: 'P',
    labelAr: 'احترافي',
    labelEn: 'Professional',
    defaultDays: 365,
    defaultBranches: 3,
    defaultUsers: 15,
    defaultPrice: 7500,
    color: '#0057D9',
  },
  enterprise: {
    code: 'E',
    labelAr: 'مؤسسات',
    labelEn: 'Enterprise',
    defaultDays: 730,
    defaultBranches: 20,
    defaultUsers: 100,
    defaultPrice: 18000,
    color: '#0F7A43',
  },
};

const PLAN_BY_CODE: Record<string, LicensePlan> = {
  T: 'trial',
  B: 'basic',
  P: 'pro',
  E: 'enterprise',
};

const DEVICE_ID_STORAGE_KEY = 'artech_installation_device_id_v1';
const SIGN_SALT = 'ARTECH-PHARMA-SIG-2026-V2';

export function addDaysISO(baseIso: string, days: number): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec((baseIso || '').trim());
  const d = m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : new Date();
  d.setDate(d.getDate() + days);
  const y = d.getFullYear();
  const mo = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${mo}-${day}`;
}

export function daysUntilISO(targetIso: string): number {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec((targetIso || '').trim());
  if (!m) return 0;
  const now = new Date();
  const startToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const target = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])).getTime();
  return Math.round((target - startToday) / 86400000);
}

/**
 * Deterministic uppercase hex checksum (FNV-1a 32-bit mixed) so license keys
 * are 100% uppercase-safe and survive copy/paste via WhatsApp, SMS, or email.
 */
function signSegment(payload: string): string {
  const input = `${SIGN_SALT}:${payload.toUpperCase()}`;
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  for (let i = 0; i < input.length; i++) {
    const c = input.charCodeAt(i);
    h1 ^= c;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= c + i * 17;
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  const p1 = (h1 >>> 0).toString(16).toUpperCase().padStart(8, '0').slice(0, 5);
  const p2 = (h2 >>> 0).toString(16).toUpperCase().padStart(8, '0').slice(0, 5);
  return `${p1}-${p2}`;
}

export function getInstallationDeviceId(): string {
  try {
    const existing = localStorage.getItem(DEVICE_ID_STORAGE_KEY);
    if (existing && /^ART-DEV-[A-Z0-9]{4}-[A-Z0-9]{4}$/.test(existing)) {
      return existing;
    }
    const seed = `${navigator.userAgent}|${screen.width}x${screen.height}|${Intl.DateTimeFormat().resolvedOptions().timeZone}|${Math.random().toString(36).slice(2, 10)}`;
    let hash = 2166136261;
    for (let i = 0; i < seed.length; i++) {
      hash ^= seed.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }
    const hex = (hash >>> 0).toString(16).toUpperCase().padStart(8, '0');
    const id = `ART-DEV-${hex.slice(0, 4)}-${hex.slice(4, 8)}`;
    localStorage.setItem(DEVICE_ID_STORAGE_KEY, id);
    return id;
  } catch {
    return 'ART-DEV-8F2A-4C91';
  }
}

function encodeYYMMDD(iso: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec((iso || '').trim());
  if (!m) return '271231';
  return `${m[1].slice(2, 4)}${m[2]}${m[3]}`;
}

function decodeYYMMDD(code: string): string | null {
  if (!/^\d{6}$/.test(code)) return null;
  const yy = Number(code.slice(0, 2));
  const mm = Number(code.slice(2, 4));
  const dd = Number(code.slice(4, 6));
  if (mm < 1 || mm > 12 || dd < 1 || dd > 31) return null;
  const fullYear = 2000 + yy;
  return `${fullYear}-${String(mm).padStart(2, '0')}-${String(dd).padStart(2, '0')}`;
}

/**
 * Generates an uppercase-safe signed license key:
 * ART-<P><BB><UU>-<YYMMDD>-<HHMMSS/DEV>-<SIG1>-<SIG2>
 *   P: Plan code (T/B/P/E)
 *   BB: Max branches (2 digits hex, 01..FF)
 *   UU: Max users (2 digits hex, 01..FF)
 *   YYMMDD: Expiry date
 *   DEV: 6-char device bind suffix (or 000000 for universal key)
 *   SIG1-SIG2: 10-hex signature
 */
export function generateSignedKey(params: {
  plan: LicensePlan;
  expiryDate: string;
  maxBranches?: number;
  maxUsers?: number;
  deviceId?: string;
}): string {
  const meta = LICENSE_PLAN_META[params.plan] || LICENSE_PLAN_META.pro;
  const pCode = meta.code;
  const br = Math.min(255, Math.max(1, Math.round(params.maxBranches ?? meta.defaultBranches)))
    .toString(16)
    .toUpperCase()
    .padStart(2, '0');
  const us = Math.min(255, Math.max(1, Math.round(params.maxUsers ?? meta.defaultUsers)))
    .toString(16)
    .toUpperCase()
    .padStart(2, '0');
  const exp = encodeYYMMDD(params.expiryDate);
  const rawDev = (params.deviceId || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  const devBind = rawDev.length >= 6 ? rawDev.slice(-6) : '000000';

  const core = `${pCode}${br}${us}-${exp}-${devBind}`;
  const sig = signSegment(core);
  return `ART-${core}-${sig}`;
}

export interface VerifiedKeyResult {
  valid: boolean;
  reason?: string;
  plan?: LicensePlan;
  expiryDate?: string;
  maxBranches?: number;
  maxUsers?: number;
  boundDeviceSuffix?: string;
  normalizedKey?: string;
}

export function verifySignedKey(rawKey: string, currentDeviceId?: string): VerifiedKeyResult {
  const normalized = (rawKey || '').trim().toUpperCase().replace(/\s+/g, '');
  const parts = normalized.split('-');
  if (parts.length !== 6 || parts[0] !== 'ART') {
    return { valid: false, reason: 'صيغة مفتاح التفعيل غير صحيحة (يجب أن يبدأ بـ ART-)' };
  }
  const [, metaSeg, expSeg, devSeg, sig1, sig2] = parts;
  if (!/^[TBPE][0-9A-F]{4}$/.test(metaSeg)) {
    return { valid: false, reason: 'بيانات الباقة داخل المفتاح غير صالحة' };
  }
  const expiryDate = decodeYYMMDD(expSeg);
  if (!expiryDate) {
    return { valid: false, reason: 'تاريخ انتهاء الترخيص داخل المفتاح غير صالح' };
  }
  if (!/^[A-Z0-9]{6}$/.test(devSeg)) {
    return { valid: false, reason: 'مُعرّف الجهاز داخل المفتاح غير صالح' };
  }
  const core = `${metaSeg}-${expSeg}-${devSeg}`;
  const expectedSig = signSegment(core);
  if (`${sig1}-${sig2}` !== expectedSig) {
    return { valid: false, reason: 'التوقيع الرقمي للمفتاح غير مطابق أو تم تعديله' };
  }

  if (devSeg !== '000000' && currentDeviceId) {
    const cleanCur = currentDeviceId.toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (cleanCur.slice(-6) !== devSeg) {
      return { valid: false, reason: 'هذا المفتاح مخصص لجهاز آخر ولا يطابق مُعرّف جهازك الحالي' };
    }
  }

  const plan = PLAN_BY_CODE[metaSeg[0]] || 'pro';
  const maxBranches = parseInt(metaSeg.slice(1, 3), 16) || 1;
  const maxUsers = parseInt(metaSeg.slice(3, 5), 16) || 5;

  return {
    valid: true,
    plan,
    expiryDate,
    maxBranches,
    maxUsers,
    boundDeviceSuffix: devSeg === '000000' ? undefined : devSeg,
    normalizedKey: normalized,
  };
}

export function defaultLicenseState(pharmacyName?: string, branchName?: string): LicenseActivationState {
  const today = todayISO();
  const deviceId = getInstallationDeviceId();
  const expiryDate = addDaysISO(today, 21);
  const licenseKey = generateSignedKey({
    plan: 'pro',
    expiryDate,
    maxBranches: 3,
    maxUsers: 15,
    deviceId: '000000',
  });
  return {
    status: 'active',
    plan: 'pro',
    licenseKey,
    pharmacyName: pharmacyName || 'صيدلية ARTech الحديثة',
    branchName: branchName || 'الفرع الرئيسي — القاهرة',
    ownerName: 'د. أحمد المنصور',
    phone: '01002348912',
    city: 'القاهرة',
    maxBranches: 3,
    maxUsers: 15,
    issuedAt: addDaysISO(today, -344),
    activatedAt: addDaysISO(today, -344),
    expiryDate,
    deviceId,
    lastCheckedAt: today,
    history: [
      {
        id: 'lh-init-1',
        date: addDaysISO(today, -344),
        action: 'activated',
        plan: 'pro',
        licenseKey,
        expiryDate,
        note: 'تفعيل الباقة الاحترافية السنوية للفرع الرئيسي',
      },
      {
        id: 'lh-init-0',
        date: addDaysISO(today, -358),
        action: 'trial_started',
        plan: 'trial',
        licenseKey: generateSignedKey({
          plan: 'trial',
          expiryDate: addDaysISO(today, -344),
          maxBranches: 1,
          maxUsers: 3,
          deviceId: '000000',
        }),
        expiryDate: addDaysISO(today, -344),
        note: 'بداية الفترة التجريبية (14 يوماً)',
      },
    ],
  };
}

export function defaultVendorClients(): LicenseClient[] {
  const today = todayISO();
  const makeClient = (
    id: string,
    pharmacyName: string,
    ownerName: string,
    phone: string,
    email: string,
    city: string,
    branchName: string,
    plan: LicensePlan,
    daysOffset: number,
    deviceId: string,
    statusOverride?: LicenseClient['status'],
    notes?: string
  ): LicenseClient => {
    const meta = LICENSE_PLAN_META[plan];
    const expiryDate = addDaysISO(today, daysOffset);
    const issuedAt = addDaysISO(expiryDate, -meta.defaultDays);
    const status: LicenseClient['status'] =
      statusOverride || (daysOffset < 0 ? 'expired' : plan === 'trial' ? 'trial' : 'active');
    return {
      id,
      pharmacyName,
      ownerName,
      phone,
      email,
      city,
      branchName,
      plan,
      status,
      licenseKey: generateSignedKey({
        plan,
        expiryDate,
        maxBranches: meta.defaultBranches,
        maxUsers: meta.defaultUsers,
        deviceId: '000000',
      }),
      deviceId,
      maxBranches: meta.defaultBranches,
      maxUsers: meta.defaultUsers,
      issuedAt,
      expiryDate,
      pricePaid: meta.defaultPrice,
      notes,
    };
  };

  return [
    makeClient(
      'cli-1',
      'صيدلية ARTech الحديثة',
      'د. أحمد المنصور',
      '01002348912',
      'admin@artech-pharma.com',
      'القاهرة',
      'الفرع الرئيسي — وسط البلد',
      'pro',
      21,
      getInstallationDeviceId(),
      'active',
      'عميل مرجعي — باقة احترافية سنوية'
    ),
    makeClient(
      'cli-2',
      'سلسلة صيدليات النور الطبية',
      'د. كريم السعيد',
      '01224558891',
      'info@alnoor-pharma.com',
      'الإسكندرية',
      'سموحة + رشدي + محطة الرمل',
      'enterprise',
      410,
      'ART-DEV-A91C-2E7B',
      'active',
      'عقد مؤسسات لمدة سنتين مع ربط الفروع'
    ),
    makeClient(
      'cli-3',
      'صيدلية الشفاء التخصصية',
      'د. منى عبد الله',
      '01119873342',
      'mona@alshifa.eg',
      'الجيزة',
      'فرع المهندسين',
      'basic',
      9,
      'ART-DEV-3B7D-9F04',
      'active',
      'قريب من التجديد السنوي — تم إرسال تذكير'
    ),
    makeClient(
      'cli-4',
      'صيدليات الدواء السعودي',
      'أ. فهد العتيبي',
      '0551238890',
      'fahad@aldawa-sa.com',
      'الرياض',
      'حي العليا — فرع 2',
      'pro',
      180,
      'ART-DEV-C410-55D2',
      'active',
      'نسخة المملكة العربية السعودية (ZATCA)'
    ),
    makeClient(
      'cli-5',
      'صيدلية الرحمة الحديثة',
      'د. ياسر فتحي',
      '01098765421',
      'yasser@rahma-ph.com',
      'المنصورة',
      'الفرع الرئيسي',
      'trial',
      6,
      'ART-DEV-7E21-1B88',
      'trial',
      'فترة تجريبية — متوقع التحويل للباقة الأساسية'
    ),
    makeClient(
      'cli-6',
      'صيدلية المستقبل',
      'د. طارق نبيل',
      '01552233449',
      'tarek@future-rx.com',
      'طنطا',
      'شارع البحر',
      'basic',
      -12,
      'ART-DEV-6D09-8A3C',
      'expired',
      'انتهت المدة ولم يتم التجديد بعد'
    ),
  ];
}
