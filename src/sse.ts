import { getConfig, updateToken, buildHeaders } from './config';
import { QueueTask } from './types';

let eventSource: EventSource | null = null;

export interface AuthError {
  id: number | string;
  error: string;
}

export interface Snapshot {
  [key: string]: QueueTask[] | AuthError | undefined;
  authenticateError?: AuthError;
}

export interface ExchangeLogPayload {
  schedule_id: number;
  backAPI: string;
  line_number: number;
  line: string;
}

interface TokenUpdatedPayload {
  backAPI: string;
  user?: string;
  token: string;
}

// --- Системы подписок ---
type QueueListener = (snapshot: Snapshot) => void;
const queueListeners = new Set<QueueListener>();
let lastSnapshot: Snapshot | null = null;

type ExchangeLogListener = (payload: ExchangeLogPayload) => void;
const exchangeLogListeners = new Set<ExchangeLogListener>();

export function subscribeQueueUpdates(listener: QueueListener): () => void {
  queueListeners.add(listener);
  if (lastSnapshot) {
    listener(lastSnapshot);
  }
  return () => {
    queueListeners.delete(listener);
  };
}

export function subscribeExchangeLogs(listener: ExchangeLogListener): () => void {
  exchangeLogListeners.add(listener);
  return () => {
    exchangeLogListeners.delete(listener);
  };
}
// --------------------------------------

function handleQueueUpdate(snapshot: Snapshot) {
  lastSnapshot = snapshot;

  console.clear();
  console.log(
    `%c--- Состояние очередей на ${new Date().toLocaleTimeString()} ---`,
    'color: #0066cc; font-weight: bold; font-size: 14px;'
  );

  const authError = snapshot.authenticateError;
  if (authError) {
    console.error(
      `%c[ОШИБКА АВТОРИЗАЦИИ] ID расписания: ${authError.id}`,
      'color: white; background: red; padding: 2px 5px; border-radius: 3px; font-weight: bold;'
    );
    console.error(`Причина: ${authError.error}`);
    delete snapshot.authenticateError;
  }

  const apis = Object.keys(snapshot);

  if (apis.length === 0) {
    if (!authError) {
      console.log('Все очереди пусты.');
    }
  } else {
    apis.forEach((api) => {
      console.group(`%cAPI: ${api}`, 'color: #333; font-weight: bold;');
      const tasks = snapshot[api] as QueueTask[];
      console.table(
        tasks.map((task) => {
          const row: Record<string, unknown> = {
            ID: task.id,
            'Статус': task.exchange_status
          };
          if (task.exchange_status === 'upload') {
            row['Текущий файл'] = task.file_sending;
            row['Прогресс'] = `${task.file_current} / ${task.file_count}`;
          }
          if (task.error) {
            row['Ошибка'] = task.error;
          }
          return row;
        })
      );
      console.groupEnd();
    });
  }

  const listenerSnapshot = authError ? { ...snapshot, authenticateError: authError } : snapshot;
  queueListeners.forEach((fn) => fn(listenerSnapshot));
}

async function fetchInitialQueues() {
  try {
    const res = await fetch('/api/queues', { headers: buildHeaders() });
    if (res.ok) {
      const snapshot = (await res.json()) as Snapshot;
      console.log('%c[API] Получено начальное состояние очередей', 'color: #0066cc;');
      handleQueueUpdate(snapshot);
    }
  } catch (e) {
    console.error('[API] Ошибка получения начального состояния:', e);
  }
}

export function connectSse(): void {
  if (eventSource) return;

  fetchInitialQueues();

  const es = new EventSource('/api/events');
  eventSource = es;

  es.onopen = () => {
    console.log('%c[SSE] Соединение установлено', 'color: green; font-weight: bold;');
  };

  es.onmessage = (event) => {
    try {
      const data = JSON.parse(event.data);

      // --- Обработка команды на закрытие окна ---
      if (data.type === 'close_settings') {
        console.log('%c[SSE] Получена команда на закрытие окна настроек', 'color: orange;');
        window.close();
        
        // Если window.close() не сработал (браузер заблокировал),
        // визуально скрываем интерфейс
        document.body.innerHTML = '<h2 style="text-align:center; margin-top:20%; color:#999; font-family:sans-serif;">Настройки закрыты</h2>';
        return;
      }

      // --- Обработка обновления токена ---
      if (data.type === 'token_updated') {
        const { backAPI, user, token } = data.payload as TokenUpdatedPayload;
        const cfg = getConfig();
        if (backAPI === cfg.backAPI && (user === cfg.user || (!user && !cfg.user))) {
          console.log('%c[SSE] Токен обновлён бэкендом для текущего пользователя!', 'color: orange; font-weight: bold;');
          updateToken(token);
          try {
            localStorage.setItem('api_token', token);
          } catch { /* ignore */ }
        }
        return;
      }

      // --- Обработка логов обмена (статус true) ---
      if (data.type === 'exchange_log') {
        const payload = data.payload as ExchangeLogPayload;
        exchangeLogListeners.forEach((fn) => fn(payload));
        return;
      }

      // --- Обработка состояния очередей ---
      if (data.type !== 'queue_update') return;
      
      handleQueueUpdate(data.payload as Snapshot);

    } catch (e) {
      console.error('[SSE] Ошибка парсинга JSON:', e);
    }
  };

  es.onerror = () => {
    console.warn('%c[SSE] Соединение потеряно. Попытка переподключения...', 'color: red;');
  };
}

export function disconnectSse(): void {
  if (eventSource) {
    eventSource.close();
    eventSource = null;
  }
}