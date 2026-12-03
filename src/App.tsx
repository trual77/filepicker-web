import { useEffect, useState, useRef } from 'react';
import { Alert, Button, Group, MantineProvider, Text } from '@mantine/core';
import type { Page, Schedule, SortDir, SortKey, QueueTask } from './types';
import { api } from './api';
import { buildHeaders, checkAuthUrl, getConfig } from './config';
import { subscribeQueueUpdates, subscribeExchangeLogs } from './sse';
import SchedulesTable from './components/SchedulesTable';
import ScheduleForm from './components/ScheduleForm';
import AppBreadcrumbs from './components/AppBreadcrumbs';
import LogsViewer from './components/LogsViewer';

export default function App() {
  const [schedules, setSchedules] = useState<Schedule[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [selected, setSelected] = useState<Set<number>>(new Set());
  
  // Состояние сортировки
  const [sortKey, setSortKey] = useState<SortKey | null>(null);
  const [sortDir, setSortDir] = useState<SortDir>('asc');
  
  // Состояние очередей от SSE
  const [queues, setQueues] = useState<Record<string, QueueTask[]>>({});
  const [scheduleErrors, setScheduleErrors] = useState<Record<number, string>>({});
  
  // Последние логи обмена (строка + вычисленный прогресс)
  const [exchangeLogs, setExchangeLogs] = useState<Record<number, { line: string; progress: number }>>({});

  const queuesRef = useRef<Record<string, QueueTask[]>>({});
  const lineMaxRef = useRef<Record<number, number>>({}); // Хранилище для line_max

  const [page, setPage] = useState<Page>(() => {
    const state = history.state as Page | null;
    if (state && (state as Page).view) return state;
    return { view: 'list' };
  });

  /* ---------- History API ---------- */
  useEffect(() => {
    if (!history.state || !(history.state as Page).view) {
      history.replaceState({ view: 'list' }, '');
    }
    const onPop = (e: PopStateEvent) => {
      const s = (e.state as Page) || { view: 'list' };
      setPage(s);
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const navigate = (p: Page) => {
    history.pushState(p, '');
    setPage(p);
  };

  /* ---------- SSE: Подписка на очереди и ошибки ---------- */
  useEffect(() => {
    const unsubscribe = subscribeQueueUpdates((snapshot) => {
      const newQueues: Record<string, QueueTask[]> = {};
      for (const key in snapshot) {
        if (key !== 'authenticateError') {
          newQueues[key] = snapshot[key] as QueueTask[];
        }
      }

      const newActiveIds = new Set<number>();
      for (const key in newQueues) {
        newQueues[key].forEach((task) => newActiveIds.add(Number(task.id)));
      }

      const oldActiveIds = new Set<number>();
      for (const key in queuesRef.current) {
        queuesRef.current[key].forEach((task) => oldActiveIds.add(Number(task.id)));
      }

      const departedIds = Array.from(oldActiveIds).filter((id) => !newActiveIds.has(id));
      departedIds.forEach((id) => {
        fetchScheduleError(id);
      });

      if (newActiveIds.size > 0) {
        setScheduleErrors((prev) => {
          const next = { ...prev };
          newActiveIds.forEach((id) => {
            if (next[id]) delete next[id];
          });
          return next;
        });
      }

      queuesRef.current = newQueues;
      setQueues(newQueues);
    });
    return () => unsubscribe();
  }, []);

  /* ---------- SSE: Подписка на логи обмена ---------- */
  useEffect(() => {
    const unsubscribe = subscribeExchangeLogs((payload) => {
      const sid = payload.schedule_id;
      
      // Сброс line_max при начале новой загрузки (если пришла 1-я строка)
      let max = lineMaxRef.current[sid] || 100;
      if (payload.line_number <= 1) {
        max = 100;
      }

      // Динамическое увеличение line_max (теперь умножаем на 1.5)
      if (payload.line_number > max) {
        while (payload.line_number > max) {
          max = Math.ceil(max * 1.5); 
        }
      }
      lineMaxRef.current[sid] = max;

      // Расчет прогресса (от 40 до 100)
      const progress = 40 + 60 * (payload.line_number / max);

      setExchangeLogs((prev) => ({
        ...prev,
        [sid]: { line: payload.line, progress },
      }));
    });
    return () => unsubscribe();
  }, []);

  async function fetchScheduleError(id: number) {
    try {
      const res = await api<{ id: number; error: string }>(`/api/schedules/error?id=${id}`);
      if (res.error && res.error !== 'noerror') {
        setScheduleErrors((prev) => ({ ...prev, [id]: res.error }));
      }
    } catch (e) {
      console.error(`Не удалось получить статус ошибки для задачи ${id}`, e);
    }
  }

  /* ---------- Загрузка данных ---------- */
  async function loadSchedules() {
    setLoading(true);
    setError('');
    try {
      const data = await api<Schedule[]>('/api/schedules');
      setSchedules(data);
      setSelected(new Set());
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (page.view === 'list') void loadSchedules();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page.view]);

  /* ---------- Обработчики таблицы ---------- */
  function handleSort(key: SortKey) {
    if (sortKey !== key) {
      setSortKey(key);
      setSortDir('asc');
    } else if (sortDir === 'asc') {
      setSortDir('desc');
    } else {
      setSortKey(null);
      setSortDir('asc');
    }
  }

  function toggleSelected(id: number) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  async function removeSelected() {
    if (selected.size === 0) return;
    setError('');
    const first = schedules.find((s) => selected.has(s.id));
    
    try {
      await api<{ status: string }>('/api/schedules/remove', {
        method: 'POST',
        body: JSON.stringify({
          request: checkAuthUrl(first?.connect.backAPI || ''),
          ids: Array.from(selected)
        })
      });
      
      await loadSchedules();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }

  async function runSchedule(id: number) {
    const schedule = schedules.find((s) => s.id === id);
    const requestUrl = checkAuthUrl(schedule?.connect.backAPI || '');

    setScheduleErrors((prev) => {
      const next = { ...prev };
      delete next[id];
      return next;
    });

    try {
      const response = await fetch('/api/schedules/run', {
        method: 'POST',
        headers: buildHeaders(),
        body: JSON.stringify({
          id: id,
          request: requestUrl
        })
      });

      if (response.ok) {
        console.log('Задача успешно добавлена в очередь');
      } else if (response.status === 429) {
        alert('Очередь заполнена. Дождитесь завершения текущих задач.');
      } else {
        alert('Ошибка при запуске');
      }
    } catch (error) {
      console.error(error);
      alert('Сетевая ошибка при попытке запуска');
    }
  }

  /* ---------- Режим редактирования ---------- */
  const editingId =
    (page.view === 'schedule' || page.view === 'plan' || page.view === 'connect') &&
    page.mode === 'edit'
      ? page.id
      : undefined;

  const editingSchedule =
    editingId !== undefined ? schedules.find((s) => s.id === editingId) : undefined;

  /* ---------- Тема ---------- */
  const cfg = getConfig();
  const forceColorScheme =
    cfg.theme === 'light' || cfg.theme === 'dark' ? cfg.theme : undefined;

  /* ---------- Рендер ---------- */
  return (
    <MantineProvider forceColorScheme={forceColorScheme}>
      <div style={{ maxWidth: 1400, margin: '24px auto', padding: '0 16px 40px' }}>
        <AppBreadcrumbs
          page={page}
          onGoList={() => navigate({ view: 'list' })}
          onGoBack={() => history.back()}
        />

        {page.view === 'list' && (
          <>
            <Text fw={600} fz="xl" mb="md">
              Автозагрузки
            </Text>

            {error && (
              <Alert color="red" mb="md">
                {error}
              </Alert>
            )}
            {loading && <Text mb="sm">Загрузка...</Text>}

            <SchedulesTable
              schedules={schedules}
              selected={selected}
              sortKey={sortKey}
              sortDir={sortDir}
              loading={loading}
              queues={queues}
              scheduleErrors={scheduleErrors}
              exchangeLogs={exchangeLogs}
              onSort={handleSort}
              onToggle={toggleSelected}
              onRowClick={(id) => navigate({ view: 'schedule', mode: 'edit', id })}
              onRun={runSchedule}
              onViewLogs={(id) => navigate({ view: 'logs', id })}
            />

            <Group mt="md">
              <Button onClick={() => navigate({ view: 'schedule', mode: 'create' })}>
                Создать
              </Button>
              <Button
                color="red"
                disabled={selected.size === 0}
                onClick={() => void removeSelected()}
              >
                Удалить
              </Button>
            </Group>
          </>
        )}

        {page.view === 'logs' && (
          <LogsViewer
            scheduleId={page.id}
            onBack={() => navigate({ view: 'list' })}
          />
        )}

        {page.view !== 'list' && page.view !== 'logs' && (
          <>
            {page.mode === 'edit' && !editingSchedule && !loading && (
              <Alert color="red">Автозагрузка с id={editingId} не найдена.</Alert>
            )}

            {(page.mode === 'create' || editingSchedule) && (
              <ScheduleForm
                mode={page.mode}
                initial={editingSchedule}
                subView={
                  page.view === 'plan'
                    ? 'plan'
                    : page.view === 'connect'
                    ? 'connect'
                    : null
                }
                onOpenSubView={(v) => {
                  if (page.mode === 'create') navigate({ view: v, mode: 'create' });
                  else navigate({ view: v, mode: 'edit', id: page.id });
                }}
                onCloseSubView={() => history.back()}
                onCancel={() => history.back()}
                onSaved={() => history.back()}
              />
            )}
          </>
        )}
      </div>
    </MantineProvider>
  );
}