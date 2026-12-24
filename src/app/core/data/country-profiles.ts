import { CountryCode } from '../models/pharmacy.models';

export interface CountryProfile {
  code: CountryCode;
  flag: string;
  nameAr: string;
  nameEn: string;
  currencyAr: string;
  currencyEn: string;
  vatRate: number;
  vatNameAr: string;
  vatNameEn: string;
  taxNumberLabelAr: string;
  taxNumberLabelEn: string;
  taxNumberPlaceholder: string;
  licenseLabelAr: string;
  licenseLabelEn: string;
  licensePlaceholder: string;
  phoneCode: string;
  phonePlaceholder: string;
  authorityNameAr: string;
  authorityNameEn: string;
  trackingSystemAr: string;
  trackingSystemEn: string;
  eInvoiceLabelAr: string;
  eInvoiceLabelEn: string;
  defaultBranchAr: string;
  defaultAddressAr: string;
  sampleCityAr: string;
  cardMethodAr: string;
  walletMethodAr: string;
  receiptFooterAr: string;
  receiptFooterEn: string;
}

export const COUNTRY_PROFILES: Record<CountryCode, CountryProfile> = {
  "EG": {
    "code": "EG",
    "flag": "🇪🇬",
    "nameAr": "جمهورية مصر العربية",
    "nameEn": "Egypt",
    "currencyAr": "ج.م",
    "currencyEn": "EGP",
    "vatRate": 14,
    "vatNameAr": "ضريبة القيمة المضافة (مصر)",
    "vatNameEn": "Egypt VAT",
    "taxNumberLabelAr": "رقم التسجيل الضريبي (9 أرقام)",
    "taxNumberLabelEn": "Tax Registration No. (9 digits)",
    "taxNumberPlaceholder": "482-991-014",
    "licenseLabelAr": "رقم ترخيص هيئة الدواء المصرية",
    "licenseLabelEn": "EDA Pharmacy License",
    "licensePlaceholder": "PH-EG-2026-4410",
    "phoneCode": "+20",
    "phonePlaceholder": "01002348912",
    "authorityNameAr": "هيئة الدواء المصرية (EDA)",
    "authorityNameEn": "Egyptian Drug Authority (EDA)",
    "trackingSystemAr": "التتبع الدوائي المصري",
    "trackingSystemEn": "EDA Tracking",
    "eInvoiceLabelAr": "الفاتورة الإلكترونية المصرية",
    "eInvoiceLabelEn": "Egypt E-Invoice",
    "defaultBranchAr": "الفرع الرئيسي — القاهرة",
    "defaultAddressAr": "شارع التحرير، وسط البلد، القاهرة، مصر",
    "sampleCityAr": "القاهرة",
    "cardMethodAr": "بطاقة بنكية (فيزا / ميزة)",
    "walletMethodAr": "محفظة إلكترونية (فودافون كاش)",
    "receiptFooterAr": "شكراً لتعاملكم معنا — نتمنى لكم دوام الصحة والعافية. الأدوية المباعة لا تسترد إلا خلال 14 يوماً وبحالتها الأصلية وفق لوائح هيئة الدواء المصرية.",
    "receiptFooterEn": "Thank you for visiting — wishing you good health. Returns accepted within 14 days in original condition per EDA guidelines."
  },
  "SA": {
    "code": "SA",
    "flag": "🇸🇦",
    "nameAr": "المملكة العربية السعودية",
    "nameEn": "Saudi Arabia",
    "currencyAr": "ر.س",
    "currencyEn": "SAR",
    "vatRate": 15,
    "vatNameAr": "ضريبة القيمة المضافة (الزكاة والدخل)",
    "vatNameEn": "Saudi VAT (ZATCA)",
    "taxNumberLabelAr": "الرقم الضريبي — هيئة الزكاة والضريبة (15 رقم)",
    "taxNumberLabelEn": "ZATCA VAT Number (15 digits)",
    "taxNumberPlaceholder": "310482991000003",
    "licenseLabelAr": "رقم ترخيص وزارة الصحة / SFDA",
    "licenseLabelEn": "MOH / SFDA Pharmacy License",
    "licensePlaceholder": "PH-SA-2026-8821",
    "phoneCode": "+966",
    "phonePlaceholder": "0501234567",
    "authorityNameAr": "الهيئة العامة للغذاء والدواء (SFDA)",
    "authorityNameEn": "Saudi Food & Drug Authority (SFDA)",
    "trackingSystemAr": "نظام رصد (SFDA)",
    "trackingSystemEn": "Rasd System (SFDA)",
    "eInvoiceLabelAr": "الفاتورة الإلكترونية (ZATCA - فاتورة)",
    "eInvoiceLabelEn": "ZATCA E-Invoice (Fatoora)",
    "defaultBranchAr": "الفرع الرئيسي — الرياض",
    "defaultAddressAr": "طريق الملك فهد، حي العليا، الرياض، المملكة العربية السعودية",
    "sampleCityAr": "الرياض",
    "cardMethodAr": "مدى / بطاقة بنكية",
    "walletMethodAr": "Apple Pay / STC Pay",
    "receiptFooterAr": "شكراً لزيارتكم — نتمنى لكم دوام الصحة والعافية. الفاتورة متوافقة مع متطلبات هيئة الزكاة والضريبة والجمارك وهيئة الغذاء والدواء.",
    "receiptFooterEn": "Thank you for visiting — wishing you good health. Compliant with ZATCA e-invoicing and SFDA regulations."
  }
};

export const COUNTRY_LIST: CountryProfile[] = Object.values(COUNTRY_PROFILES);
