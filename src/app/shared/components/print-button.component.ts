import { Component, inject, input } from '@angular/core';
import { LucideAngularModule } from 'lucide-angular';
import { AppStateService } from '../../core/services/app-state.service';
import { btnSecondaryCls } from '../utils/ui-classes';

@Component({
  selector: 'app-print-button',
  standalone: true,
  imports: [LucideAngularModule],
  template: `
    <button type="button" (click)="handlePrint()" [class]="btnCls">
      <lucide-icon name="Printer" [size]="15" />
      <span>{{ label() || app.t('طباعة', 'Print') }}</span>
    </button>
  `,
})
export class PrintButtonComponent {
  readonly app = inject(AppStateService);
  readonly label = input<string>('');
  readonly btnCls = btnSecondaryCls;

  handlePrint(): void {
    window.print();
  }
}
