import { ChangeDetectionStrategy, Component, computed, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { LucideAngularModule } from 'lucide-angular';
import { AppStateService } from '../../core/services/app-state.service';
import { Product } from '../../core/models/pharmacy.models';
import { daysUntil, formatMoney } from '../../shared/utils/format';
import { ExportButtonComponent } from '../../shared/components/export-button.component';
import { ModalComponent } from '../../shared/components/modal.component';
import { PageHeaderComponent } from '../../shared/components/page-header.component';
import { StatusLabelComponent } from '../../shared/components/status-label.component';
import { btnPrimaryCls, btnSecondaryCls, cardCls, inputCls, inputIconCls, tableTdCls, tableThCls } from '../../shared/utils/ui-classes';

@Component({
  selector: 'app-products',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, LucideAngularModule, ExportButtonComponent, ModalComponent, PageHeaderComponent, StatusLabelComponent],
  template: `
    <div class="space-y-5">
      <app-page-header
        [title]="app.t('إدارة الأصناف والأدوية', 'Products Management')"
        [subtitle]="app.t(filtered().length + ' صنف معروض من أصل ' + app.state().products.length, filtered().length + ' of ' + app.state().products.length + ' items shown')"
      >
        <div actions class="flex items-center gap-2 flex-wrap">
          <app-export-button
            filename="pharmacy-products"
            [headers]="['الباركود', 'الاسم', 'سعر الشراء', 'سعر البيع', 'المتاح', 'الحد الأدنى', 'التشغيلة', 'الانتهاء']"
            [rows]="exportRows()"
          />
          <button type="button" (click)="openNew()" [class]="btnPrimaryCls">
            <lucide-icon name="Plus" [size]="16" />
            <span>{{ app.t('إضافة صنف جديد', 'Add Product') }}</span>
          </button>
        </div>
      </app-page-header>

      <div [class]="cardCls + ' p-4 flex flex-col md:flex-row gap-3'">
        <div class="relative flex-1">
          <span class="absolute inset-y-0 start-0 flex items-center ps-3 pointer-events-none text-[#737686]">
            <lucide-icon name="Search" [size]="16" />
          </span>
          <input
            type="search"
            [ngModel]="search()"
            (ngModelChange)="search.set($event)"
            [placeholder]="app.t('بحث بالاسم، الباركود، أو رقم التشغيلة...', 'Search by name, barcode, or batch...')"
            [class]="inputIconCls"
          />
        </div>
        <select [ngModel]="catFilter()" (ngModelChange)="catFilter.set($event)" [class]="inputCls + ' md:w-52'">
          <option value="all">{{ app.t('جميع التصنيفات', 'All Categories') }}</option>
          @for (c of app.state().categories; track c.id) {
            <option [value]="c.id">{{ app.lang() === 'ar' ? c.nameAr : c.nameEn }}</option>
          }
        </select>
        <select [ngModel]="statusFilter()" (ngModelChange)="statusFilter.set($event)" [class]="inputCls + ' md:w-44'">
          <option value="all">{{ app.t('كل الحالات', 'All Statuses') }}</option>
          <option value="low">{{ app.t('منخفض المخزون', 'Low Stock') }}</option>
          <option value="expiry">{{ app.t('قريب الانتهاء', 'Near Expiry') }}</option>
        </select>
      </div>

      <div [class]="cardCls + ' overflow-hidden'">
        <div class="overflow-x-auto">
          <table class="w-full">
            <thead>
              <tr>
                <th [class]="tableThCls">{{ app.t('الباركود', 'Barcode') }}</th>
                <th [class]="tableThCls">{{ app.t('اسم الصنف', 'Product') }}</th>
                <th [class]="tableThCls">{{ app.t('التصنيف', 'Category') }}</th>
                <th [class]="tableThCls">{{ app.t('سعر الشراء', 'Buy Price') }}</th>
                <th [class]="tableThCls">{{ app.t('سعر البيع', 'Sell Price') }}</th>
                <th [class]="tableThCls">{{ app.t('المتاح / الأدنى', 'Stock / Min') }}</th>
                <th [class]="tableThCls">{{ app.t('التشغيلة والانتهاء', 'Batch & Expiry') }}</th>
                <th [class]="tableThCls">{{ app.t('الحالة', 'Status') }}</th>
                <th [class]="tableThCls">{{ app.t('إجراءات', 'Actions') }}</th>
              </tr>
            </thead>
            <tbody>
              @for (p of filtered(); track p.id) {
                <tr
                  class="hover:bg-[#F4F6FC]/60 dark:hover:bg-[#1D2230]/50"
                  [class.bg-[#0057D9]/10]="highlightId() === p.id"
                  [class.dark:bg-[#0057D9]/20]="highlightId() === p.id"
                >
                  <td [class]="tableTdCls + ' font-data text-xs text-[#737686]'">{{ p.barcode }}</td>
                  <td [class]="tableTdCls">
                    <div class="font-bold text-sm">{{ p.nameAr }}</div>
                    <div class="text-[11px] text-[#737686]">{{ p.nameEn }}</div>
                  </td>
                  <td [class]="tableTdCls + ' text-xs'">{{ catLabel(p.categoryId) }}</td>
                  <td [class]="tableTdCls + ' font-data text-xs'">{{ fmtMoney(p.buyPrice) }}</td>
                  <td [class]="tableTdCls + ' font-data font-bold text-[#0057D9] dark:text-[#84CFFF]'">{{ fmtMoney(p.sellPrice) }}</td>
                  <td [class]="tableTdCls + ' font-data font-bold'">{{ p.stock }} / {{ p.minStock }}</td>
                  <td [class]="tableTdCls + ' font-data text-xs'">{{ p.batchNumber }} · {{ p.expiryDate }}</td>
                  <td [class]="tableTdCls">
                    @if (isNearExpiry(p)) {
                      <app-status-label tone="danger" [label]="app.t('قريب الانتهاء', 'Near Expiry')" />
                    } @else if (p.stock <= p.minStock) {
                      <app-status-label tone="warning" [label]="app.t('منخفض', 'Low')" />
                    } @else {
                      <app-status-label tone="success" [label]="app.t('متوفر', 'In Stock')" />
                    }
                  </td>
                  <td [class]="tableTdCls">
                    <div class="flex items-center gap-1">
                      <button type="button" (click)="openEdit(p)" class="p-1.5 rounded-lg text-[#0057D9] hover:bg-[#0057D9]/10 cursor-pointer" aria-label="Edit">
                        <lucide-icon name="Edit3" [size]="16" />
                      </button>
                      <button type="button" (click)="app.deleteProduct(p.id)" class="p-1.5 rounded-lg text-[#BA1A1A] hover:bg-[#BA1A1A]/10 cursor-pointer" aria-label="Delete">
                        <lucide-icon name="Trash2" [size]="16" />
                      </button>
                    </div>
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      </div>

      <app-modal
        [open]="!!editing()"
        (closed)="editing.set(null)"
        [title]="editing()?.id ? app.t('تعديل بيانات الصنف', 'Edit Product') : app.t('إضافة صنف جديد', 'Add New Product')"
        size="lg"
      >
        @if (editing(); as ed) {
          <form id="prod-form" (ngSubmit)="save()" class="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div><label class="block text-xs font-semibold mb-1">{{ app.t('الباركود', 'Barcode') }}</label><input required name="barcode" [(ngModel)]="ed.barcode" [class]="inputCls + ' font-data'" /></div>
            <div><label class="block text-xs font-semibold mb-1">{{ app.t('التصنيف', 'Category') }}</label>
              <select name="categoryId" [(ngModel)]="ed.categoryId" [class]="inputCls">
                @for (c of app.state().categories; track c.id) {
                  <option [value]="c.id">{{ app.lang() === 'ar' ? c.nameAr : c.nameEn }}</option>
                }
              </select>
            </div>
            <div><label class="block text-xs font-semibold mb-1">{{ app.t('الاسم بالعربية', 'Arabic Name') }}</label><input required name="nameAr" [(ngModel)]="ed.nameAr" [class]="inputCls" /></div>
            <div><label class="block text-xs font-semibold mb-1">{{ app.t('الاسم بالإنجليزية', 'English Name') }}</label><input name="nameEn" [(ngModel)]="ed.nameEn" [class]="inputCls" /></div>
            <div><label class="block text-xs font-semibold mb-1">{{ app.t('سعر الشراء', 'Buy Price') }}</label><input type="number" step="0.1" min="0" required name="buyPrice" [(ngModel)]="ed.buyPrice" [class]="inputCls + ' font-data'" /></div>
            <div><label class="block text-xs font-semibold mb-1">{{ app.t('سعر البيع', 'Sell Price') }}</label><input type="number" step="0.1" min="0" required name="sellPrice" [(ngModel)]="ed.sellPrice" [class]="inputCls + ' font-data'" /></div>
            <div><label class="block text-xs font-semibold mb-1">{{ app.t('الكمية المتاحة', 'Stock Qty') }}</label><input type="number" min="0" required name="stock" [(ngModel)]="ed.stock" [class]="inputCls + ' font-data'" /></div>
            <div><label class="block text-xs font-semibold mb-1">{{ app.t('الحد الأدنى للتنبيه', 'Min Stock') }}</label><input type="number" min="0" required name="minStock" [(ngModel)]="ed.minStock" [class]="inputCls + ' font-data'" /></div>
            <div><label class="block text-xs font-semibold mb-1">{{ app.t('رقم التشغيلة', 'Batch #') }}</label><input required name="batchNumber" [(ngModel)]="ed.batchNumber" [class]="inputCls + ' font-data'" /></div>
            <div><label class="block text-xs font-semibold mb-1">{{ app.t('تاريخ الانتهاء', 'Expiry Date') }}</label><input type="date" required name="expiryDate" [(ngModel)]="ed.expiryDate" [class]="inputCls + ' font-data'" /></div>
            <div><label class="block text-xs font-semibold mb-1">{{ app.t('الرف', 'Shelf') }}</label>
              <select name="shelfId" [(ngModel)]="ed.shelfId" [class]="inputCls">
                @for (s of app.state().shelves; track s.id) {
                  <option [value]="s.id">{{ s.code }} — {{ s.nameAr }}</option>
                }
              </select>
            </div>
            <div><label class="block text-xs font-semibold mb-1">{{ app.t('نوع الضريبة', 'Tax Type') }}</label>
              <select name="taxId" [(ngModel)]="ed.taxId" [class]="inputCls">
                @for (tx of app.state().taxTypes; track tx.id) {
                  <option [value]="tx.id">{{ tx.nameAr }} ({{ tx.rate }}%)</option>
                }
              </select>
            </div>
          </form>
        }
        <div footer class="flex items-center gap-2">
          <button type="button" (click)="editing.set(null)" [class]="btnSecondaryCls">{{ app.t('إلغاء', 'Cancel') }}</button>
          <button type="submit" form="prod-form" [class]="btnPrimaryCls">{{ app.t('حفظ الصنف', 'Save Product') }}</button>
        </div>
      </app-modal>
    </div>
  `,
})
export class ProductsComponent {
  readonly app = inject(AppStateService);
  readonly search = signal('');
  readonly catFilter = signal('all');
  readonly statusFilter = signal('all');
  readonly highlightId = signal<string | null>(null);
  readonly editing = signal<Partial<Product> | null>(null);

  readonly cardCls = cardCls;
  readonly tableThCls = tableThCls;
  readonly tableTdCls = tableTdCls;
  readonly btnPrimaryCls = btnPrimaryCls;
  readonly btnSecondaryCls = btnSecondaryCls;
  readonly inputCls = inputCls;
  readonly inputIconCls = inputIconCls;

  constructor() {
    effect(() => {
      const intent = this.app.navIntent();
      if (!intent) return;
      if (intent.search !== undefined) this.search.set(intent.search);
      if (intent.productStatus) this.statusFilter.set(intent.productStatus);
      if (intent.highlightProductId) this.highlightId.set(intent.highlightProductId);
      this.app.clearNavIntent();
    });
  }

  readonly filtered = computed(() => {
    const q = this.search().trim().toLowerCase();
    const cat = this.catFilter();
    const st = this.statusFilter();
    const threshold = this.app.state().storeSettings.nearExpiryDaysThreshold;
    return this.app.state().products.filter((p) => {
      if (cat !== 'all' && p.categoryId !== cat) return false;
      if (st === 'low' && p.stock > p.minStock) return false;
      if (st === 'expiry' && daysUntil(p.expiryDate) > threshold) return false;
      if (!q) return true;
      return (
        p.nameAr.toLowerCase().includes(q) ||
        p.nameEn.toLowerCase().includes(q) ||
        p.barcode.toLowerCase().includes(q) ||
        p.batchNumber.toLowerCase().includes(q)
      );
    });
  });

  readonly exportRows = computed(() =>
    this.filtered().map((p) => [p.barcode, p.nameAr, p.buyPrice, p.sellPrice, p.stock, p.minStock, p.batchNumber, p.expiryDate])
  );

  catLabel(id: string): string {
    const c = this.app.state().categories.find((x) => x.id === id);
    return c ? (this.app.lang() === 'ar' ? c.nameAr : c.nameEn) : '—';
  }

  isNearExpiry(p: Product): boolean {
    return daysUntil(p.expiryDate) <= this.app.state().storeSettings.nearExpiryDaysThreshold;
  }

  fmtMoney(v: number): string {
    return formatMoney(v, this.app.lang());
  }

  openNew(): void {
    const s = this.app.state();
    this.editing.set({
      barcode: `622${Math.floor(100000000 + Math.random() * 899999999)}`,
      nameAr: '',
      nameEn: '',
      categoryId: s.categories[0]?.id || 'cat-pain',
      activeIngredientId: s.activeIngredients[0]?.id || 'ing-1',
      shelfId: s.shelves[0]?.id || 'sh-a1',
      unitId: s.units[0]?.id || 'u-box',
      buyPrice: 0,
      sellPrice: 0,
      stock: 0,
      minStock: 15,
      batchNumber: 'B-2026-01',
      expiryDate: '2028-06-30',
      taxId: s.taxTypes[0]?.id || 'tax-0',
    });
  }

  openEdit(p: Product): void {
    this.editing.set({ ...p });
  }

  save(): void {
    const ed = this.editing();
    if (!ed?.nameAr || !ed.barcode) return;
    const s = this.app.state();
    this.app.upsertProduct({
      id: ed.id,
      barcode: ed.barcode,
      nameAr: ed.nameAr,
      nameEn: ed.nameEn || ed.nameAr,
      categoryId: ed.categoryId || s.categories[0]?.id || 'cat-pain',
      activeIngredientId: ed.activeIngredientId || s.activeIngredients[0]?.id || 'ing-1',
      shelfId: ed.shelfId || s.shelves[0]?.id || 'sh-a1',
      unitId: ed.unitId || s.units[0]?.id || 'u-box',
      buyPrice: Number(ed.buyPrice) || 0,
      sellPrice: Number(ed.sellPrice) || 0,
      stock: Number(ed.stock) || 0,
      minStock: Number(ed.minStock) || 10,
      batchNumber: ed.batchNumber || 'B-01',
      expiryDate: ed.expiryDate || '2028-06-30',
      taxId: ed.taxId || s.taxTypes[0]?.id || 'tax-0',
      manufacturer: ed.manufacturer,
    });
    this.editing.set(null);
  }
}
