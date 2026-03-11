import * as Sentry from "@sentry/node";
import OBSWebSocket from "obs-websocket-js";
import { io } from "socket.io-client";

type AgentCommand = {
  commandId: string;
  commandType: string;
  payload: Record<string, unknown>;
};

const WS_URL = process.env.BACKEND_WS_URL ?? "http://localhost:4000/realtime";
const STREAMER_ID = process.env.STREAMER_ID ?? "";
const AGENT_TOKEN = process.env.AGENT_TOKEN ?? "";
const OBS_URL = process.env.OBS_WS_URL ?? "ws://127.0.0.1:4455";
const OBS_PASSWORD = process.env.OBS_WS_PASSWORD ?? "";
const API_URL = process.env.API_URL ?? "http://localhost:4000";

if (process.env.SENTRY_DSN) {
  Sentry.init({
    dsn: process.env.SENTRY_DSN,
    environment: process.env.NODE_ENV ?? "development",
    tracesSampleRate: Number(process.env.SENTRY_TRACES_SAMPLE_RATE ?? "0.1")
  });
}

async function heartbeat(status: "ONLINE" | "OFFLINE" | "BUSY") {
  if (!STREAMER_ID) {
    return;
  }

  await fetch(`${API_URL}/streamers/${STREAMER_ID}/heartbeat`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-agent-token": AGENT_TOKEN,
      "x-streamer-id": STREAMER_ID
    },
    body: JSON.stringify({ status })
  }).catch(() => {
    return;
  });
}

async function bootstrap() {
  if (!STREAMER_ID || !AGENT_TOKEN) {
    throw new Error("Missing STREAMER_ID or AGENT_TOKEN env vars");
  }

  const obs = new OBSWebSocket();
  await obs.connect(OBS_URL, OBS_PASSWORD);
  await heartbeat("ONLINE");

  const socket = io(WS_URL, {
    transports: ["websocket"],
    auth: {
      streamerId: STREAMER_ID,
      agentToken: AGENT_TOKEN
    }
  });

  socket.on("connect", () => {
    socket.emit("agent:register");
  });

  socket.on("session:stopped", async () => {
    await heartbeat("BUSY");
  });

  socket.on("agent:command", async (command: AgentCommand) => {
    try {
      if (command.commandType === "scene.change" && command.payload.scene) {
        await obs.call("SetCurrentProgramScene", { sceneName: String(command.payload.scene) });
      }

      if (command.commandType === "audio.mute" && command.payload.source) {
        await obs.call("SetInputMute", { inputName: String(command.payload.source), inputMuted: true });
      }

      if (command.commandType === "audio.unmute" && command.payload.source) {
        await obs.call("SetInputMute", { inputName: String(command.payload.source), inputMuted: false });
      }

      if (command.commandType === "overlay.toggle" && command.payload.source) {
        await obs.call("SetSceneItemEnabled", {
          sceneName: String(command.payload.scene ?? "Program"),
          sceneItemId: Number(command.payload.sceneItemId ?? 0),
          sceneItemEnabled: Boolean(command.payload.enabled)
        });
      }

      socket.emit("agent:ack", {
        commandId: command.commandId,
        ok: true,
        message: "Applied in OBS",
        commandType: command.commandType
      });
    } catch (error) {
      socket.emit("agent:ack", {
        commandId: command.commandId,
        ok: false,
        message: error instanceof Error ? error.message : "Unknown error",
        commandType: command.commandType
      });
    }
  });

  process.on("SIGINT", async () => {
    await heartbeat("OFFLINE");
    socket.disconnect();
    await obs.disconnect();
    process.exit(0);
  });
}

void bootstrap().catch((error) => {
  Sentry.captureException(error);
  throw error;
});
