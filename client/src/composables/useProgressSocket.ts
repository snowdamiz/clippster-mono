import { ref, onUnmounted } from 'vue';

interface ProgressUpdate {
  stage: string;
  progress: number;
  message: string | null;
  timestamp: string;
}

export function useProgressSocket(initialProjectId: string | null) {
  const isConnected = ref(false);
  const progress = ref(0);
  const stage = ref('');
  const message = ref('');
  const error = ref('');
  const projectId = ref(initialProjectId);
  let socket: any = null;
  let channel: any = null;

  const connect = () => {
    if (!projectId.value) {
      return;
    }

    if (socket) {
      disconnect();
    }

    try {
      // Import Phoenix Socket dynamically to avoid SSR issues
      import('phoenix')
        .then(({ Socket }) => {
          const API_BASE = import.meta.env.VITE_API_URL || (import.meta.env.DEV ? 'http://127.0.0.1:4000' : 'https://api.clippster.app');
          // Strip /api suffix if present, since Phoenix sockets are mounted at root level
          const baseUrl = API_BASE.replace(/\/api\/?$/, '');
          const wsUrl = baseUrl.replace('http://', 'ws://').replace('https://', 'wss://');
          const socketUrl = `${wsUrl}/socket`;

          socket = new Socket(socketUrl, {
            params: () => ({ token: localStorage.getItem('auth_token') }),
            heartbeatIntervalMs: 30000,
            reconnectAfterMs: (tries: number) => {
              return [1000, 2000, 5000, 10000][tries - 1] || 10000;
            },
          });

          socket.connect();

          channel = socket.channel(`progress:${projectId.value}`);

          channel.on('progress_update', (update: ProgressUpdate) => {
            progress.value = update.progress;
            stage.value = update.stage;
            message.value = update.message || '';
            error.value = update.stage === 'error' ? update.message || 'Unknown error' : '';
          });

          channel.onClose(() => {
            isConnected.value = false;
          });

          channel.onError((err: any) => {
            console.warn('[ProgressSocket] Channel error (will auto-reconnect):', err);
          });

          channel
            .join()
            .receive('ok', (_resp: any) => {
              isConnected.value = true;
              error.value = '';
            })
            .receive('error', (err: any) => {
              error.value = 'Failed to connect to progress updates: ' + JSON.stringify(err);
              isConnected.value = false;
            })
            .receive('timeout', () => {
              error.value = 'Connection timeout';
              isConnected.value = false;
            });

          socket.onOpen(() => {
            isConnected.value = true;
            error.value = '';
          });

          socket.onClose(() => {
            isConnected.value = false;
          });

          socket.onError((err: any) => {
            console.warn('[ProgressSocket] Socket error (will auto-reconnect):', err);
          });
        })
        .catch((_err) => {
          error.value = 'Failed to load WebSocket library';
        });
    } catch (err) {
      error.value = 'Failed to initialize connection: ' + String(err);
    }
  };

  const disconnect = () => {
    if (channel) {
      channel.leave();
      channel = null;
    }
    if (socket) {
      socket.disconnect();
      socket = null;
    }
    isConnected.value = false;
  };

  const reset = () => {
    progress.value = 0;
    stage.value = '';
    message.value = '';
    error.value = '';
  };

  // Update projectId and reconnect
  const setProjectId = (newProjectId: string | null) => {
    // Only disconnect and reconnect if the project ID actually changed
    if (projectId.value === newProjectId) {
      return;
    }

    projectId.value = newProjectId;
    disconnect();
    reset();
    if (newProjectId) {
      connect();
    }
  };

  // Cleanup on unmount
  onUnmounted(() => {
    disconnect();
  });

  return {
    isConnected,
    progress,
    stage,
    message,
    error,
    connect,
    disconnect,
    reset,
    setProjectId,
  };
}
