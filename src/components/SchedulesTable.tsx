import { Table, Text, Progress, ActionIcon, Box, Tooltip, Group } from '@mantine/core';
import type { Schedule, SortDir, SortKey, QueueTask } from '../types';
import { formatDate, formatPlanShort } from '../utils/format';

// Иконка Play
const PlayIcon = ({ size = 18 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor">
    <polygon points="5 3 19 12 5 21 5 3"></polygon>
  </svg>
);

// Иконка корзины
const TrashIcon = ({ size = 18 }: { size?: number }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <polyline points="3 6 5 6 21 6"></polyline>
    <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
    <line x1="10" y1="11" x2="10" y2="17"></line>
    <line x1="14" y1="11" x2="14" y2="17"></line>
  </svg>
);

// Иконка документа (логов)
const FileTextIcon = ({ size = 18 }: { size?: number }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path>
    <polyline points="14 2 14 8 20 8"></polyline>
    <line x1="16" y1="13" x2="8" y2="13"></line>
    <line x1="16" y1="17" x2="8" y2="17"></line>
    <polyline points="10 9 9 9 8 9"></polyline>
  </svg>
);

function compareSchedules(a: Schedule, b: Schedule, key: SortKey): number {
  switch (key) {
    case 'created':
    case 'last_load':
      return new Date(a[key]).getTime() - new Date(b[key]).getTime();
    case 'file':
      return (a.file || '').localeCompare(b.file || '');
    case 'profile_id':
      return a.profile_id - b.profile_id;
    case 'autoload':
      return Number(a.autoload) - Number(b.autoload);
    case 'plan': {
      const fullA = formatPlanShort(a.plan, Number.MAX_SAFE_INTEGER);
      const fullB = formatPlanShort(b.plan, Number.MAX_SAFE_INTEGER);
      return fullA.localeCompare(fullB);
    }
  }
}

function SortTh({
  label,
  column,
  currentKey,
  currentDir,
  onClick,
  w
}: {
  label: string;
  column: SortKey;
  currentKey: SortKey | null;
  currentDir: SortDir;
  onClick: (k: SortKey) => void;
  w?: number | string;
}) {
  const active = currentKey === column;
  const indicator = active ? (currentDir === 'asc' ? ' ▲' : ' ▼') : '';
  return (
    <Table.Th
      w={w}
      style={{ cursor: 'pointer', userSelect: 'none', whiteSpace: 'nowrap' }}
      onClick={() => onClick(column)}
      title="Сортировать"
    >
      {label}
      {indicator}
    </Table.Th>
  );
}

interface Props {
  schedules: Schedule[];
  selected: Set<number>;
  sortKey: SortKey | null;
  sortDir: SortDir;
  loading: boolean;
  queues: Record<string, QueueTask[]>;
  scheduleErrors: Record<number, string>;
  exchangeLogs: Record<number, { line: string; progress: number }>;
  onSort: (key: SortKey) => void;
  onToggle: (id: number) => void;
  onRowClick: (id: number) => void;
  onRun: (id: number) => void;
  onViewLogs: (id: number) => void;
}

export default function SchedulesTable({
  schedules,
  selected,
  sortKey,
  sortDir,
  loading,
  queues,
  scheduleErrors,
  exchangeLogs,
  onSort,
  onToggle,
  onRowClick,
  onRun,
  onViewLogs
}: Props) {
  const sorted = sortKey
    ? [...schedules].sort((a, b) => {
        const c = compareSchedules(a, b, sortKey);
        return sortDir === 'asc' ? c : -c;
      })
    : schedules;

  const findTask = (id: number) => {
    for (const api in queues) {
      const tasks = queues[api];
      const idx = tasks.findIndex((t) => String(t.id) === String(id));
      if (idx !== -1) {
        return { task: tasks[idx], queueIndex: idx };
      }
    }
    return null;
  };

  return (
    <div
      style={{
        maxHeight: '65vh',
        overflow: 'auto',
        border: '1px solid var(--mantine-color-gray-3)',
        borderRadius: 4
      }}
    >
      <Table stickyHeader highlightOnHover style={{ minWidth: 1150, tableLayout: 'fixed' }}>
        <Table.Thead>
          <Table.Tr>
            <Table.Th w={40}></Table.Th>
            <SortTh
              label="Файл и Статус"
              column="file"
              currentKey={sortKey}
              currentDir={sortDir}
              onClick={onSort}
              w={340}
            />
            <SortTh
              label="Расписание"
              column="plan"
              currentKey={sortKey}
              currentDir={sortDir}
              onClick={onSort}
              w={180}
            />
            <SortTh
              label="Загрузчик"
              column="profile_id"
              currentKey={sortKey}
              currentDir={sortDir}
              onClick={onSort}
              w={200}
            />
            <SortTh
              label="Последняя загрузка"
              column="last_load"
              currentKey={sortKey}
              currentDir={sortDir}
              onClick={onSort}
              w={180}
            />
            <Table.Th w={110} ta="center">
              Действия
            </Table.Th>
          </Table.Tr>
        </Table.Thead>
        <Table.Tbody>
          {sorted.map((s) => {
            const found = findTask(s.id);
            const displayTask = found ? found.task : null;
            const errorMsg = scheduleErrors[s.id];
            const exchangeLog = exchangeLogs[s.id];

            const isSelected = selected.has(s.id);
            const isBusy = Boolean(displayTask);

            return (
              <Table.Tr
                key={s.id}
                style={{ cursor: 'pointer' }}
                onClick={() => onRowClick(s.id)}
              >
                <Table.Td ta="center" valign="middle">
                  {s.autoload && (
                    <Box
                      style={{
                        width: 10,
                        height: 10,
                        borderRadius: '50%',
                        background: 'var(--mantine-color-green-6)'
                      }}
                      mx="auto"
                    />
                  )}
                </Table.Td>

                <Table.Td>
                  <Group gap="xs" wrap="nowrap" align="flex-start" style={{ width: '100%', minWidth: 0 }}>
                    <Tooltip label="Запустить сейчас">
                      <ActionIcon
                        variant="subtle"
                        color="blue"
                        size="sm"
                        disabled={isBusy}
                        onClick={(e) => {
                          e.stopPropagation();
                          onRun(s.id);
                        }}
                        style={{ opacity: isBusy ? 0.2 : 0.7, flexShrink: 0 }}
                        mt={2}
                      >
                        <PlayIcon size={16} />
                      </ActionIcon>
                    </Tooltip>

                    <Box style={{ flex: 1, minWidth: 0, overflow: 'hidden' }}>
                      <Text size="sm" fw={(displayTask || errorMsg) ? 600 : 400} truncate>
                        {s.file || '—'}
                      </Text>

                      {/* Активная задача из SSE */}
                      {displayTask && (() => {
                        const task = displayTask;
                        const status = task.exchange_status;
                        const hasError = Boolean(task.error);

                        let progressVal = 0;
                        if (status === 'authenticate' || status === 'waiting') {
                          progressVal = 10;
                        } else if (status === 'upload') {
                          const percent = task.file_count
                            ? (task.file_current || 0) / task.file_count
                            : 0;
                          progressVal = 10 + 20 * percent;
                        } else if (status === 'waiting_start') {
                          progressVal = 40;
                        } else if (status === 'true') {
                          progressVal = exchangeLog ? exchangeLog.progress : 40;
                        } else if (status === 'false') {
                          progressVal = 100;
                        }

                        let statusText = '';
                        if (status === 'authenticate') {
                          statusText = task.error || 'Ошибка авторизации';
                        } else if (status === 'waiting') {
                          const idx = found ? ` (${found.queueIndex + 1})` : '';
                          statusText = `ожидание своей очереди${idx}`;
                        } else if (status === 'upload') {
                          statusText = `файл: ${task.file_sending || '...'}`;
                        } else if (status === 'waiting_start') {
                          statusText = 'ожидание обмена';
                        } else if (status === 'true') {
                          statusText = exchangeLog ? exchangeLog.line : 'идет обмен';
                        } else if (status === 'false') {
                          statusText = 'готово';
                        }

                        return (
                          <Box mt={4} style={{ width: '100%', minWidth: 0 }}>
                            <Progress
                              value={progressVal}
                              color={hasError ? 'red' : 'green'}
                              size="sm"
                              radius="xl"
                            />
                            <Text
                              size="xs"
                              c={hasError ? 'red' : 'dimmed'}
                              mt={2}
                              truncate
                              title={statusText}
                            >
                              {statusText}
                            </Text>
                          </Box>
                        );
                      })()}

                      {/* Ошибка после завершения (GET /error) */}
                      {!displayTask && errorMsg && (
                        <Box mt={4} style={{ width: '100%', minWidth: 0 }}>
                          <Progress value={100} color="red" size="sm" radius="xl" />
                          <Text
                            size="xs"
                            c="red"
                            mt={2}
                            truncate
                            title={`Ошибка: ${errorMsg}`}
                          >
                            Ошибка: {errorMsg}
                          </Text>
                        </Box>
                      )}
                    </Box>
                  </Group>
                </Table.Td>

                <Table.Td>
                  <Text size="sm" truncate>
                    {formatPlanShort(s.plan)}
                  </Text>
                </Table.Td>

                <Table.Td>
                  <Text
                    size="xs"
                    c="dimmed"
                    truncate
                    title={s.connect?.backAPI}
                  >
                    {s.connect?.backAPI || '—'}
                  </Text>
                  <Text size="xs" c="dimmed">
                    ID: {s.profile_id}
                  </Text>
                </Table.Td>

                <Table.Td>
                  <Text size="sm">{formatDate(s.last_load)}</Text>
                </Table.Td>

                <Table.Td ta="center" onClick={(e) => e.stopPropagation()}>
                  <Group gap="xs" justify="center" wrap="nowrap">
                    <Tooltip label="Посмотреть логи">
                      <ActionIcon
                        variant="subtle"
                        color="blue"
                        onClick={() => onViewLogs(s.id)}
                        style={{ opacity: 0.7 }}
                      >
                        <FileTextIcon size={18} />
                      </ActionIcon>
                    </Tooltip>

                    <Tooltip label={isSelected ? 'Отменить выбор' : 'Выбрать для удаления'}>
                      <ActionIcon
                        variant="subtle"
                        color={isSelected ? 'red' : 'gray'}
                        onClick={() => onToggle(s.id)}
                        style={{
                          opacity: isSelected ? 1 : 0.5,
                          transition: 'opacity 0.2s'
                        }}
                      >
                        <TrashIcon size={18} />
                      </ActionIcon>
                    </Tooltip>
                  </Group>
                </Table.Td>
              </Table.Tr>
            );
          })}
          {sorted.length === 0 && !loading && (
            <Table.Tr>
              <Table.Td colSpan={6}>
                <Text ta="center" c="dimmed">
                  Нет данных
                </Text>
              </Table.Td>
            </Table.Tr>
          )}
        </Table.Tbody>
      </Table>
    </div>
  );
}