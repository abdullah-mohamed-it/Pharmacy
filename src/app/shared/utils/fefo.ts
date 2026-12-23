import { Product, ProductBatch } from '../../core/models/pharmacy.models';

export interface ParsedScanInput {
  raw: string;
  code: string;
  batchNumber?: string;
  expiryDate?: string;
}

/**
 * Returns all batches of a product normalized & sorted ascending by expiry date (FEFO: First Expired, First Out).
 * If product has no explicit `batches` array, synthesizes one from legacy flat fields.
 */
export function getProductBatches(product: Product): ProductBatch[] {
  if (Array.isArray(product.batches) && product.batches.length > 0) {
    return [...product.batches]
      .filter((b) => b && (b.expiryDate || b.batchNumber))
      .sort((a, b) => (a.expiryDate || '9999-12-31').localeCompare(b.expiryDate || '9999-12-31'));
  }
  return [
    {
      id: `default-${product.id}`,
      batchNumber: product.batchNumber || 'DEFAULT',
      qty: Math.max(0, Number(product.stock) || 0),
      productionDate: product.productionDate || '',
      expiryDate: product.expiryDate || '2099-12-31',
    },
  ];
}

export function getAvailableBatches(product: Product): ProductBatch[] {
  return getProductBatches(product).filter((b) => b.qty > 0);
}

export function getOldestAvailableBatch(product: Product): ProductBatch | null {
  const list = getAvailableBatches(product);
  return list.length > 0 ? list[0] : null;
}

/**
 * Checks whether the product has ANY in-stock batch whose expiryDate is strictly earlier
 * than the requested batch. Returns the earliest conflicting batch, or null if valid.
 */
export function findOlderAvailableBatch(
  product: Product,
  chosenBatch: { id?: string; batchNumber?: string; expiryDate?: string },
  excludeQtysByBatchId: Record<string, number> = {}
): ProductBatch | null {
  const chosenExp = (chosenBatch.expiryDate || '').trim();
  if (!chosenExp) return null;

  const available = getProductBatches(product).filter((b) => {
    const usedInCart = excludeQtysByBatchId[b.id] || 0;
    const remaining = b.qty - usedInCart;
    if (remaining <= 0) return false;
    if (chosenBatch.id && b.id === chosenBatch.id) return false;
    if (chosenBatch.batchNumber && b.batchNumber === chosenBatch.batchNumber && b.expiryDate === chosenExp) return false;
    return true;
  });

  const older = available.filter((b) => b.expiryDate && b.expiryDate < chosenExp);
  return older.length > 0 ? older[0] : null;
}

/**
 * Parses standard EAN/GTIN barcodes, composite barcodes (`BARCODE|LOT`, `BARCODE@YYYY-MM-DD`),
 * and GS1-128 / DataMatrix strings (`(01)GTIN(17)YYMMDD(10)LOT` or raw `01...17...10...`).
 */
export function parseSmartBarcode(rawInput: string): ParsedScanInput {
  const raw = (rawInput || '').trim();
  if (!raw) return { raw: '', code: '' };

  // Pattern 1: Composite separator e.g. 622100450112|B-9012 or 622100450112#B-9012
  if (raw.includes('|') || raw.includes('#')) {
    const parts = raw.split(/[|#]/).map((s) => s.trim()).filter(Boolean);
    const code = parts[0] || raw;
    let batchNumber: string | undefined;
    let expiryDate: string | undefined;
    for (const part of parts.slice(1)) {
      if (/^\d{4}-\d{2}-\d{2}$/.test(part)) expiryDate = part;
      else if (/^\d{6}$/.test(part)) expiryDate = gs1YYMMDDToISO(part);
      else batchNumber = part;
    }
    return { raw, code, batchNumber, expiryDate };
  }

  // Pattern 2: Date suffix e.g. 622100450112@2028-04-15
  if (raw.includes('@')) {
    const [left, right] = raw.split('@').map((s) => s.trim());
    if (/^\d{4}-\d{2}-\d{2}$/.test(right)) {
      return { raw, code: left, expiryDate: right };
    }
    return { raw, code: left, batchNumber: right || undefined };
  }

  // Pattern 3: Parenthesized GS1 e.g. (01)06221004501120(17)280415(10)B-9012
  if (raw.includes('(01)')) {
    const gtinMatch = raw.match(/\(01\)(\d{8,14})/);
    const expMatch = raw.match(/\(17\)(\d{6})/);
    const lotMatch = raw.match(/\(10\)([^\(\s]+)/);
    return {
      raw,
      code: gtinMatch ? gtinMatch[1] : raw,
      expiryDate: expMatch ? gs1YYMMDDToISO(expMatch[1]) : undefined,
      batchNumber: lotMatch ? lotMatch[1] : undefined,
    };
  }

  // Pattern 4: Raw GS1 DataMatrix (no parentheses) starting with 01 + 14 digits
  const gs1Raw = raw.match(/^01(\d{14})(?:.*?)17(\d{6})(?:10([A-Za-z0-9\-_]+))?/);
  if (gs1Raw) {
    return {
      raw,
      code: gs1Raw[1],
      expiryDate: gs1YYMMDDToISO(gs1Raw[2]),
      batchNumber: gs1Raw[3] || undefined,
    };
  }

  return { raw, code: raw };
}

function gs1YYMMDDToISO(yymmdd: string): string {
  const yy = parseInt(yymmdd.slice(0, 2), 10);
  const mm = yymmdd.slice(2, 4);
  let dd = yymmdd.slice(4, 6);
  const year = 2000 + yy;
  if (dd === '00') {
    const lastDay = new Date(year, parseInt(mm, 10), 0).getDate();
    dd = String(lastDay).padStart(2, '0');
  }
  return `${year}-${mm}-${dd}`;
}

export function matchProductByScan(products: Product[], parsed: ParsedScanInput): Product | undefined {
  const q = parsed.code.toLowerCase();
  const rawLower = parsed.raw.toLowerCase();
  // Exact match on primary barcode, gtin, itemCode, or extraBarcodes
  const byCode = products.find(
    (p) =>
      p.barcode.toLowerCase() === q ||
      (p.gtin && (p.gtin.toLowerCase() === q || p.gtin.replace(/^0+/, '') === q.replace(/^0+/, ''))) ||
      (p.barcode && p.barcode.replace(/^0+/, '') === q.replace(/^0+/, '')) ||
      (p.itemCode && p.itemCode.toLowerCase() === q) ||
      (p.extraBarcodes || []).some((b) => b.code.toLowerCase() === q)
  );
  if (byCode) return byCode;

  // Direct match by batch number (e.g. pharmacist scans internal batch sticker LOT-...)
  const byBatch = products.find(
    (p) =>
      p.batchNumber?.toLowerCase() === rawLower ||
      (p.batches || []).some((b) => b.batchNumber.toLowerCase() === rawLower)
  );
  return byBatch;
}

export function isExpiredDate(iso?: string): boolean {
  if (!iso) return false;
  const today = new Date().toISOString().slice(0, 10);
  return iso < today;
}

export function daysUntilExpiry(iso?: string): number {
  if (!iso) return 9999;
  const target = new Date(`${iso}T00:00:00`).getTime();
  const now = new Date(`${new Date().toISOString().slice(0, 10)}T00:00:00`).getTime();
  return Math.round((target - now) / (1000 * 60 * 60 * 24));
}
