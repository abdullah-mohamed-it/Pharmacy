import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { LucideAngularModule } from 'lucide-angular';
import { AppStateService } from '../../core/services/app-state.service';
import { calcShelfLife } from '../utils/format';

@Component({
  selector: 'app-shelf-life-badge',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [LucideAngularModule],
  template: `
    <div [class]="badgeClass()">
      <lucide-icon [name]="iconName()" [size]="13" />
      <span>{{ info().label }}</span>
    </div>
  `,
})
export class ShelfLifeBadgeComponent {
  readonly app = inject(AppStateService);
  readonly productionDate = input<string>('');
  readonly expiryDate = input<string>('');
  readonly compact = input<boolean>(false);

  readonly info = computed(() =>
    calcShelfLife(this.productionDate(), this.expiryDate(), this.app.lang())
  );

  readonly iconName = computed(() => {
    const t = this.info().tone;
    if (t === 'danger') return 'AlertTriangle';
    if (t === 'warn') return 'CalendarClock';
    if (t === 'ok') return 'CheckCircle2';
    return 'Clock';
  });

  readonly badgeClass = computed(() => {
    const base = this.compact()
      ? 'inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold border whitespace-nowrap'
      : 'inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-bold border';
    const t = this.info().tone;
    if (t === 'danger') return `${base} bg-[#BA1A1A]/10 text-[#BA1A1A] dark:text-[#FFB4AB] border-[#BA1A1A]/25`;
    if (t === 'warn') return `${base} bg-[#D97706]/10 text-[#B45309] dark:text-[#FCD34D] border-[#D97706]/25`;
    if (t === 'ok') return `${base} bg-[#0F7A43]/10 text-[#0F7A43] dark:text-[#6EE7B7] border-[#0F7A43]/25`;
    return `${base} bg-[#F2F3FE] dark:bg-[#1D2230] text-[#64748B] dark:text-[#94A3B8] border-[#DFE2F3] dark:border-[#323747]`;
  });
}
