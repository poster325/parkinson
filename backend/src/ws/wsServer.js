import { WebSocketServer } from "ws";
import { WsMessageType } from "./messageTypes.js";
import { createLogger } from "../utils/logger.js";

const log = createLogger("ws");

export function createWsServer({ httpServer, getStatus, getConfig }) {
  const wss = new WebSocketServer({ server: httpServer });
  const clients = new Set();

  function send(ws, type, payload) {
    if (ws.readyState !== ws.OPEN) return;
    ws.send(JSON.stringify({ type, payload }));
  }

  function broadcast(type, payload) {
    const msg = JSON.stringify({ type, payload });
    for (const ws of clients) {
      if (ws.readyState === ws.OPEN) ws.send(msg);
    }
  }

  wss.on("connection", (ws, req) => {
    clients.add(ws);
    log.info("client connected", { remote: req.socket?.remoteAddress });

    send(ws, WsMessageType.HELLO, { ok: true, schemaVersion: 1 });
    send(ws, WsMessageType.CONFIG, getConfig());
    send(ws, WsMessageType.STATUS, getStatus());

    ws.on("close", () => {
      clients.delete(ws);
      log.info("client disconnected");
    });

    ws.on("error", (err) => {
      clients.delete(ws);
      log.warn("client error", { error: String(err?.message || err) });
    });

    ws.on("message", (data) => {
      // Reserved for future UI controls (start/stop, axis selection, etc.)
      // For prototype: ignore unknown messages to keep API stable.
      try {
        JSON.parse(String(data));
      } catch {
        // ignore
      }
    });
  });

  return {
    broadcast,
    clientCount() {
      return clients.size;
    }
  };
}

