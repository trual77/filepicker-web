import type { Connect, Plan, PlanType, Row } from '../types';
import { pad } from './format';

export function defaultScheduleForType(type: PlanType): string[] {
  if (type === 'every_hour') return ['1 * * * *'];
  if (type === 'period') return ['1 0 * * *'];
  return ['0 0 * * *'];
}

export function defaultRows(type: PlanType): Row[] {
  if (type === 'period') return [{ value: '00:01' }];
  if (type === 'every_hour') return [{ value: '1' }];
  return [{ value: '00:00' }];
}

export function planToRows(plan: Plan, type: PlanType): Row[] {
  const arr =
    Array.isArray(plan.schedule) && plan.schedule.length > 0
      ? plan.schedule
      : defaultScheduleForType(type);

  if (type === 'every_hour') {
    return arr.map((s) => {
      const minute = parseInt(s.trim().split(/\s+/)[0], 10);
      return { value: String(Number.isNaN(minute) ? 0 : minute) };
    });
  }

  return arr.map((s) => {
    const parts = s.trim().split(/\s+/);
    const minute = parseInt(parts[0], 10);
    const hour = parseInt(parts[1], 10);
    return {
      value: `${pad(Number.isNaN(hour) ? 0 : hour)}:${pad(Number.isNaN(minute) ? 0 : minute)}`
    };
  });
}

export function addMinute(time: string): string {
  const [h, m] = time.split(':').map(Number);
  if (Number.isNaN(h) || Number.isNaN(m)) return '00:00';
  const total = (h * 60 + m + 1) % (24 * 60);
  return `${pad(Math.floor(total / 60))}:${pad(total % 60)}`;
}

export function isConnectFilled(connect: Connect): boolean {
  return Boolean(connect.backAPI?.trim());
}

export function dirname(filePath: string): string {
  const idx = Math.max(filePath.lastIndexOf('/'), filePath.lastIndexOf('\\'));
  return idx >= 0 ? filePath.slice(0, idx) : '';
}