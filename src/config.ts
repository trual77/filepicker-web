export interface AppConfig {
  token: string;
  tenant: string;
  lang: string;
  theme?: string;
  backAPI: string;
  user?: string;   // Пользователь, для которого выпущен токен
}

let config: AppConfig | null = null;

/**
 * Загружает конфигурацию:
 * - если в URL есть `?config=<name>` — читает файл `/config/<name>.json`;
 * - иначе — берёт значения из query-параметров `token/tenant/lang/theme`.
 * Вызывать строго до рендера приложения.
 */
export async function loadConfig(): Promise<AppConfig> {
  if (config) return config;

  const qs = new URLSearchParams(window.location.search);
  const configFile = qs.get('config');

  if (configFile) {
    // Измененный путь: теперь /config/<randStr>.json
    const res = await fetch(`/config/${configFile}.json`, { cache: 'no-store' });
    
    if (!res.ok) {
      throw new Error(
        `Не удалось загрузить файл конфигурации «/config/${configFile}.json» (HTTP ${res.status})`
      );
    }
    const data = await res.json();
    config = {
      token: typeof data.token === 'string' ? data.token : '',
      tenant: typeof data.tenant === 'string' ? data.tenant : '',
      lang: typeof data.lang === 'string' ? data.lang : '',
      theme: typeof data.theme === 'string' ? data.theme : undefined,
      backAPI: typeof data.backAPI === 'string' ? data.backAPI : '',
      user: typeof data.user === 'string' && data.user ? data.user : undefined
    };
  } else {
    config = {
      token: qs.get('token') || '',
      tenant: qs.get('tenant') || '',
      lang: qs.get('lang') || '',
      theme: qs.get('theme') || undefined,
      backAPI: '',
      user: qs.get('user') || undefined
    };
  }

  return config;
}

export function getConfig(): AppConfig {
  if (!config) {
    throw new Error('Конфигурация не загружена: вызовите loadConfig() до обращения к приложению.');
  }
  return config;
}

/** Обновление текущего токена (используется SSE-событием `token_updated`). */
export function updateToken(newToken: string): void {
  if (config) config.token = newToken;
}

export function buildHeaders(): Headers {
  const c = getConfig();
  const h = new Headers();
  h.set('Content-Type', 'application/json');
  if (c.token) h.set('Authorization', `Bearer ${c.token}`);
  if (c.tenant) h.set('tenant', c.tenant);
  if (c.lang) h.set('lang', c.lang);
  return h;
}

export function checkAuthUrl(backAPI?: string): string {
  const c = getConfig();
  const base = (c.backAPI || backAPI || '').trim().replace(/\/+$/, '');
  return base ? `${base}/api/basesize` : '';
}