/**
 * Alert Manager - Intelligent alerting with batching and deduplication
 */
class AlertManager {
  constructor() {
    this.alerts = [];
    this.alertGroups = new Map();
    this.lastAlertTime = new Map();
  }

  addAlert(anomaly) {
    // For service failures, always ensure there's an active alert
    if (anomaly.type === 'service_failure') {
      const existingAlert = this.alerts.find(a => 
        a.service === anomaly.service && 
        a.type === 'service_failure'
      );
      
      // If alert already exists (even if resolved), reactivate and update it
      if (existingAlert) {
        existingAlert.resolved = false; // Ensure it's active
        existingAlert.timestamp = Date.now();
        existingAlert.message = anomaly.message;
        existingAlert.severity = anomaly.severity;
        return;
      }
    }
    
    // Check if similar alert was sent recently (avoid spam)
    // Exception: service_failure alerts are always shown
    if (anomaly.type !== 'service_failure') {
      const key = `${anomaly.service}-${anomaly.type}`;
      const lastTime = this.lastAlertTime.get(key) || 0;
      
      // Don't send same alert more than once per 30 seconds
      if (Date.now() - lastTime < 30000) {
        return;
      }
      this.lastAlertTime.set(key, Date.now());
    }

    const alert = {
      id: `alert-${Date.now()}-${Math.random()}`,
      service: anomaly.service,
      type: anomaly.type,
      severity: anomaly.severity,
      message: anomaly.message,
      timestamp: Date.now(),
      acknowledged: false,
      resolved: false
    };

    this.alerts.push(alert);

    // Group alerts by service and type
    const groupKey = `${anomaly.service}-${anomaly.type}`;
    if (!this.alertGroups.has(groupKey)) {
      this.alertGroups.set(groupKey, []);
    }
    this.alertGroups.get(groupKey).push(alert);

    // Keep only last 100 alerts
    if (this.alerts.length > 100) {
      this.alerts = this.alerts.slice(-100);
    }
  }

  getActiveAlerts() {
    return this.alerts
      .filter(a => !a.resolved)
      .sort((a, b) => {
        const severityOrder = { critical: 3, warning: 2, info: 1 };
        return (severityOrder[b.severity] || 0) - (severityOrder[a.severity] || 0);
      })
      .slice(0, 20); // Return top 20
  }

  /**
   * Get all alerts including resolved ones (for internal use)
   */
  getAllAlerts() {
    return this.alerts;
  }

  /**
   * Resolve all service_failure alerts for a specific service
   * Called when a service recovers from failure
   */
  resolveServiceFailureAlerts(serviceName) {
    this.alerts.forEach(alert => {
      if (alert.service === serviceName && 
          alert.type === 'service_failure' && 
          !alert.resolved) {
        alert.resolved = true;
      }
    });
  }

  /**
   * Resolve performance alerts (warning/critical) for a service when it becomes healthy
   */
  resolvePerformanceAlerts(serviceName) {
    this.alerts.forEach(alert => {
      if (alert.service === serviceName && 
          (alert.severity === 'warning' || alert.severity === 'critical') &&
          alert.type !== 'service_failure' &&
          !alert.resolved) {
        alert.resolved = true;
      }
    });
  }

  acknowledgeAlert(alertId) {
    const alert = this.alerts.find(a => a.id === alertId);
    if (alert) {
      alert.acknowledged = true;
    }
  }

  resolveAlert(alertId) {
    const alert = this.alerts.find(a => a.id === alertId);
    if (alert) {
      alert.resolved = true;
    }
  }

  getGroupedAlerts() {
    const grouped = {};
    this.alertGroups.forEach((alerts, key) => {
      const active = alerts.filter(a => !a.resolved);
      if (active.length > 0) {
        grouped[key] = {
          count: active.length,
          latest: active[active.length - 1],
          alerts: active
        };
      }
    });
    return grouped;
  }

  /**
   * Add a failure time threshold alert
   * @param {string} serviceName - Name of the service
   * @param {number} duration - Failure duration in milliseconds
   * @param {string} recipientName - Name of the alert recipient
   */
  addFailureTimeAlert(serviceName, duration, recipientName) {
    const durationSeconds = Math.floor(duration / 1000);
    const durationMinutes = Math.floor(durationSeconds / 60);
    
    let durationText;
    if (durationMinutes > 0) {
      durationText = `${durationMinutes}m ${durationSeconds % 60}s`;
    } else {
      durationText = `${durationSeconds}s`;
    }

    const alert = {
      id: `failure-time-${serviceName}-${Date.now()}`,
      service: serviceName,
      type: 'failure_time_threshold',
      severity: 'critical',
      message: `Service ${serviceName} has been failing for ${durationText}. Alert sent to ${recipientName}.`,
      timestamp: Date.now(),
      acknowledged: false,
      resolved: false,
      duration: duration,
      recipient: recipientName
    };

    this.alerts.push(alert);
    
    // Group alerts by service and type
    const groupKey = `${serviceName}-failure_time_threshold`;
    if (!this.alertGroups.has(groupKey)) {
      this.alertGroups.set(groupKey, []);
    }
    this.alertGroups.get(groupKey).push(alert);

    // Keep only last 100 alerts
    if (this.alerts.length > 100) {
      this.alerts = this.alerts.slice(-100);
    }

    return alert;
  }
}

module.exports = AlertManager;

