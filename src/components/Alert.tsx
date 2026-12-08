import type { CSSProperties, ReactNode } from 'react';
import { Icon, type IconName } from './Icon';

type Tone = 'info' | 'success' | 'warning' | 'error';

const ICON: Record<Tone, IconName> = { info: 'info', success: 'check', warning: 'warning', error: 'error' };

export function Alert({
  tone,
  title,
  children,
  role,
  className = '',
  style,
}: {
  tone: Tone;
  title: ReactNode;
  children?: ReactNode;
  role?: 'alert' | 'status';
  className?: string;
  style?: CSSProperties;
}) {
  return (
    <div className={`alert alert-${tone} ${className}`} role={role} style={style}>
      <Icon name={ICON[tone]} size={22} />
      <div>
        <strong>{title}</strong>
        {children}
      </div>
    </div>
  );
}
