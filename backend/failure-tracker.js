/**
 * Failure Tracker - Tracks service failure durations and triggers alerts
 */
class FailureTracker {
  constructor() {
    // Track start time of failures for each service
    this.failureStartTimes = new Map();
    
    // Configuration for alert thresholds
    this.config = {
      recipient: {
        name: 'Admin',
        email: '',
        phone: ''
      },
      threshold: 60000 // Default: 1 minute in milliseconds
    };
  }

  /**
   * Update the status of a service
   * @param {string} serviceName - Name of the service
   * @param {string} status - Current status ('healthy', 'failed', etc.)
   */
  updateServiceStatus(serviceName, status) {
    if (status === 'failed') {
      // If service is failed and we're not tracking it, start tracking
      if (!this.failureStartTimes.has(serviceName)) {
        this.failureStartTimes.set(serviceName, Date.now());
      }
    } else {
      // If service is not failed, stop tracking
      if (this.failureStartTimes.has(serviceName)) {
        this.failureStartTimes.delete(serviceName);
      }
    }
  }

  /**
   * Get the duration a service has been failing
   * @param {string} serviceName - Name of the service
   * @returns {number} - Duration in milliseconds, or 0 if not failing
   */
  getFailureDuration(serviceName) {
    const startTime = this.failureStartTimes.get(serviceName);
    if (!startTime) {
      return 0;
    }
    return Date.now() - startTime;
  }

  /**
   * Check if any services have exceeded the failure threshold
   * @param {Function} alertCallback - Callback function (serviceName, duration, startTime)
   */
  checkFailureThresholds(alertCallback) {
    const threshold = this.config.threshold;
    const processedServices = new Set();

    this.failureStartTimes.forEach((startTime, serviceName) => {
      const duration = Date.now() - startTime;
      
      // Check if threshold is exceeded
      if (duration >= threshold) {
        // Only trigger alert once per threshold period
        // Check if we've already processed this service in this threshold period
        const thresholdKey = `${serviceName}-${Math.floor(duration / threshold)}`;
        
        if (!processedServices.has(thresholdKey)) {
          processedServices.add(thresholdKey);
          alertCallback(serviceName, duration, startTime);
        }
      }
    });
  }

  /**
   * Get all currently failing services with their durations
   * @returns {Array} - Array of { service, duration, startTime }
   */
  getFailingServices() {
    const failingServices = [];
    
    this.failureStartTimes.forEach((startTime, serviceName) => {
      const duration = Date.now() - startTime;
      failingServices.push({
        service: serviceName,
        duration: duration,
        startTime: startTime
      });
    });
    
    return failingServices;
  }

  /**
   * Get current configuration
   * @returns {Object} - Configuration object
   */
  getConfig() {
    return { ...this.config };
  }

  /**
   * Update configuration
   * @param {Object} config - Configuration object with recipient and/or threshold
   */
  updateConfig(config) {
    if (config.recipient) {
      this.config.recipient = { ...this.config.recipient, ...config.recipient };
    }
    if (config.threshold !== undefined) {
      this.config.threshold = config.threshold;
    }
  }

  /**
   * Format duration in milliseconds to human-readable string
   * @param {number} duration - Duration in milliseconds
   * @returns {string} - Formatted duration (e.g., "2m 30s", "45s")
   */
  formatDuration(duration) {
    const seconds = Math.floor(duration / 1000);
    const minutes = Math.floor(seconds / 60);
    const hours = Math.floor(minutes / 60);
    const days = Math.floor(hours / 24);

    if (days > 0) {
      const remainingHours = hours % 24;
      const remainingMinutes = minutes % 60;
      const remainingSeconds = seconds % 60;
      if (remainingHours > 0) {
        return `${days}d ${remainingHours}h ${remainingMinutes}m`;
      }
      return `${days}d ${remainingMinutes}m`;
    } else if (hours > 0) {
      const remainingMinutes = minutes % 60;
      const remainingSeconds = seconds % 60;
      if (remainingMinutes > 0) {
        return `${hours}h ${remainingMinutes}m`;
      }
      return `${hours}h ${remainingSeconds}s`;
    } else if (minutes > 0) {
      const remainingSeconds = seconds % 60;
      if (remainingSeconds > 0) {
        return `${minutes}m ${remainingSeconds}s`;
      }
      return `${minutes}m`;
    } else {
      return `${seconds}s`;
    }
  }
}

module.exports = FailureTracker;


