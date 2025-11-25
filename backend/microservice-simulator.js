/**
 * Microservice Simulator - Simulates 5-6 microservices with random behavior
 */
class MicroserviceSimulator {
  constructor() {
    this.services = [
      { name: 'user-service', port: 3001, baseCpu: 20, baseMemory: 100 },
      { name: 'auth-service', port: 3002, baseCpu: 15, baseMemory: 80 },
      { name: 'payment-service', port: 3003, baseCpu: 25, baseMemory: 120 },
      { name: 'notification-service', port: 3004, baseCpu: 10, baseMemory: 60 },
      { name: 'analytics-service', port: 3005, baseCpu: 30, baseMemory: 150 },
      { name: 'api-gateway', port: 3006, baseCpu: 35, baseMemory: 200 }
    ];

    this.services.forEach(service => {
      this.initializeService(service);
    });
  }

  initializeService(service) {
    service.status = 'healthy';
    service.currentCpu = service.baseCpu;
    service.currentMemory = service.baseMemory;
    service.errorRate = 0;
    service.responseTime = 50; // ms
    service.requestCount = 0;
    service.errorCount = 0;
    service.uptime = 0;
    service.startTime = Date.now();
    service.memoryLeakRate = 0;
    service.cpuSpikeChance = 0.05; // 5% chance of CPU spike
    service.failureChance = 0.01; // 1% chance of failure
    service.metricsHistory = {
      cpu: [],
      memory: [],
      errorRate: [],
      responseTime: []
    };
    service.deploymentInProgress = false;
  }

  start() {
    // Update each service every second
    setInterval(() => {
      this.services.forEach(service => {
        this.updateService(service);
      });
    }, 1000);
  }

  updateService(service) {
    if (service.status === 'deploying') return;

    // Update uptime
    service.uptime = Math.floor((Date.now() - service.startTime) / 1000);

    // Simulate memory leak (gradual increase)
    if (Math.random() < 0.3) { // 30% chance of memory leak
      service.memoryLeakRate = 0.1 + Math.random() * 0.3; // 0.1-0.4 MB per second
      service.currentMemory += service.memoryLeakRate;
    }

    // Simulate CPU spikes
    if (Math.random() < service.cpuSpikeChance) {
      service.currentCpu = Math.min(95, service.currentCpu + 20 + Math.random() * 30);
    } else {
      // Gradual CPU increase (degradation)
      service.currentCpu = service.baseCpu + Math.sin(Date.now() / 10000) * 10 + Math.random() * 15;
    }

    // Simulate response time degradation
    if (service.status === 'healthy') {
      service.responseTime = 50 + Math.random() * 50 + (service.currentCpu / 10);
    }

    // Simulate random failures
    if (Math.random() < service.failureChance && service.status === 'healthy') {
      service.status = 'failed';
      service.currentCpu = 0;
      service.errorRate = 100;
    }

    // Simulate cascading failures
    if (service.status === 'failed') {
      // Increase failure chance for dependent services
      const dependentServices = this.getDependentServices(service.name);
      dependentServices.forEach(depName => {
        const dep = this.services.find(s => s.name === depName);
        if (dep) {
          dep.failureChance = Math.min(0.5, dep.failureChance + 0.1);
          dep.errorRate = Math.min(100, dep.errorRate + 5);
        }
      });
    }

    // Update error rate
    if (service.status === 'healthy') {
      service.errorRate = Math.max(0, service.errorRate - 0.5);
      service.errorRate = Math.min(10, service.errorRate + Math.random() * 2);
    }

    // Update request count
    service.requestCount += Math.floor(Math.random() * 10);

    // Store metrics history (last 30 seconds)
    service.metricsHistory.cpu.push({
      timestamp: Date.now(),
      value: service.currentCpu
    });
    service.metricsHistory.memory.push({
      timestamp: Date.now(),
      value: service.currentMemory
    });
    service.metricsHistory.errorRate.push({
      timestamp: Date.now(),
      value: service.errorRate
    });
    service.metricsHistory.responseTime.push({
      timestamp: Date.now(),
      value: service.responseTime
    });

    // Keep only last 30 data points
    Object.keys(service.metricsHistory).forEach(key => {
      if (service.metricsHistory[key].length > 30) {
        service.metricsHistory[key] = service.metricsHistory[key].slice(-30);
      }
    });

    // Auto-recovery chance (5% per second)
    if (service.status === 'failed' && Math.random() < 0.05) {
      service.status = 'recovering';
      setTimeout(() => {
        if (service.status === 'recovering') {
          service.status = 'healthy';
          service.currentCpu = service.baseCpu;
          service.currentMemory = service.baseMemory;
          service.errorRate = 0;
          service.failureChance = 0.01;
        }
      }, 2000);
    }
  }

  getDependentServices(serviceName) {
    // Define service dependencies (services that depend on this service)
    const dependencies = {
      'api-gateway': ['user-service', 'auth-service', 'payment-service'],
      'user-service': ['auth-service'],
      'payment-service': ['auth-service'],
      'notification-service': ['user-service']
    };
    return dependencies[serviceName] || [];
  }

  /**
   * Get all dependencies for dependency map visualization
   * Returns object with service dependencies
   */
  getDependencyMap() {
    return {
      'api-gateway': ['user-service', 'auth-service', 'payment-service'],
      'user-service': ['auth-service'],
      'payment-service': ['auth-service'],
      'notification-service': ['user-service'],
      'auth-service': [],
      'analytics-service': []
    };
  }

  /**
   * Get services that depend on a given service (reverse lookup)
   */
  getDependentsOf(serviceName) {
    const map = this.getDependencyMap();
    const dependents = [];
    
    Object.keys(map).forEach(service => {
      if (map[service].includes(serviceName)) {
        dependents.push(service);
      }
    });
    
    return dependents;
  }

  getAllServices() {
    return this.services;
  }

  getService(name) {
    return this.services.find(s => s.name === name);
  }

  restartService(name) {
    const service = this.getService(name);
    if (!service) return false;

    service.status = 'restarting';
    setTimeout(() => {
      service.status = 'healthy';
      service.currentCpu = service.baseCpu;
      service.currentMemory = service.baseMemory;
      service.errorRate = 0;
      service.responseTime = 50;
      service.failureChance = 0.01;
      service.startTime = Date.now();
      service.uptime = 0;
    }, 2000);

    return true;
  }

  simulateDeployment(serviceName) {
    return new Promise((resolve) => {
      const service = this.getService(serviceName);
      if (!service) {
        resolve(false);
        return;
      }

      service.deploymentInProgress = true;
      service.status = 'deploying';

      // Simulate blue-green deployment
      setTimeout(() => {
        service.status = 'healthy';
        service.deploymentInProgress = false;
        service.currentCpu = service.baseCpu;
        service.currentMemory = service.baseMemory;
        service.errorRate = 0;
        resolve(true);
      }, 5000);
    });
  }
}

module.exports = MicroserviceSimulator;

