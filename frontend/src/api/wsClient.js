export function createWsClient({ url, onMessage, onOpen, onClose, onError }) {
  let ws = null;
  let shouldRun = true;
  let reconnectTimer = null;
  let reconnectAttempt = 0;

  function connect() {
    if (!shouldRun) return;
    clearTimeout(reconnectTimer);

    ws = new WebSocket(url);

    ws.addEventListener("open", () => {
      reconnectAttempt = 0;
      onOpen?.();
    });

    ws.addEventListener("close", () => {
      onClose?.();
      if (!shouldRun) return;
      scheduleReconnect();
    });

    ws.addEventListener("error", (evt) => {
      onError?.(evt);
      // close will trigger reconnect
    });

    ws.addEventListener("message", (evt) => {
      try {
        const msg = JSON.parse(String(evt.data));
        onMessage?.(msg);
      } catch {
        // ignore invalid JSON
      }
    });
  }

  function scheduleReconnect() {
    reconnectAttempt += 1;
    const backoffMs = Math.min(5000, 250 * 2 ** Math.min(5, reconnectAttempt));
    reconnectTimer = setTimeout(connect, backoffMs);
  }

  function stop() {
    shouldRun = false;
    clearTimeout(reconnectTimer);
    try {
      ws?.close();
    } catch {
      // ignore
    }
  }

  function sendJson(obj) {
    if (!ws || ws.readyState !== WebSocket.OPEN) return false;
    ws.send(JSON.stringify(obj));
    return true;
  }

  connect();

  return { stop, sendJson };
}

