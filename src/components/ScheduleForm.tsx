import { useRef, useState } from 'react';
import {
  ActionIcon,
  Alert,
  Button,
  Checkbox,
  Group,
  Input,
  Paper,
  Text
} from '@mantine/core';
import type { Connect, Plan, Schedule } from '../types';
import { api } from '../api';
import { buildHeaders, checkAuthUrl, getConfig } from '../config';
import { formatDate, formatPlanText } from '../utils/format';
import { sanitizeFileName, sanitizePath } from '../utils/sanitize';
import { dirname, isConnectFilled } from '../utils/plan';
import PlanEditor from './PlanEditor';
import ConnectEditor from './ConnectEditor';

interface Props {
  mode: 'create' | 'edit';
  initial?: Schedule;
  subView: 'plan' | 'connect' | null;
  onOpenSubView: (v: 'plan' | 'connect') => void;
  onCloseSubView: () => void;
  onCancel: () => void;
  onSaved: () => void;
}

export default function ScheduleForm({
  mode,
  initial,
  subView,
  onOpenSubView,
  onCloseSubView,
  onCancel,
  onSaved
}: Props) {
  const isEdit = mode === 'edit' && Boolean(initial);

  const [path, setPath] = useState(initial?.path ?? '');
  const [file, setFile] = useState(initial?.file ?? '');
  const [profileId, setProfileId] = useState(initial ? String(initial.profile_id) : '');
  const [autoload, setAutoload] = useState(initial?.autoload ?? false);
  const [autoremove, setAutoremove] = useState(initial?.autoremove ?? false);
  const [plan, setPlan] = useState<Plan>(
    initial?.plan ?? { type: 'schedule', schedule: ['0 0 * * *'] }
  );
  const [connect, setConnect] = useState<Connect>({
    backAPI:
      initial?.connect?.backAPI ??
      (mode === 'create' ? getConfig().backAPI : ''),
    user: initial?.connect?.user ?? '',
    password: ''
  });
  const [connectTouched, setConnectTouched] = useState(false);

  const [formError, setFormError] = useState('');
  const [folderWarning, setFolderWarning] = useState('');
  const [errors, setErrors] = useState<Record<string, boolean>>({});

  const folderCheckTimer = useRef<number | undefined>(undefined);

  function queueFolderCheck(value: string) {
    window.clearTimeout(folderCheckTimer.current);
    setFolderWarning('');
    if (!value || !connect.backAPI) return;

    folderCheckTimer.current = window.setTimeout(() => {
      void (async () => {
        try {
          const res = await fetch('/api/folder/check', {
            method: 'POST',
            headers: buildHeaders(),
            body: JSON.stringify({
              request: checkAuthUrl(connect.backAPI),
              path: value
            })
          });
          if (!res.ok) return;
          const data = (await res.json()) as { exists?: boolean };
          if (data && data.exists === false) {
            setFolderWarning(`Папка «${value}» не найдена`);
          }
        } catch {
          /* эндпоинт может отсутствовать — молча игнорируем */
        }
      })();
    }, 500);
  }

  async function chooseFolder() {
    setFormError('');
    if (!connect.backAPI.trim()) {
      setFormError('Сначала заполните подключение: ссылку API Биплана.');
      return;
    }
    try {
      const result = await api<{
        success: boolean;
        canceled?: boolean;
        path?: string;
        error?: string;
      }>('/api/folder/select', {
        method: 'POST',
        body: JSON.stringify({ request: checkAuthUrl(connect.backAPI) })
      });
      if (result.canceled) return;
      if (result.success && result.path) {
        setPath(result.path);
        setErrors((p) => ({ ...p, path: false }));

        if (!file.trim()) {
          setFile('*.zip');
          setErrors((p) => ({ ...p, file: false }));
        }
      } else {
        throw new Error(result.error || 'Не удалось выбрать папку');
      }
    } catch (e) {
      setFormError(e instanceof Error ? e.message : String(e));
    }
  }

  async function chooseFile() {
    setFormError('');
    if (!connect.backAPI.trim()) {
      setFormError('Сначала заполните подключение: ссылку API Биплана.');
      return;
    }
    try {
      const result = await api<{
        success: boolean;
        canceled?: boolean;
        path?: string;
        filename?: string;
        error?: string;
      }>('/api/file/select', {
        method: 'POST',
        body: JSON.stringify({ request: checkAuthUrl(connect.backAPI) })
      });
      if (result.canceled) return;
      if (result.success && result.path && result.filename) {
        setFile(result.filename);
        setPath(dirname(result.path));
        setErrors((p) => ({ ...p, file: false }));
      } else {
        throw new Error(result.error || 'Не удалось выбрать файл');
      }
    } catch (e) {
      setFormError(e instanceof Error ? e.message : String(e));
    }
  }

  async function save() {
    const nextErrors: Record<string, boolean> = {};
    const pid = Number(profileId);
    const missing: string[] = [];

    if (!profileId.trim() || Number.isNaN(pid)) {
      nextErrors.profile_id = true;
      missing.push('«№ загрузчика»');
    }
    if (!isConnectFilled(connect)) {
      nextErrors.connect = true;
      missing.push('«Подключение»');
    }

    setErrors(nextErrors);

    if (missing.length > 0) {
      setFormError(`Заполните обязательные поля: ${missing.join(' и ')}.`);
      return;
    }

    setFormError('');

    try {
      if (!isEdit) {
        await api<Schedule>('/api/schedules', {
          method: 'POST',
          body: JSON.stringify({
            request: checkAuthUrl(connect.backAPI),
            schedule: {
              connect: JSON.stringify(connect),
              path,
              file,
              profile_id: pid,
              autoload,
              autoremove,
              plan
            }
          })
        });
      } else {
        const patch: Record<string, unknown> = { id: initial!.id };
        if (path !== initial!.path) patch.path = path;
        if (file !== initial!.file) patch.file = file;
        if (pid !== initial!.profile_id) patch.profile_id = pid;
        if (autoload !== initial!.autoload) patch.autoload = autoload;
        if (autoremove !== initial!.autoremove) patch.autoremove = autoremove;
        if (JSON.stringify(plan) !== JSON.stringify(initial!.plan)) patch.plan = plan;
        if (connectTouched) patch.connect = JSON.stringify(connect);

        if (Object.keys(patch).length > 1) {
          await api<Schedule>('/api/schedules/patch', {
            method: 'POST',
            body: JSON.stringify({
              request: checkAuthUrl(initial!.connect.backAPI),
              schedule: patch
            })
          });
        }
      }
      onSaved();
    } catch (e) {
      setFormError(e instanceof Error ? e.message : String(e));
    }
  }

  /* ---------- sub-views ---------- */
  if (subView === 'plan') {
    return (
      <PlanEditor
        initial={plan}
        onSave={(p) => {
          setPlan(p);
          onCloseSubView();
        }}
        onCancel={onCloseSubView}
      />
    );
  }

  if (subView === 'connect') {
    return (
      <ConnectEditor
        initial={connect}
        onSave={(c, changed) => {
          setConnect(c);
          setConnectTouched(changed);
          onCloseSubView();
        }}
        onCancel={onCloseSubView}
      />
    );
  }

  const planButtonText =
    plan.schedule?.length > 0
      ? formatPlanText(plan, plan.schedule.length)
      : 'Настроить расписание';

  const errStyle = (key: string) =>
    errors[key] ? { borderColor: 'var(--mantine-color-red-6)' } : undefined;

  return (
    <Paper p="md" withBorder>
      <Text fw={600} mb="md">
        {isEdit ? 'Редактирование автозагрузки' : 'Создание автозагрузки'}
      </Text>

      {formError && (
        <Alert color="red" mb="md">
          {formError}
        </Alert>
      )}

      {isEdit && initial && (
        <>
          <Group mb="xs" wrap="nowrap">
            <Text w={220}>id автозагрузки</Text>
            <Text>{initial.id}</Text>
          </Group>
          <Group mb="xs" wrap="nowrap">
            <Text w={220}>Время создания</Text>
            <Text>{formatDate(initial.created)}</Text>
          </Group>
          <Group mb="xs" wrap="nowrap">
            <Text w={220}>Время последней загрузки</Text>
            <Text>{formatDate(initial.last_load)}</Text>
          </Group>
        </>
      )}

      <Group mb="sm" wrap="nowrap" align="flex-start">
        <Text w={220} pt={6}>
          Папка-источник загрузки
        </Text>
        <div style={{ flex: 1 }}>
          <Group gap="xs" wrap="nowrap">
            <Input
              value={path}
              onChange={(e) => {
                const v = sanitizePath(e.currentTarget.value);
                setPath(v);
                queueFolderCheck(v);
              }}
              style={{ flex: 1, ...errStyle('path') }}
            />
            <ActionIcon variant="default" onClick={chooseFolder} title="Выбрать папку">
              📁
            </ActionIcon>
          </Group>
          {folderWarning && (
            <Text size="xs" c="yellow.7" mt={4}>
              {folderWarning}
            </Text>
          )}
        </div>
      </Group>

      <Group mb="sm" wrap="nowrap" align="center">
        <Text w={220}>Загружаемый файл</Text>
        <Group gap="xs" wrap="nowrap" style={{ flex: 1 }}>
          <Input
            value={file}
            onChange={(e) => setFile(sanitizeFileName(e.currentTarget.value))}
            style={{ flex: 1, ...errStyle('file') }}
          />
          <ActionIcon variant="default" onClick={chooseFile} title="Выбрать файл">
            …
          </ActionIcon>
        </Group>
      </Group>

      <Group mb="sm" wrap="nowrap" align="center">
        <Text w={220}>Удаление файлов после загрузки</Text>
        <Checkbox
          checked={autoremove}
          onChange={(e) => setAutoremove(e.currentTarget.checked)}
        />
      </Group>

      <Group mb="sm" wrap="nowrap" align="center">
        <Text w={220}>Включена автозагрузка</Text>
        <Checkbox
          checked={autoload}
          onChange={(e) => setAutoload(e.currentTarget.checked)}
        />
      </Group>

      <Group mb="sm" wrap="nowrap" align="center">
        <Text w={220}>План автозагрузки</Text>
        <Button variant="default" onClick={() => onOpenSubView('plan')}>
          {planButtonText}
        </Button>
      </Group>

      <Group mb="sm" wrap="nowrap" align="center">
        <Text w={220}>Подключение</Text>
        <Button
          variant="default"
          onClick={() => onOpenSubView('connect')}
          style={errStyle('connect')}
        >
          {connect.backAPI || 'Настроить подключение'}
        </Button>
      </Group>

      {/* ПЕРЕМЕЩЕНО СЮДА (в самый низ) */}
      <Group mb="sm" wrap="nowrap" align="center">
        <Text w={220}>№ загрузчика</Text>
        <Input
          value={profileId}
          onChange={(e) => setProfileId(e.currentTarget.value)}
          style={{ flex: 1, ...errStyle('profile_id') }}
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