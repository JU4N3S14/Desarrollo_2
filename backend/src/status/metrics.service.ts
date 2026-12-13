import { Injectable } from '@nestjs/common';

interface RequestCounter {
  method: string;
  route: string;
  status: number;
  count: number;
}

interface DurationTotal {
  method: string;
  route: string;
  seconds: number;
  count: number;
}

/**
 * Guarda en memoria las métricas de las peticiones HTTP y las entrega en el
 * formato de texto de Prometheus. Se reinician cuando la app se reinicia.
 */
@Injectable()
export class MetricsService {
  private readonly requests = new Map<string, RequestCounter>();
  private readonly durations = new Map<string, DurationTotal>();

  record(method: string, route: string, status: number, seconds: number): void {
    const requestKey = `${method} ${route} ${status}`;
    const counter = this.requests.get(requestKey) ?? {
      method,
      route,
      status,
      count: 0,
    };
    counter.count += 1;
    this.requests.set(requestKey, counter);

    const durationKey = `${method} ${route}`;
    const duration = this.durations.get(durationKey) ?? {
      method,
      route,
      seconds: 0,
      count: 0,
    };
    duration.seconds += seconds;
    duration.count += 1;
    this.durations.set(durationKey, duration);
  }

  render(memory = process.memoryUsage(), uptime = process.uptime()): string {
    const lines = [
      '# HELP process_uptime_seconds Segundos desde que arrancó la app.',
      '# TYPE process_uptime_seconds gauge',
      `process_uptime_seconds ${uptime.toFixed(0)}`,
      '# HELP process_resident_memory_bytes Memoria que usa el proceso.',
      '# TYPE process_resident_memory_bytes gauge',
      `process_resident_memory_bytes ${memory.rss}`,
      '# HELP nodejs_heap_used_bytes Memoria del heap de Node.js en uso.',
      '# TYPE nodejs_heap_used_bytes gauge',
      `nodejs_heap_used_bytes ${memory.heapUsed}`,
      '# HELP http_requests_total Peticiones HTTP atendidas por método, ruta y código.',
      '# TYPE http_requests_total counter',
      ...[...this.requests.values()].map(
        (r) =>
          `http_requests_total{method="${r.method}",route="${escape(r.route)}",status="${r.status}"} ${r.count}`,
      ),
      '# HELP http_request_duration_seconds Tiempo de respuesta por método y ruta.',
      '# TYPE http_request_duration_seconds summary',
      ...[...this.durations.values()].flatMap((d) => {
        const labels = `method="${d.method}",route="${escape(d.route)}"`;
        return [
          `http_request_duration_seconds_sum{${labels}} ${d.seconds.toFixed(6)}`,
          `http_request_duration_seconds_count{${labels}} ${d.count}`,
        ];
      }),
    ];
    return `${lines.join('\n')}\n`;
  }
}

function escape(value: string): string {
  return value.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
}
