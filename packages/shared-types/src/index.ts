export type PermissionAction =
  | "scene.change"
  | "audio.mute"
  | "audio.unmute"
  | "overlay.toggle"
  | "recording.toggle"
  | "read.only";

export interface CommandEnvelope<TPayload = Record<string, unknown>> {
  sessionId: string;
  streamerId: string;
  operatorUserId: string;
  commandType: PermissionAction | string;
  payload: TPayload;
  createdAt: string;
}

export interface AgentAck {
  commandId: string;
  ok: boolean;
  message?: string;
}
