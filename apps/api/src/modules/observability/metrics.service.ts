import { Injectable } from "@nestjs/common";
import { collectDefaultMetrics, Counter, Gauge, Registry } from "prom-client";

@Injectable()
export class MetricsService {
  private readonly registry = new Registry();

  private readonly wsConnections = new Gauge({
    name: "stream_remote_ws_connections",
    help: "Active websocket connections",
    registers: [this.registry]
  });

  private readonly commandCounter = new Counter({
    name: "stream_remote_commands_total",
    help: "Commands by status",
    labelNames: ["status", "commandType"],
    registers: [this.registry]
  });

  constructor() {
    collectDefaultMetrics({ register: this.registry });
  }

  onConnect() {
    this.wsConnections.inc();
  }

  onDisconnect() {
    this.wsConnections.dec();
  }

  countCommand(status: string, commandType: string) {
    this.commandCounter.inc({ status, commandType });
  }

  metrics() {
    return this.registry.metrics();
  }
}
