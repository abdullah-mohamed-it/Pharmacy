import { ChangeDetectionStrategy, Component, input } from '@angular/core';

@Component({
  selector: 'app-page-header',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-5">
      <div class="min-w-0">
        <h1 class="text-xl sm:text-2xl font-bold text-[#191B23] dark:text-[#E1E2ED] tracking-tight truncate">
          {{ title() }}
        </h1>
        @if (subtitle()) {
          <p class="text-xs sm:text-sm text-[#424654] dark:text-[#C3C6D7] mt-0.5">
            {{ subtitle() }}
          </p>
        }
      </div>
      <div class="flex items-center gap-2 flex-wrap shrink-0 no-print">
        <ng-content select="[actions]" />
      </div>
    </div>
  `,
})
export class PageHeaderComponent {
  readonly title = input.required<string>();
  readonly subtitle = input<string>('');
}
