import { Controller, Get, Header } from "@nestjs/common";
import { MetricsService } from "./metrics.service";

@Controller()
export class ObservabilityController {
  constructor(private readonly metricsService: MetricsService) {}

  @Get("health")
  health() {
    return { ok: true, timestamp: new Date().toISOString() };
  }

  @Get("metrics")
  @Header("Content-Type", "text/plain; version=0.0.4; charset=utf-8")
  async metrics() {
    return this.metricsService.metrics();
  }
}
