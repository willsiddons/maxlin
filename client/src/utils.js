/**
 * Format bytes to a human-readable string.
 */
export function formatBytes(bytes) {
  if (bytes === 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.floor(Math.log(bytes) / Math.log(1024));
  const value = bytes / Math.pow(1024, i);
  return `${value.toFixed(i === 0 ? 0 : 1)} ${units[i]}`;
}

/**
 * Format a date string to a short locale string.
 */
export function formatDate(dateStr) {
  if (!dateStr) return '—';
  const d = new Date(dateStr);
  return d.toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

/**
 * Generate a random session ID.
 */
export function generateSessionId() {
  return Math.random().toString(36).substring(2, 15);
}

/**
 * Confidence level config for badges.
 */
export const CONFIDENCE_CONFIG = {
  high: { label: 'High', color: 'bg-red-100 text-red-800 border-red-200' },
  medium: { label: 'Medium', color: 'bg-yellow-100 text-yellow-800 border-yellow-200' },
  low: { label: 'Low', color: 'bg-blue-100 text-blue-800 border-blue-200' },
};

/**
 * File type icons (emoji for simplicity).
 */
export const FILE_TYPE_ICONS = {
  image: 'img',
  video: 'vid',
  audio: 'aud',
  document: 'doc',
  archive: 'zip',
  installer: 'ins',
  code: 'code',
  temp: 'tmp',
  folder: 'dir',
  other: 'file',
};
