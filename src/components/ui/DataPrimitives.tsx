import React from 'react';
import { Download, Printer, X, CheckCircle2, Info, AlertTriangle, AlertCircle } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { ARTECH_LOGO_URL, exportToExcel } from '../../utils/format';

export const BrandLogo: React.FC<{
  size?: 'badge' | 'sm' | 'md' | 'lg';
  onLightSurface?: boolean;
  className?: string;
}> = ({ size = 'md', onLightSurface = false, className = '' }) => {
  const [failed, setFailed] = React.useState(false);
  const dim = className
    ? className
    : size === 'badge'
    ? 'h-7 w-auto max-w-[74px]'
    : size === 'sm'
    ? 'h-8 w-auto max-w-[58px]'
    : size === 'lg'
    ? 'h-16 w-auto max-w-[160px]'
    : 'h-10 w-auto max-w-[76px]';
  if (failed) {
    return (
      <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#061A4D] to-[#0057D9] text-white font-bold flex items-center justify-center shrink-0">
        AR
      </div>
    );
  }
  const darkAdjust = onLightSurface ? '' : 'dark:brightness-125 dark:drop-shadow-[0_0_8px_rgba(56,225,255,0.45)]';
  return (
    <img
      src={ARTECH_LOGO_URL}
      alt="ARTech Pharmacy Logo"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`${dim} object-contain shrink-0 ${darkAdjust} ${className}`}
    />
  );
};

export const PageHeader: React.FC<{
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
}> = ({ title, subtitle, actions }) => (
  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
    <div className="min-w-0">
      <h1 className="text-xl sm:text-2xl font-bold text-[#191B23] dark:text-[#E1E2ED] tracking-tight truncate">
        {title}
      </h1>
      {subtitle && (
        <p className="text-sm text-[#424654] dark:text-[#C3C6D7] mt-0.5">{subtitle}</p>
      )}
    </div>
    {actions && <div className="flex flex-wrap items-center gap-2.5 shrink-0 no-print">{actions}</div>}
  </div>
);

export const KpiCard: React.FC<{
  label: string;
  value: string;
  sub?: string;
  icon: React.ReactNode;
  tone?: 'blue' | 'navy' | 'green' | 'amber' | 'red' | 'cyan';
  onClick?: () => void;
}> = ({ label, value, sub, icon, tone = 'blue', onClick }) => {
  const toneClasses: Record<string, string> = {
    blue: 'bg-[#0057D9]/10 text-[#0057D9] dark:bg-[#0057D9]/20 dark:text-[#84CFFF]',
    navy: 'bg-[#061A4D]/10 text-[#061A4D] dark:bg-[#B2C5FF]/15 dark:text-[#B2C5FF]',
    green: 'bg-[#0F7A43]/10 text-[#0F7A43] dark:bg-[#0F7A43]/25 dark:text-[#6EE7B7]',
    amber: 'bg-[#A14A05]/10 text-[#A14A05] dark:bg-[#A14A05]/25 dark:text-[#FCD34D]',
    red: 'bg-[#BA1A1A]/10 text-[#BA1A1A] dark:bg-[#BA1A1A]/25 dark:text-[#FFB4AB]',
    cyan: 'bg-[#007FB2]/10 text-[#007FB2] dark:bg-[#00B8FF]/20 dark:text-[#7DD3FC]',
  };
  const Comp = onClick ? 'button' : 'div';
  return (
    <Comp
      type={onClick ? 'button' : undefined}
      onClick={onClick}
      className={`text-start w-full bg-white dark:bg-[#161B26] border border-[#DFE2F3] dark:border-[#272C3B] rounded-xl p-4 sm:p-5 transition-all duration-150 ${
        onClick ? 'hover:border-[#0057D9]/40 hover:-translate-y-0.5 cursor-pointer' : ''
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="text-xs font-semibold text-[#424654] dark:text-[#C3C6D7] truncate">{label}</div>
          <div className="mt-2 text-lg sm:text-xl font-bold text-[#191B23] dark:text-[#E1E2ED] font-data tracking-tight">
            {value}
          </div>
          {sub && <div className="mt-1 text-xs text-[#737686] dark:text-[#8D90A0] truncate">{sub}</div>}
        </div>
        <div className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 ${toneClasses[tone]}`}>
          {icon}
        </div>
      </div>
    </Comp>
  );
};

// Clean unboxed text status label (follows zero-pill discipline with semantic color + crisp symbol)
export const StatusLabel: React.FC<{
  tone: 'success' | 'warning' | 'danger' | 'info' | 'neutral';
  label: string;
}> = ({ tone, label }) => {
  const styles: Record<string, string> = {
    success: 'text-[#0F7A43] dark:text-[#6EE7B7]',
    warning: 'text-[#A14A05] dark:text-[#FCD34D]',
    danger: 'text-[#BA1A1A] dark:text-[#FFB4AB]',
    info: 'text-[#0057D9] dark:text-[#84CFFF]',
    neutral: 'text-[#424654] dark:text-[#C3C6D7]',
  };
  const dotColors: Record<string, string> = {
    success: 'bg-[#0F7A43] dark:bg-[#6EE7B7]',
    warning: 'bg-[#A14A05] dark:bg-[#FCD34D]',
    danger: 'bg-[#BA1A1A] dark:bg-[#FFB4AB]',
    info: 'bg-[#0057D9] dark:bg-[#84CFFF]',
    neutral: 'bg-[#737686] dark:bg-[#8D90A0]',
  };
  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-semibold whitespace-nowrap ${styles[tone]}`}>
      <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${dotColors[tone]}`} aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
};

export const EmptyState: React.FC<{
  icon: React.ReactNode;
  title: string;
  description?: string;
  action?: React.ReactNode;
}> = ({ icon, title, description, action }) => (
  <div className="py-14 px-6 text-center flex flex-col items-center justify-center">
    <div className="w-12 h-12 rounded-xl bg-[#EDEDF8] dark:bg-[#1D2230] text-[#737686] dark:text-[#8D90A0] flex items-center justify-center mb-3">
      {icon}
    </div>
    <h3 className="text-sm font-bold text-[#191B23] dark:text-[#E1E2ED]">{title}</h3>
    {description && <p className="text-xs text-[#737686] dark:text-[#8D90A0] mt-1 max-w-sm">{description}</p>}
    {action && <div className="mt-4">{action}</div>}
  </div>
);

export const Modal: React.FC<{
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  children: React.ReactNode;
  footer?: React.ReactNode;
}> = ({ open, onClose, title, subtitle, size = 'md', children, footer }) => {
  React.useEffect(() => {
    if (!open) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [open, onClose]);

  if (!open) return null;
  const maxW = {
    sm: 'max-w-md',
    md: 'max-w-lg',
    lg: 'max-w-2xl',
    xl: 'max-w-4xl',
  }[size];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#061A4D]/50 backdrop-blur-[2px] no-print"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
    >
      <div
        className={`w-full ${maxW} max-h-[90vh] flex flex-col bg-white dark:bg-[#161B26] border border-[#DFE2F3] dark:border-[#272C3B] rounded-2xl shadow-2xl animate-fade-in overflow-hidden`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 px-5 py-4 border-b border-[#DFE2F3] dark:border-[#272C3B] shrink-0">
          <div className="min-w-0">
            <h2 className="text-base font-bold text-[#191B23] dark:text-[#E1E2ED] truncate">{title}</h2>
            {subtitle && <p className="text-xs text-[#737686] dark:text-[#8D90A0] mt-0.5">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="w-8 h-8 rounded-lg flex items-center justify-center text-[#737686] hover:bg-[#EDEDF8] dark:hover:bg-[#272C3B] hover:text-[#191B23] dark:hover:text-white transition-colors shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-5 overflow-y-auto flex-1">{children}</div>
        {footer && (
          <div className="px-5 py-3.5 bg-[#F4F6FC] dark:bg-[#0F131D] border-t border-[#DFE2F3] dark:border-[#272C3B] flex flex-wrap items-center justify-end gap-2.5 shrink-0">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
};

export const CsvExportButton: React.FC<{
  filename: string;
  headers: string[];
  rows: (string | number)[][];
  label?: string;
}> = ({ filename, headers, rows, label }) => {
  const { lang, t, notify } = useApp();
  return (
    <button
      type="button"
      onClick={() => {
        exportToExcel(filename, headers, rows, filename, lang === 'ar');
        notify(t('تم تصدير ملف Excel (.xlsx) بنجاح', 'Excel (.xlsx) exported successfully'), 'info');
      }}
      className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold rounded-lg border border-[#DFE2F3] dark:border-[#323747] bg-white dark:bg-[#1D2230] text-[#191B23] dark:text-[#E1E2ED] hover:bg-[#EDEDF8] dark:hover:bg-[#272C3B] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
    >
      <Download className="w-3.5 h-3.5" />
      <span>{label || t('تصدير Excel (.xlsx)', 'Export Excel (.xlsx)')}</span>
    </button>
  );
};

export const PrintButton: React.FC<{ label?: string }> = ({ label }) => {
  const { t } = useApp();
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold rounded-lg border border-[#DFE2F3] dark:border-[#323747] bg-white dark:bg-[#1D2230] text-[#191B23] dark:text-[#E1E2ED] hover:bg-[#EDEDF8] dark:hover:bg-[#272C3B] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
    >
      <Printer className="w-3.5 h-3.5" />
      <span>{label || t('طباعة', 'Print')}</span>
    </button>
  );
};

export const ToastContainer: React.FC = () => {
  const { toasts, dismissToast } = useApp();
  if (toasts.length === 0) return null;
  const iconMap = {
    success: <CheckCircle2 className="w-4 h-4 text-[#0F7A43] dark:text-[#6EE7B7] shrink-0" />,
    info: <Info className="w-4 h-4 text-[#0057D9] dark:text-[#84CFFF] shrink-0" />,
    warning: <AlertTriangle className="w-4 h-4 text-[#A14A05] dark:text-[#FCD34D] shrink-0" />,
    error: <AlertCircle className="w-4 h-4 text-[#BA1A1A] dark:text-[#FFB4AB] shrink-0" />,
  };
  return (
    <div className="fixed bottom-4 start-4 z-[60] flex flex-col gap-2 max-w-sm w-[calc(100%-2rem)] pointer-events-none no-print">
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className="pointer-events-auto flex items-center gap-2.5 px-4 py-3 rounded-xl bg-white dark:bg-[#1D2230] border border-[#DFE2F3] dark:border-[#323747] shadow-lg text-sm font-medium text-[#191B23] dark:text-[#E1E2ED] animate-fade-in"
        >
          {iconMap[toast.tone]}
          <span className="flex-1 text-xs sm:text-sm leading-snug">{toast.text}</span>
          <button
            type="button"
            onClick={() => dismissToast(toast.id)}
            className="text-[#737686] hover:text-[#191B23] dark:hover:text-white p-0.5"
            aria-label="Dismiss"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      ))}
    </div>
  );
};

// Shared Tailwind class helpers for crisp form controls
export const inputCls =
  'w-full px-3 py-2 text-sm rounded-lg border border-[#C3C6D7] dark:border-[#323747] bg-white dark:bg-[#0F131D] text-[#191B23] dark:text-[#E1E2ED] placeholder:text-[#737686] dark:placeholder:text-[#8D90A0] focus:border-[#0057D9] dark:focus:border-[#3B82F6] transition-colors';

export const btnPrimaryCls =
  'inline-flex items-center justify-center gap-2 px-4 py-2 text-xs sm:text-sm font-semibold rounded-lg bg-[#0057D9] hover:bg-[#0041A7] text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed';

export const btnSecondaryCls =
  'inline-flex items-center justify-center gap-2 px-4 py-2 text-xs sm:text-sm font-semibold rounded-lg border border-[#DFE2F3] dark:border-[#323747] bg-white dark:bg-[#1D2230] text-[#191B23] dark:text-[#E1E2ED] hover:bg-[#EDEDF8] dark:hover:bg-[#272C3B] transition-colors whitespace-nowrap shrink-0 cursor-pointer';

export const btnDangerCls =
  'inline-flex items-center justify-center gap-2 px-4 py-2 text-xs sm:text-sm font-semibold rounded-lg bg-[#BA1A1A] hover:bg-[#93000A] text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer';

export const cardCls =
  'bg-white dark:bg-[#161B26] border border-[#DFE2F3] dark:border-[#272C3B] rounded-xl';

export const tableThCls =
  'px-4 py-3 text-start text-xs font-semibold text-[#424654] dark:text-[#C3C6D7] bg-[#F2F3FE] dark:bg-[#1D2230] border-b border-[#DFE2F3] dark:border-[#272C3B] whitespace-nowrap';

export const tableTdCls =
  'px-4 py-3 text-sm text-[#191B23] dark:text-[#E1E2ED] border-b border-[#EDEDF8] dark:border-[#1D2230] align-middle';
