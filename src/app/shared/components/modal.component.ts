import { ChangeDetectionStrategy, Component, HostListener, input, output } from '@angular/core';
import { LucideAngularModule } from 'lucide-angular';

export type ModalSize = 'sm' | 'md' | 'lg' | 'xl';

@Component({
  selector: 'app-modal',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [LucideAngularModule],
  template: `
    @if (open()) {
      <div
        class="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 no-print"
        role="dialog"
        aria-modal="true"
      >
        <div
          class="fixed inset-0 bg-[#061A4D]/50 dark:bg-black/65 backdrop-blur-[2px]"
          (click)="closed.emit()"
        ></div>
        <div
          class="relative w-full bg-white dark:bg-[#161B26] border border-[#DFE2F3] dark:border-[#272C3B] rounded-2xl shadow-2xl flex flex-col max-h-[90vh] animate-fade-in overflow-hidden"
          [class]="widthClass()"
        >
          <div class="flex items-start justify-between gap-3 px-5 py-4 border-b border-[#DFE2F3] dark:border-[#272C3B] shrink-0">
            <div class="min-w-0">
              <h2 class="text-base sm:text-lg font-bold text-[#191B23] dark:text-[#E1E2ED] truncate">
                {{ title() }}
              </h2>
              @if (subtitle()) {
                <p class="text-xs text-[#737686] dark:text-[#8D90A0] mt-0.5">
                  {{ subtitle() }}
                </p>
              }
            </div>
            <button
              type="button"
              (click)="closed.emit()"
              aria-label="Close"
              class="w-8 h-8 rounded-lg flex items-center justify-center text-[#737686] hover:text-[#191B23] dark:hover:text-white hover:bg-[#EDEDF8] dark:hover:bg-[#272C3B] transition-colors shrink-0 cursor-pointer"
            >
              <lucide-icon name="X" [size]="18" />
            </button>
          </div>
          <div class="p-5 overflow-y-auto flex-1">
            <ng-content />
          </div>
          <div class="empty:hidden px-5 py-3.5 border-t border-[#DFE2F3] dark:border-[#272C3B] bg-[#F4F6FC] dark:bg-[#0F131D] flex items-center justify-end gap-2 shrink-0">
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
      default:
        return 'max-w-xl';
    }
  }
}
