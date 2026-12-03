import React, { useEffect, useState } from 'react';
import { Alert, Box, Button, Group, Loader, Table, Text, useComputedColorScheme } from '@mantine/core';
import { api } from '../api';
import { formatDate } from '../utils/format';

interface LogRecord {
  date_time: string;
  last_log: string;
}

interface Props {
  scheduleId: number;
  onBack: () => void;
}

export default function LogsViewer({ scheduleId, onBack }: Props) {
  const [logs, setLogs] = useState<LogRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Состояние раскрытых строк
  const [expandedRow, setExpandedRow] = useState<string | null>(null);
  const [fullLogs, setFullLogs] = useState<Record<string, string[]>>({});
  const [fullLogsLoading, setFullLogsLoading] = useState<Record<string, boolean>>({});

  // Определяем текущую цветовую схему (light / dark)
  const colorScheme = useComputedColorScheme('light', { getInitialValueInEffect: true });
  const isDark = colorScheme === 'dark';

  useEffect(() => {
    setLoading(true);
    api<LogRecord[]>(`/api/schedules/logs?id=${scheduleId}&limit=1000`)
      .then((data) => setLogs(data))
      .catch((e) => setError(e instanceof Error ? e.message : String(e)))
      .finally(() => setLoading(false));
  }, [scheduleId]);

  async function handleRowClick(log: LogRecord) {
    if (expandedRow === log.date_time) {
      setExpandedRow(null);
      return;
    }

    setExpandedRow(log.date_time);

    if (!fullLogs[log.date_time]) {
      setFullLogsLoading((prev) => ({ ...prev, [log.date_time]: true }));

      try {
        const d = new Date(log.date_time);
        const yy = String(d.getFullYear()).slice(-2);
        const mm = String(d.getMonth() + 1).padStart(2, '0');
        const dd = String(d.getDate()).padStart(2, '0');
        const dateParam = `${yy}${mm}${dd}`;

        const timeParam = Math.floor(d.getTime() / 1000);

        const lines = await api<string[]>(
          `/api/schedules/log?id=${scheduleId}&date=${dateParam}&time=${timeParam}`
        );

        setFullLogs((prev) => ({ ...prev, [log.date_time]: lines }));
      } catch (e) {
        console.error('Ошибка загрузки лога:', e);
        setFullLogs((prev) => ({
          ...prev,
          [log.date_time]: ['Ошибка загрузки полного лога']
        }));
      } finally {
        setFullLogsLoading((prev) => ({ ...prev, [log.date_time]: false }));
      }
    }
  }

  return (
    <Box>
      <Group mb="md" justify="space-between">
        <Text fw={600} fz="lg">Логи автозагрузки #{scheduleId}</Text>
        <Button variant="default" onClick={onBack}>
          Назад к списку
        </Button>
      </Group>

      {error && <Alert color="red" mb="md">{error}</Alert>}
      {loading && <Loader size="sm" />}

      {!loading && !error && (
        <div style={{ border: '1px solid var(--mantine-color-default-border)', borderRadius: 4, overflow: 'hidden' }}>
          <Table highlightOnHover verticalSpacing="sm" bg="var(--mantine-color-body)">
            <Table.Thead>
              <Table.Tr>
                <Table.Th w={40}></Table.Th>
                <Table.Th w={200}>Дата / Время</Table.Th>
                <Table.Th>Результат</Table.Th>
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {logs.length === 0 && (
                <Table.Tr>
                  <Table.Td colSpan={3} ta="center" c="dimmed">Нет завершенных загрузок</Table.Td>
                </Table.Tr>
              )}
              
              {logs.map((log) => {
                const isExpanded = expandedRow === log.date_time;
                const isLoadingLog = fullLogsLoading[log.date_time];

                return (
                  <React.Fragment key={log.date_time}>
                    {/* Строка таблицы */}
                    <Table.Tr
                      style={{ cursor: 'pointer' }}
                      onClick={() => handleRowClick(log)}
                      bg={isExpanded ? (isDark ? 'var(--mantine-color-dark-5)' : 'var(--mantine-color-blue-0)') : undefined}
                    >
                      <Table.Td ta="center" c="dimmed">
                        {isExpanded ? '▼' : '▶'}
                      </Table.Td>
                      <Table.Td>
                        <Text size="sm">{formatDate(log.date_time)}</Text>
                      </Table.Td>
                      <Table.Td>
                        <Text size="sm" c={log.last_log.toLowerCase().includes('error') ? 'red' : undefined}>
                          {log.last_log}
                        </Text>
                      </Table.Td>
                    </Table.Tr>

                    {/* Раскрывающаяся область с полным логом */}
                    {isExpanded && (
                      <Table.Tr>
                        <Table.Td colSpan={3} p={0} bg={isDark ? 'var(--mantine-color-dark-6)' : 'var(--mantine-color-gray-0)'}>
                          <Box p="md">
                            {isLoadingLog ? (
                              <Loader size="xs" />
                            ) : (
                              <pre style={{
                                margin: 0,
                                padding: '12px',
                                // Адаптивные цвета под тему
                                background: isDark ? '#1a1b1e' : '#f8f9fa',
                                color: isDark ? '#c1c2c5' : '#333',
                                border: `1px solid ${isDark ? '#373A40' : '#dee2e6'}`,
                                borderRadius: '4px',
                                overflowX: 'auto',
                                fontSize: '12px',
                                lineHeight: 1.5,
                                fontFamily: 'monospace',
                              }}>
                                {fullLogs[log.date_time]?.join('\n') || 'Пустой лог'}
                              </pre>
                            )}
                          </Box>
                        </Table.Td>
                      </Table.Tr>
                    )}
                  </React.Fragment>
                );
              })}
            </Table.Tbody>
          </Table>
        </div>
      )}
    </Box>
  );
}