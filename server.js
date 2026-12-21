const express = require('express');

const app = express();
const PORT = Number(process.env.PORT || 5000);

app.use(express.json());

// ALB health check endpoint: must return HTTP 200 when the app is ready.
app.get('/health', (_req, res) => {
  res.status(200).json({ status: 'ok', service: 'userbackend-demo' });
});

app.get('/', (_req, res) => {
  res.status(200).json({
    message: 'UserBackend demo is running',
    health: '/health',
  });
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`UserBackend demo listening on 0.0.0.0:${PORT}`);
});
