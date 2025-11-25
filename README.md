# Self-Aware Infrastructure Monitoring System

A comprehensive, self-healing microservices monitoring system that detects slow degradations, prevents cascading failures, and automates recovery with zero-downtime deployments.

## 🚀 Quick Start

```bash
# Install dependencies
npm install

# Start the system
npm start

# Open your browser
open http://localhost:3000
```

That's it! The system will:
- Simulate 6 microservices with realistic behavior
- Monitor CPU, memory, error rates, and response times
- Detect anomalies and slow degradations
- Automatically recover from failures
- Provide real-time updates via WebSocket

## ✨ Features

### Intelligent Monitoring & Observability
- **Real-time Metrics**: CPU, memory, network latency, response time, error rates
- **Anomaly Detection**: Detects memory leaks, CPU spikes, error rate increases, latency degradation
- **Trend Analysis**: Uses moving averages to catch slow degradations before they become critical
- **Cascading Failure Detection**: Monitors service dependencies and detects cascading issues

### Automated Recovery & Resilience
- **Auto-restart**: Automatically restarts failed services
- **Memory Leak Recovery**: Detects and recovers from memory leaks
- **CPU Spike Handling**: Automatically handles high CPU usage
- **Zero-downtime Deployments**: Simulates blue-green deployments without service interruption

### Intelligent Alerting
- **Smart Batching**: Groups similar alerts to avoid spam
- **Severity Levels**: Critical, Warning, Info
- **Deduplication**: Prevents duplicate alerts within 30 seconds
- **Actionable Alerts**: Only alerts on issues that require attention

### Real-time Dashboard
- **Service Health Cards**: Visual status with color coding (green/yellow/red)
- **Live Charts**: CPU and memory trends over last 30 seconds
- **Active Alerts**: Prioritized alerts with severity indicators
- **Recovery Actions**: Track automated and manual recovery actions
- **Anomaly Detection**: View detected anomalies and their types

## 📊 Dashboard Features

### Service Cards
Each service card shows:
- **Status**: Healthy, Warning, Critical, Failed, Deploying
- **CPU Usage**: Real-time percentage with visual bar
- **Memory Usage**: Current memory in MB
- **Error Rate**: Percentage of failed requests
- **Response Time**: Average response time in milliseconds
- **Live Chart**: CPU and memory trends
- **Restart Button**: Manual service restart

### Alerts Section
- Shows active alerts with severity levels
- Color-coded by severity (critical/warning/info)
- Includes service name, message, and timestamp

### Recovery Actions
- Tracks all automated and manual recovery actions
- Shows status (in_progress/completed/failed)
- Displays timestamps and messages

### Anomalies
- Lists detected anomalies
- Shows anomaly type (memory_leak, cpu_spike, etc.)
- Includes detection timestamp

## 🏗️ Architecture

```
server.js                    # Main server (Express + WebSocket)
├── backend/
│   ├── microservice-simulator.js    # Simulates 6 microservices
│   ├── monitoring-engine.js         # Anomaly detection
│   ├── recovery-engine.js            # Automated recovery
│   └── alert-manager.js              # Intelligent alerting
└── frontend/
    ├── index.html                    # Dashboard HTML
    ├── styles.css                    # Dashboard styles
    └── dashboard.js                  # Real-time updates
```

## 🔌 API Endpoints

- `GET /api/health` - Service health status
- `GET /api/metrics` - All service metrics
- `GET /api/services` - Service list
- `GET /api/alerts` - Active alerts
- `GET /api/anomalies` - Detected anomalies
- `GET /api/recovery-actions` - Recovery action history
- `POST /api/services/:name/restart` - Restart a service
- `POST /api/deploy` - Trigger zero-downtime deployment

## 🎯 Simulated Microservices

1. **user-service** - User management
2. **auth-service** - Authentication
3. **payment-service** - Payment processing
4. **notification-service** - Notifications
5. **analytics-service** - Analytics
6. **api-gateway** - API gateway

Each service simulates:
- Random CPU spikes
- Gradual memory leaks
- Response time degradation
- Random failures
- Cascading failures (when dependencies fail)

## 🧠 Anomaly Detection

The system detects:
- **Memory Leaks**: Gradual memory increase over time
- **CPU Spikes**: Sudden or sustained high CPU usage
- **Error Rate Increases**: Rising error rates
- **Latency Degradation**: Increasing response times
- **Service Failures**: Complete service failures

## 🔄 Automated Recovery

The system automatically:
- Restarts failed services
- Recovers from memory leaks (restart when memory > 2x baseline)
- Handles CPU spikes (restart when CPU > 95%)
- Prevents cascading failures

## 🚀 Zero-Downtime Deployment

The deployment simulation:
- Uses blue-green deployment strategy
- Deploys services one-by-one
- Maintains service availability during deployment
- Shows deployment progress in real-time

## 🎨 Dashboard UI

- **Color Coding**:
  - 🟢 Green: Healthy
  - 🟡 Yellow: Warning
  - 🔴 Red: Critical/Failed
  - 🔵 Blue: Deploying/Restarting

- **Real-time Updates**: WebSocket connection for instant updates
- **Responsive Design**: Works on desktop and mobile
- **Smooth Animations**: Visual feedback for all actions

## 📝 Configuration

Edit `backend/microservice-simulator.js` to:
- Adjust number of services
- Change failure rates
- Modify memory leak rates
- Adjust CPU spike probabilities

## 🔍 Monitoring Logic

- **Baseline Calculation**: Establishes baseline metrics for each service
- **Moving Averages**: Uses last 10-20 samples for trend detection
- **Threshold Detection**: Compares current metrics to baselines
- **Trend Analysis**: Detects gradual increases over time

## 🛠️ Development

```bash
# Development mode with auto-reload
npm run dev
```

## 📦 Dependencies

- **express**: Web server
- **ws**: WebSocket server
- **cors**: CORS middleware
- **Chart.js**: Frontend charts (via CDN)

## 🎓 Use Cases

- **Hackathon MVP**: Quick demonstration of monitoring capabilities
- **Learning Tool**: Understand microservices monitoring
- **Prototype**: Base for production monitoring system
- **Demo**: Showcase self-healing infrastructure

## 🔮 Future Enhancements

- Database persistence for metrics
- Machine learning for anomaly detection
- Kubernetes integration
- Prometheus/Grafana integration
- Multi-tenant support
- Advanced deployment strategies (canary, rolling)

## 📄 License

MIT

---

**Built for demonstrating self-aware, resilient infrastructure monitoring** 🚀

