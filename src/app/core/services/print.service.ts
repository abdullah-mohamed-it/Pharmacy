import { Injectable, inject } from '@angular/core';
import { AppStateService } from './app-state.service';
import { LicenseClient, SaleInvoice, ShiftSession } from '../models/pharmacy.models';
import { ARTECH_LOGO_URL, formatFullDate, formatMoney, nowTimeHHMM } from '../../shared/utils/format';
import { buildInvoiceQrPayload, buildRealBarcodeSvg, buildRealQrSvg } from '../../shared/utils/barcode';

export interface ReportPrintKpi {
  label: string;
  value: string;
}

export interface ReportPrintOptions {
  title: string;
  subtitle?: string;
  kpis?: ReportPrintKpi[];
  headers: string[];
  rows: (string | number)[][];
  totalsRow?: (string | number)[];
  orientation?: 'portrait' | 'landscape';
}

export interface BarcodePrintItem {
  nameAr: string;
  barcode: string;
  price: number;
  expiryDate?: string;
}

const escHtml = (value: unknown): string =>
  String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

@Injectable({ providedIn: 'root' })
export class PrintService {
  private readonly app = inject(AppStateService);

  private getAbsoluteLogoUrl(): string {
    const raw = this.app.brandingLogos().printLogo || ARTECH_LOGO_URL;
    if (/^(data:|https?:|blob:)/i.test(raw)) return raw;
    try {
      return new URL(raw, document.baseURI).href;
    } catch {
      return raw;
    }
  }

  private printHtmlDocument(html: string): void {
    const existing = document.getElementById('artech-print-frame');
    if (existing) existing.remove();

    const iframe = document.createElement('iframe');
    iframe.id = 'artech-print-frame';
    iframe.setAttribute('aria-hidden', 'true');
    iframe.style.position = 'fixed';
    iframe.style.right = '0';
    iframe.style.bottom = '0';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = '0';
    iframe.style.opacity = '0';
    document.body.appendChild(iframe);

    const win = iframe.contentWindow;
    const doc = iframe.contentDocument || win?.document;
    if (!win || !doc) return;

    doc.open();
    doc.write(html);
    doc.close();

    const triggerPrint = () => {
      try {
        win.focus();
        win.print();
      } finally {
        setTimeout(() => iframe.remove(), 1200);
      }
    };

    const imgs = Array.from(doc.images);
    if (imgs.length === 0) {
      setTimeout(triggerPrint, 180);
      return;
    }
    let loaded = 0;
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      setTimeout(triggerPrint, 150);
    };
    const timer = setTimeout(finish, 1200);
    imgs.forEach((img) => {
      if (img.complete) {
        loaded++;
        if (loaded === imgs.length) {
          clearTimeout(timer);
          finish();
        }
      } else {
        img.addEventListener('load', () => {
          loaded++;
          if (loaded === imgs.length) {
            clearTimeout(timer);
            finish();
          }
        });
        img.addEventListener('error', () => {
          loaded++;
          if (loaded === imgs.length) {
            clearTimeout(timer);
            finish();
          }
        });
      }
    });
  }

  private commonFonts(): string {
    return `<link href="https://fonts.googleapis.com/css2?family=Cairo:wght@400;600;700;800&family=IBM+Plex+Mono:wght@400;600;700&display=swap" rel="stylesheet"/>`;
  }

  /**
   * 80mm / 58mm Authentic POS Thermal Cashier Receipt (driven by PrintTemplatesConfig)
   */
  printThermalReceipt(inv: SaleInvoice): void {
    const lang = this.app.lang();
    const isAr = lang === 'ar';
    const st = this.app.state().storeSettings;
    const tpl = this.app.printTemplates().thermal;
    const cp = this.app.countryProfile();
    const logoUrl = this.getAbsoluteLogoUrl();
    const money = (v: number) => formatMoney(v, lang);
    const bodyWidth = tpl.paperWidth === '58mm' ? '52mm' : '74mm';
    const accent = escHtml(tpl.accentColor || '#0F172A');
    const qrPayload = buildInvoiceQrPayload({
      country: cp.code === 'SA' ? 'SA' : 'EG',
      sellerName: st.storeNameEn || st.storeNameAr,
      taxNumber: st.taxNumber || '000000000000000',
      invoiceNumber: inv.number,
      timestampIso: `${inv.date}T${inv.time || '00:00'}:00Z`,
      total: inv.total,
      taxAmount: inv.taxAmount,
    });
    const qrSvg = tpl.showQrCode ? buildRealQrSvg(qrPayload, tpl.paperWidth === '58mm' ? 110 : 132, 2) : '';

    const itemsHtml = inv.items
      .map(
        (it) => `
        <tr>
          <td class="item-name">
            <div>${escHtml(it.nameAr)}</div>
            <div class="item-sub">${escHtml(it.qty)} × ${escHtml(money(it.unitPrice))}${it.discount > 0 ? ` · ${isAr ? 'خصم' : 'Disc'} -${escHtml(money(it.discount))}` : ''}</div>
            ${tpl.showDosageNotes && it.dosageNote ? `<div class="dosage">${isAr ? 'الجرعة:' : 'Dose:'} ${escHtml(it.dosageNote)}</div>` : ''}
          </td>
          <td class="num">${escHtml(money(it.qty * it.unitPrice - it.discount))}</td>
        </tr>`
      )
      .join('');

    const html = `<!doctype html>
<html lang="${lang}" dir="${isAr ? 'rtl' : 'ltr'}">
<head>
  <meta charset="utf-8"/>
  <title>${escHtml(inv.number)}</title>
  ${this.commonFonts()}
  <style>
    @page { size: ${tpl.paperWidth} auto; margin: 2mm; }
    * { box-sizing: border-box; }
    body {
      width: ${bodyWidth};
      margin: 0 auto;
      padding: 3mm 1.5mm 6mm;
      font-family: "Cairo", system-ui, -apple-system, sans-serif;
      color: #0F172A;
      background: #FFFFFF;
      font-size: ${tpl.fontSizePx}px;
      line-height: 1.45;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .mono { font-family: "IBM Plex Mono", ui-monospace, monospace; font-variant-numeric: tabular-nums; direction: ltr; display: inline-block; }
    .center { text-align: center; }
    .logo { height: ${tpl.logoHeightPx}px; width: auto; object-fit: contain; margin: 0 auto 4px; display: block; }
    .store-name { font-size: ${Math.round(tpl.fontSizePx + 3.5)}px; font-weight: 800; margin: 2px 0; color: ${accent}; }
    .badge { display: inline-block; margin-top: 3px; padding: 2px 8px; border: 1px solid ${accent}; color: ${accent}; border-radius: 4px; font-size: 9px; font-weight: 700; }
    .muted { color: #334155; font-size: ${Math.max(8, tpl.fontSizePx - 1)}px; }
    .divider { border-top: 1px dashed #64748B; margin: 7px 0; }
    .meta { width: 100%; border-collapse: collapse; font-size: ${Math.max(8.5, tpl.fontSizePx - 1)}px; }
    .meta td { padding: 1.5px 0; vertical-align: top; }
    .meta td:last-child { text-align: ${isAr ? 'left' : 'right'}; }
    .items { width: 100%; border-collapse: collapse; }
    .items th {
      font-size: ${Math.max(8.5, tpl.fontSizePx - 1)}px;
      font-weight: 700;
      padding: 4px 0;
      border-top: 1.5px solid ${accent};
      border-bottom: 1.5px solid ${accent};
      text-align: ${isAr ? 'right' : 'left'};
    }
    .items th.num, .items td.num { text-align: ${isAr ? 'left' : 'right'}; white-space: nowrap; font-family: "IBM Plex Mono", ui-monospace, monospace; font-weight: 700; }
    .items td { padding: 5px 0; border-bottom: 1px dotted #CBD5E1; vertical-align: top; }
    .item-name { font-weight: 700; padding-${isAr ? 'left' : 'right'}: 6px !important; }
    .item-sub { font-weight: 400; font-size: ${Math.max(7.5, tpl.fontSizePx - 1.5)}px; color: #475569; font-family: "IBM Plex Mono", ui-monospace, monospace; }
    .dosage { font-size: 8.5px; color: #0057D9; font-weight: 600; margin-top: 1px; }
    .totals { width: 100%; border-collapse: collapse; font-size: ${Math.max(9, tpl.fontSizePx - 0.5)}px; }
    .totals td { padding: 2px 0; }
    .totals td:last-child { text-align: ${isAr ? 'left' : 'right'}; font-family: "IBM Plex Mono", ui-monospace, monospace; font-weight: 600; }
    .grand {
      margin-top: 6px;
      padding: 6px 8px;
      background: ${accent};
      color: #FFFFFF;
      border-radius: 5px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      font-size: ${Math.round(tpl.fontSizePx + 2)}px;
      font-weight: 800;
    }
    .pay-line { text-align: center; font-size: 9.5px; font-weight: 700; margin-top: 5px; color: #334155; }
    .qr-wrap { display: flex; flex-direction: column; align-items: center; margin-top: 8px; gap: 3px; }
    .footer { text-align: center; font-size: 8.5px; color: #475569; margin-top: 7px; line-height: 1.5; }
    .thanks { text-align: center; font-size: 10px; font-weight: 800; margin-top: 5px; color: ${accent}; }
  </style>
</head>
<body>
  <div class="center">
    ${tpl.showLogo ? `<img src="${escHtml(logoUrl)}" class="logo" alt="ARTech"/>` : ''}
    <div class="store-name">${escHtml(isAr ? st.storeNameAr : st.storeNameEn)}</div>
    ${tpl.showBranch ? `<div class="muted">${escHtml(st.branchName)}</div>` : ''}
    ${tpl.showAddress ? `<div class="muted">${escHtml(st.address)}</div>` : ''}
    ${tpl.showPhone ? `<div class="muted">${isAr ? 'هاتف:' : 'Tel:'} <span class="mono">${escHtml(st.phone)}</span></div>` : ''}
    ${tpl.showTaxNumber && st.taxNumber ? `<div class="muted">${isAr ? 'الرقم الضريبي:' : 'VAT No:'} <span class="mono">${escHtml(st.taxNumber)}</span></div>` : ''}
    ${tpl.showLicenseNumber && st.licenseNumber ? `<div class="muted">${isAr ? 'الترخيص:' : 'License:'} <span class="mono">${escHtml(st.licenseNumber)}</span></div>` : ''}
    ${tpl.showEInvoiceBadge ? `<div class="badge">${escHtml(isAr ? cp.eInvoiceLabelAr : cp.eInvoiceLabelEn)}</div>` : ''}
  </div>

  <div class="divider"></div>

  <table class="meta">
    <tr><td>${isAr ? 'رقم الفاتورة:' : 'Invoice #:'}</td><td><strong class="mono">${escHtml(inv.number)}</strong></td></tr>
    <tr><td>${isAr ? 'التاريخ:' : 'Date:'}</td><td><span class="mono">${escHtml(inv.date)} ${escHtml(inv.time)}</span></td></tr>
    ${tpl.showCustomer ? `<tr><td>${isAr ? 'العميل:' : 'Customer:'}</td><td><strong>${escHtml(inv.customerName)}</strong></td></tr>` : ''}
    ${tpl.showCashier ? `<tr><td>${isAr ? 'الكاشير:' : 'Cashier:'}</td><td>${escHtml(inv.cashierName)}</td></tr>` : ''}
  </table>

  <table class="items" style="margin-top:6px">
    <thead>
      <tr>
        <th>${isAr ? 'الصنف / الكمية' : 'Item / Qty'}</th>
        <th class="num">${isAr ? 'الإجمالي' : 'Total'}</th>
      </tr>
    </thead>
    <tbody>${itemsHtml}</tbody>
  </table>

  <div class="divider"></div>

  <table class="totals">
    <tr><td>${isAr ? 'الإجمالي الفرعي' : 'Subtotal'}</td><td>${escHtml(money(inv.subtotal))}</td></tr>
    ${inv.discount > 0 ? `<tr><td>${isAr ? 'الخصم' : 'Discount'}</td><td>-${escHtml(money(inv.discount))}</td></tr>` : ''}
    <tr><td>${isAr ? `الضريبة (${cp.vatRate}%)` : `VAT (${cp.vatRate}%)`}</td><td>${escHtml(money(inv.taxAmount))}</td></tr>
  </table>

  <div class="grand">
    <span>${isAr ? 'الصافي المطلوب' : 'Grand Total'}</span>
    <span class="mono">${escHtml(money(inv.total))}</span>
  </div>
  <div class="pay-line">${isAr ? 'طريقة الدفع:' : 'Paid via:'} ${escHtml(inv.paymentMethodName)} · ${escHtml(inv.status === 'paid' ? (isAr ? 'مدفوعة' : 'Paid') : inv.status === 'credit' ? (isAr ? 'آجل' : 'Credit') : (isAr ? 'مرتجع' : 'Returned'))}</div>

  ${
    tpl.showQrCode
      ? `<div class="qr-wrap">
          <div style="background:#fff;padding:6px;border:1px solid #CBD5E1;border-radius:8px;display:inline-flex">${qrSvg}</div>
          <div class="muted" style="font-size:8.5px;font-weight:700">${escHtml(isAr ? tpl.qrCaptionAr : tpl.qrCaptionEn)}</div>
          <div class="mono" style="font-size:8px;color:#64748B">${escHtml(inv.number)}</div>
        </div>`
      : ''
  }

  <div class="divider"></div>
  <div class="footer">${escHtml(isAr ? tpl.footerAr || st.receiptFooterAr : tpl.footerEn || st.receiptFooterEn)}</div>
  <div class="thanks">${escHtml(isAr ? tpl.thanksAr : tpl.thanksEn)}</div>
</body>
</html>`;
    this.printHtmlDocument(html);
  }

  /**
   * Executive Official A4 Tax Invoice (driven by PrintTemplatesConfig)
   */
  printA4Invoice(inv: SaleInvoice): void {
    const lang = this.app.lang();
    const isAr = lang === 'ar';
    const st = this.app.state().storeSettings;
    const tpl = this.app.printTemplates().a4Invoice;
    const cp = this.app.countryProfile();
    const logoUrl = this.getAbsoluteLogoUrl();
    const money = (v: number) => formatMoney(v, lang);
    const primary = escHtml(tpl.accentColor || '#0057D9');
    const secondary = escHtml(tpl.secondaryColor || '#061A4D');

    const qrPayload = buildInvoiceQrPayload({
      country: cp.code === 'SA' ? 'SA' : 'EG',
      sellerName: st.storeNameEn || st.storeNameAr,
      taxNumber: st.taxNumber || '000000000000000',
      invoiceNumber: inv.number,
      timestampIso: `${inv.date}T${inv.time || '00:00'}:00Z`,
      total: inv.total,
      taxAmount: inv.taxAmount,
    });
    const qrSvg = tpl.showQrCode ? buildRealQrSvg(qrPayload, 118, 2) : '';

    const rowsHtml = inv.items
      .map(
        (it, i) => `
        <tr>
          <td class="idx">${i + 1}</td>
          <td>
            <div class="prod-name">${escHtml(it.nameAr)}</div>
            <div class="prod-code mono">${escHtml(it.barcode)}${it.dosageNote ? ` · ${escHtml(it.dosageNote)}` : ''}</div>
          </td>
          <td class="num">${escHtml(it.qty)}</td>
          <td class="num">${escHtml(money(it.unitPrice))}</td>
          <td class="num">${it.discount > 0 ? '-' + escHtml(money(it.discount)) : '—'}</td>
          <td class="num bold">${escHtml(money(it.qty * it.unitPrice - it.discount))}</td>
        </tr>`
      )
      .join('');

    const html = `<!doctype html>
<html lang="${lang}" dir="${isAr ? 'rtl' : 'ltr'}">
<head>
  <meta charset="utf-8"/>
  <title>${escHtml(inv.number)}</title>
  ${this.commonFonts()}
  <style>
    @page { size: A4 portrait; margin: 12mm; }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      font-family: "Cairo", system-ui, sans-serif;
      color: #0F172A;
      background: #FFFFFF;
      font-size: 11.5px;
      line-height: 1.5;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .mono { font-family: "IBM Plex Mono", ui-monospace, monospace; font-variant-numeric: tabular-nums; }
    .banner {
      background: linear-gradient(135deg, ${secondary} 0%, ${primary} 100%);
      color: #fff;
      padding: 18px 22px;
      border-radius: 12px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 16px;
    }
    .brand { display: flex; align-items: center; gap: 14px; }
    .brand-logo { background: #fff; padding: 6px 10px; border-radius: 10px; height: 52px; width: auto; object-fit: contain; }
    .brand h1 { margin: 0; font-size: 19px; font-weight: 800; }
    .brand p { margin: 2px 0 0; font-size: 11px; opacity: 0.88; }
    .inv-tag { text-align: ${isAr ? 'left' : 'right'}; }
    .inv-tag .title { font-size: 16px; font-weight: 800; }
    .inv-tag .num { font-size: 13px; opacity: 0.95; font-family: "IBM Plex Mono", monospace; }
    .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-top: 16px; }
    .box { border: 1px solid #CBD5E1; border-radius: 10px; padding: 12px 14px; background: #F8FAFC; }
    .box h3 { margin: 0 0 6px; font-size: 11px; color: ${primary}; font-weight: 800; }
    .box div { font-size: 11px; margin-bottom: 2px; }
    table.data { width: 100%; border-collapse: collapse; margin-top: 16px; border: 1px solid #CBD5E1; border-radius: 8px; overflow: hidden; }
    table.data th { background: ${secondary}; color: #fff; font-size: 10.5px; font-weight: 700; padding: 9px 10px; text-align: ${isAr ? 'right' : 'left'}; }
    table.data td { padding: 9px 10px; border-bottom: 1px solid #E2E8F0; vertical-align: middle; }
    table.data tr:nth-child(even) td { background: #F8FAFC; }
    table.data th.num, table.data td.num { text-align: ${isAr ? 'left' : 'right'}; font-family: "IBM Plex Mono", monospace; white-space: nowrap; }
    table.data td.idx { width: 34px; text-align: center; color: #64748B; font-family: "IBM Plex Mono", monospace; }
    .bold { font-weight: 800; color: #0F172A; }
    .prod-name { font-weight: 700; }
    .prod-code { font-size: 9.5px; color: #64748B; }
    .summary-row { display: flex; justify-content: ${tpl.showQrCode ? 'space-between' : 'flex-end'}; align-items: flex-start; gap: 20px; margin-top: 18px; }
    .qr-card { display: flex; align-items: center; gap: 12px; border: 1px solid #CBD5E1; border-radius: 10px; padding: 10px 14px; background: #F8FAFC; }
    .totals-card { width: 290px; border: 1px solid #CBD5E1; border-radius: 10px; overflow: hidden; }
    .totals-card .line { display: flex; justify-content: space-between; padding: 7px 14px; border-bottom: 1px solid #E2E8F0; font-size: 11px; }
    .totals-card .line.grand { background: ${primary}; color: #fff; font-size: 14px; font-weight: 800; border-bottom: 0; padding: 10px 14px; }
    .sigs { display: grid; grid-template-columns: 1fr 1fr; gap: 40px; margin-top: 38px; text-align: center; color: #475569; font-size: 11px; }
    .sig-line { border-top: 1px dashed #94A3B8; padding-top: 6px; }
    .footer { margin-top: 24px; padding-top: 10px; border-top: 1px solid #E2E8F0; text-align: center; font-size: 9.5px; color: #64748B; }
  </style>
</head>
<body>
  <div class="banner">
    <div class="brand">
      ${tpl.showLogo ? `<img src="${escHtml(logoUrl)}" class="brand-logo" alt="ARTech"/>` : ''}
      <div>
        <h1>${escHtml(isAr ? st.storeNameAr : st.storeNameEn)}</h1>
        ${tpl.showBranch || tpl.showAddress ? `<p>${escHtml([tpl.showBranch ? st.branchName : '', tpl.showAddress ? st.address : ''].filter(Boolean).join(' · '))}</p>` : ''}
      </div>
    </div>
    <div class="inv-tag">
      <div class="title">${escHtml(isAr ? tpl.titleAr : tpl.titleEn)}</div>
      <div class="num">${escHtml(inv.number)}</div>
      ${tpl.showEInvoiceBadge ? `<div style="font-size:10px;opacity:.85">${escHtml(isAr ? cp.eInvoiceLabelAr : cp.eInvoiceLabelEn)}</div>` : ''}
    </div>
  </div>

  <div class="grid">
    <div class="box">
      <h3>${isAr ? 'بيانات البائع / الصيدلية' : 'Seller Details'}</h3>
      <div><strong>${escHtml(isAr ? st.storeNameAr : st.storeNameEn)}</strong></div>
      ${tpl.showPhone ? `<div>${isAr ? 'الهاتف:' : 'Phone:'} <span class="mono">${escHtml(st.phone)}</span></div>` : ''}
      ${tpl.showTaxNumber ? `<div>${isAr ? 'الرقم الضريبي:' : 'VAT No:'} <span class="mono">${escHtml(st.taxNumber || '—')}</span></div>` : ''}
      ${tpl.showLicenseNumber ? `<div>${isAr ? 'رقم الترخيص:' : 'License:'} <span class="mono">${escHtml(st.licenseNumber || '—')}</span></div>` : ''}
    </div>
    <div class="box">
      <h3>${isAr ? 'بيانات الفاتورة والعميل' : 'Invoice & Customer'}</h3>
      <div>${isAr ? 'العميل:' : 'Customer:'} <strong>${escHtml(inv.customerName)}</strong></div>
      <div>${isAr ? 'التاريخ والوقت:' : 'Date / Time:'} <span class="mono">${escHtml(inv.date)} · ${escHtml(inv.time)}</span></div>
      <div>${isAr ? 'طريقة الدفع:' : 'Payment:'} ${escHtml(inv.paymentMethodName)}</div>
      <div>${isAr ? 'الموظف المسؤول:' : 'Cashier:'} ${escHtml(inv.cashierName)}</div>
    </div>
  </div>

  <table class="data">
    <thead>
      <tr>
        <th style="text-align:center">#</th>
        <th>${isAr ? 'الصنف والتفاصيل' : 'Description'}</th>
        <th class="num">${isAr ? 'الكمية' : 'Qty'}</th>
        <th class="num">${isAr ? 'سعر الوحدة' : 'Unit Price'}</th>
        <th class="num">${isAr ? 'الخصم' : 'Discount'}</th>
        <th class="num">${isAr ? 'الإجمالي' : 'Amount'}</th>
      </tr>
    </thead>
    <tbody>${rowsHtml}</tbody>
  </table>

  <div class="summary-row">
    ${
      tpl.showQrCode
        ? `<div class="qr-card">
            <div style="background:#fff;padding:5px;border:1px solid #CBD5E1;border-radius:8px;display:inline-flex">${qrSvg}</div>
            <div>
              <div style="font-weight:800;font-size:11.5px">${escHtml(isAr ? tpl.qrCaptionAr : tpl.qrCaptionEn)}</div>
              <div style="font-size:10px;color:#475569;margin-top:2px">${escHtml(isAr ? cp.authorityNameAr : cp.authorityNameEn)}</div>
              <div class="mono" style="font-size:9.5px;color:#64748B;margin-top:4px">${escHtml(inv.number)}</div>
            </div>
          </div>`
        : ''
    }
    <div class="totals-card">
      <div class="line"><span>${isAr ? 'المجموع الفرعي' : 'Subtotal'}</span><span class="mono">${escHtml(money(inv.subtotal))}</span></div>
      <div class="line"><span>${isAr ? 'إجمالي الخصم' : 'Discount'}</span><span class="mono">-${escHtml(money(inv.discount))}</span></div>
      <div class="line"><span>${isAr ? `ضريبة القيمة المضافة (${cp.vatRate}%)` : `VAT (${cp.vatRate}%)`}</span><span class="mono">${escHtml(money(inv.taxAmount))}</span></div>
      <div class="line grand"><span>${isAr ? 'الإجمالي النهائي' : 'Grand Total'}</span><span class="mono">${escHtml(money(inv.total))}</span></div>
    </div>
  </div>

  ${
    tpl.showSignatures
      ? `<div class="sigs">
          <div class="sig-line">${escHtml(isAr ? tpl.sigRightAr : 'Cashier Signature')}</div>
          <div class="sig-line">${escHtml(isAr ? tpl.sigLeftAr : 'Customer Signature')}</div>
        </div>`
      : ''
  }

  <div class="footer">${escHtml(isAr ? tpl.footerAr || st.receiptFooterAr : tpl.footerEn || st.receiptFooterEn)}</div>
</body>
</html>`;
    this.printHtmlDocument(html);
  }

  /**
   * Executive Branded A4 Report Printer (driven by PrintTemplatesConfig)
   */
  printReport(opts: ReportPrintOptions): void {
    const lang = this.app.lang();
    const isAr = lang === 'ar';
    const st = this.app.state().storeSettings;
    const tpl = this.app.printTemplates().reports;
    const logoUrl = this.getAbsoluteLogoUrl();
    const now = new Date();
    const printedAt = `${formatFullDate(now, lang)} · ${nowTimeHHMM()}`;
    const orientation =
      opts.orientation ||
      (tpl.defaultOrientation !== 'auto'
        ? tpl.defaultOrientation
        : opts.headers.length >= 7
          ? 'landscape'
          : 'portrait');
    const accent = escHtml(tpl.accentColor || '#0057D9');
    const thBg = escHtml(tpl.tableHeaderColor || '#061A4D');

    const kpisHtml =
      tpl.showKpis && opts.kpis && opts.kpis.length > 0
        ? `<div class="kpis">${opts.kpis
            .map(
              (k) => `<div class="kpi"><div class="kpi-label">${escHtml(k.label)}</div><div class="kpi-val mono">${escHtml(k.value)}</div></div>`
            )
            .join('')}</div>`
        : '';

    const theadHtml = opts.headers.map((h) => `<th>${escHtml(h)}</th>`).join('');
    const tbodyHtml =
      opts.rows.length > 0
        ? opts.rows
            .map(
              (row) =>
                `<tr>${row
                  .map((cell) => {
                    const isNum = typeof cell === 'number';
                    return `<td${isNum ? ' class="num"' : ''}>${escHtml(cell)}</td>`;
                  })
                  .join('')}</tr>`
            )
            .join('')
        : `<tr><td colspan="${Math.max(opts.headers.length, 1)}" style="text-align:center;padding:20px;color:#64748B">${isAr ? 'لا توجد بيانات متاحة للطباعة' : 'No data available'}</td></tr>`;

    const tfootHtml =
      opts.totalsRow && opts.totalsRow.length > 0
        ? `<tfoot><tr>${opts.totalsRow.map((c) => `<td>${escHtml(c)}</td>`).join('')}</tr></tfoot>`
        : '';

    const metaParts: string[] = [];
    if (tpl.showUserName) metaParts.push(`${isAr ? 'المستخدم:' : 'By:'} ${escHtml(this.app.currentUser()?.name || '—')}`);
    if (tpl.showRowCount) metaParts.push(`${isAr ? 'عدد السجلات:' : 'Rows:'} <span class="mono">${opts.rows.length}</span>`);

    const html = `<!doctype html>
<html lang="${lang}" dir="${isAr ? 'rtl' : 'ltr'}">
<head>
  <meta charset="utf-8"/>
  <title>${escHtml(opts.title)}</title>
  ${this.commonFonts()}
  <style>
    @page { size: A4 ${orientation}; margin: 11mm; }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      font-family: "Cairo", system-ui, sans-serif;
      color: #0F172A;
      background: #FFFFFF;
      font-size: ${tpl.fontSizePx}px;
      line-height: 1.45;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .mono { font-family: "IBM Plex Mono", ui-monospace, monospace; font-variant-numeric: tabular-nums; }
    .header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      border-bottom: 3px solid ${accent};
      padding-bottom: 12px;
      margin-bottom: 14px;
      gap: 14px;
    }
    .brand { display: flex; align-items: center; gap: 12px; }
    .logo { height: 42px; width: auto; object-fit: contain; }
    .rep-title { font-size: ${Math.round(tpl.fontSizePx + 6.5)}px; font-weight: 800; color: ${thBg}; margin: 0; }
    .rep-sub { font-size: ${tpl.fontSizePx}px; color: #475569; margin: 2px 0 0; }
    .meta { text-align: ${isAr ? 'left' : 'right'}; font-size: 9.5px; color: #475569; line-height: 1.6; }
    .meta strong { color: #0F172A; }
    .kpis {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(120px, 1fr));
      gap: 8px;
      margin-bottom: 14px;
    }
    .kpi { border: 1px solid #CBD5E1; border-radius: 8px; padding: 8px 11px; background: #F8FAFC; }
    .kpi-label { font-size: 9.5px; color: #475569; font-weight: 600; }
    .kpi-val { font-size: 13px; font-weight: 800; color: ${thBg}; margin-top: 2px; }
    table { width: 100%; border-collapse: collapse; margin-top: 4px; }
    thead { display: table-header-group; }
    tfoot { display: table-row-group; }
    th {
      background: ${thBg};
      color: #FFFFFF;
      font-size: ${Math.max(8.5, tpl.fontSizePx - 0.5)}px;
      font-weight: 700;
      padding: 8px 9px;
      text-align: ${isAr ? 'right' : 'left'};
      border: ${tpl.borderedCells ? `1px solid ${thBg}` : '0'};
    }
    td {
      padding: 7px 9px;
      border: ${tpl.borderedCells ? '1px solid #E2E8F0' : '0'};
      border-bottom: 1px solid #E2E8F0;
      font-size: ${Math.max(8.5, tpl.fontSizePx - 0.5)}px;
      vertical-align: middle;
    }
    ${tpl.stripedRows ? 'tbody tr:nth-child(even) td { background: #F8FAFC; }' : ''}
    td.num { font-family: "IBM Plex Mono", ui-monospace, monospace; font-weight: 600; }
    tfoot td { background: #EFF6FF; font-weight: 800; border-top: 2px solid ${accent}; color: ${thBg}; }
    .sigs { display: grid; grid-template-columns: 1fr 1fr; gap: 48px; margin-top: 32px; text-align: center; font-size: 10.5px; color: #475569; }
    .sig-line { border-top: 1px dashed #94A3B8; padding-top: 6px; }
    .footer {
      margin-top: 16px;
      padding-top: 8px;
      border-top: 1px solid #CBD5E1;
      display: flex;
      justify-content: space-between;
      font-size: 9px;
      color: #64748B;
    }
  </style>
</head>
<body>
  <div class="header">
    <div class="brand">
      ${tpl.showLogo ? `<img src="${escHtml(logoUrl)}" class="logo" alt="ARTech"/>` : ''}
      <div>
        <h1 class="rep-title">${escHtml(opts.title)}</h1>
        ${opts.subtitle ? `<p class="rep-sub">${escHtml(opts.subtitle)}</p>` : ''}
      </div>
    </div>
    <div class="meta">
      <div><strong>${escHtml(isAr ? st.storeNameAr : st.storeNameEn)}</strong>${tpl.showBranch ? ` · ${escHtml(st.branchName)}` : ''}</div>
      ${tpl.showPrintDate ? `<div>${isAr ? 'تاريخ الطباعة:' : 'Printed:'} ${escHtml(printedAt)}</div>` : ''}
      ${metaParts.length ? `<div>${metaParts.join(' · ')}</div>` : ''}
    </div>
  </div>

  ${kpisHtml}

  <table>
    <thead><tr>${theadHtml}</tr></thead>
    <tbody>${tbodyHtml}</tbody>
    ${tfootHtml}
  </table>

  ${
    tpl.showSignatures
      ? `<div class="sigs">
          <div class="sig-line">${escHtml(isAr ? tpl.sigRightAr : 'Prepared By')}</div>
          <div class="sig-line">${escHtml(isAr ? tpl.sigLeftAr : 'Approved By')}</div>
        </div>`
      : ''
  }

  <div class="footer">
    <span>${escHtml(isAr ? st.storeNameAr : st.storeNameEn)} — ${escHtml(isAr ? tpl.footerAr : tpl.footerEn)}</span>
    ${tpl.showPrintDate ? `<span>${escHtml(printedAt)}</span>` : ''}
  </div>
</body>
</html>`;
    this.printHtmlDocument(html);
  }

  captureCurrentPageReport(explicitTitle?: string, explicitSubtitle?: string): ReportPrintOptions | null {
    const main = document.querySelector('main');
    if (!main) return null;

    const titleEl = main.querySelector('h1');
    const title = explicitTitle || titleEl?.textContent?.trim() || this.app.t('تقرير النظام', 'System Report');
    const subEl = titleEl?.parentElement?.querySelector('p');
    const subtitle = explicitSubtitle || subEl?.textContent?.trim() || '';

    const kpiNodes = Array.from(main.querySelectorAll('app-kpi-card')).slice(0, 6);
    const kpis: ReportPrintKpi[] = kpiNodes
      .map((card) => {
        const textLines = card.textContent
          ?.split('\n')
          .map((t) => t.trim())
          .filter(Boolean) || [];
        return { label: textLines[0] || '', value: textLines[1] || '' };
      })
      .filter((k) => k.label && k.value);

    const table = main.querySelector('table');
    if (!table) {
      return {
        title,
        subtitle,
        kpis,
        headers: [this.app.t('البيان', 'Details')],
        rows: [[this.app.t('لا يوجد جدول بيانات في هذه الشاشة', 'No tabular data found on this screen')]],
      };
    }

    const ths = Array.from(table.querySelectorAll('thead th'));
    const skipIndexes = new Set<number>();
    const headers: string[] = [];
    ths.forEach((th, idx) => {
      const txt = th.textContent?.trim() || '';
      if (/^(إجراء|إجراءات|مرتجع|action|actions|return)$/i.test(txt)) {
        skipIndexes.add(idx);
      } else {
        headers.push(txt);
      }
    });

    const rows: string[][] = Array.from(table.querySelectorAll('tbody tr')).map((tr) =>
      Array.from(tr.querySelectorAll('td'))
        .filter((_, idx) => !skipIndexes.has(idx))
        .map((td) => td.textContent?.replace(/\s+/g, ' ').trim() || '')
    );

    return { title, subtitle, kpis, headers, rows };
  }

  printCurrentPageReport(explicitTitle?: string, explicitSubtitle?: string): void {
    const captured = this.captureCurrentPageReport(explicitTitle, explicitSubtitle);
    if (captured) this.printReport(captured);
  }

  /**
   * Renders branded HTML directly into a crisp downloadable .pdf file (driven by PrintTemplatesConfig)
   */
  async downloadReportAsPdf(opts: ReportPrintOptions): Promise<void> {
    const lang = this.app.lang();
    const isAr = lang === 'ar';
    const st = this.app.state().storeSettings;
    const tpl = this.app.printTemplates().reports;
    const logoUrl = this.getAbsoluteLogoUrl();
    const now = new Date();
    const printedAt = `${formatFullDate(now, lang)} · ${nowTimeHHMM()}`;
    const orientation =
      opts.orientation ||
      (tpl.defaultOrientation !== 'auto'
        ? tpl.defaultOrientation
        : opts.headers.length >= 7
          ? 'landscape'
          : 'portrait');
    const cleanTitle = opts.title.replace(/[\\/:*?"<>|]/g, '-').trim() || 'ARTech-Report';
    const accent = escHtml(tpl.accentColor || '#0057D9');
    const thBg = escHtml(tpl.tableHeaderColor || '#061A4D');

    const kpisHtml =
      tpl.showKpis && opts.kpis && opts.kpis.length > 0
        ? `<div style="display:grid;grid-template-columns:repeat(${Math.min(opts.kpis.length, 4)},1fr);gap:10px;margin-bottom:16px">${opts.kpis
            .map(
              (k) =>
                `<div style="border:1px solid #CBD5E1;border-radius:10px;padding:10px 12px;background:#F8FAFC"><div style="font-size:11px;color:#475569;font-weight:700">${escHtml(k.label)}</div><div style="font-size:15px;font-weight:800;color:${thBg};margin-top:3px;font-family:'IBM Plex Mono',monospace">${escHtml(k.value)}</div></div>`
            )
            .join('')}</div>`
        : '';

    const theadHtml = opts.headers
      .map(
        (h) =>
          `<th style="background:${thBg};color:#FFFFFF;font-size:11px;font-weight:700;padding:9px 10px;text-align:${isAr ? 'right' : 'left'};border:${tpl.borderedCells ? `1px solid ${thBg}` : '0'}">${escHtml(h)}</th>`
      )
      .join('');

    const tbodyHtml =
      opts.rows.length > 0
        ? opts.rows
            .map(
              (row, rIdx) =>
                `<tr style="background:${tpl.stripedRows && rIdx % 2 === 1 ? '#F8FAFC' : '#FFFFFF'}">${row
                  .map(
                    (cell) =>
                      `<td style="padding:8px 10px;border:${tpl.borderedCells ? '1px solid #E2E8F0' : '0'};border-bottom:1px solid #E2E8F0;font-size:11px;color:#0F172A;vertical-align:middle">${escHtml(cell)}</td>`
                  )
                  .join('')}</tr>`
            )
            .join('')
        : `<tr><td colspan="${Math.max(opts.headers.length, 1)}" style="text-align:center;padding:24px;color:#64748B">${isAr ? 'لا توجد بيانات متاحة' : 'No data available'}</td></tr>`;

    const tfootHtml =
      opts.totalsRow && opts.totalsRow.length > 0
        ? `<tfoot><tr>${opts.totalsRow
            .map((c) => `<td style="background:#EFF6FF;font-weight:800;padding:9px 10px;border-top:2px solid ${accent};border-bottom:1px solid #BFDBFE;color:${thBg};font-size:11px">${escHtml(c)}</td>`)
            .join('')}</tr></tfoot>`
        : '';

    const host = document.createElement('div');
    host.dir = isAr ? 'rtl' : 'ltr';
    host.style.position = 'fixed';
    host.style.left = '-9999px';
    host.style.top = '0';
    host.style.width = orientation === 'landscape' ? '1120px' : '794px';
    host.style.padding = '32px';
    host.style.background = '#FFFFFF';
    host.style.color = '#0F172A';
    host.style.fontFamily = '"Cairo", system-ui, -apple-system, sans-serif';
    host.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;border-bottom:3px solid ${accent};padding-bottom:14px;margin-bottom:18px;gap:16px">
        <div style="display:flex;align-items:center;gap:14px">
          ${tpl.showLogo ? `<img src="${escHtml(logoUrl)}" crossorigin="anonymous" style="height:48px;width:auto;object-fit:contain" />` : ''}
          <div>
            <h1 style="margin:0;font-size:20px;font-weight:800;color:${thBg}">${escHtml(cleanTitle)}</h1>
            ${opts.subtitle ? `<p style="margin:3px 0 0;font-size:12px;color:#475569">${escHtml(opts.subtitle)}</p>` : ''}
          </div>
        </div>
        <div style="text-align:${isAr ? 'left' : 'right'};font-size:11px;color:#475569;line-height:1.7">
          <div><strong style="color:#0F172A">${escHtml(isAr ? st.storeNameAr : st.storeNameEn)}</strong>${tpl.showBranch ? ` · ${escHtml(st.branchName)}` : ''}</div>
          ${tpl.showPrintDate ? `<div>${isAr ? 'تاريخ الإصدار:' : 'Issued:'} ${escHtml(printedAt)}</div>` : ''}
          <div>${tpl.showUserName ? `${isAr ? 'المستخدم:' : 'User:'} ${escHtml(this.app.currentUser()?.name || '—')}` : ''}${tpl.showUserName && tpl.showRowCount ? ' · ' : ''}${tpl.showRowCount ? `${opts.rows.length} ${isAr ? 'سجل' : 'rows'}` : ''}</div>
        </div>
      </div>
      ${kpisHtml}
      <table style="width:100%;border-collapse:collapse"><thead><tr>${theadHtml}</tr></thead><tbody>${tbodyHtml}</tbody>${tfootHtml}</table>
      ${
        tpl.showSignatures
          ? `<div style="display:grid;grid-template-columns:1fr 1fr;gap:48px;margin-top:34px;text-align:center;font-size:11px;color:#475569">
              <div style="border-top:1px dashed #94A3B8;padding-top:6px">${escHtml(isAr ? tpl.sigRightAr : 'Prepared By')}</div>
              <div style="border-top:1px dashed #94A3B8;padding-top:6px">${escHtml(isAr ? tpl.sigLeftAr : 'Approved By')}</div>
            </div>`
          : ''
      }
      <div style="margin-top:20px;padding-top:10px;border-top:1px solid #CBD5E1;display:flex;justify-content:space-between;font-size:10px;color:#64748B">
        <span>${escHtml(isAr ? st.storeNameAr : st.storeNameEn)} — ${escHtml(isAr ? tpl.footerAr : tpl.footerEn)}</span>
        <span>${isAr ? 'PDF' : 'PDF'}</span>
      </div>
    `;
    document.body.appendChild(host);

    try {
      const [{ default: html2canvas }, { jsPDF }] = await Promise.all([
        import('html2canvas-pro'),
        import('jspdf'),
      ]);
      if (document.fonts?.ready) {
        await document.fonts.ready;
      }
      const canvas = await html2canvas(host, {
        scale: 2,
        useCORS: true,
        backgroundColor: '#FFFFFF',
      });
      const pdf = new jsPDF({
        orientation,
        unit: 'mm',
        format: 'a4',
      });
      const pageW = pdf.internal.pageSize.getWidth();
      const pageH = pdf.internal.pageSize.getHeight();
      const margin = 8;
      const printableW = pageW - margin * 2;
      const printableH = pageH - margin * 2;
      const imgH = (canvas.height * printableW) / canvas.width;
      const imgData = canvas.toDataURL('image/png');

      let heightLeft = imgH;
      let position = margin;
      pdf.addImage(imgData, 'PNG', margin, position, printableW, imgH);
      heightLeft -= printableH;

      while (heightLeft > 0) {
        position = margin - (imgH - heightLeft);
        pdf.addPage();
        pdf.addImage(imgData, 'PNG', margin, position, printableW, imgH);
        heightLeft -= printableH;
      }

      pdf.save(`${cleanTitle}.pdf`);
      this.app.notify(
        this.app.t('تم تنزيل ملف PDF بنجاح', 'PDF downloaded successfully'),
        'success'
      );
    } catch {
      this.printReport({ ...opts, title: cleanTitle });
    } finally {
      host.remove();
    }
  }

  /**
   * 80mm / 58mm Shift Closing Z-Report Printer
   */
  printShiftZReport(shift: ShiftSession): void {
    const lang = this.app.lang();
    const isAr = lang === 'ar';
    const st = this.app.state().storeSettings;
    const tpl = this.app.printTemplates().thermal;
    const money = (v: number) => formatMoney(v, lang);
    const logoUrl = this.getAbsoluteLogoUrl();
    const expectedCash = shift.openingCash + shift.cashCollected;
    const accent = escHtml(tpl.accentColor || '#0F172A');

    const html = `<!doctype html>
<html lang="${lang}" dir="${isAr ? 'rtl' : 'ltr'}">
<head>
  <meta charset="utf-8"/>
  <title>Z-Report ${escHtml(shift.id)}</title>
  ${this.commonFonts()}
  <style>
    @page { size: ${tpl.paperWidth} auto; margin: 2mm; }
    * { box-sizing: border-box; }
    body { width: ${tpl.paperWidth === '58mm' ? '52mm' : '74mm'}; margin: 0 auto; padding: 3mm 2mm; font-family: "Cairo", system-ui, sans-serif; color: #0F172A; font-size: ${tpl.fontSizePx}px; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    .mono { font-family: "IBM Plex Mono", monospace; direction: ltr; display: inline-block; }
    .center { text-align: center; }
    .logo { height: ${tpl.logoHeightPx}px; object-fit: contain; margin: 0 auto 4px; display: block; }
    .divider { border-top: 1px dashed #64748B; margin: 8px 0; }
    .row { display: flex; justify-content: space-between; padding: 3px 0; font-size: 10px; }
    .row strong { font-weight: 800; }
    .total-box { background: ${accent}; color: #fff; border-radius: 5px; padding: 7px 9px; margin-top: 6px; display: flex; justify-content: space-between; font-weight: 800; font-size: 12px; }
  </style>
</head>
<body>
  <div class="center">
    ${tpl.showLogo ? `<img src="${escHtml(logoUrl)}" class="logo" alt="ARTech"/>` : ''}
    <div style="font-size:13.5px;font-weight:800;color:${accent}">${escHtml(isAr ? st.storeNameAr : st.storeNameEn)}</div>
    <div style="font-size:11px;font-weight:800;margin-top:4px;border:1.5px solid ${accent};color:${accent};display:inline-block;padding:2px 10px;border-radius:4px">${isAr ? 'تقرير إغلاق الوردية (Z)' : 'Shift Z-Report'}</div>
  </div>
  <div class="divider"></div>
  <div class="row"><span>${isAr ? 'الموظف:' : 'User:'}</span><strong>${escHtml(shift.userName)}</strong></div>
  <div class="row"><span>${isAr ? 'الدور:' : 'Role:'}</span><span>${escHtml(shift.roleLabel)}</span></div>
  <div class="row"><span>${isAr ? 'وقت الفتح:' : 'Opened:'}</span><span class="mono">${escHtml(shift.openedAt)}</span></div>
  ${shift.closedAt ? `<div class="row"><span>${isAr ? 'وقت الإغلاق:' : 'Closed:'}</span><span class="mono">${escHtml(shift.closedAt)}</span></div>` : ''}
  <div class="divider"></div>
  <div class="row"><span>${isAr ? 'عدد الفواتير:' : 'Invoices:'}</span><strong class="mono">${shift.invoicesCount}</strong></div>
  <div class="row"><span>${isAr ? 'العهدة الافتتاحية:' : 'Opening Cash:'}</span><span class="mono">${escHtml(money(shift.openingCash))}</span></div>
  <div class="row"><span>${isAr ? 'إجمالي المبيعات:' : 'Total Sales:'}</span><strong class="mono">${escHtml(money(shift.totalSales))}</strong></div>
  <div class="row"><span>${isAr ? 'النقدي المحصّل:' : 'Cash Collected:'}</span><span class="mono">${escHtml(money(shift.cashCollected))}</span></div>
  <div class="total-box"><span>${isAr ? 'إجمالي النقدية بالدرج' : 'Expected Drawer'}</span><span class="mono">${escHtml(money(expectedCash))}</span></div>
  <div class="divider"></div>
  <div class="center" style="font-size:9px;color:#475569">${escHtml(isAr ? tpl.thanksAr : tpl.thanksEn)}</div>
</body>
</html>`;
    this.printHtmlDocument(html);
  }

  /**
   * Dedicated Printable Barcode Stickers Sheet (driven by PrintTemplatesConfig)
   */
  printBarcodesSheet(items: BarcodePrintItem[]): void {
    const lang = this.app.lang();
    const isAr = lang === 'ar';
    const st = this.app.state().storeSettings;
    const tpl = this.app.printTemplates().barcodes;
    const money = (v: number) => formatMoney(v, lang);

    const barsSvg = (code: string) => buildRealBarcodeSvg(code, 34, false);

    const labelsHtml = items
      .map(
        (it) => `
        <div class="label">
          ${tpl.showStoreName ? `<div class="store">${escHtml(isAr ? st.storeNameAr : st.storeNameEn)}</div>` : ''}
          <div class="name">${escHtml(it.nameAr)}</div>
          ${barsSvg(it.barcode)}
          <div class="code mono">${escHtml(it.barcode)}</div>
          ${tpl.showPrice ? `<div class="price mono">${escHtml(money(it.price))}</div>` : ''}
          ${tpl.showExpiryDate && it.expiryDate ? `<div class="exp mono">${isAr ? 'انتهاء:' : 'EXP:'} ${escHtml(it.expiryDate)}</div>` : ''}
        </div>`
      )
      .join('');

    const html = `<!doctype html>
<html lang="${lang}" dir="${isAr ? 'rtl' : 'ltr'}">
<head>
  <meta charset="utf-8"/>
  <title>${isAr ? 'طباعة الباركود' : 'Barcode Sheet'}</title>
  ${this.commonFonts()}
  <style>
    @page { size: A4 portrait; margin: 8mm; }
    * { box-sizing: border-box; }
    body { margin: 0; font-family: "Cairo", system-ui, sans-serif; background: #fff; color: #0F172A; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    .mono { font-family: "IBM Plex Mono", monospace; }
    .grid { display: grid; grid-template-columns: repeat(${tpl.columnsPerRow}, 1fr); gap: 8px; }
    .label { border: 1px dashed #94A3B8; border-radius: 6px; padding: 8px 10px; text-align: center; page-break-inside: avoid; }
    .store { font-size: 8.5px; color: #475569; font-weight: 700; }
    .name { font-size: 10.5px; font-weight: 800; margin: 2px 0 4px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .code { font-size: 9px; letter-spacing: 0.08em; margin-top: 2px; }
    .price { font-size: 11px; font-weight: 800; color: ${escHtml(tpl.priceColor || '#0057D9')}; margin-top: 2px; }
    .exp { font-size: 8px; color: #64748B; margin-top: 1px; }
  </style>
</head>
<body>
  <div class="grid">${labelsHtml}</div>
</body>
</html>`;
    this.printHtmlDocument(html);
  }

  /**
   * Official A4 License Certificate (driven by PrintTemplatesConfig)
   */
  printLicenseCertificate(client: LicenseClient, planLabel: string): void {
    const lang = this.app.lang();
    const isAr = lang === 'ar';
    const tpl = this.app.printTemplates().certificate;
    const logoUrl = this.getAbsoluteLogoUrl();
    const accent = escHtml(tpl.accentColor || '#061A4D');
    const qrSvg = tpl.showQrCode
      ? buildRealQrSvg(
          `ARTECH-LICENSE|${client.pharmacyName}|${client.licenseKey}|EXP:${client.expiryDate}|DEV:${client.deviceId}`,
          128,
          2
        )
      : '';

    const html = `<!doctype html>
<html lang="${lang}" dir="${isAr ? 'rtl' : 'ltr'}">
<head>
  <meta charset="utf-8"/>
  <title>License - ${escHtml(client.pharmacyName)}</title>
  ${this.commonFonts()}
  <style>
    @page { size: A4 portrait; margin: 14mm; }
    * { box-sizing: border-box; }
    body { margin: 0; font-family: "Cairo", system-ui, sans-serif; color: #0F172A; background: #fff; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    .cert { border: 3px solid ${accent}; border-radius: 16px; padding: 28px; position: relative; background: linear-gradient(180deg, #F8FBFF 0%, #FFFFFF 35%); }
    .top { display: flex; justify-content: space-between; align-items: center; border-bottom: 2px solid #0057D9; padding-bottom: 18px; gap: 16px; }
    .logo { height: 54px; width: auto; object-fit: contain; }
    .badge { background: ${accent}; color: #38E1FF; padding: 6px 14px; border-radius: 999px; font-size: 11px; font-weight: 800; }
    h1 { font-size: 24px; color: ${accent}; margin: 20px 0 6px; font-weight: 800; text-align: center; }
    .sub { text-align: center; color: #475569; font-size: 13px; margin-bottom: 22px; }
    .key-box { background: ${accent}; color: #FFFFFF; border-radius: 12px; padding: 16px 20px; text-align: center; margin: 18px 0 22px; }
    .key-label { font-size: 11px; color: #7DD3FC; margin-bottom: 6px; font-weight: 700; }
    .key-val { font-family: "IBM Plex Mono", monospace; font-size: 17px; font-weight: 700; letter-spacing: 0.08em; direction: ltr; }
    .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-bottom: 22px; }
    .field { border: 1px solid #CBD5E1; border-radius: 10px; padding: 10px 14px; background: #fff; }
    .field .lbl { font-size: 10px; color: #64748B; font-weight: 700; }
    .field .val { font-size: 13px; font-weight: 800; color: #0F172A; margin-top: 2px; }
    .mono { font-family: "IBM Plex Mono", monospace; direction: ltr; display: inline-block; }
    .bottom { display: flex; justify-content: space-between; align-items: center; gap: 20px; margin-top: 26px; padding-top: 18px; border-top: 1px dashed #94A3B8; }
    .sig { font-size: 11.5px; color: #334155; }
    .sig strong { display: block; color: ${accent}; font-size: 13px; margin-bottom: 4px; }
  </style>
</head>
<body>
  <div class="cert">
    <div class="top">
      <img src="${escHtml(logoUrl)}" class="logo" alt="ARTech"/>
      <div class="badge">${escHtml(isAr ? tpl.badgeAr : tpl.badgeEn)}</div>
    </div>
    <h1>${escHtml(client.pharmacyName)}</h1>
    <div class="sub">${isAr ? 'ترخيص استخدام نظام ARTech لإدارة الصيدليات' : 'Licensed installation of ARTech Pharmacy ERP'}</div>
    <div class="key-box">
      <div class="key-label">${isAr ? 'مفتاح التفعيل الرقمي الموقّع' : 'Signed Activation Key'}</div>
      <div class="key-val">${escHtml(client.licenseKey)}</div>
    </div>
    <div class="grid">
      <div class="field"><div class="lbl">${isAr ? 'المالك / المسؤول' : 'Owner'}</div><div class="val">${escHtml(client.ownerName)}</div></div>
      <div class="field"><div class="lbl">${isAr ? 'الباقة' : 'Plan'}</div><div class="val">${escHtml(planLabel)}</div></div>
      <div class="field"><div class="lbl">${isAr ? 'المدينة / الفرع' : 'City / Branch'}</div><div class="val">${escHtml(client.city)} — ${escHtml(client.branchName)}</div></div>
      <div class="field"><div class="lbl">${isAr ? 'مُعرّف الجهاز' : 'Device ID'}</div><div class="val mono">${escHtml(client.deviceId || 'ANY')}</div></div>
      <div class="field"><div class="lbl">${isAr ? 'تاريخ الإصدار' : 'Issued Date'}</div><div class="val mono">${escHtml(client.issuedAt)}</div></div>
      <div class="field"><div class="lbl">${isAr ? 'تاريخ الانتهاء' : 'Expiry Date'}</div><div class="val mono">${escHtml(client.expiryDate)}</div></div>
      <div class="field"><div class="lbl">${isAr ? 'الحد الأقصى للفروع' : 'Max Branches'}</div><div class="val mono">${escHtml(client.maxBranches)}</div></div>
      <div class="field"><div class="lbl">${isAr ? 'الحد الأقصى للمستخدمين' : 'Max Users'}</div><div class="val mono">${escHtml(client.maxUsers)}</div></div>
    </div>
    <div class="bottom">
      <div class="sig">
        <strong>${escHtml(tpl.issuerName)}</strong>
        <div>${escHtml(isAr ? tpl.issuerUnitAr : tpl.issuerUnitEn)}</div>
        <div style="margin-top:6px;font-size:10px;color:#64748B">${escHtml(isAr ? tpl.noteAr : tpl.noteEn)}</div>
      </div>
      ${tpl.showQrCode ? `<div style="background:#fff;padding:6px;border:1px solid #CBD5E1;border-radius:10px">${qrSvg}</div>` : ''}
    </div>
  </div>
</body>
</html>`;
    this.printHtmlDocument(html);
  }
}
