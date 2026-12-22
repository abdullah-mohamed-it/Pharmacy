import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { LucideAngularModule } from 'lucide-angular';
import { AppStateService } from '../../core/services/app-state.service';
import { exportToExcel } from '../utils/format';
import { btnSecondaryCls } from '../utils/ui-classes';

@Component({
  selector: 'app-export-button',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [LucideAngularModule],
  template: `
    <button type="button" (click)="handleExport()" [class]="btnCls">
      <lucide-icon name="FileSpreadsheet" [size]="15" />
      <span>{{ label() || app.t('ملف Excel (.xlsx)', 'Excel (.xlsx)') }}</span>
    </button>
  `,
})
export class ExportButtonComponent {
  readonly app = inject(AppStateService);
  readonly filename = input.required<string>();
  readonly headers = input.required<string[]>();
  readonly rows = input.required<(string | number)[][]>();
  readonly label = input<string>('');
  readonly sheetName = input<string>('Report');
  readonly btnCls = btnSecondaryCls;

  async handleExport(): Promise<void> {
    await exportToExcel(this.filename(), this.headers(), this.rows(), this.sheetName(), this.app.lang() === 'ar');
    this.app.notify(
      this.app.t('تم تصدير ملف Excel (.xlsx) بنجاح', 'Excel (.xlsx) file exported'),
      'success'
    );
  }
}
