import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import api from './src/api.js';
import { getPool } from './src/oracle.js';
import { mongoStatus } from './src/mongo.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = process.env.PORT || 3000;

app.disable('x-powered-by');
app.use(express.json({ limit: '1mb' }));

app.use('/api', api);

app.use(express.static(path.join(__dirname, 'public'), { index: 'index.html' }));

app.use((req, res, next) => {
  if (req.method === 'GET' && !req.path.startsWith('/api')) {
    return res.sendFile(path.join(__dirname, 'public', 'index.html'));
  }
  res.status(404).json({ error: { message: 'Ruta no encontrada.' } });
});

app.use((err, req, res, next) => {
  if (err instanceof SyntaxError && 'body' in err) {
    return res.status(400).json({ error: { message: 'JSON invalido en la solicitud.' } });
  }
  console.error(err);
  res.status(500).json({ error: { message: 'Error interno del servidor.' } });
});

app.listen(PORT, async () => {
  console.log('');
  console.log('  GatoTeca - Aplicacion Full Stack');
  console.log(`  http://localhost:${PORT}`);
  console.log('');

  try {
    await getPool();
    console.log('  [OK] Oracle XE conectado');
  } catch (err) {
    console.error('  [ERROR] Oracle:', err.message);
  }

  const mongo = await mongoStatus();
  console.log(`  ${mongo ? '[OK]' : '[ERROR]'} MongoDB Atlas`);
  console.log('');
});
