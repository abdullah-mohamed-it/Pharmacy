import { ChangeDetectionStrategy, Component, input } from '@angular/core';

export type StatusTone = 'success' | 'warning' | 'danger' | 'info' | 'neutral';

@Component({
  selector: 'app-status-label',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <span class="inline-flex items-center gap-1.5 text-xs font-semibold whitespace-nowrap" [class]="textClass()">
      <span class="w-1.5 h-1.5 rounded-full shrink-0" [class]="dotClass()"></span>
      {{ label() }}
    </span>
  `,
})
export class StatusLabelComponent {
  readonly tone = input<StatusTone>('neutral');
  readonly label = input.required<string>();

  textClass(): string {
    switch (this.tone()) {
      case 'success':
        return 'text-[#059669] dark:text-[#34D399]';
      case 'warning':
        return 'text-[#B45309] dark:text-[#FBBF24]';
      case 'danger':
        return 'text-[#BA1A1A] dark:text-[#FFB4AB]';
      case 'info':
        return 'text-[#0057D9] dark:text-[#60A5FA]';
      default:
        return 'text-[#424654] dark:text-[#C3C6D7]';
    }
  }

  dotClass(): string {
    switch (this.tone()) {
      case 'success':
        return 'bg-[#059669] dark:bg-[#34D399]';
      case 'warning':
        return 'bg-[#D97706] dark:bg-[#FBBF24]';
      case 'danger':
        return 'bg-[#BA1A1A] dark:bg-[#FFB4AB]';
      case 'info':
        return 'bg-[#0057D9] dark:bg-[#60A5FA]';
      default:
        return 'bg-[#737686]';
    }
  }
}
