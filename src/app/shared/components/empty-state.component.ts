import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { LucideAngularModule } from 'lucide-angular';

@Component({
  selector: 'app-empty-state',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [LucideAngularModule],
  template: `
    <div class="flex flex-col items-center justify-center py-12 px-4 text-center">
      <div class="w-12 h-12 rounded-2xl bg-[#F2F3FE] dark:bg-[#1D2230] text-[#737686] dark:text-[#8D90A0] flex items-center justify-center mb-3">
        <lucide-icon [name]="icon()" [size]="24" />
      </div>
      <h3 class="text-sm font-bold text-[#191B23] dark:text-[#E1E2ED]">{{ title() }}</h3>
      @if (description()) {
        <p class="text-xs text-[#737686] dark:text-[#8D90A0] mt-1 max-w-sm">
          {{ description() }}
        </p>
      }
      <div class="mt-4 empty:hidden">
        <ng-content />
      </div>
    </div>
  `,
})
export class EmptyStateComponent {
  readonly icon = input<string>('Inbox');
  readonly title = input.required<string>();
  readonly description = input<string>('');
}
