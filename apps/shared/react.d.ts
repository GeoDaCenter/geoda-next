import 'react';

declare module 'react' {
  interface CSSProperties {
    [variable: `--${string}`]: string | number | undefined;
    WebkitAppRegion?: 'drag' | 'no-drag';
  }
  interface InputHTMLAttributes<T> {
    webkitdirectory?: string;
    onCancel?: ReactEventHandler<T>;
  }
}
