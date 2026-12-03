require('dotenv').config();
const path = require('path');
const express = require('express');
const methodOverride = require('method-override');
const connectDB = require('./config/db');
const taskRoutes = require('./routes/taskRoutes');

const app = express();

// View engine setup
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

// Core middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(methodOverride('_method'));
app.use(express.static(path.join(__dirname, 'public')));

// Ensure MongoDB connection on every request (serverless-safe cached connection)
app.use(async (req, res, next) => {
  try {
    await connectDB();
    next();
  } catch (err) {
    next(err);
  }
});

// Routes
app.use('/', taskRoutes);

// 404 Handler
app.use((req, res) => {
  if (req.originalUrl.startsWith('/api/') || (req.headers.accept && req.headers.accept.includes('application/json'))) {
    return res.status(404).json({ success: false, message: 'Endpoint not found' });
  }
  return res.status(404).send('<h1>404 - Page Not Found</h1><p><a href="/">Return to Dashboard</a></p>');
});

// Global Error Handler
app.use((err, req, res, next) => {
  console.error('[App Error]', err);
  const statusCode = err.statusCode || 500;
  const message = err.message || 'Internal Server Error';

  if (req.originalUrl.startsWith('/api/') || req.xhr || (req.headers.accept && req.headers.accept.includes('application/json'))) {
    return res.status(statusCode).json({
      success: false,
      message,
    });
  }

  return res.status(statusCode).send(`
    <div style="font-family: system-ui, sans-serif; max-width: 600px; margin: 4rem auto; padding: 2rem; border: 1px solid #fecaca; background: #fef2f2; border-radius: 0.75rem;">
      <h2 style="color: #991b1b; margin-top: 0;">Application Error (${statusCode})</h2>
      <p style="color: #7f1d1d;">${message}</p>
      <a href="/" style="display: inline-block; margin-top: 1rem; color: #2563eb;">&larr; Back to Dashboard</a>
    </div>
  `);
});

module.exports = app;
