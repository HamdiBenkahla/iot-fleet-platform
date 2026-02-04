# API Testing Guide

## Prerequisites

- API is running at `http://localhost:3000`
- API key: `demo-api-key` (configurable in .env)

## Test Endpoints

### 1. Health Check (No Authentication Required)

```bash
curl http://localhost:3000/health
```

**Expected Response:**
```json
{
  "status": "healthy",
  "uptime": 123,
  "database": "connected",
  "timestamp": "2026-02-02T12:00:00.000Z"
}
```

---

### 2. Ingest Telemetry Data

```bash
curl -X POST http://localhost:3000/api/v1/devices/device-001/telemetry \
  -H "Content-Type: application/json" \
  -H "x-api-key: demo-api-key" \
  -d '{
    "latitude": 38.7223,
    "longitude": -9.1393,
    "speed": 65.5,
    "fuel_level": 75.2,
    "temperature": 22.5,
    "humidity": 60,
    "battery_voltage": 12.6,
    "timestamp": "2026-02-02T12:00:00Z"
  }'
```

**Expected Response (201):**
```json
{
  "success": true,
  "data": {
    "device_id": "device-001",
    "recorded_at": "2026-02-02T12:00:00.000Z",
    "server_timestamp": "2026-02-02T12:00:01.234Z",
    "location": {
      "latitude": 38.7223,
      "longitude": -9.1393
    },
    "sensors": {
      "speed": 65.5,
      "fuel_level": 75.2,
      "temperature": 22.5,
      "humidity": 60,
      "battery_voltage": 12.6
    }
  },
  "timestamp": "2026-02-02T12:00:01.234Z"
}
```

---

### 3. Get Latest Telemetry

```bash
curl http://localhost:3000/api/v1/devices/device-001/latest \
  -H "x-api-key: demo-api-key"
```

**Expected Response (200):**
```json
{
  "success": true,
  "data": {
    "device_id": "device-001",
    "recorded_at": "2026-02-02T12:00:00.000Z",
    "latitude": 38.7223,
    "longitude": -9.1393,
    "speed": 65.5,
    "fuel_level": 75.2
  },
  "timestamp": "2026-02-02T12:00:02.000Z"
}
```

---

### 4. Get Telemetry History

```bash
# Get last 10 records
curl "http://localhost:3000/api/v1/devices/device-001/history?limit=10" \
  -H "x-api-key: demo-api-key"

# Get records in time range
curl "http://localhost:3000/api/v1/devices/device-001/history?start_time=2026-02-01T00:00:00Z&end_time=2026-02-02T23:59:59Z&limit=100" \
  -H "x-api-key: demo-api-key"
```

**Expected Response (200):**
```json
{
  "success": true,
  "data": {
    "device_id": "device-001",
    "records": [
      {
        "device_id": "device-001",
        "recorded_at": "2026-02-02T12:00:00.000Z",
        "latitude": 38.7223,
        "longitude": -9.1393,
        "speed": 65.5
      }
    ],
    "count": 1
  },
  "timestamp": "2026-02-02T12:00:03.000Z"
}
```

---

### 5. Get Statistics

```bash
curl "http://localhost:3000/api/v1/devices/device-001/stats?start_time=2026-02-01T00:00:00Z&end_time=2026-02-02T23:59:59Z" \
  -H "x-api-key: demo-api-key"
```

**Expected Response (200):**
```json
{
  "success": true,
  "data": {
    "device_id": "device-001",
    "period": {
      "start": "2026-02-01T00:00:00Z",
      "end": "2026-02-02T23:59:59Z"
    },
    "statistics": {
      "total_records": "156",
      "avg_speed": "62.34",
      "max_speed": "95.20",
      "avg_fuel_level": "68.45",
      "min_fuel_level": "42.10",
      "avg_temperature": "23.50"
    }
  },
  "timestamp": "2026-02-02T12:00:04.000Z"
}
```

---

## Error Cases

### 1. Missing API Key (401)

```bash
curl -X POST http://localhost:3000/api/v1/devices/device-001/telemetry \
  -H "Content-Type: application/json" \
  -d '{"latitude": 38.7223, "longitude": -9.1393}'
```

**Response:**
```json
{
  "success": false,
  "error": "Unauthorized: Invalid or missing API key",
  "timestamp": "2026-02-02T12:00:00.000Z"
}
```

---

### 2. Invalid Latitude (400)

```bash
curl -X POST http://localhost:3000/api/v1/devices/device-001/telemetry \
  -H "Content-Type: application/json" \
  -H "x-api-key: demo-api-key" \
  -d '{"latitude": 95, "longitude": -9.1393}'
```

**Response:**
```json
{
  "success": false,
  "error": "Validation failed",
  "details": [
    {
      "field": "latitude",
      "message": "Latitude must be <= 90"
    }
  ],
  "timestamp": "2026-02-02T12:00:00.000Z"
}
```

---

### 3. Device Not Found (404)

```bash
curl http://localhost:3000/api/v1/devices/non-existent-device/latest \
  -H "x-api-key: demo-api-key"
```

**Response:**
```json
{
  "success": false,
  "error": "No telemetry found for device non-existent-device",
  "timestamp": "2026-02-02T12:00:00.000Z"
}
```

---

## Bulk Testing Script

```bash
#!/bin/bash

API_KEY="demo-api-key"
BASE_URL="http://localhost:3000"

# Generate random telemetry for device-001
for i in {1..10}; do
  LAT=$(echo "38.72 + ($RANDOM % 100) / 10000" | bc)
  LNG=$(echo "-9.13 + ($RANDOM % 100) / 10000" | bc)
  SPEED=$(($RANDOM % 100))
  
  curl -X POST "$BASE_URL/api/v1/devices/device-001/telemetry" \
    -H "Content-Type: application/json" \
    -H "x-api-key: $API_KEY" \
    -d "{
      \"latitude\": $LAT,
      \"longitude\": $LNG,
      \"speed\": $SPEED,
      \"fuel_level\": 75.2,
      \"temperature\": 22.5
    }"
  
  echo ""
  sleep 1
done

echo "✅ Generated 10 telemetry records"
```

---

## Performance Testing

```bash
# Using Apache Bench
ab -n 1000 -c 10 -T 'application/json' -H 'x-api-key: demo-api-key' \
  -p telemetry.json \
  http://localhost:3000/api/v1/devices/device-001/telemetry

# Using wrk
wrk -t4 -c100 -d30s --latency http://localhost:3000/health
```

---

## Monitoring Health

```bash
# Continuous health check
watch -n 2 'curl -s http://localhost:3000/health | jq'
```
