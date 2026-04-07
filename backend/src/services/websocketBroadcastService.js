import { WsMessageType } from "../ws/messageTypes.js";

export function createWebsocketBroadcastService({ wsServer, statusRef }) {
  function sendStatus() {
    wsServer.broadcast(WsMessageType.STATUS, { ...statusRef.current });
  }

  function sendSample(sample) {
    wsServer.broadcast(WsMessageType.SAMPLE, sample);
  }

  function sendAnalysis(analysis) {
    wsServer.broadcast(WsMessageType.ANALYSIS, analysis);
  }

  function sendError(message, extra) {
    wsServer.broadcast(WsMessageType.ERROR, { message, ...extra });
  }

  return { sendStatus, sendSample, sendAnalysis, sendError };
}

