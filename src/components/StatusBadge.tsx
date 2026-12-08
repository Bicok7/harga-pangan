import type { AlertResult } from '../lib/stats';

const LABELS = { alert: 'Waspada', normal: 'Normal', insufficient: 'Data kurang' } as const;
const CLASSES = { alert: 'tag-alert', normal: 'tag-normal', insufficient: 'tag-none' } as const;

export function StatusBadge({ alert }: { alert: AlertResult }) {
  return <span className={`tag ${CLASSES[alert.status]}`}>{LABELS[alert.status]}</span>;
}

export const STATUS_ORDER: Record<AlertResult['status'], number> = {
  alert: 0,
  normal: 1,
  insufficient: 2,
};
