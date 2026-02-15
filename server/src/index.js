import express from 'express';
import cors from 'cors';
import path from 'node:path';
import { scanFolder } from './scanner.js';

const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors());
app.use(express.json());

// Store active scan sessions for SSE progress
const scanSessions = new Map();

/**
 * SSE endpoint for scan progress updates.
 * Client connects before starting a scan.
 */
app.get('/api/scan/progress/:sessionId', (req, res) => {
  const { sessionId } = req.params;

  res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache',
    Connection: 'keep-alive',
  });

  // Send initial connection event
  res.write(`data: ${JSON.stringify({ type: 'connected', sessionId })}\n\n`);

  // Register this connection
  scanSessions.set(sessionId, (data) => {
    res.write(`data: ${JSON.stringify(data)}\n\n`);
  });

  req.on('close', () => {
    scanSessions.delete(sessionId);
  });
});

/**
 * POST /api/scan
 * Accepts { folderPath, sessionId? }
 * Returns full analysis results.
 */
app.post('/api/scan', async (req, res) => {
  const { folderPath, sessionId } = req.body;

  if (!folderPath) {
    return res.status(400).json({ error: 'folderPath is required' });
  }

  // Safety: resolve and validate the path
  const resolved = path.resolve(folderPath);

  // Don't allow scanning system-critical directories
  const blockedRoots = ['/', '/bin', '/sbin', '/usr', '/etc', '/var', '/sys', '/proc', '/dev'];
  if (blockedRoots.includes(resolved)) {
    return res.status(403).json({ error: 'Cannot scan system-critical directories' });
  }

  const sendProgress = sessionId && scanSessions.has(sessionId)
    ? scanSessions.get(sessionId)
    : null;

  try {
    const onProgress = sendProgress
      ? (progress) => sendProgress({ type: 'progress', ...progress })
      : null;

    if (sendProgress) {
      sendProgress({ type: 'started', folderPath: resolved });
    }

    const results = await scanFolder(resolved, onProgress);

    if (sendProgress) {
      sendProgress({ type: 'complete' });
    }

    res.json(results);
  } catch (err) {
    if (sendProgress) {
      sendProgress({ type: 'error', message: err.message });
    }
    res.status(500).json({ error: err.message });
  }
});

/**
 * POST /api/delete
 * Accepts { files: string[] } — array of absolute file paths to move to trash.
 */
app.post('/api/delete', async (req, res) => {
  const { files } = req.body;

  if (!Array.isArray(files) || files.length === 0) {
    return res.status(400).json({ error: 'files array is required and must not be empty' });
  }

  // Dynamically import trash (ESM-only package)
  let trash;
  try {
    const trashModule = await import('trash');
    trash = trashModule.default;
  } catch {
    return res.status(500).json({
      error: 'trash module not available. Install trash-cli globally or ensure trash package is installed.',
    });
  }

  const results = [];
  for (const filePath of files) {
    try {
      await trash(filePath);
      results.push({ path: filePath, success: true });
    } catch (err) {
      results.push({ path: filePath, success: false, error: err.message });
    }
  }

  const succeeded = results.filter((r) => r.success).length;
  const failed = results.filter((r) => !r.success).length;

  res.json({ succeeded, failed, results });
});

app.listen(PORT, () => {
  console.log(`DeclutterApp server running on http://localhost:${PORT}`);
});
