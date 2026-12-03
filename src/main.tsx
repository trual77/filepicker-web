import React from 'react';
import ReactDOM from 'react-dom/client';
import '@mantine/core/styles.css';
import App from './App';
import { loadConfig } from './config';
import { connectSse } from './sse';
import './styles.css';

loadConfig()
  .then(() => {
    // SSE стартует сразу после загрузки конфигурации и до монтирования React —
    // «при старте настроек», как в референсном примере.
    connectSse();

    ReactDOM.createRoot(document.getElementById('root')!).render(
      <React.StrictMode>
        <App />
      </React.StrictMode>
    );
  })
  .catch((err: unknown) => {
    const message = err instanceof Error ? err.message : String(err);
    const root = document.getElementById('root');
    if (root) {
      root.innerHTML = `
        <div style="padding:24px;font-family:system-ui,sans-serif;color:#b00020">
          <h1>Ошибка инициализации</h1>
          <p>${message}</p>
        </div>`;
    }
  });