import { Component, type ErrorInfo, type ReactNode } from 'react';

interface State {
  hasError: boolean;
}

export class ErrorBoundary extends Component<{ children: ReactNode }, State> {
  public state: State = { hasError: false };

  public static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  public componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('Wathiqa ErrorBoundary:', error, info);
  }

  public render(): ReactNode {
    if (this.state.hasError) {
      return (
        <div dir="rtl" className="min-h-screen bg-[#f8fafb] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white border border-slate-200 rounded-xl p-8 text-center">
            <h1 className="font-display text-xl font-bold text-slate-900 mb-2">
              حدث خطأ غير متوقع
            </h1>
            <p className="text-sm text-slate-600 mb-6">
              يرجى إعادة تحميل الصفحة للمتابعة. تظل ملفاتك محفوظة بأمان داخل الأرشيف.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-5 py-2.5 text-sm font-semibold text-white bg-[#0d4a3e] rounded-lg hover:bg-[#115e4f]"
            >
              إعادة التحميل
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
