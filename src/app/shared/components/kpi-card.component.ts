import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { LucideAngularModule } from 'lucide-angular';

export type KpiTone = 'blue' | 'cyan' | 'green' | 'amber' | 'red' | 'slate';

@Component({
  selector: 'app-kpi-card',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [LucideAngularModule],
  template: `
    <div
      [attr.role]="clickable() ? 'button' : null"
      [attr.tabindex]="clickable() ? 0 : null"
      (click)="handleClick()"
      (keydown.enter)="handleClick()"
      class="bg-white dark:bg-[#161B26] border border-[#DFE2F3] dark:border-[#272C3B] rounded-xl p-4 sm:p-5 flex items-start justify-between gap-3 transition-colors"
      [class.cursor-pointer]="clickable()"
      [class.hover:border-[#0057D9]/40]="clickable()"
      [class.dark:hover:border-[#3B82F6]/40]="clickable()"
    >
      <div class="min-w-0">
        <div class="text-xs font-medium text-[#424654] dark:text-[#C3C6D7] truncate">
          {{ label() }}
        </div>
        <div class="text-xl sm:text-2xl font-bold text-[#191B23] dark:text-[#E1E2ED] font-data mt-1.5 tracking-tight truncate">
          {{ value() }}
        </div>
        @if (sub()) {
          <div class="text-[11px] sm:text-xs text-[#737686] dark:text-[#8D90A0] mt-1 truncate">
            {{ sub() }}
          </div>
        }
      </div>
      @if (icon()) {
        <div
          class="w-10 h-10 rounded-lg flex items-center justify-center shrink-0"
          [class]="iconBoxClass()"
        >
          <lucide-icon [name]="icon()" [size]="20" />
        </div>
      }
    </div>
  `,
})
export class KpiCardComponent {
  readonly label = input.required<string>();
  readonly value = input.required<string | number>();
  readonly sub = input<string>('');
  readonly icon = input<string>('');
  readonly tone = input<KpiTone>('blue');
  readonly clickable = input<boolean>(false);
  readonly cardClick = output<void>();

  handleClick(): void {
    if (this.clickable()) {
      this.cardClick.emit();
    }
  }

  iconBoxClass(): string {
    switch (this.tone()) {
      case 'cyan':
        return 'bg-[#007FB2]/10 text-[#007FB2] dark:bg-[#00B8FF]/15 dark:text-[#38BDF8]';
      case 'green':
        return 'bg-[#0F7A43]/10 text-[#0F7A43] dark:bg-[#10B981]/15 dark:text-[#34D399]';
      case 'amber':
        return 'bg-[#A14A05]/10 text-[#A14A05] dark:bg-[#F59E0B]/15 dark:text-[#FBBF24]';
      case 'red':
        return 'bg-[#BA1A1A]/10 text-[#BA1A1A] dark:bg-[#EF4444]/15 dark:text-[#FFB4AB]';
      case 'slate':
        return 'bg-[#424654]/10 text-[#424654] dark:bg-[#323747] dark:text-[#C3C6D7]';
      default:
        return 'bg-[#0057D9]/10 text-[#0057D9] dark:bg-[#3B82F6]/15 dark:text-[#60A5FA]';
    }
  }
}
