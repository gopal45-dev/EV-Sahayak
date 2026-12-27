import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { connectDB } from './config/db.js';
import { stationRouter } from './routes/stations.js';
import { providerRouter } from './routes/providers.js';
import { vehicleRouter } from './routes/vehicles.js';
import { requestRouter } from './routes/requests.js';
import { unlockRouter } from './routes/unlock.js';
import { adminRouter } from './routes/admin.js';
import { featuresRouter } from './routes/features.js';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;

app.disable('x-powered-by');

// Security headers
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('X-XSS-Protection', '1; mode=block');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

// Simple in-memory rate limiter for brute-force & flood protection
const rateLimitStore = new Map();
const createRateLimiter = ({ windowMs, max, message }) => (req, res, next) => {
  const key = `${req.ip}:${req.baseUrl || req.path}`;
  const now = Date.now();
  const entry = rateLimitStore.get(key);
  if (!entry || now > entry.resetAt) {
    rateLimitStore.set(key, { count: 1, resetAt: now + windowMs });
    return next();
  }
  entry.count += 1;
  if (entry.count > max) {
    return res.status(429).json({ success: false, message });
  }
  return next();
};

app.use('/api/', createRateLimiter({
  windowMs: 60 * 1000,
  max: 120,
  message: 'Too many requests. Please slow down.'
}));

app.use('/api/admin/login', createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 10,
  message: 'Too many login attempts. Please try again in 15 minutes.'
}));

// Middleware
app.use(cors());
app.use(express.json());

// Sanitize incoming payloads against NoSQL injection ($ operators and dotted keys)
const sanitizeObject = (obj) => {
  if (!obj || typeof obj !== 'object') return;
  if (Array.isArray(obj)) {
    obj.forEach(sanitizeObject);
    return;
  }
  for (const key of Object.keys(obj)) {
    if (key.startsWith('$') || key.includes('.')) {
      delete obj[key];
    } else {
      sanitizeObject(obj[key]);
    }
  }
};

app.use((req, res, next) => {
  sanitizeObject(req.body);
  sanitizeObject(req.query);
  sanitizeObject(req.params);
  next();
});

// Routes
app.use('/api/stations', stationRouter);
app.use('/api/providers', providerRouter);
app.use('/api/vehicles', vehicleRouter);
app.use('/api/requests', requestRouter);
app.use('/api/unlock', unlockRouter);
app.use('/api/admin', adminRouter);
app.use('/api/features', featuresRouter);

// Health check
app.get('/api/health', (req, res) => {
  res.json({
    status: 'ONLINE',
    service: 'EV Sahayak API',
    version: '1.0.0',
    timestamp: new Date().toISOString()
  });
});

// Start server
const start = async () => {
  await connectDB();
  app.listen(PORT, () => {
    console.log(`🚀 EV Sahayak Backend Server running on http://localhost:${PORT}`);
  });
};

start();
