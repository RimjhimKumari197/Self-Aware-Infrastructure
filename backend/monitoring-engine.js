/**
 * Monitoring Engine - Detects anomalies and slow degradations
 */
class MonitoringEngine {
  constructor(microservices) {
    this.microservices = microservices;
    this.anomalies = [];
    this.baselines = new Map();
    this.checkInterval = null;
  }

  start(alertManager) {
    // Check for anomalies every 5 seconds
    this.checkInterval = setInterval(() => {
      this.detectAnomalies(alertManager);
    }, 5000);
  }

  detectAnomalies(alertManager) {
    const services = this.microservices.getAllServices();

    services.forEach(service => {
      // Initialize baseline if not exists
      if (!this.baselines.has(service.name)) {
        this.baselines.set(service.name, {
          cpu: service.baseCpu,
          memory: service.baseMemory,
          errorRate: 0,
          responseTime: 50,
          samples: []
        });
      }

      const baseline = this.baselines.get(service.name);
      baseline.samples.push({
        timestamp: Date.now(),
        cpu: service.currentCpu,
        memory: service.currentMemory,
        errorRate: service.errorRate,
        responseTime: service.responseTime
      });

      // Keep last 60 samples (5 minutes)
      if (baseline.samples.length > 60) {
        baseline.samples = baseline.samples.slice(-60);
      }

      // Detect anomalies
      this.detectMemoryLeak(service, baseline, alertManager);
      this.detectCpuSpike(service, baseline, alertManager);
      this.detectErrorRateIncrease(service, baseline, alertManager);
      this.detectResponseTimeDegradation(service, baseline, alertManager);
      this.detectServiceFailure(service, alertManager);
    });
  }

  detectMemoryLeak(service, baseline, alertManager) {
    if (baseline.samples.length < 10) return;

    const recent = baseline.samples.slice(-10);
    const older = baseline.samples.slice(-20, -10);

    if (older.length < 5) return;

    const recentAvg = recent.reduce((sum, s) => sum + s.memory, 0) / recent.length;
    const olderAvg = older.reduce((sum, s) => sum + s.memory, 0) / older.length;

    // Memory increased by more than 20%
    if (recentAvg > olderAvg * 1.2 && recentAvg > baseline.memory * 1.3) {
      const anomaly = {
        id: `${service.name}-memory-${Date.now()}`,
        service: service.name,
        type: 'memory_leak',
        severity: recentAvg > baseline.memory * 1.5 ? 'critical' : 'warning',
        message: `Memory leak detected: ${recentAvg.toFixed(1)}MB (baseline: ${baseline.memory.toFixed(1)}MB)`,
        timestamp: Date.now(),
        resolved: false
      };

      if (!this.anomalies.find(a => a.id === anomaly.id)) {
        this.anomalies.push(anomaly);
        alertManager.addAlert(anomaly);
        // Resolve corresponding prediction if exists
        if (this.predictionEngine) {
          this.predictionEngine.resolvePrediction(service.name, 'memory_leak');
        }
      }
    }
  }

  detectCpuSpike(service, baseline, alertManager) {
    if (service.currentCpu > 80) {
      const anomaly = {
        id: `${service.name}-cpu-${Date.now()}`,
        service: service.name,
        type: 'cpu_spike',
        severity: service.currentCpu > 90 ? 'critical' : 'warning',
        message: `High CPU usage: ${service.currentCpu.toFixed(1)}%`,
        timestamp: Date.now(),
        resolved: false
      };

      const existing = this.anomalies.find(a => 
        a.service === service.name && 
        a.type === 'cpu_spike' && 
        !a.resolved &&
        Date.now() - a.timestamp < 30000 // Within 30 seconds
      );

      if (!existing) {
        this.anomalies.push(anomaly);
        alertManager.addAlert(anomaly);
        // Resolve corresponding prediction if exists
        if (this.predictionEngine) {
          this.predictionEngine.resolvePrediction(service.name, 'cpu_spike');
        }
      }
    }
  }

  detectErrorRateIncrease(service, baseline, alertManager) {
    if (baseline.samples.length < 10) return;

    const recent = baseline.samples.slice(-10);
    const avgErrorRate = recent.reduce((sum, s) => sum + s.errorRate, 0) / recent.length;

    if (avgErrorRate > 5 && avgErrorRate > baseline.errorRate * 2) {
      const anomaly = {
        id: `${service.name}-error-${Date.now()}`,
        service: service.name,
        type: 'high_error_rate',
        severity: avgErrorRate > 10 ? 'critical' : 'warning',
        message: `High error rate: ${avgErrorRate.toFixed(1)}%`,
        timestamp: Date.now(),
        resolved: false
      };

      const existing = this.anomalies.find(a => 
        a.service === service.name && 
        a.type === 'high_error_rate' && 
        !a.resolved &&
        Date.now() - a.timestamp < 30000
      );

      if (!existing) {
        this.anomalies.push(anomaly);
        alertManager.addAlert(anomaly);
      }
    }
  }

  detectResponseTimeDegradation(service, baseline, alertManager) {
    if (baseline.samples.length < 10) return;

    const recent = baseline.samples.slice(-10);
    const avgResponseTime = recent.reduce((sum, s) => sum + s.responseTime, 0) / recent.length;

    if (avgResponseTime > baseline.responseTime * 1.5 && avgResponseTime > 200) {
      const anomaly = {
        id: `${service.name}-latency-${Date.now()}`,
        service: service.name,
        type: 'latency_degradation',
        severity: avgResponseTime > 500 ? 'critical' : 'warning',
        message: `Response time degradation: ${avgResponseTime.toFixed(0)}ms (baseline: ${baseline.responseTime}ms)`,
        timestamp: Date.now(),
        resolved: false
      };

      const existing = this.anomalies.find(a => 
        a.service === service.name && 
        a.type === 'latency_degradation' && 
        !a.resolved &&
        Date.now() - a.timestamp < 30000
      );

      if (!existing) {
        this.anomalies.push(anomaly);
        alertManager.addAlert(anomaly);
      }
    }
  }

  detectServiceFailure(service, alertManager) {
    if (service.status === 'failed') {
      const anomaly = {
        id: `${service.name}-failure-${Date.now()}`,
        service: service.name,
        type: 'service_failure',
        severity: 'failed',
        message: `Service ${service.name} has failed`,
        timestamp: Date.now(),
        resolved: false
      };

      const existing = this.anomalies.find(a => 
        a.service === service.name && 
        a.type === 'service_failure' && 
        !a.resolved
      );

      if (!existing) {
        this.anomalies.push(anomaly);
        alertManager.addAlert(anomaly);
      }
    }
  }

  getDetectedAnomalies() {
    return this.anomalies.filter(a => !a.resolved).slice(-20);
  }

  resolveAnomaly(serviceName, type) {
    this.anomalies.forEach(anomaly => {
      if (anomaly.service === serviceName && anomaly.type === type && !anomaly.resolved) {
        anomaly.resolved = true;
      }
    });
  }
}

module.exports = MonitoringEngine;

