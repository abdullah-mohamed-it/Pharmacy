import { ChangeDetectionStrategy, Component, HostListener, input, output } from '@angular/core';
import { LucideAngularModule } from 'lucide-angular';

export type ModalSize = 'sm' | 'md' | 'lg' | 'xl' | '2xl';

@Component({
  selector: 'app-modal',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [LucideAngularModule],
  template: `
    @if (open()) {
      <div
        class="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 no-print"
        role="dialog"
        aria-modal="true"
      >
        <div
          class="fixed inset-0 bg-[#041033]/65 dark:bg-black/75 backdrop-blur-[2px]"
          (click)="closed.emit()"
        ></div>
        <div
          class="relative w-full bg-white dark:bg-[#141926] border border-[#D4DAEC] dark:border-[#2A3144] rounded-2xl shadow-[0_24px_64px_-12px_rgba(6,26,77,0.35)] flex flex-col max-h-[92vh] animate-fade-in overflow-hidden"
          [class]="widthClass()"
        >
          <!-- Executive Top Accent Strip -->
          <div class="h-1.5 w-full bg-gradient-to-l from-[#0057D9] via-[#0284C7] to-[#061A4D] shrink-0"></div>

          <!-- Header -->
          <div class="flex items-center justify-between gap-3 px-6 py-4 bg-gradient-to-b from-[#F6F8FE] to-white dark:from-[#1B2233] dark:to-[#141926] border-b border-[#E3E7F5] dark:border-[#252C3E] shrink-0">
            <div class="flex items-center gap-3 min-w-0">
              <div class="w-10 h-10 rounded-xl bg-[#0057D9]/10 dark:bg-[#3B82F6]/15 border border-[#0057D9]/20 dark:border-[#3B82F6]/30 flex items-center justify-center text-[#0057D9] dark:text-[#60A5FA] shrink-0">
                <lucide-icon [name]="icon() || 'Layers'" [size]="19" />
              </div>
              <div class="min-w-0">
                <h2 class="text-base sm:text-lg font-extrabold text-[#0B1739] dark:text-[#F1F5F9] truncate">
                  {{ title() }}
                </h2>
                @if (subtitle()) {
                  <p class="text-xs text-[#64748B] dark:text-[#94A3B8] mt-0.5 truncate">
                    {{ subtitle() }}
                  </p>
                }
              </div>
            </div>
            <button
              type="button"
              (click)="closed.emit()"
              aria-label="Close"
              class="w-9 h-9 rounded-xl flex items-center justify-center border border-[#E2E8F0] dark:border-[#2D3548] bg-white dark:bg-[#1E2536] text-[#64748B] hover:text-[#BA1A1A] hover:border-[#BA1A1A]/30 hover:bg-[#BA1A1A]/5 dark:hover:text-[#FFB4AB] transition-colors shrink-0 cursor-pointer"
            >
              <lucide-icon name="X" [size]="17" />
            </button>
          </div>

          <!-- Body -->
          <div class="p-6 overflow-y-auto flex-1 bg-[#FAFBFD] dark:bg-[#111622]">
            <ng-content />
          </div>

          <!-- Footer -->
          <div class="empty:hidden px-6 py-4 border-t border-[#E3E7F5] dark:border-[#252C3E] bg-white dark:bg-[#161C2B] flex flex-wrap items-center justify-end gap-2.5 shrink-0">
            <ng-content select="[footer]" />
          </div>
        </div>
      </div>
    }
  `,
})
export class ModalComponent {
  readonly open = input<boolean>(false);
  readonly title = input.required<string>();
  readonly subtitle = input<string>('');
  readonly icon = input<string>('');
  readonly size = input<ModalSize>('md');
  readonly closed = output<void>();

  @HostListener('window:keydown.escape')
  onEscape(): void {
    if (this.open()) {
      this.closed.emit();
    }
  }

  widthClass(): string {
    switch (this.size()) {
      case 'sm':
        return 'max-w-md';
      case 'lg':
        return 'max-w-3xl';
      case 'xl':
        return 'max-w-5xl';
      case '2xl':
        return 'max-w-6xl';
      default:
        return 'max-w-xl';
    }
  }
}
