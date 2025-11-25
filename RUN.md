# How to Run the Self-Aware Infrastructure System

## Step-by-Step Instructions

### Step 1: Install Node.js
Make sure you have Node.js installed (version 14 or higher).
Check by running:
```bash
node --version
npm --version
```

### Step 2: Install Dependencies
Open a terminal in the project directory and run:
```bash
npm install
```

This will install:
- express (web server)
- ws (WebSocket)
- cors (CORS middleware)

### Step 3: Start the Server
Run:
```bash
npm start
```

You should see:
```
🚀 Self-Aware Infrastructure Monitoring System
📊 Dashboard: http://localhost:3000
🔌 WebSocket: ws://localhost:3000

📡 Monitoring 6 microservices...
```

### Step 4: Open the Dashboard
Open your web browser and go to:
```
http://localhost:3000
```

## What You'll See

1. **Dashboard** with 6 service cards:
   - user-service
   - auth-service
   - payment-service
   - notification-service
   - analytics-service
   - api-gateway

2. **Real-time updates** every 2 seconds showing:
   - CPU usage
   - Memory usage
   - Error rates
   - Response times
   - Service status

3. **Charts** showing CPU and memory trends

4. **Alerts** when anomalies are detected

5. **Recovery actions** when services are auto-restarted

## Testing Features

### Watch Auto-Recovery
- Services will randomly fail
- The system will automatically restart them
- Watch the "Recovery Actions" section

### Trigger Manual Restart
- Click the "🔄 Restart" button on any service card
- Watch the service status change

### Zero-Downtime Deployment
- Click "🚀 Deploy All Services" button
- Watch services deploy one-by-one without downtime

### View Anomalies
- Wait a few minutes
- Watch for memory leaks, CPU spikes, and error rate increases
- See them appear in the "Detected Anomalies" section

## Troubleshooting

### Port 3000 Already in Use
```bash
# Use a different port
PORT=3001 npm start
```
Then open: `http://localhost:3001`

### Module Not Found Error
```bash
# Reinstall dependencies
rm -rf node_modules
npm install
```

### WebSocket Connection Issues
- Make sure the server is running
- Check browser console (F12) for errors
- Try refreshing the page

### No Services Showing
- Check the server console for errors
- Make sure all files are in the correct locations
- Restart the server

## Development Mode

For auto-reload during development:
```bash
npm run dev
```

(Requires nodemon to be installed)

## Stopping the Server

Press `Ctrl+C` in the terminal where the server is running.

