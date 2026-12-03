import { Anchor, Breadcrumbs, Text } from '@mantine/core';
import type { Page } from '../types';

interface Props {
  page: Page;
  onGoList: () => void;
  onGoBack: () => void;
}

export default function AppBreadcrumbs({ page, onGoList, onGoBack }: Props) {
  if (page.view === 'list') {
    return (
      <Breadcrumbs mb="md">
        <Text>Автозагрузки</Text>
      </Breadcrumbs>
    );
  }

  if (page.view === 'logs') {
    return (
      <Breadcrumbs mb="md">
        <Anchor
          onClick={(e) => {
            e.preventDefault();
            onGoList();
          }}
        >
          Автозагрузки
        </Anchor>
        <Text>Логи #{page.id}</Text>
      </Breadcrumbs>
    );
  }

  const modeLabel = page.mode === 'create' ? 'Создание' : 'Редактирование';

  if (page.view === 'schedule') {
    return (
      <Breadcrumbs mb="md">
        <Anchor
          onClick={(e) => {
            e.preventDefault();
            onGoList();
          }}
        >
          Автозагрузки
        </Anchor>
        <Text>{modeLabel}</Text>
      </Breadcrumbs>
    );
  }

  return (
    <Breadcrumbs mb="md">
      <Anchor
        onClick={(e) => {
          e.preventDefault();
          onGoList();
        }}
      >
        Автозагрузки
      </Anchor>
      <Anchor
        onClick={(e) => {
          e.preventDefault();
          onGoBack();
        }}
      >
        {modeLabel}
      </Anchor>
      <Text>{page.view === 'plan' ? 'План' : 'Подключение'}</Text>
    </Breadcrumbs>
  );
}