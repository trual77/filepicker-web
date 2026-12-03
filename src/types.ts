export interface Connect {
  backAPI: string;
  user: string;
  password?: string;
}

export interface Plan {
  type: string;
  schedule: string[];
  startTime?: string;
}

export interface Schedule {
  id: number;
  connect: Connect;
  created: string;
  last_load: string;
  path: string;
  file: string;
  profile_id: number;
  autoload: boolean;
  autoremove: boolean;
  plan: Plan;
}

export type PlanType = 'period' | 'every_hour' | 'schedule';

export type Row = { value: string };

export type Page =
  | { view: 'list' }
  | { view: 'schedule'; mode: 'create' }
  | { view: 'schedule'; mode: 'edit'; id: number }
  | { view: 'plan'; mode: 'create' }
  | { view: 'plan'; mode: 'edit'; id: number }
  | { view: 'connect'; mode: 'create' }
  | { view: 'connect'; mode: 'edit'; id: number }
  | { view: 'logs'; id: number }; // <-- НОВОЕ

export type SortKey =
  | 'created'
  | 'last_load'
  | 'file'
  | 'profile_id'
  | 'autoload'
  | 'plan';

export type SortDir = 'asc' | 'desc';

export interface QueueTask {
  id: number | string;
  exchange_status: string; // 'authenticate' | 'waiting' | 'upload' | 'waiting_start' | 'true' | 'false'
  file_sending?: string;
  file_current?: number;
  file_count?: number;
  error?: string;
}

export interface QueueTask {
  id: number | string;
  exchange_status: string;
  file_sending?: string;
  file_current?: number;
  file_count?: number;
  error?: string;
}

export interface StickyError extends QueueTask {
  id: number;
  error: string;
  exchange_status: string;
}
