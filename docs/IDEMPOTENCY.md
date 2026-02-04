# Idempotency in IoT Data Ingestion

## 🎯 What Is Idempotency?

**Idempotent**: An operation that produces the same result whether you run it once or multiple times.

For IoT ingestion: **If a device sends the same telemetry data twice, it should only be stored once.**

---

## 🚨 Why It's Critical for IoT

### The Problem

IoT devices operate on unreliable networks:
- Cellular connections drop mid-send
- MQTT over spotty WiFi
- Satellite links with high latency
- Devices lose power and reconnect

When a device thinks a send failed, it **retries the same data**. Without idempotency:
```
Device sends: GPS(38.7223, -9.1393) @ 12:00:00
Network hiccup
Device retries: GPS(38.7223, -9.1393) @ 12:00:00
Network hiccup again
Device retries: GPS(38.7223, -9.1393) @ 12:00:00

Result: 3 identical records in database ❌
```

This **pollutes analytics**:
- Average speed is wrong (same datapoint counted 3x)
- Distance traveled is inflated
- Alerts fire multiple times
- Storage costs increase

---

## ✅ Our Implementation

### 1. Database Constraint

**Unique index** on `(device_id, recorded_at)`:
```sql
CREATE UNIQUE INDEX idx_telemetry_device_time_unique
  ON telemetry (device_id, recorded_at);
```

This ensures: **One device cannot have two records at the exact same timestamp.**

### 2. Idempotent Insert

**SQL with `ON CONFLICT DO UPDATE`**:
```sql
INSERT INTO telemetry (
  device_id, recorded_at, server_timestamp,
  latitude, longitude, speed, fuel_level, ...
)
VALUES ($1, $2, $3, $4, $5, $6, $7, ...)
ON CONFLICT (device_id, recorded_at) 
DO UPDATE SET
  server_timestamp = EXCLUDED.server_timestamp,
  latitude = EXCLUDED.latitude,
  longitude = EXCLUDED.longitude,
  speed = EXCLUDED.speed,
  ...
RETURNING *;
```

**What happens:**
- **First send**: Row doesn't exist → INSERT succeeds
- **Retry send**: Row exists → UPDATE with latest values
- **Result**: Always exactly 1 record

### 3. Service Layer

In `telemetry.service.ts`:
```typescript
async ingest(deviceId: string, data: TelemetryData) {
  const recordedAt = data.timestamp ? new Date(data.timestamp) : new Date();
  
  // Insert with idempotency
  const result = await this.pool.query(insertQuery, values);
  
  // Same result whether first send or retry
  return result.rows[0];
}
```

---

## 🧪 Testing Idempotency

### Test Case
```typescript
it('should handle duplicate telemetry gracefully', async () => {
  const telemetryData = {
    latitude: 38.7223,
    longitude: -9.1393,
    timestamp: '2026-02-03T12:00:00Z'
  };
  
  // Send once
  const first = await service.ingest('device-001', telemetryData);
  
  // Send again (network retry simulation)
  const second = await service.ingest('device-001', telemetryData);
  
  // Should return the same record, not create duplicate
  expect(first.recorded_at).toEqual(second.recorded_at);
  
  // Verify only 1 record exists
  const count = await pool.query(
    'SELECT COUNT(*) FROM telemetry WHERE device_id = $1',
    ['device-001']
  );
  expect(count.rows[0].count).toBe('1');
});
```

---

## 📊 Real-World Example

**Scenario**: GPS tracker in a truck

```
12:00:00 - Truck at (38.7223, -9.1393), speed 65 km/h
          Device sends → success ✅

12:00:30 - Truck at (38.7245, -9.1401), speed 68 km/h  
          Device sends → network drops
          Device retries → network drops again
          Device retries → success ✅
          
          Without idempotency: 3 records at 12:00:30
          With idempotency: 1 record at 12:00:30
```

**Impact on Analytics**:
```
Without idempotency:
- Average speed: (65 + 68 + 68 + 68) / 4 = 67.25 km/h ❌ WRONG

With idempotency:
- Average speed: (65 + 68) / 2 = 66.5 km/h ✅ CORRECT
```

---

## 🎤 Interview Talking Points

### What to Say

> "Idempotency is critical for IoT because devices operate on unreliable networks. If a GPS tracker loses cellular signal mid-send, it will retry. Without idempotency, a single datapoint becomes 3-4 duplicate records, polluting analytics and inflating storage costs.
>
> I implement idempotency with a unique constraint on `(device_id, recorded_at)` and use `ON CONFLICT DO UPDATE`. If a device resends the same timestamp, we update the existing record rather than creating a duplicate.
>
> This ensures analytics are accurate—average speed, distance traveled, and alerts all depend on clean, deduplicated data."

### If They Ask: "What if timestamps differ slightly?"

> "Good question. Device clocks can drift. If timestamps differ by milliseconds, they're treated as separate events. For ultra-precise deduplication, you'd use a hash of the full payload as an additional deduplication key, but for GPS data, timestamp precision is usually sufficient—devices sync with GPS satellites which have atomic clocks."

### If They Ask: "Why UPDATE instead of DO NOTHING?"

> "Great catch. `DO UPDATE` ensures we always have the latest data if a device sends corrected values. For example, if a device initially sends speed=65 but corrects to speed=68 in a retry, we want the corrected value. With `DO NOTHING`, we'd keep the stale data. For write-once data where corrections aren't expected, `DO NOTHING` is simpler."

---

## 🔑 Key Design Choice

**We chose `DO UPDATE` because:**
1. **Sensors can recalibrate** - a device might send corrected readings
2. **Server timestamps update** - shows when we last saw this data
3. **Safer default** - guarantees latest data wins

**Alternative: `DO NOTHING`**
```sql
ON CONFLICT (device_id, recorded_at) DO NOTHING;
```
**Use when:** Data is immutable and retries are exact duplicates (no corrections).

---

## 📈 Performance Impact

**Minimal overhead:**
- Unique index adds ~5% insert time
- `ON CONFLICT` check is O(1) with index
- Trade-off: 5% slower writes for 100% data accuracy

**Worth it?** Absolutely. Cleaning duplicate data post-ingestion is:
- Computationally expensive (scan millions of rows)
- Risky (might delete legitimate near-simultaneous events)
- Impossible to do perfectly after the fact

**Better to prevent duplicates at ingestion time.**

---

## 🚀 Production Considerations

### At Scale (10k+ writes/sec)

**Potential issue**: Lock contention on unique index during high throughput

**Solutions:**
1. **Partition by time** - TimescaleDB hypertables already do this, reducing contention
2. **Batch inserts** - Group multiple inserts in a single transaction
3. **Idempotency key** - Add a UUID generated client-side for exact deduplication

### Alternative: Idempotency Keys

```typescript
interface TelemetryData {
  idempotency_key?: string;  // UUID generated by device
  latitude: number;
  longitude: number;
  timestamp: string;
}
```

**Unique constraint**: `(device_id, idempotency_key)`

**Benefits:**
- Handles clock drift
- Handles out-of-order delivery
- Industry standard (used by Stripe, AWS)

**Our choice**: Timestamp-based is simpler and sufficient for GPS data with atomic clock sync.

---

## ✅ Summary

**Idempotency in our platform:**
- **Why**: IoT devices retry on unreliable networks
- **How**: Unique constraint + `ON CONFLICT DO UPDATE`
- **Benefit**: Prevents duplicate data, keeps analytics accurate
- **Cost**: ~5% insert overhead, worth it for data quality

**The One-Liner for Interviews:**
> "Without idempotency, network retries pollute data. I use a unique constraint on `(device_id, recorded_at)` with `ON CONFLICT DO UPDATE` so retries update existing records rather than creating duplicates."

**This is a Staff Engineer talking point.** 🔥
