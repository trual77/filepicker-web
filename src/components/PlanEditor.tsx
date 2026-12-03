import { useState } from 'react';
import { Button, Group, Input, Paper, Select, Table, Text } from '@mantine/core';
import type { Plan, PlanType, Row } from '../types';
import { addMinute, defaultRows, planToRows } from '../utils/plan';

interface Props {
  initial: Plan;
  onSave: (plan: Plan) => void;
  onCancel: () => void;
}

/** Время строки в минутах от начала суток (для сортировки). */
function rowTimeMinutes(value: string): number {
  const [h, m] = value.split(':').map(Number);
  const hh = Number.isNaN(h) ? 0 : h;
  const mm = Number.isNaN(m) ? 0 : m;
  return hh * 60 + mm;
}

export default function PlanEditor({ initial, onSave, onCancel }: Props) {
  const initialType: PlanType =
    initial.type === 'period' || initial.type === 'every_hour' || initial.type === 'schedule'
      ? initial.type
      : 'schedule';

  const [type, setType] = useState<PlanType>(initialType);
  const [rows, setRows] = useState<Row[]>(() => planToRows(initial, initialType));

  function changeType(next: PlanType) {
    setType(next);
    setRows(defaultRows(next));
  }

  function updateRow(index: number, value: string) {
    setRows((prev) => prev.map((row, i) => (i === index ? { ...row, value } : row)));
  }

  function removeRow(index: number) {
    if (rows.length <= 1) return;
    setRows((prev) => prev.filter((_, i) => i !== index));
  }

  function addRow() {
    setRows((prev) => {
      const last = prev[prev.length - 1];
      let value = '';
      if (type === 'period') {
        value = last?.value || '00:01';
      } else if (type === 'every_hour') {
        const next = (parseInt(last?.value || '0', 10) || 0) + 1;
        value = String(Math.min(59, next));
      } else {
        value = addMinute(last?.value || '00:00');
      }
      return [...prev, { value }];
    });
  }

  function save() {
    // Для «Каждый день» строки сортируются по возрастанию времени
    // и сохраняются уже в отсортированном виде. При следующем открытии
    // форма получит план из plan.schedule (отсортированный).
    const rowsForSave =
      type === 'schedule'
        ? [...rows].sort((a, b) => rowTimeMinutes(a.value) - rowTimeMinutes(b.value))
        : rows;

    const schedule = rowsForSave.map((row) => {
      if (type === 'every_hour') {
        let minute = parseInt(row.value, 10);
        if (Number.isNaN(minute)) minute = 0;
        minute = Math.max(0, Math.min(59, minute));
        return `${minute} * * * *`;
      }
      let [hour, minute] = row.value.split(':').map(Number);
      if (Number.isNaN(hour)) hour = 0;
      if (Number.isNaN(minute)) minute = 0;
      hour = Math.max(0, Math.min(23, hour));
      minute = Math.max(0, Math.min(59, minute));
      return `${minute} ${hour} * * *`;
    });

    const nextPlan: Plan = { type, schedule };
    if (initial.startTime) nextPlan.startTime = initial.startTime;
    onSave(nextPlan);
  }

  const label = (index: number) => {
    if (type === 'period') return `Период ${index + 1}:`;
    if (type === 'every_hour') return `Минута ${index + 1}:`;
    return `Время запуска ${index + 1}:`;
  };

  return (
    <Paper p="md" withBorder>
      <Text fw={600} mb="md">
        План автозагрузки
      </Text>

      <Group mb="md" wrap="nowrap">
        <Text w={200}>Периодичность запуска:</Text>
        <Select
          value={type}
          onChange={(v) => v && changeType(v as PlanType)}
          data={[
            { value: 'period', label: 'Через промежуток времени' },
            { value: 'every_hour', label: 'Каждый час' },
            { value: 'schedule', label: 'Каждый день' }
          ]}
          style={{ flex: 1 }}
        />
      </Group>

      <Table withTableBorder withColumnBorders>
        <Table.Tbody>
          {rows.map((row, index) => (
            <Table.Tr key={index}>
              <Table.Td w={180}>{label(index)}</Table.Td>
              <Table.Td>
                {type === 'every_hour' ? (
                  <Input
                    type="number"
                    min={0}
                    max={59}
                    value={row.value}
                    onChange={(e) => updateRow(index, e.currentTarget.value)}
                  />
                ) : (
                  <Input
                    type="time"
                    value={row.value}
                    onChange={(e) => updateRow(index, e.currentTarget.value)}
                  />
                )}
              </Table.Td>
              <Table.Td w={60}>
                <Button
                  variant="default"
                  size="xs"
                  disabled={rows.length <= 1}
                  onClick={() => removeRow(index)}
                >
                  -
                </Button>
              </Table.Td>
            </Table.Tr>
          ))}
        </Table.Tbody>
      </Table>

      <Group mt="sm">
        <Button variant="default" onClick={addRow}>
          +
        </Button>
      </Group>

      <Group mt="lg">
        <Button onClick={save}>Сохранить</Button>
        <Button variant="default" onClick={onCancel}>
          Отмена
        </Button>
      </Group>
    </Paper>
  );
}