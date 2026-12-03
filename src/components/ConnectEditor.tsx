import { useState } from 'react';
import { Button, Group, Input, Paper, Text } from '@mantine/core';
import type { Connect } from '../types';

interface Props {
  initial: Connect;
  onSave: (connect: Connect, changed: boolean) => void;
  onCancel: () => void;
}

export default function ConnectEditor({ initial, onSave, onCancel }: Props) {
  const [draft, setDraft] = useState<Connect>({
    backAPI: initial.backAPI ?? '',
    user: initial.user ?? '',
    password: initial.password ?? ''
  });

  function setField(key: keyof Connect, value: string) {
    setDraft((prev) => ({ ...prev, [key]: value }));
  }

  function save() {
    const before: Connect = {
      backAPI: initial.backAPI ?? '',
      user: initial.user ?? '',
      password: initial.password ?? ''
    };
    const after: Connect = {
      backAPI: draft.backAPI,
      user: draft.user,
      password: draft.password ?? ''
    };
    onSave(after, JSON.stringify(after) !== JSON.stringify(before));
  }

  return (
    <Paper p="md" withBorder>
      <Text fw={600} mb="md">
        Подключение
      </Text>

      <Group mb="sm" wrap="nowrap" align="center">
        <Text w={220}>Ссылка API Биплана</Text>
        <Input
          value={draft.backAPI}
          onChange={(e) => setField('backAPI', e.currentTarget.value)}
          style={{ flex: 1 }}
        />
      </Group>

      <Group mb="sm" wrap="nowrap" align="center">
        <Text w={220}>Имя пользователя Биплана</Text>
        <Input
          value={draft.user}
          onChange={(e) => setField('user', e.currentTarget.value)}
          style={{ flex: 1 }}
        />
      </Group>

      <Group mb="sm" wrap="nowrap" align="center">
        <Text w={220}>Пароль пользователя</Text>
        <Input
          type="password"
          value={draft.password ?? ''}
          onChange={(e) => setField('password', e.currentTarget.value)}
          style={{ flex: 1 }}
        />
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