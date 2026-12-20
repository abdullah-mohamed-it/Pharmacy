import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AppStateService } from '../../core/services/app-state.service';
import { PageHeaderComponent } from '../../shared/components/page-header.component';
import { StatusLabelComponent } from '../../shared/components/status-label.component';
import { cardCls, inputCls, tableTdCls, tableThCls } from '../../shared/utils/ui-classes';

@Component({
  selector: 'app-activity-log',
  standalone: true,
  imports: [FormsModule, PageHeaderComponent, StatusLabelComponent],
  template: `
    <div class="space-y-5">
      <app-page-header
        [title]="app.t('سجل الحركات والمراجعة (Audit Log)', 'Activity & Audit Log')"
        [subtitle]="
          app.t(
            filtered().length + ' عملية موثقة',
            filtered().length + ' recorded actions'
          )
        "
      />

      <div [class]="cardCls + ' p-4'">
        <input
          type="search"
          [ngModel]="search()"
          (ngModelChange)="search.set($event)"
          [placeholder]="app.t('بحث في سجل الحركات...', 'Search activity log...')"
          [class]="inputCls"
        />
      </div>

      <div [class]="cardCls + ' overflow-hidden'">
        <div class="overflow-x-auto">
          <table class="w-full">
            <thead>
              <tr>
                <th [class]="tableThCls">{{ app.t('الوقت', 'Timestamp') }}</th>
                <th [class]="tableThCls">{{ app.t('المستخدم', 'User') }}</th>
                <th [class]="tableThCls">{{ app.t('الوحدة', 'Module') }}</th>
                <th [class]="tableThCls">{{ app.t('العملية', 'Action') }}</th>
                <th [class]="tableThCls">{{ app.t('التفاصيل', 'Details') }}</th>
              </tr>
            </thead>
            <tbody>
              @for (a of filtered(); track a.id) {
                <tr>
                  <td [class]="tableTdCls + ' font-data text-xs text-[#737686]'">
                    {{ a.timestamp }}
                  </td>
                  <td [class]="tableTdCls + ' font-semibold'">{{ a.userName }}</td>
                  <td [class]="tableTdCls">{{ a.module }}</td>
                  <td [class]="tableTdCls">
                    <app-status-label
                      [tone]="
                        a.severity === 'success'
                          ? 'success'
                          : a.severity === 'warning'
                            ? 'warning'
                            : 'info'
                      "
                      [label]="a.action"
                    />
                  </td>
                  <td [class]="tableTdCls + ' text-xs'">{{ a.details }}</td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      </div>
    </div>
  `,
})
export class ActivityLogComponent {
  readonly app = inject(AppStateService);
  readonly search = signal('');

  readonly cardCls = cardCls;
  readonly inputCls = inputCls;
  readonly tableThCls = tableThCls;
  readonly tableTdCls = tableTdCls;

  readonly filtered = computed(() => {
    const q = this.search().trim();
    const logs = this.app.state().activityLogs;
    if (!q) return logs;
    return logs.filter(
      (a) => a.details.includes(q) || a.action.includes(q) || a.userName.includes(q)
    );
  });
}
