import type { Server } from "node:http";
import { WebSocketServer, type WebSocket } from "ws";
import { subscribe, history } from "../harness/bus";
import type { ClientMessage } from "@shared/events";

// The browser transport: events out to every tab, task submissions in from any tab.
export function startWebSocketTransport(server: Server, startRun: (input: string) => void): void {
  const wss = new WebSocketServer({ server, path: "/ws" });

  subscribe((event) => {
    const data = JSON.stringify(event);
    for (const client of wss.clients) {
      if (client.readyState === client.OPEN) client.send(data);
    }
  });

  wss.on("connection", async (socket: WebSocket) => {
    socket.on("message", (raw) => {
      let message: ClientMessage;
      try {
        message = JSON.parse(raw.toString());
      } catch {
        return;
      }
      if (message.type === "submit_task") startRun(message.input);
    });

    for (const event of await history()) socket.send(JSON.stringify(event));
  });
}