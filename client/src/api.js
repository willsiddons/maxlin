const API_BASE = '/api';

/**
 * Start a scan of the given folder path.
 */
export async function startScan(folderPath, sessionId) {
  const res = await fetch(`${API_BASE}/scan`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ folderPath, sessionId }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: res.statusText }));
    throw new Error(err.error || 'Scan failed');
  }
  return res.json();
}

/**
 * Delete (move to trash) the given file paths.
 */
export async function deleteFiles(files) {
  const res = await fetch(`${API_BASE}/delete`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ files }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: res.statusText }));
    throw new Error(err.error || 'Delete failed');
  }
  return res.json();
}

/**
 * Connect to the SSE progress stream.
 * Returns an EventSource instance.
 */
export function connectProgress(sessionId, onMessage) {
  const es = new EventSource(`${API_BASE}/scan/progress/${sessionId}`);
  es.onmessage = (event) => {
    try {
      const data = JSON.parse(event.data);
      onMessage(data);
    } catch {
      // ignore parse errors
    }
  };
  es.onerror = () => {
    // Connection will auto-reconnect or we close it
  };
  return es;
}
