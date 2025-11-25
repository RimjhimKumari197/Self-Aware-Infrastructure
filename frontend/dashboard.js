/**
 * Dashboard JavaScript - Real-time monitoring with WebSocket
 */
let ws = null;
let charts = {};
let servicesData = {};
let dependencyNetwork = null;
let dependencyData = { nodes: null, edges: null };

// Initialize WebSocket connection
function initWebSocket() {
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${protocol}//${window.location.host}`;
    
    ws = new WebSocket(wsUrl);
    
    ws.onopen = () => {
        console.log('WebSocket connected');
        updateConnectionStatus(true);
    };
    
    ws.onmessage = (event) => {
        const data = JSON.parse(event.data);
        if (data.type === 'update') {
            updateDashboard(data);
        }
    };
    
    ws.onerror = (error) => {
        console.error('WebSocket error:', error);
        updateConnectionStatus(false);
    };
    
    ws.onclose = () => {
        console.log('WebSocket disconnected');
        updateConnectionStatus(false);
        // Reconnect after 3 seconds
        setTimeout(initWebSocket, 3000);
    };
}

function updateConnectionStatus(connected) {
    const statusEl = document.getElementById('connectionStatus');
    if (connected) {
        statusEl.textContent = 'Connected';
        statusEl.className = 'status-badge connected';
    } else {
        statusEl.textContent = 'Disconnected';
        statusEl.className = 'status-badge disconnected';
    }
}

// Fetch initial data
async function fetchInitialData() {
    try {
        const [servicesRes, metricsRes, alertsRes, anomaliesRes, recoveryRes, failureRes] = await Promise.all([
            fetch('/api/services'),
            fetch('/api/metrics'),
            fetch('/api/alerts'),
            fetch('/api/anomalies'),
            fetch('/api/recovery-actions'),
            fetch('/api/failure-status')
        ]);
        
        const services = await servicesRes.json();
        const metrics = await metricsRes.json();
        const alerts = await alertsRes.json();
        const anomalies = await anomaliesRes.json();
        const recovery = await recoveryRes.json();
        const failureStatus = await failureRes.json();
        
        // Convert failure status array to object for easier access
        const failureStatusObj = {};
        if (failureStatus.success && failureStatus.failingServices) {
            failureStatus.failingServices.forEach(fs => {
                failureStatusObj[fs.service] = {
                    duration: fs.duration,
                    formattedDuration: fs.formattedDuration,
                    startTime: fs.startTime
                };
            });
        }
        
        updateDashboard({
            metrics,
            alerts: alerts.alerts || [],
            anomalies: anomalies.anomalies || [],
            recoveryActions: recovery.actions || [],
            failureStatus: failureStatusObj
        });
        
        // Render services
        renderServices(services, metrics);
        
        // Initialize dependency map (with delay to ensure DOM is ready)
        setTimeout(() => {
            initDependencyMap(services, metrics);
        }, 200);
    } catch (error) {
        console.error('Error fetching initial data:', error);
    }
}

function updateDashboard(data) {
    if (data.metrics) {
        updateServices(data.metrics);
    }
    if (data.alerts) {
        updateAlerts(data.alerts);
    }
    if (data.anomalies) {
        updateAnomalies(data.anomalies);
    }
    if (data.recoveryActions) {
        updateRecoveryActions(data.recoveryActions);
    }
    if (data.metrics) {
        updateDependencyMap(data.metrics);
    }
    if (data.failureStatus) {
        updateFailureStatus(data.failureStatus);
    }
}

function renderServices(services, metrics) {
    const grid = document.getElementById('servicesGrid');
    grid.innerHTML = '';
    
    services.forEach(service => {
        const serviceMetrics = metrics[service.name] || {};
        const card = createServiceCard(service, serviceMetrics);
        grid.appendChild(card);
        servicesData[service.name] = { service, metrics: serviceMetrics };
    });
}

function createServiceCard(service, metrics) {
    const card = document.createElement('div');
    card.className = `service-card ${getStatusClass(service.status, metrics)}`;
    card.id = `service-${service.name}`;
    
    const statusClass = getStatusBadgeClass(service.status, metrics);
    const statusText = getStatusText(service.status, metrics);
    
    card.innerHTML = `
        <div class="service-header">
            <span class="service-name">${service.name}</span>
            <span class="service-status ${statusClass}">${statusText}</span>
        </div>
        <div class="service-metrics">
            <div class="metric">
                <span class="metric-label">CPU</span>
                <span class="metric-value">${metrics.cpu?.toFixed(1) || 0}%</span>
                <div class="metric-bar">
                    <div class="metric-bar-fill cpu" style="width: ${Math.min(metrics.cpu || 0, 100)}%"></div>
                </div>
            </div>
            <div class="metric">
                <span class="metric-label">Memory</span>
                <span class="metric-value">${metrics.memory?.toFixed(0) || 0}MB</span>
                <div class="metric-bar">
                    <div class="metric-bar-fill memory" style="width: ${Math.min((metrics.memory || 0) / 3, 100)}%"></div>
                </div>
            </div>
            <div class="metric">
                <span class="metric-label">Error Rate</span>
                <span class="metric-value">${metrics.errorRate?.toFixed(1) || 0}%</span>
                <div class="metric-bar">
                    <div class="metric-bar-fill error" style="width: ${Math.min(metrics.errorRate || 0, 100)}%"></div>
                </div>
            </div>
            <div class="metric">
                <span class="metric-label">Response Time</span>
                <span class="metric-value">${metrics.responseTime?.toFixed(0) || 0}ms</span>
            </div>
        </div>
        <div class="service-actions">
            <button class="btn-small btn-restart" onclick="restartService('${service.name}')">
                🔄 Restart
            </button>
        </div>
        <div class="service-chart">
            <canvas id="chart-${service.name}"></canvas>
        </div>
    `;
    
    // Initialize chart
    setTimeout(() => {
        initServiceChart(service.name);
    }, 100);
    
    return card;
}

function initServiceChart(serviceName) {
    const canvas = document.getElementById(`chart-${serviceName}`);
    if (!canvas) return;
    
    const ctx = canvas.getContext('2d');
    
    if (charts[serviceName]) {
        charts[serviceName].destroy();
    }
    
    charts[serviceName] = new Chart(ctx, {
        type: 'line',
        data: {
            labels: [],
            datasets: [
                {
                    label: 'CPU %',
                    data: [],
                    borderColor: '#4299e1',
                    backgroundColor: 'rgba(66, 153, 225, 0.1)',
                    tension: 0.4,
                    yAxisID: 'y'
                },
                {
                    label: 'Memory MB',
                    data: [],
                    borderColor: '#48bb78',
                    backgroundColor: 'rgba(72, 187, 120, 0.1)',
                    tension: 0.4,
                    yAxisID: 'y1'
                }
            ]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    display: false
                }
            },
            scales: {
                y: {
                    beginAtZero: true,
                    max: 100,
                    display: false
                },
                y1: {
                    beginAtZero: true,
                    display: false
                },
                x: {
                    display: false
                }
            },
            elements: {
                point: {
                    radius: 0
                }
            }
        }
    });
}

function updateServices(metrics) {
    Object.keys(metrics).forEach(serviceName => {
        const serviceData = servicesData[serviceName];
        if (!serviceData) return;
        
        const metric = metrics[serviceName];
        const card = document.getElementById(`service-${serviceName}`);
        if (!card) return;
        
        // Update status
        const statusClass = getStatusClass(metric.status, metric);
        card.className = `service-card ${statusClass}`;
        
        // Update metrics
        const cpuValue = card.querySelector('.metric-value');
        if (cpuValue) {
            cpuValue.textContent = `${metric.cpu?.toFixed(1) || 0}%`;
        }
        
        const cpuBar = card.querySelector('.metric-bar-fill.cpu');
        if (cpuBar) {
            cpuBar.style.width = `${Math.min(metric.cpu || 0, 100)}%`;
        }
        
        const memoryValue = card.querySelectorAll('.metric-value')[1];
        if (memoryValue) {
            memoryValue.textContent = `${metric.memory?.toFixed(0) || 0}MB`;
        }
        
        const memoryBar = card.querySelector('.metric-bar-fill.memory');
        if (memoryBar) {
            memoryBar.style.width = `${Math.min((metric.memory || 0) / 3, 100)}%`;
        }
        
        const errorValue = card.querySelectorAll('.metric-value')[2];
        if (errorValue) {
            errorValue.textContent = `${metric.errorRate?.toFixed(1) || 0}%`;
        }
        
        const errorBar = card.querySelector('.metric-bar-fill.error');
        if (errorBar) {
            errorBar.style.width = `${Math.min(metric.errorRate || 0, 100)}%`;
        }
        
        const responseTimeValue = card.querySelectorAll('.metric-value')[3];
        if (responseTimeValue) {
            responseTimeValue.textContent = `${metric.responseTime?.toFixed(0) || 0}ms`;
        }
        
        // Update chart
        if (charts[serviceName]) {
            const chart = charts[serviceName];
            const now = new Date().toLocaleTimeString();
            
            chart.data.labels.push(now);
            chart.data.datasets[0].data.push(metric.cpu || 0);
            chart.data.datasets[1].data.push(metric.memory || 0);
            
            // Keep only last 30 data points
            if (chart.data.labels.length > 30) {
                chart.data.labels.shift();
                chart.data.datasets[0].data.shift();
                chart.data.datasets[1].data.shift();
            }
            
            chart.update('none');
        }
        
        // Update status badge
        const statusBadge = card.querySelector('.service-status');
        if (statusBadge) {
            const statusText = getStatusText(metric.status, metric);
            statusBadge.textContent = statusText;
            statusBadge.className = `service-status ${getStatusBadgeClass(metric.status, metric)}`;
        }
    });
}

function getStatusClass(status, metrics) {
    // Failed services always show red
    if (status === 'failed') return 'failed';
    
    // Deploying/restarting always show blue
    if (status === 'deploying' || status === 'restarting') return 'deploying';
    
    // For healthy services, check metrics to show warning/critical if needed
    // This allows healthy services to show yellow/red if they have performance issues
    if (status === 'healthy' || !status) {
        // Check for critical conditions first
        if (metrics.cpu > 80 || metrics.memory > 250 || metrics.errorRate > 10) return 'critical';
        // Check for warning conditions
        if (metrics.cpu > 60 || metrics.memory > 200 || metrics.errorRate > 5) return 'warning';
    }
    
    // Default to healthy (green)
    return 'healthy';
}

function getStatusBadgeClass(status, metrics) {
    // Failed services always show red
    if (status === 'failed') return 'failed';
    
    // Deploying/restarting always show blue
    if (status === 'deploying' || status === 'restarting') return 'deploying';
    
    // For healthy services, check metrics to show warning/critical if needed
    // This allows healthy services to show yellow/red if they have performance issues
    if (status === 'healthy' || !status) {
        // Check for critical conditions first
        if (metrics.cpu > 80 || metrics.memory > 250 || metrics.errorRate > 10) return 'critical';
        // Check for warning conditions
        if (metrics.cpu > 60 || metrics.memory > 200 || metrics.errorRate > 5) return 'warning';
    }
    
    // Default to healthy (green)
    return 'healthy';
}

function getStatusText(status, metrics) {
    // Failed services always show "failed"
    if (status === 'failed') return 'failed';
    
    // Deploying/restarting show their status
    if (status === 'deploying' || status === 'restarting') return status;
    
    // For healthy services, check metrics to show warning/critical text
    if (status === 'healthy' || !status) {
        // Check for critical conditions first
        if (metrics.cpu > 80 || metrics.memory > 250 || metrics.errorRate > 10) return 'critical';
        // Check for warning conditions
        if (metrics.cpu > 60 || metrics.memory > 200 || metrics.errorRate > 5) return 'warning';
    }
    
    // Default to healthy
    return 'healthy';
}

function updateAlerts(alerts) {
    const container = document.getElementById('alertsList');
    if (alerts.length === 0) {
        container.innerHTML = '<div class="no-data">No active alerts</div>';
        return;
    }
    
    // Sort by most recent first (timestamp descending)
    const sortedAlerts = [...alerts].sort((a, b) => b.timestamp - a.timestamp);
    
    container.innerHTML = sortedAlerts.map(alert => `
        <div class="alert-item ${alert.severity}">
            <div class="alert-header">
                <span class="alert-service">${alert.service}</span>
                <span class="alert-severity ${alert.severity}">${alert.severity}</span>
            </div>
            <div class="alert-message">${alert.message}</div>
            <div class="alert-time">${formatTime(alert.timestamp)}</div>
        </div>
    `).join('');
}

function updateAnomalies(anomalies) {
    const container = document.getElementById('anomaliesList');
    if (anomalies.length === 0) {
        container.innerHTML = '<div class="no-data">No anomalies detected</div>';
        return;
    }
    
    // Sort by most recent first (timestamp descending)
    const sortedAnomalies = [...anomalies].sort((a, b) => b.timestamp - a.timestamp);
    
    container.innerHTML = sortedAnomalies.map(anomaly => `
        <div class="anomaly-item">
            <div class="anomaly-header">
                <span class="anomaly-service">${anomaly.service}</span>
                <span class="anomaly-type">${anomaly.type}</span>
            </div>
            <div class="anomaly-message">${anomaly.message}</div>
            <div class="anomaly-time">${formatTime(anomaly.timestamp)}</div>
        </div>
    `).join('');
}

function updateRecoveryActions(actions) {
    const container = document.getElementById('recoveryActions');
    if (actions.length === 0) {
        container.innerHTML = '<div class="no-data">No recent recovery actions</div>';
        return;
    }
    
    // Sort by most recent first (timestamp descending)
    const sortedActions = [...actions].sort((a, b) => b.timestamp - a.timestamp).slice(0, 10);
    container.innerHTML = sortedActions.map(action => `
        <div class="recovery-item">
            <div class="recovery-header">
                <span class="recovery-service">${action.service}</span>
                <span class="recovery-status status-${action.status}">${action.status}</span>
            </div>
            <div class="recovery-message">${action.message}</div>
            <div class="recovery-time">${formatTime(action.timestamp)}</div>
        </div>
    `).join('');
}

function formatTime(timestamp) {
    const date = new Date(timestamp);
    const now = new Date();
    const diff = now - date;
    
    if (diff < 60000) return 'Just now';
    if (diff < 3600000) return `${Math.floor(diff / 60000)}m ago`;
    return date.toLocaleTimeString();
}

async function restartService(serviceName) {
    try {
        const response = await fetch(`/api/services/${serviceName}/restart`, {
            method: 'POST'
        });
        const data = await response.json();
        if (data.success) {
            console.log(`Service ${serviceName} restart initiated`);
        }
    } catch (error) {
        console.error('Error restarting service:', error);
    }
}

async function deployAllServices() {
    const btn = document.getElementById('deployBtn');
    btn.disabled = true;
    btn.textContent = 'Deploying...';
    
    try {
        const response = await fetch('/api/deploy', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ serviceName: 'all' })
        });
        const data = await response.json();
        if (data.success) {
            console.log('Deployment initiated');
        }
    } catch (error) {
        console.error('Error deploying:', error);
    } finally {
        setTimeout(() => {
            btn.disabled = false;
            btn.textContent = '🚀 Deploy All Services';
        }, 5000);
    }
}

// Dependency Map Functions
function initDependencyMap(services, metrics) {
    const container = document.getElementById('dependencyMap');
    if (!container) {
        // Retry after a short delay if container not ready
        setTimeout(() => initDependencyMap(services, metrics), 100);
        return;
    }
    
    if (typeof vis === 'undefined') {
        console.warn('Vis.js not loaded, dependency map will not be available');
        return;
    }

    // Define dependency relationships
    const dependencies = {
        'api-gateway': ['user-service', 'auth-service', 'payment-service'],
        'user-service': ['auth-service'],
        'payment-service': ['auth-service'],
        'notification-service': ['user-service'],
        'auth-service': [],
        'analytics-service': []
    };

    // Create nodes
    const nodesArray = services.map(service => ({
        id: service.name,
        label: service.name,
        color: getNodeColor(service.status, metrics[service.name] || {}),
        shape: 'box',
        font: { size: 14, face: 'Arial' }
    }));

    const nodes = new vis.DataSet(nodesArray);

    // Create edges
    const edgesArray = [];
    Object.keys(dependencies).forEach(from => {
        dependencies[from].forEach(to => {
            edgesArray.push({
                from: from,
                to: to,
                arrows: 'to',
                color: { color: '#718096' }
            });
        });
    });

    const edges = new vis.DataSet(edgesArray);

    dependencyData.nodes = nodes;
    dependencyData.edges = edges;

    const data = { nodes, edges };
    const options = {
        layout: {
            hierarchical: {
                direction: 'UD',
                sortMethod: 'directed',
                nodeSpacing: 150,
                levelSeparation: 200
            }
        },
        physics: {
            enabled: false
        },
        interaction: {
            dragNodes: false,
            zoomView: false,
            dragView: false,
            selectConnectedEdges: false,
            keyboard: false,
            multiselect: false,
            navigationButtons: false
        },
        configure: {
            enabled: false
        }
    };

    dependencyNetwork = new vis.Network(container, data, options);
    
    // Lock the view and prevent any zoom/pan changes
    dependencyNetwork.on('stabilizationEnd', () => {
        dependencyNetwork.moveTo({
            scale: 1,
            position: { x: 0, y: 0 }
        });
    });
    
    // Prevent zoom with mouse wheel
    container.addEventListener('wheel', (e) => {
        e.preventDefault();
    }, { passive: false });
    
    // Prevent context menu
    container.addEventListener('contextmenu', (e) => {
        e.preventDefault();
    });
}

function updateDependencyMap(metrics) {
    if (!dependencyData.nodes || !dependencyData.edges) return;

    // Update node colors based on current status
    const allServices = Object.keys(metrics);
    allServices.forEach(serviceName => {
        const metric = metrics[serviceName];
        const newColor = getNodeColor(metric.status, metric);
        dependencyData.nodes.update({
            id: serviceName,
            color: newColor
        });
    });

    // Reset all edge colors first
    const allEdges = dependencyData.edges.get();
    allEdges.forEach(edge => {
        dependencyData.edges.update({
            id: edge.id,
            color: { color: '#718096' }
        });
    });

    // Highlight impacted downstream services
    const failedServices = allServices.filter(name => metrics[name].status === 'failed');
    failedServices.forEach(failedService => {
        highlightImpactedServices(failedService);
    });
    
    // Keep the view locked (prevent zoom/pan drift)
    if (dependencyNetwork) {
        dependencyNetwork.moveTo({
            scale: 1,
            position: { x: 0, y: 0 },
            animation: false
        });
    }
}

function highlightImpactedServices(failedService) {
    if (!dependencyData.edges) return;
    
    // Find all services that depend on the failed service
    const dependencies = {
        'api-gateway': ['user-service', 'auth-service', 'payment-service'],
        'user-service': ['auth-service'],
        'payment-service': ['auth-service'],
        'notification-service': ['user-service']
    };

    const impacted = [];
    Object.keys(dependencies).forEach(service => {
        if (dependencies[service].includes(failedService)) {
            impacted.push(service);
        }
    });

    // Update edge colors to highlight impact
    const allEdges = dependencyData.edges.get();
    allEdges.forEach(edge => {
        if (edge.to === failedService || impacted.includes(edge.from)) {
            dependencyData.edges.update({
                id: edge.id,
                color: { color: '#ef4444', highlight: '#dc2626' }
            });
        }
    });
}

function getNodeColor(status, metrics) {
    if (status === 'failed') {
        return { background: '#ef4444', border: '#dc2626', highlight: { background: '#dc2626' } };
    }
    if (status === 'deploying' || status === 'restarting') {
        return { background: '#4299e1', border: '#3182ce', highlight: { background: '#3182ce' } };
    }
    if (metrics.cpu > 80 || metrics.memory > 250 || metrics.errorRate > 10) {
        return { background: '#f56565', border: '#e53e3e', highlight: { background: '#e53e3e' } };
    }
    if (metrics.cpu > 60 || metrics.memory > 200 || metrics.errorRate > 5) {
        return { background: '#ed8936', border: '#dd6b20', highlight: { background: '#dd6b20' } };
    }
    return { background: '#48bb78', border: '#38a169', highlight: { background: '#38a169' } };
}

// Chaos Engineering Function
async function injectChaos() {
    const btn = document.getElementById('chaosBtn');
    btn.disabled = true;
    btn.textContent = 'Injecting...';
    
    try {
        const response = await fetch('/api/chaos', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            }
        });
        const data = await response.json();
        if (data.success) {
            // Show notification
            showNotification(data.message, 'info');
            console.log('Chaos injected:', data);
        } else {
            showNotification(data.message || 'Failed to inject chaos', 'error');
        }
    } catch (error) {
        console.error('Error injecting chaos:', error);
        showNotification('Error injecting chaos', 'error');
    } finally {
        setTimeout(() => {
            btn.disabled = false;
            btn.textContent = '🔥 Inject Chaos';
        }, 3000);
    }
}

function showNotification(message, type = 'info') {
    // Create a temporary notification element
    const notification = document.createElement('div');
    notification.className = `notification notification-${type}`;
    notification.textContent = message;
    notification.style.cssText = `
        position: fixed;
        top: 20px;
        right: 20px;
        background: ${type === 'error' ? '#ef4444' : '#4299e1'};
        color: white;
        padding: 15px 20px;
        border-radius: 8px;
        box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1);
        z-index: 10000;
        animation: slideIn 0.3s ease-out;
    `;
    
    document.body.appendChild(notification);
    
    setTimeout(() => {
        notification.style.animation = 'slideOut 0.3s ease-out';
        setTimeout(() => {
            document.body.removeChild(notification);
        }, 300);
    }, 5000);
}

// Add CSS animations for notifications
const style = document.createElement('style');
style.textContent = `
    @keyframes slideIn {
        from {
            transform: translateX(400px);
            opacity: 0;
        }
        to {
            transform: translateX(0);
            opacity: 1;
        }
    }
    @keyframes slideOut {
        from {
            transform: translateX(0);
            opacity: 1;
        }
        to {
            transform: translateX(400px);
            opacity: 0;
        }
    }
`;
document.head.appendChild(style);

// Failure Status Functions
function updateFailureStatus(failureStatus) {
    const container = document.getElementById('failureStatusList');
    if (!container) return;
    
    const failingServices = Object.keys(failureStatus);
    
    if (failingServices.length === 0) {
        container.innerHTML = '<div class="no-data">No services currently failing</div>';
        return;
    }
    
    // Sort by duration (longest failing first) to show most critical at top
    const sortedServices = failingServices.sort((a, b) => {
        return failureStatus[b].duration - failureStatus[a].duration;
    });
    
    container.innerHTML = sortedServices.map(serviceName => {
        const status = failureStatus[serviceName];
        const startTime = status.startTime || (Date.now() - status.duration);
        return `
            <div class="failure-status-item">
                <div class="failure-status-header">
                    <span class="failure-service">${serviceName}</span>
                    <span class="failure-duration">${status.formattedDuration}</span>
                </div>
                <div class="failure-message">Service has been failing since ${formatTime(startTime)}</div>
            </div>
        `;
    }).join('');
}

// Alert Configuration Functions
let alertConfig = null;
let notificationConfig = null;

async function loadAlertConfig() {
    try {
        const [alertRes, notificationRes] = await Promise.all([
            fetch('/api/alert-config'),
            fetch('/api/notification-config')
        ]);
        
        const alertData = await alertRes.json();
        const notificationData = await notificationRes.json();
        
        if (alertData.success) {
            alertConfig = alertData.config;
            populateConfigForm(alertData.config);
        }
        
        if (notificationData.success) {
            notificationConfig = notificationData.config;
            populateNotificationConfigForm(notificationData.config);
        }
    } catch (error) {
        console.error('Error loading alert config:', error);
    }
}

function populateConfigForm(config) {
    if (!config) return;
    
    document.getElementById('recipientName').value = config.recipient?.name || '';
    document.getElementById('recipientEmail').value = config.recipient?.email || '';
    document.getElementById('recipientPhone').value = config.recipient?.phone || '';
    
    // Convert threshold to appropriate unit
    const threshold = config.threshold || 60000;
    if (threshold >= 60000) {
        document.getElementById('failureThreshold').value = threshold / 60000;
        document.getElementById('thresholdUnit').value = 'm';
    } else if (threshold >= 1000) {
        document.getElementById('failureThreshold').value = threshold / 1000;
        document.getElementById('thresholdUnit').value = 's';
    } else {
        document.getElementById('failureThreshold').value = threshold;
        document.getElementById('thresholdUnit').value = 'ms';
    }
}

function populateNotificationConfigForm(config) {
    if (!config) return;
    
    // Email configuration
    document.getElementById('emailEnabled').checked = config.email?.enabled || false;
    toggleEmailConfig();
    
    if (config.email) {
        document.getElementById('emailService').value = config.email.service || 'gmail';
        document.getElementById('emailFrom').value = config.email.from || '';
        // Don't populate password for security
    }
    
    // SMS configuration
    document.getElementById('smsEnabled').checked = config.sms?.enabled || false;
    toggleSMSConfig();
    
    if (config.sms) {
        document.getElementById('twilioFromNumber').value = config.sms.fromNumber || '';
        // Don't populate API keys for security
    }
}

function toggleEmailConfig() {
    const enabled = document.getElementById('emailEnabled').checked;
    const section = document.getElementById('emailConfigSection');
    section.style.display = enabled ? 'block' : 'none';
}

function toggleSMSConfig() {
    const enabled = document.getElementById('smsEnabled').checked;
    const section = document.getElementById('smsConfigSection');
    section.style.display = enabled ? 'block' : 'none';
}

function updateThresholdValue() {
    const unit = document.getElementById('thresholdUnit').value;
    const input = document.getElementById('failureThreshold');
    const currentValue = parseFloat(input.value) || 0;
    
    // Convert current value to milliseconds based on unit
    let msValue = currentValue;
    if (unit === 's') {
        msValue = currentValue * 1000;
    } else if (unit === 'm') {
        msValue = currentValue * 60000;
    }
    
    // Update the value when switching units to maintain the same threshold
    if (currentValue > 0) {
        if (unit === 's') {
            input.value = msValue / 1000;
        } else if (unit === 'm') {
            input.value = msValue / 60000;
        } else {
            input.value = msValue;
        }
    }
}

function openAlertConfigModal() {
    const modal = document.getElementById('alertConfigModal');
    modal.classList.add('show');
    loadAlertConfig();
}

function closeAlertConfigModal() {
    const modal = document.getElementById('alertConfigModal');
    modal.classList.remove('show');
}

async function saveAlertConfig(event) {
    event.preventDefault();
    
    const recipientData = {
        recipient: {
            name: document.getElementById('recipientName').value,
            email: document.getElementById('recipientEmail').value,
            phone: document.getElementById('recipientPhone').value
        },
        threshold: (() => {
            const value = parseFloat(document.getElementById('failureThreshold').value);
            const unit = document.getElementById('thresholdUnit').value;
            
            if (unit === 's') {
                return value * 1000;
            } else if (unit === 'm') {
                return value * 60000;
            } else {
                return value;
            }
        })()
    };
    
    const notificationData = {
        email: {
            enabled: document.getElementById('emailEnabled').checked,
            service: document.getElementById('emailService').value,
            auth: {
                user: document.getElementById('emailUser').value,
                pass: document.getElementById('emailPassword').value
            },
            from: document.getElementById('emailFrom').value
        },
        sms: {
            enabled: document.getElementById('smsEnabled').checked,
            accountSid: document.getElementById('twilioAccountSid').value,
            authToken: document.getElementById('twilioAuthToken').value,
            fromNumber: document.getElementById('twilioFromNumber').value
        }
    };
    
    try {
        const [alertRes, notificationRes] = await Promise.all([
            fetch('/api/alert-config', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(recipientData)
            }),
            fetch('/api/notification-config', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(notificationData)
            })
        ]);
        
        const alertData = await alertRes.json();
        const notificationDataResult = await notificationRes.json();
        
        if (alertData.success && notificationDataResult.success) {
            showNotification('Configuration saved successfully!', 'info');
            closeAlertConfigModal();
            alertConfig = alertData.config;
            notificationConfig = notificationDataResult.config;
        } else {
            const errorMsg = alertData.message || notificationDataResult.message || 'Failed to save configuration';
            showNotification(errorMsg, 'error');
        }
    } catch (error) {
        console.error('Error saving config:', error);
        showNotification('Error saving configuration', 'error');
    }
}

// Close modal when clicking outside
window.onclick = function(event) {
    const modal = document.getElementById('alertConfigModal');
    if (event.target === modal) {
        closeAlertConfigModal();
    }
}

// Add staggered animation to cards
function animateCards() {
    const cards = document.querySelectorAll('.card');
    cards.forEach((card, index) => {
        card.style.animationDelay = `${index * 0.1}s`;
        card.classList.add('fade-in-up');
    });
}

// Prevent body scroll when scrolling inside monitoring boxes
function preventBodyScrollOnBoxes() {
    const scrollableBoxes = [
        'alertsList',
        'anomaliesList',
        'recoveryActions',
        'failureStatusList'
    ];
    
    scrollableBoxes.forEach(boxId => {
        const box = document.getElementById(boxId);
        if (box) {
            box.addEventListener('wheel', (e) => {
                const isScrollingDown = e.deltaY > 0;
                const isScrollingUp = e.deltaY < 0;
                const isAtTop = box.scrollTop === 0;
                const isAtBottom = box.scrollTop + box.clientHeight >= box.scrollHeight - 1;
                
                // Prevent body scroll if we can still scroll in the box
                if ((isScrollingDown && !isAtBottom) || (isScrollingUp && !isAtTop)) {
                    e.stopPropagation();
                }
            }, { passive: false });
            
            box.addEventListener('touchmove', (e) => {
                const isScrollingDown = e.touches[0].clientY < e.targetTouches[0].clientY;
                const isScrollingUp = e.touches[0].clientY > e.targetTouches[0].clientY;
                const isAtTop = box.scrollTop === 0;
                const isAtBottom = box.scrollTop + box.clientHeight >= box.scrollHeight - 1;
                
                if ((isScrollingDown && !isAtBottom) || (isScrollingUp && !isAtTop)) {
                    e.stopPropagation();
                }
            }, { passive: false });
        }
    });
}

// Initialize
document.addEventListener('DOMContentLoaded', () => {
    // Add loading animation
    document.body.style.opacity = '0';
    setTimeout(() => {
        document.body.style.transition = 'opacity 0.5s ease-in';
        document.body.style.opacity = '1';
    }, 100);
    
    initWebSocket();
    fetchInitialData();
    setInterval(fetchInitialData, 5000); // Fallback polling
    
    document.getElementById('deployBtn').addEventListener('click', deployAllServices);
    document.getElementById('chaosBtn').addEventListener('click', injectChaos);
    document.getElementById('alertConfigBtn').addEventListener('click', openAlertConfigModal);
    document.getElementById('alertConfigForm').addEventListener('submit', saveAlertConfig);
    
    // Load initial config
    loadAlertConfig();
    
    // Animate cards on load
    setTimeout(animateCards, 300);
    
    // Prevent body scroll when scrolling in boxes
    setTimeout(preventBodyScrollOnBoxes, 500);
});

