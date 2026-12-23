import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { LucideAngularModule } from 'lucide-angular';
import { AppStateService } from '../../core/services/app-state.service';
import { ToastMessage } from '../../core/models/pharmacy.models';

@Component({
  selector: 'app-toast-container',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [LucideAngularModule],
  template: `
    <div class="fixed bottom-4 end-4 z-[9995] flex flex-col gap-2 max-w-sm w-[calc(100vw-2rem)] pointer-events-none no-print">
      @for (toast of app.toasts(); track toast.id) {
        <div
          class="pointer-events-auto flex items-center gap-2.5 px-4 py-3 rounded-xl border shadow-lg text-xs sm:text-sm font-semibold animate-fade-in"
          [class]="toneClass(toast.tone)"
        >
          <lucide-icon [name]="toneIcon(toast.tone)" [size]="16" class="shrink-0" />
          <span class="flex-1 min-w-0">{{ toast.text }}</span>
          <button
            type="button"
            (click)="app.dismissToast(toast.id)"
            class="opacity-70 hover:opacity-100 cursor-pointer shrink-0"
            aria-label="Dismiss"
          >
            <lucide-icon name="X" [size]="14" />
          </button>
        </div>
      }
    </div>
  `,
})
export class ToastContainerComponent {
  readonly app = inject(AppStateService);

  toneIcon(tone: ToastMessage['tone']): string {
    switch (tone) {
      case 'error':
        return 'AlertCircle';
      case 'warning':
        return 'AlertTriangle';
      case 'info':
        return 'Info';
      default:
        return 'CheckCircle2';
    }
  }

  toneClass(tone: ToastMessage['tone']): string {
    switch (tone) {
      case 'error':
        return 'bg-[#BA1A1A] text-white border-[#93000A]';
      case 'warning':
        return 'bg-[#FFF7ED] dark:bg-[#3A2207] text-[#9A3412] dark:text-[#FCD34D] border-[#FDBA74] dark:border-[#92400E]';
      case 'info':
        return 'bg-[#EFF6FF] dark:bg-[#0D2140] text-[#0041A7] dark:text-[#93C5FD] border-[#BFDBFE] dark:border-[#1E40AF]';
      default:
        return 'bg-[#ECFDF5] dark:bg-[#062E22] text-[#065F46] dark:text-[#6EE7B7] border-[#A7F3D0] dark:border-[#047857]';
    }
  }
}
