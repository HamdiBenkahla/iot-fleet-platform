import { Request, Response, NextFunction } from 'express';

/**
 * In production, this would validate against a database or use JWT
 */
export function authenticate(req: Request, res: Response, next: NextFunction) {
  const apiKey = req.headers['x-api-key'];
  
  // For demo purposes - in production, validate against stored keys
  const validApiKey = process.env.API_KEY || 'demo-api-key';
  
  if (!apiKey || apiKey !== validApiKey) {
    return res.status(401).json({
      success: false,
      error: 'Unauthorized: Invalid or missing API key',
      timestamp: new Date().toISOString(),
    });
  }
  
  next();
}

/**
 * Device ID validation middleware
 */
export function validateDeviceId(req: Request, res: Response, next: NextFunction) {
  const { deviceId } = req.params;
  
  if (!deviceId || deviceId.trim().length === 0) {
    return res.status(400).json({
      success: false,
      error: 'Device ID is required',
      timestamp: new Date().toISOString(),
    });
  }
  
  // Basic format validation (alphanumeric, hyphens, underscores)
  const deviceIdPattern = /^[a-zA-Z0-9_-]+$/;
  if (!deviceIdPattern.test(deviceId)) {
    return res.status(400).json({
      success: false,
      error: 'Invalid device ID format',
      timestamp: new Date().toISOString(),
    });
  }
  
  next();
}
