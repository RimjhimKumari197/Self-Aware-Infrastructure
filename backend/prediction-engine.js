/**
 * Prediction Engine - AI-based failure prediction using trend analysis
 * Predicts slow service degradation before failure occurs
 */
class PredictionEngine {
  constructor(microservices) {
    this.microservices = microservices;
    this.predictions = [];
    this.slopeThresholds = {
      cpu: 0.5,      // CPU increase per second threshold
      memory: 0.3    // Memory increase per second threshold (MB)
    };
  }

  /**
   * Calculate trend slope using average incremental change
   * Returns slope value (positive = increasing, negative = decreasing)
   */
  calculateSlope(history) {
    if (!history || history.length < 10) return 0;

    // Use last 30 values (or available values)
    const values = history.slice(-30).map(h => h.value || h);
    
    if (values.length < 10) return 0;

    // Calculate average incremental change
    let totalChange = 0;
    let count = 0;
    
    for (let i = 1; i < values.length; i++) {
      totalChange += (values[i] - values[i - 1]);
      count++;
    }

    return count > 0 ? totalChange / count : 0;
  }

  /**
   * Analyze trends and generate predictions
   */
  analyzeTrends() {
    const services = this.microservices.getAllServices();
    const newPredictions = [];

    services.forEach(service => {
      if (!service.metricsHistory) return;

      // Analyze CPU trend
      const cpuHistory = service.metricsHistory.cpu || [];
      const cpuSlope = this.calculateSlope(cpuHistory);
      
      if (cpuSlope > this.slopeThresholds.cpu && service.status === 'healthy') {
        const prediction = {
          id: `${service.name}-cpu-prediction-${Date.now()}`,
          service: service.name,
          type: 'cpu_spike',
          severity: cpuSlope > this.slopeThresholds.cpu * 2 ? 'critical' : 'warning',
          message: `CPU usage trending upward for ${service.name} — possible failure expected soon.`,
          slope: cpuSlope,
          timestamp: Date.now(),
          resolved: false
        };

        // Check if similar prediction already exists
        const existing = this.predictions.find(p => 
          p.service === service.name && 
          p.type === 'cpu_spike' && 
          !p.resolved &&
          Date.now() - p.timestamp < 60000 // Within 1 minute
        );

        if (!existing) {
          newPredictions.push(prediction);
        }
      }

      // Analyze Memory trend
      const memoryHistory = service.metricsHistory.memory || [];
      const memorySlope = this.calculateSlope(memoryHistory);
      
      if (memorySlope > this.slopeThresholds.memory && service.status === 'healthy') {
        const prediction = {
          id: `${service.name}-memory-prediction-${Date.now()}`,
          service: service.name,
          type: 'memory_leak',
          severity: memorySlope > this.slopeThresholds.memory * 2 ? 'critical' : 'warning',
          message: `Memory usage trending upward for ${service.name} — possible failure expected soon.`,
          slope: memorySlope,
          timestamp: Date.now(),
          resolved: false
        };

        const existing = this.predictions.find(p => 
          p.service === service.name && 
          p.type === 'memory_leak' && 
          !p.resolved &&
          Date.now() - p.timestamp < 60000
        );

        if (!existing) {
          newPredictions.push(prediction);
        }
      }
    });

    // Add new predictions
    this.predictions.push(...newPredictions);

    // Clean up old resolved predictions
    this.predictions = this.predictions.filter(p => 
      !p.resolved || Date.now() - p.timestamp < 300000 // Keep resolved for 5 minutes
    );

    return newPredictions;
  }

  /**
   * Get active predictions
   */
  getActivePredictions() {
    return this.predictions.filter(p => !p.resolved).slice(-10);
  }

  /**
   * Resolve prediction when issue is detected or resolved
   */
  resolvePrediction(serviceName, type) {
    this.predictions.forEach(prediction => {
      if (prediction.service === serviceName && 
          prediction.type === type && 
          !prediction.resolved) {
        prediction.resolved = true;
      }
    });
  }

  /**
   * Start prediction engine
   */
  start() {
    // Analyze trends every 5 seconds
    setInterval(() => {
      this.analyzeTrends();
    }, 5000);
  }
}

module.exports = PredictionEngine;

