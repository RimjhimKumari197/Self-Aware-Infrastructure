# Quick Start Guide

## Installation

```bash
# Install dependencies
npm install
```

## Running the System

```bash
# Start the server
npm start
```

The system will start on `http://localhost:3000`

## What You'll See

1. **Dashboard** at `http://localhost:3000`
   - Real-time service health
   - CPU and memory charts
   - Active alerts
   - Recovery actions
   - Detected anomalies

2. **6 Simulated Microservices**:
   - user-service
   - auth-service
   - payment-service
   - notification-service
   - analytics-service
   - api-gateway

## Features to Try

1. **Watch for Anomalies**: Services will randomly experience:
   - Memory leaks (gradual increase)
   - CPU spikes
   - High error rates
   - Service failures

2. **Auto-Recovery**: The system will automatically:
   - Restart failed services
   - Recover from memory leaks
   - Handle CPU spikes

3. **Manual Actions**:
   - Click "🔄 Restart" on any service card
   - Click "🚀 Deploy All Services" for zero-downtime deployment

4. **Real-time Updates**: 
   - WebSocket connection for instant updates
   - Charts update every 2 seconds
   - Alerts appear immediately

## API Endpoints

- `GET /api/health` - Service health
- `GET /api/metrics` - All metrics
- `GET /api/services` - Service list
- `GET /api/alerts` - Active alerts
- `POST /api/services/:name/restart` - Restart service
- `POST /api/deploy` - Deploy all services

## Troubleshooting

**Port already in use?**
```bash
PORT=3001 npm start
```

**WebSocket not connecting?**
- Check browser console for errors
- Ensure firewall allows WebSocket connections
- Try refreshing the page

**Services not showing?**
- Check server console for errors
- Ensure all dependencies are installed
- Restart the server

