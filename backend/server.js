import 'dotenv/config';
import express from 'express';
import mongoose from 'mongoose';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import rateLimit from 'express-rate-limit';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { User } from './models/index.js';
import { requireRole } from './middleware/auth.js';
import { validate } from './utils/validation.js';
import apiRouter from './routes/api.js';
import pharmacyRouter from './routes/pharmacy.js';

if (!process.env.JWT_SECRET) {
  console.error('JWT_SECRET is missing in environment');
  process.exit(1);
}

const app = express();
// Allow larger payload specifically for compressed paper prescription images
app.use('/api/pharmacy/prescriptions', express.json({ limit: '5mb' }));
app.use(helmet(), express.json({ limit: '100kb' }), cookieParser());

app.get('/api/health', (req, res) =>
  res.json({ ok: true, db: mongoose.connection.readyState === 1 })
);

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many login attempts. Please wait and try again.' },
});

const portalLoginSchema = z.object({
  username: z.string().trim().min(1, 'Username is required'),
  password: z.string().min(1, 'Password is required'),
  portal: z.enum(['RECEPTION', 'PHARMACY']).optional(),
});

app.post(
  '/api/auth/login',
  loginLimiter,
  validate(portalLoginSchema),
  async (req, res) => {
    const { username, password, portal } = req.body;
    const user = await User.findOne({ username, active: true });
    if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
      return res.status(401).json({ error: 'Wrong username or password' });
    }
    if (portal && user.role !== 'ADMIN' && user.role !== portal) {
      return res.status(403).json({
        error: `This account belongs to the ${
          user.role === 'PHARMACY' ? 'Pharmacy' : 'Reception'
        } portal. Please switch portals to sign in.`,
      });
    }
    const token = jwt.sign(
      { id: user.id, username: user.username, role: user.role },
      process.env.JWT_SECRET,
      { expiresIn: '8h' }
    );
    res.cookie('token', token, {
      httpOnly: true,
      sameSite: 'strict',
      secure: process.env.NODE_ENV === 'production',
      maxAge: 8 * 3600 * 1000,
    });
    res.json({ username: user.username, role: user.role, id: user.id });
  }
);

app.get(
  '/api/auth/me',
  requireRole('RECEPTION', 'PHARMACY', 'ADMIN'),
  (req, res) =>
    res.json({
      id: req.user.id,
      username: req.user.username,
      role: req.user.role,
    })
);

app.post('/api/auth/logout', (req, res) =>
  res.clearCookie('token').json({ ok: true })
);

// Pharmacy module routes
app.use('/api/pharmacy', requireRole('PHARMACY', 'ADMIN'), pharmacyRouter);

// Reception module routes
app.use('/api', requireRole('RECEPTION', 'ADMIN'), apiRouter);

app.use((err, req, res, next) => {
  const status = err.status ?? 500;
  if (status >= 500) {
    console.error(err.message);
  }
  res.status(status).json({ error: status < 500 ? err.message : 'Server error' });
});

const PORT = Number(process.env.PORT || 5000);
await mongoose.connect(process.env.MONGODB_URI);
app.listen(PORT, () => console.log(`API ready on http://localhost:${PORT}`));
