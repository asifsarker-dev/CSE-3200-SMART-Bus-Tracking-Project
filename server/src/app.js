const path = require('path');
const express = require('express');
const cors = require('cors');
const { sanitizeInputs, errorHandler } = require('./middleware/validate');

const authRoutes = require('./routes/auth');
const routeRoutes = require('./routes/routes');
const fareRoutes = require('./routes/fares');
const tripRoutes = require('./routes/trips');
const ticketRoutes = require('./routes/tickets');
const sensorRoutes = require('./routes/sensors');
const reportRoutes = require('./routes/reports');
const surveyRoutes = require('./routes/survey');

const app = express();

app.use(cors());
app.use(express.json({ limit: '100kb' }));
app.use(sanitizeInputs);

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', service: 'smart-bus-server' });
});

app.use('/api/auth', authRoutes);
app.use('/api/routes', routeRoutes);
app.use('/api/fares', fareRoutes);
app.use('/api/trips', tripRoutes);
app.use('/api/tickets', ticketRoutes);
app.use('/api/sensors', sensorRoutes);
app.use('/api/buses', sensorRoutes);
app.use('/api/reports', reportRoutes);
app.use('/api/survey', surveyRoutes);

app.get('/form', (_req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'form.html'));
});

app.use((_req, res) => {
  res.status(404).json({ error: 'Endpoint not found' });
});

app.use(errorHandler);

module.exports = app;
