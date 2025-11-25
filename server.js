/**
 * Main Server - Self-Aware Infrastructure Monitoring System
 * Runs mock microservices, monitoring engine, and serves frontend
 */
const express = require('express');
const http = require('http');
const WebSocket = require('ws');
const path = require('path');
const cors = require('cors');

const MicroserviceSimulator = require('./backend/microservice-simulator');
const MonitoringEngine = require('./backend/monitoring-engine');
const RecoveryEngine = require('./backend/recovery-engine');
const AlertManager = require('./backend/alert-manager');
const PredictionEngine = require('./backend/prediction-engine');
const FailureTracker = require('./backend/failure-tracker');
const NotificationService = require('./backend/notification-service');

const app = express();
const server = http.createServer(app);
const wss = new WebSocket.Server({ server });

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'frontend')));

// Initialize components
const microservices = new MicroserviceSimulator();
const alertManager = new AlertManager();
const failureTracker = new FailureTracker();
const notificationService = new NotificationService();
const predictionEngine = new PredictionEngine(microservices);
const monitoringEngine = new MonitoringEngine(microservices);
const recoveryEngine = new RecoveryEngine(microservices, monitoringEngine);

// Track previous service statuses for immediate updates
const previousServiceStatuses = new Map();

// Helper function to determine status class (matches frontend logic)
function getStatusClass(status, metrics) {
  if (status === 'failed') return 'failed';
  if (status === 'deploying' || status === 'restarting') return 'deploying';
  if (status === 'healthy' || !status) {
    if (metrics.cpu > 80 || metrics.memory > 250 || metrics.errorRate > 10) return 'critical';
    if (metrics.cpu > 60 || metrics.memory > 200 || metrics.errorRate > 5) return 'warning';
  }
  return 'healthy';
}

// Link prediction engine to monitoring engine for resolving predictions
monitoringEngine.predictionEngine = predictionEngine;

// Start microservices
microservices.start();

// Start monitoring
monitoringEngine.start(alertManager);

// Start recovery engine
recoveryEngine.start();

// Start prediction engine
predictionEngine.start();

// WebSocket for real-time updates
const clients = new Set();
wss.on('connection', (ws) => {
  clients.add(ws);
  ws.on('close', () => clients.delete(ws));
});

// Broadcast function
function broadcast(data) {
  const message = JSON.stringify(data);
  clients.forEach(client => {
    if (client.readyState === WebSocket.OPEN) {
      client.send(message);
    }
  });
}

// Function to update alerts and broadcast immediately when service states change
function updateAlertsAndBroadcast(immediate = false) {
  const services = microservices.getAllServices();
  const metrics = {};
  let statusChanged = false;
  
  services.forEach(service => {
    const previousStatus = previousServiceStatuses.get(service.name);
    const currentStatus = service.status;
    
    // Check if status changed
    if (previousStatus !== currentStatus) {
      statusChanged = true;
      previousServiceStatuses.set(service.name, currentStatus);
    }
    
    metrics[service.name] = {
      cpu: service.currentCpu,
      memory: service.currentMemory,
      status: service.status,
      errorRate: service.errorRate,
      responseTime: service.responseTime
    };
    
    // Ensure failed services always have an alert in Active Alerts
    if (service.status === 'failed') {
      // Check all alerts (not just active) to find service_failure alerts
      const allAlerts = alertManager.getAllAlerts();
      const existingAlert = allAlerts.find(a => 
        a.service === service.name && 
        a.type === 'service_failure'
      );
      
      if (existingAlert) {
        // Always ensure the alert is active (not resolved) and update it
        existingAlert.resolved = false; // Force it to be active
        existingAlert.timestamp = Date.now(); // Keep it fresh
        existingAlert.severity = 'failed'; // Ensure correct severity
        existingAlert.message = `Service ${service.name} has failed`; // Update message
      } else {
        // Create a new failure alert - this will appear in Active Alerts
        const failureAnomaly = {
          id: `${service.name}-failure-${Date.now()}`,
          service: service.name,
          type: 'service_failure',
          severity: 'failed',
          message: `Service ${service.name} has failed`,
          timestamp: Date.now(),
          resolved: false
        };
        alertManager.addAlert(failureAnomaly);
      }
    } else {
      // Resolve service_failure alerts when service recovers
      alertManager.resolveServiceFailureAlerts(service.name);
      
      // Check for warning/critical states and ensure alerts exist
      const serviceMetrics = {
        cpu: service.currentCpu,
        memory: service.currentMemory,
        errorRate: service.errorRate
      };
      const statusClass = getStatusClass(service.status, serviceMetrics);
      
      if (statusClass === 'critical' || statusClass === 'warning') {
        const activeAlerts = alertManager.getActiveAlerts();
        // Check if there's already an active alert for this service with matching severity
        const existingAlert = activeAlerts.find(a => 
          a.service === service.name && 
          a.severity === statusClass &&
          !a.resolved
        );
        
        if (!existingAlert) {
          // Determine alert type and message based on metrics
          let alertType = 'performance_issue';
          let message = '';
          
          if (service.currentCpu > 80) {
            alertType = 'cpu_spike';
            message = `High CPU usage: ${service.currentCpu.toFixed(1)}%`;
          } else if (service.currentMemory > 250) {
            alertType = 'memory_leak';
            message = `High memory usage: ${service.currentMemory.toFixed(1)}MB`;
          } else if (service.errorRate > 10) {
            alertType = 'high_error_rate';
            message = `High error rate: ${service.errorRate.toFixed(1)}%`;
          } else if (service.errorRate > 5) {
            alertType = 'high_error_rate';
            message = `High error rate: ${service.errorRate.toFixed(1)}%`;
          } else if (service.currentCpu > 60) {
            alertType = 'cpu_spike';
            message = `High CPU usage: ${service.currentCpu.toFixed(1)}%`;
          } else if (service.currentMemory > 200) {
            alertType = 'memory_leak';
            message = `High memory usage: ${service.currentMemory.toFixed(1)}MB`;
          }
          
          if (message) {
            const performanceAnomaly = {
              id: `${service.name}-${alertType}-${Date.now()}`,
              service: service.name,
              type: alertType,
              severity: statusClass,
              message: message,
              timestamp: Date.now(),
              resolved: false
            };
            alertManager.addAlert(performanceAnomaly);
          }
        }
      } else {
        // Service is healthy - resolve any warning/critical alerts for this service
        alertManager.resolvePerformanceAlerts(service.name);
      }
    }
  });

  // Update failure tracker
  services.forEach(service => {
    failureTracker.updateServiceStatus(service.name, service.status);
  });

  const alerts = alertManager.getActiveAlerts();
  const anomalies = monitoringEngine.getDetectedAnomalies();
  const recoveryActions = recoveryEngine.getRecoveryActions().slice(-5);
  const predictions = predictionEngine.getActivePredictions();
  
  // Get failure status for each service
  const failureStatus = {};
  const failingServices = failureTracker.getFailingServices();
  failingServices.forEach(fs => {
    failureStatus[fs.service] = {
      duration: fs.duration,
      formattedDuration: failureTracker.formatDuration(fs.duration),
      startTime: fs.startTime
    };
  });

  // Always return the data, but broadcast immediately if status changed
  const data = {
    type: 'update',
    timestamp: Date.now(),
    metrics,
    alerts,
    anomalies,
    recoveryActions,
    predictions,
    failureStatus
  };
  
  // Broadcast immediately if status changed
  if (statusChanged) {
    broadcast(data);
  }
  
  return data;
}

// API Routes
app.get('/api/health', (req, res) => {
  const services = microservices.getAllServices();
  const health = {};
  services.forEach(service => {
    health[service.name] = {
      status: service.status,
      uptime: service.uptime,
      lastCheck: new Date().toISOString()
    };
  });
  res.json(health);
});

app.get('/api/metrics', (req, res) => {
  const services = microservices.getAllServices();
  const metrics = {};
  services.forEach(service => {
    metrics[service.name] = {
      cpu: service.currentCpu,
      memory: service.currentMemory,
      errorRate: service.errorRate,
      responseTime: service.responseTime,
      requestCount: service.requestCount,
      errorCount: service.errorCount,
      uptime: service.uptime,
      status: service.status
    };
  });
  res.json(metrics);
});

app.get('/api/services', (req, res) => {
  const services = microservices.getAllServices();
  res.json(services.map(s => ({
    name: s.name,
    port: s.port,
    status: s.status,
    cpu: s.currentCpu,
    memory: s.currentMemory,
    errorRate: s.errorRate,
    uptime: s.uptime
  })));
});

app.get('/api/alerts', (req, res) => {
  const alerts = alertManager.getActiveAlerts();
  res.json({ alerts });
});

app.get('/api/anomalies', (req, res) => {
  const anomalies = monitoringEngine.getDetectedAnomalies();
  res.json({ anomalies });
});

app.get('/api/recovery-actions', (req, res) => {
  const actions = recoveryEngine.getRecoveryActions();
  res.json({ actions });
});

app.get('/api/predictions', (req, res) => {
  const predictions = predictionEngine.getActivePredictions();
  res.json({ predictions });
});

app.get('/api/dependencies', (req, res) => {
  const dependencies = microservices.getDependencyMap();
  res.json({ dependencies });
});

app.post('/api/services/:name/restart', (req, res) => {
  const { name } = req.params;
  const success = microservices.restartService(name);
  if (success) {
    res.json({ success: true, message: `Service ${name} restarted` });
  } else {
    res.status(404).json({ success: false, message: `Service ${name} not found` });
  }
});

app.post('/api/deploy', async (req, res) => {
  const { serviceName } = req.body;
  try {
    await recoveryEngine.simulateZeroDowntimeDeployment(serviceName || 'all');
    res.json({ success: true, message: 'Deployment completed' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

app.post('/api/chaos', (req, res) => {
  try {
    const services = microservices.getAllServices();
    const healthyServices = services.filter(s => s.status === 'healthy');
    
    if (healthyServices.length === 0) {
      return res.json({ 
        success: false, 
        message: 'No healthy services available for chaos injection' 
      });
    }

    // Randomly pick a service
    const randomService = healthyServices[Math.floor(Math.random() * healthyServices.length)];
    
    // Inject chaos - simulate failure
    const chaosType = Math.random() < 0.5 ? 'cpu_spike' : 'crash';
    
    if (chaosType === 'cpu_spike') {
      // Inject CPU spike
      randomService.currentCpu = 95 + Math.random() * 5;
      randomService.cpuSpikeChance = 1.0; // Force CPU spike
    } else {
      // Simulate crash
      randomService.status = 'failed';
      randomService.currentCpu = 0;
      randomService.errorRate = 100;
    }

    const message = `Chaos injected on ${randomService.name} — ${chaosType === 'cpu_spike' ? 'CPU spike' : 'crash'} simulated. Auto-recovery initiating...`;
    
    res.json({ 
      success: true, 
      message,
      service: randomService.name,
      chaosType
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Failure time alert configuration endpoints
app.get('/api/alert-config', (req, res) => {
  const config = failureTracker.getConfig();
  res.json({ success: true, config });
});

app.post('/api/alert-config', (req, res) => {
  try {
    const { recipient, threshold } = req.body;
    
    if (threshold !== undefined && (typeof threshold !== 'number' || threshold < 0)) {
      return res.status(400).json({ 
        success: false, 
        message: 'Threshold must be a positive number (in milliseconds)' 
      });
    }

    failureTracker.updateConfig({ recipient, threshold });
    const config = failureTracker.getConfig();
    
    res.json({ 
      success: true, 
      message: 'Alert configuration updated',
      config 
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

app.get('/api/failure-status', (req, res) => {
  const failingServices = failureTracker.getFailingServices();
  res.json({ 
    success: true, 
    failingServices: failingServices.map(fs => ({
      service: fs.service,
      duration: fs.duration,
      formattedDuration: failureTracker.formatDuration(fs.duration),
      startTime: fs.startTime
    }))
  });
});

// Notification service configuration endpoints
app.get('/api/notification-config', (req, res) => {
  const config = notificationService.getConfig();
  res.json({ success: true, config });
});

app.post('/api/notification-config', (req, res) => {
  try {
    const { email, sms } = req.body;
    
    notificationService.updateConfig({ email, sms });
    const config = notificationService.getConfig();
    
    // Build helpful message about configuration status
    let message = 'Notification configuration updated';
    const warnings = [];
    
    if (email && email.enabled) {
      if (!config.email.authConfigured) {
        warnings.push('⚠️ Email enabled but credentials missing - emails will not be sent');
      } else {
        message += '. ✅ Email configured and ready';
      }
    }
    
    if (sms && sms.enabled) {
      if (!config.sms.accountSidConfigured) {
        warnings.push('⚠️ SMS enabled but Twilio credentials missing - SMS will not be sent');
      } else {
        message += '. ✅ SMS configured and ready';
      }
    }
    
    if (warnings.length > 0) {
      message += '. ' + warnings.join('. ');
    }
    
    res.json({ 
      success: true, 
      message: message,
      config 
    });
  } catch (error) {
    console.error('Error updating notification config:', error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// Track service failures and check thresholds
setInterval(() => {
  const services = microservices.getAllServices();
  
  // Update failure tracker with current service statuses
  services.forEach(service => {
    failureTracker.updateServiceStatus(service.name, service.status);
  });
  
  // Check for services that exceeded failure threshold
  const config = failureTracker.getConfig();
  failureTracker.checkFailureThresholds(async (serviceName, duration, startTime) => {
    // Send alert when threshold is exceeded
    alertManager.addFailureTimeAlert(
      serviceName, 
      duration, 
      config.recipient.name
    );
    
    // Send email and SMS notifications
    const formattedDuration = failureTracker.formatDuration(duration);
    const notificationResults = await notificationService.sendFailureAlert(
      config.recipient.name,
      config.recipient.email,
      config.recipient.phone,
      serviceName,
      duration,
      formattedDuration
    );
    
    // Log alert
    console.log(`🚨 ALERT: Service ${serviceName} has been failing for ${formattedDuration}`);
    console.log(`   Recipient: ${config.recipient.name} (${config.recipient.email || 'no email'})`);
    console.log(`   Phone: ${config.recipient.phone || 'no phone'}`);
    console.log(`   Threshold: ${failureTracker.formatDuration(config.threshold)}`);
    if (notificationResults.email) {
      console.log(`   ✅ Email sent successfully`);
    }
    if (notificationResults.sms) {
      console.log(`   ✅ SMS sent successfully`);
    }
  });
}, 2000);

// Initialize previous statuses
microservices.getAllServices().forEach(service => {
  previousServiceStatuses.set(service.name, service.status);
});

// Check for status changes frequently (every 500ms) and broadcast immediately when status changes
setInterval(() => {
  updateAlertsAndBroadcast();
}, 500);

// Also broadcast regular updates every 2 seconds (for metrics, charts, etc.)
setInterval(() => {
  const result = updateAlertsAndBroadcast();
  broadcast(result);
}, 2000);

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`🚀 Self-Aware Infrastructure Monitoring System`);
  console.log(`📊 Dashboard: http://localhost:${PORT}`);
  console.log(`🔌 WebSocket: ws://localhost:${PORT}`);
  console.log(`\n📡 Monitoring ${microservices.getAllServices().length} microservices...`);
}).on('error', (err) => {
  if (err.code === 'EADDRINUSE') {
    console.error(`\n❌ Port ${PORT} is already in use!`);
    console.log(`\n💡 Solutions:`);
    console.log(`   1. Kill the process using port ${PORT}:`);
    console.log(`      Windows: netstat -ano | findstr :${PORT}`);
    console.log(`      Then: taskkill /PID <PID> /F`);
    console.log(`   2. Use a different port:`);
    console.log(`      PORT=3001 npm start`);
    process.exit(1);
  } else {
    console.error('Server error:', err);
    process.exit(1);
  }
});

