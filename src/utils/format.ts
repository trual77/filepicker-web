import type { Plan } from '../types';

export const pad = (n: number) => String(n).padStart(2, '0');

export function formatDate(iso: string): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return `${pad(d.getDate())}.${pad(d.getMonth() + 1)}.${String(
    d.getFullYear()
  ).slice(-2)} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

/**
 * Форматирует plan для отображения в форме редактирования.
 * Если `max` < длины массива — обрезает и добавляет `, …`.
 */
export function formatPlanText(plan: Plan, max = 5): string {
  const arr = Array.isArray(plan.schedule) ? plan.schedule : [];
  if (arr.length === 0) return '';

  const limited = arr.slice(0, max);
  const hasMore = arr.length > max;

  if (plan.type === 'every_hour') {
    const minutes = limited.map((s) => {
      const m = parseInt(s.trim().split(/\s+/)[0], 10);
      return Number.isNaN(m) ? '?' : String(m);
    });
    return `Каждый час в ${minutes.join(', ')}${hasMore ? ', …' : ''} минут`;
  }

  const times = limited.map((s) => {
    const parts = s.trim().split(/\s+/);
    const minute = parseInt(parts[0], 10);
    const hour = parseInt(parts[1], 10);
    if (Number.isNaN(minute) || Number.isNaN(hour)) return '?';
    return `${pad(hour)}:${pad(minute)}`;
  });

  const prefix = plan.type === 'period' ? 'Каждый раз через' : 'Каждый день в';
  return `${prefix} ${times.join(', ')}${hasMore ? ', …' : ''}`;
}

/**
 * Компактный форматтер расписания для таблицы.
 * Пример: "20:19, 20:20 (ежедневно)" или "5, 15 мин. (каждый час)".
 */
export function formatPlanShort(plan: Plan, max = 3): string {
  const arr = Array.isArray(plan.schedule) ? plan.schedule : [];
  if (arr.length === 0) return '';

  const limited = arr.slice(0, max);
  const hasMore = arr.length > max ? '…' : '';

  if (plan.type === 'every_hour') {
    const mins = limited
      .map((s) => parseInt(s.trim().split(/\s+/)[0], 10))
      .filter((m) => !Number.isNaN(m))
      .join(', ');
    return `${mins} мин. (каждый час)`;
  }

  const times = limited
    .map((s) => {
      const parts = s.trim().split(/\s+/);
      const m = parseInt(parts[0], 10);
      const h = parseInt(parts[1], 10);
      if (Number.isNaN(m) || Number.isNaN(h)) return '?';
      return `${pad(h)}:${pad(m)}`;
    })
    .join(', ');

  const suffix = plan.type === 'period' ? ' (период)' : ' (ежедневно)';
  return `${times}${hasMore}${suffix}`;
}