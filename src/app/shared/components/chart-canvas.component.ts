import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  NgZone,
  OnDestroy,
  effect,
  inject,
  input,
  viewChild,
} from '@angular/core';
import { Chart, ChartConfiguration, ChartData, ChartOptions, ChartType, registerables } from 'chart.js';

Chart.register(...registerables);

@Component({
  selector: 'app-chart-canvas',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="relative w-full" [style.height.px]="height()">
      <canvas #canvasEl></canvas>
    </div>
  `,
})
export class ChartCanvasComponent implements AfterViewInit, OnDestroy {
  private readonly ngZone = inject(NgZone);
  readonly type = input.required<ChartType>();
  readonly data = input.required<ChartData>();
  readonly options = input<ChartOptions>({});
  readonly height = input<number>(260);

  private readonly canvasRef = viewChild<ElementRef<HTMLCanvasElement>>('canvasEl');
  private chart: Chart | null = null;
  private initialized = false;
  private lastType: ChartType | null = null;

  constructor() {
    effect(() => {
      const type = this.type();
      const data = this.data();
      const options = this.options();
      if (!this.initialized) return;
      this.syncChart(type, data, options);
    });
  }

  ngAfterViewInit(): void {
    this.initialized = true;
    this.syncChart(this.type(), this.data(), this.options());
  }

  ngOnDestroy(): void {
    this.destroyChart();
  }

  private destroyChart(): void {
    if (this.chart) {
      this.ngZone.runOutsideAngular(() => {
        this.chart?.destroy();
      });
      this.chart = null;
      this.lastType = null;
    }
  }

  private syncChart(type: ChartType, data: ChartData, options: ChartOptions): void {
    const canvas = this.canvasRef()?.nativeElement;
    if (!canvas) return;
    const mergedOptions: ChartOptions = {
      responsive: true,
      maintainAspectRatio: false,
      animation: false,
      ...options,
    };

    // Instantiate & update Chart.js strictly outside Angular Zone so mousemove/hover events never trigger CD
    this.ngZone.runOutsideAngular(() => {
      if (this.chart && this.lastType === type) {
        this.chart.data = data;
        this.chart.options = mergedOptions;
        this.chart.update('none');
        return;
      }

      if (this.chart) {
        this.chart.destroy();
        this.chart = null;
        this.lastType = null;
      }
      const config: ChartConfiguration = {
        type,
        data,
        options: mergedOptions,
      };
      this.chart = new Chart(canvas, config);
      this.lastType = type;
    });
  }
}
