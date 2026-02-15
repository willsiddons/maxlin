import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import ignore from 'ignore';

const PROTECTED_DIRS = new Set(['.git', '.svn', '.hg', 'node_modules']);

const TEMP_EXTENSIONS = new Set([
  '.tmp', '.crdownload', '.part', '.partial', '.download',
  '.swp', '.swo', '.bak', '.old',
]);

const SYSTEM_JUNK = new Set([
  '.ds_store', 'thumbs.db', 'desktop.ini', 'ehthumbs.db',
  'ehthumbs_vista.db', '._*', '.spotlight-v100', '.trashes',
  '.fseventsd', '.temporaryitems',
]);

const INSTALLER_EXTENSIONS = new Set([
  '.dmg', '.exe', '.msi', '.pkg', '.deb', '.rpm', '.appimage',
]);

const ARCHIVE_EXTENSIONS = new Set([
  '.zip', '.tar', '.gz', '.tgz', '.bz2', '.xz', '.7z', '.rar',
]);

const SCREENSHOT_PATTERNS = [
  /^screenshot/i,
  /^screen\s*shot/i,
  /^capture/i,
  /^snip/i,
];

const MS_PER_DAY = 86400000;

function isSystemJunk(filename) {
  const lower = filename.toLowerCase();
  return SYSTEM_JUNK.has(lower) || lower.startsWith('._');
}

function isTempFile(filename) {
  const ext = path.extname(filename).toLowerCase();
  return TEMP_EXTENSIONS.has(ext);
}

function isInstaller(filename) {
  const ext = path.extname(filename).toLowerCase();
  return INSTALLER_EXTENSIONS.has(ext);
}

function isArchive(filename) {
  const ext = path.extname(filename).toLowerCase();
  return ARCHIVE_EXTENSIONS.has(ext);
}

function isScreenshot(filename) {
  return SCREENSHOT_PATTERNS.some((p) => p.test(filename));
}

function isProtectedPath(filePath, rootPath) {
  const relative = path.relative(rootPath, filePath);
  const parts = relative.split(path.sep);
  return parts.some((part) => PROTECTED_DIRS.has(part));
}

/**
 * Detect near-duplicate filenames like "report.pdf" and "report (1).pdf"
 * Returns the base name that this file is a copy of, or null.
 */
function getNearDuplicateBase(filename) {
  // Match patterns like "name (1).ext", "name (2).ext", "name - Copy.ext", "name copy.ext"
  const copyPatterns = [
    /^(.+?)\s*\(\d+\)(\.[^.]+)$/,       // file (1).ext
    /^(.+?)\s*-\s*Copy(\.[^.]+)$/i,      // file - Copy.ext
    /^(.+?)\s+copy\s*\d*(\.[^.]+)$/i,    // file copy.ext / file copy 2.ext
  ];
  for (const pattern of copyPatterns) {
    const match = filename.match(pattern);
    if (match) {
      return match[1].trim() + match[2];
    }
  }
  return null;
}

/**
 * Hash file content for duplicate detection.
 * For files > 1MB, hash first + last 64KB.
 * For smaller files, hash full content.
 */
async function hashFile(filePath, size) {
  const hash = crypto.createHash('sha256');
  const CHUNK = 65536; // 64KB

  if (size > 1048576) {
    const fd = await fs.open(filePath, 'r');
    try {
      const headBuf = Buffer.alloc(CHUNK);
      const tailBuf = Buffer.alloc(CHUNK);
      await fd.read(headBuf, 0, CHUNK, 0);
      await fd.read(tailBuf, 0, CHUNK, Math.max(0, size - CHUNK));
      hash.update(headBuf);
      hash.update(tailBuf);
    } finally {
      await fd.close();
    }
  } else {
    const data = await fs.readFile(filePath);
    hash.update(data);
  }

  return hash.digest('hex');
}

/**
 * Recursively walk a directory tree, yielding file/folder entries.
 */
async function* walkDir(dirPath, rootPath, ig, onProgress) {
  let entries;
  try {
    entries = await fs.readdir(dirPath, { withFileTypes: true });
  } catch {
    return;
  }

  for (const entry of entries) {
    const fullPath = path.join(dirPath, entry.name);
    const relativePath = path.relative(rootPath, fullPath);

    // Skip protected directories entirely
    if (entry.isDirectory() && PROTECTED_DIRS.has(entry.name)) {
      continue;
    }

    // Check ignore patterns
    if (ig && ig.ignores(relativePath)) {
      continue;
    }

    if (entry.isDirectory()) {
      // Check if directory is empty
      let children;
      try {
        children = await fs.readdir(fullPath);
      } catch {
        children = [];
      }

      yield { type: 'directory', path: fullPath, name: entry.name, childCount: children.length };

      yield* walkDir(fullPath, rootPath, ig, onProgress);
    } else if (entry.isFile()) {
      try {
        const stat = await fs.stat(fullPath);
        if (onProgress) onProgress();
        yield {
          type: 'file',
          path: fullPath,
          name: entry.name,
          size: stat.size,
          mtime: stat.mtimeMs,
          atime: stat.atimeMs,
          birthtime: stat.birthtimeMs,
        };
      } catch {
        // Skip inaccessible files
      }
    }
  }
}

/**
 * Load user-defined ignore patterns from a .declutterignore file in the root.
 */
async function loadIgnorePatterns(rootPath) {
  const ig = ignore();
  const ignoreFile = path.join(rootPath, '.declutterignore');
  try {
    const content = await fs.readFile(ignoreFile, 'utf-8');
    ig.add(content);
  } catch {
    // No ignore file, that's fine
  }
  return ig;
}

/**
 * Main scan function. Analyzes a folder and returns flagged files with reasons.
 * @param {string} rootPath - Absolute path to scan
 * @param {function} onProgress - Called with {scanned, total, currentFile} on each file
 * @returns {object} Analysis results
 */
export async function scanFolder(rootPath, onProgress) {
  // Validate path
  const resolvedRoot = path.resolve(rootPath);
  let rootStat;
  try {
    rootStat = await fs.stat(resolvedRoot);
  } catch {
    throw new Error(`Path does not exist: ${resolvedRoot}`);
  }
  if (!rootStat.isDirectory()) {
    throw new Error(`Path is not a directory: ${resolvedRoot}`);
  }

  const ig = await loadIgnorePatterns(resolvedRoot);

  const now = Date.now();
  const allFiles = [];
  const dirNames = new Set(); // Track directory names for archive detection
  const filenameMap = new Map(); // basename -> [entries] for near-dup detection

  // First pass: collect all file entries
  let scannedCount = 0;
  for await (const entry of walkDir(resolvedRoot, resolvedRoot, ig, null)) {
    if (entry.type === 'directory') {
      dirNames.add(entry.name.toLowerCase());
      if (entry.childCount === 0) {
        allFiles.push({ ...entry, isEmpty: true });
      }
    } else {
      allFiles.push(entry);
      scannedCount++;
      if (onProgress) {
        onProgress({
          phase: 'scanning',
          scanned: scannedCount,
          currentFile: path.relative(resolvedRoot, entry.path),
        });
      }
    }

    // Track filenames for near-duplicate detection
    if (entry.type === 'file') {
      const lower = entry.name.toLowerCase();
      if (!filenameMap.has(lower)) {
        filenameMap.set(lower, []);
      }
      filenameMap.get(lower).push(entry);
    }
  }

  // Second pass: hash files for duplicate detection
  const hashMap = new Map(); // hash -> [entries]
  const files = allFiles.filter((e) => e.type === 'file');
  let hashedCount = 0;

  for (const file of files) {
    try {
      const hash = await hashFile(file.path, file.size);
      file.hash = hash;
      if (!hashMap.has(hash)) {
        hashMap.set(hash, []);
      }
      hashMap.get(hash).push(file);
    } catch {
      // Skip unhashable files
    }
    hashedCount++;
    if (onProgress) {
      onProgress({
        phase: 'hashing',
        scanned: hashedCount,
        total: files.length,
        currentFile: path.relative(resolvedRoot, file.path),
      });
    }
  }

  // Third pass: analyze and flag files
  const flaggedItems = [];
  let totalSize = 0;
  let reclaimableSize = 0;

  for (const entry of allFiles) {
    const isProtected = isProtectedPath(entry.path, resolvedRoot);
    const relativePath = path.relative(resolvedRoot, entry.path);

    if (isProtected) continue;

    if (entry.type === 'file') {
      totalSize += entry.size;
    }

    const reasons = [];

    if (entry.type === 'directory' && entry.isEmpty) {
      reasons.push({ reason: 'Empty folder', confidence: 'high' });
    }

    if (entry.type !== 'file') {
      if (reasons.length > 0) {
        flaggedItems.push({
          path: entry.path,
          relativePath,
          name: entry.name,
          type: 'folder',
          size: 0,
          lastModified: null,
          reasons,
          confidence: getHighestConfidence(reasons),
          isProtected: false,
        });
      }
      continue;
    }

    const ageDays = (now - entry.mtime) / MS_PER_DAY;
    const accessAgeDays = (now - entry.atime) / MS_PER_DAY;

    // HIGH confidence checks
    if (entry.size > 500 * 1024 * 1024 && accessAgeDays > 90) {
      reasons.push({ reason: 'Large file (>500MB) not accessed in 3+ months', confidence: 'high' });
    }

    if (entry.hash) {
      const dupes = hashMap.get(entry.hash);
      if (dupes && dupes.length > 1) {
        // Only flag all but the first (by path sort order) as duplicates
        const sorted = [...dupes].sort((a, b) => a.path.localeCompare(b.path));
        if (entry.path !== sorted[0].path) {
          reasons.push({
            reason: `Duplicate of ${path.relative(resolvedRoot, sorted[0].path)}`,
            confidence: 'high',
          });
        }
      }
    }

    if (isTempFile(entry.name)) {
      reasons.push({ reason: 'Temporary/partial download file', confidence: 'high' });
    }

    if (isSystemJunk(entry.name)) {
      reasons.push({ reason: 'System junk file', confidence: 'high' });
    }

    if (entry.size === 0) {
      reasons.push({ reason: 'Empty file', confidence: 'high' });
    }

    // MEDIUM confidence checks
    if (ageDays > 180) {
      reasons.push({ reason: 'Not modified in 6+ months', confidence: 'medium' });
    }

    if (isInstaller(entry.name) && ageDays > 7) {
      reasons.push({ reason: 'Old installer file (>7 days)', confidence: 'medium' });
    }

    const nearDupBase = getNearDuplicateBase(entry.name);
    if (nearDupBase) {
      // Check if the base file exists in the same directory
      const baseFullPath = path.join(path.dirname(entry.path), nearDupBase);
      try {
        await fs.access(baseFullPath);
        reasons.push({ reason: `Near-duplicate of ${nearDupBase}`, confidence: 'medium' });
      } catch {
        // Base file doesn't exist, skip
      }
    }

    if (isArchive(entry.name)) {
      const baseName = path.basename(entry.name, path.extname(entry.name)).toLowerCase();
      if (dirNames.has(baseName)) {
        reasons.push({ reason: 'Archive with matching extracted folder', confidence: 'medium' });
      }
    }

    // LOW confidence checks
    if (isScreenshot(entry.name) && ageDays > 30) {
      reasons.push({ reason: 'Old screenshot (>30 days)', confidence: 'low' });
    }

    // Check for deeply nested with no recent activity
    const depth = relativePath.split(path.sep).length;
    if (depth >= 4 && ageDays > 90) {
      reasons.push({ reason: 'Deeply nested file with no recent activity', confidence: 'low' });
    }

    if (reasons.length > 0) {
      const confidence = getHighestConfidence(reasons);
      const item = {
        path: entry.path,
        relativePath,
        name: entry.name,
        type: getFileType(entry.name),
        size: entry.size,
        lastModified: new Date(entry.mtime).toISOString(),
        reasons,
        confidence,
        isProtected: false,
      };
      flaggedItems.push(item);
      reclaimableSize += entry.size;
    }
  }

  // Sort: high confidence first, then by size descending
  const confidenceOrder = { high: 0, medium: 1, low: 2 };
  flaggedItems.sort((a, b) => {
    const confDiff = confidenceOrder[a.confidence] - confidenceOrder[b.confidence];
    if (confDiff !== 0) return confDiff;
    return b.size - a.size;
  });

  return {
    rootPath: resolvedRoot,
    totalFiles: files.length,
    totalSize,
    reclaimableSize,
    flaggedCount: flaggedItems.length,
    items: flaggedItems,
  };
}

function getHighestConfidence(reasons) {
  if (reasons.some((r) => r.confidence === 'high')) return 'high';
  if (reasons.some((r) => r.confidence === 'medium')) return 'medium';
  return 'low';
}

function getFileType(filename) {
  const ext = path.extname(filename).toLowerCase();
  const typeMap = {
    '.jpg': 'image', '.jpeg': 'image', '.png': 'image', '.gif': 'image',
    '.bmp': 'image', '.svg': 'image', '.webp': 'image', '.ico': 'image',
    '.mp4': 'video', '.avi': 'video', '.mov': 'video', '.mkv': 'video',
    '.wmv': 'video', '.flv': 'video', '.webm': 'video',
    '.mp3': 'audio', '.wav': 'audio', '.flac': 'audio', '.aac': 'audio',
    '.ogg': 'audio', '.wma': 'audio',
    '.pdf': 'document', '.doc': 'document', '.docx': 'document',
    '.xls': 'document', '.xlsx': 'document', '.ppt': 'document',
    '.pptx': 'document', '.txt': 'document', '.rtf': 'document',
    '.csv': 'document',
    '.zip': 'archive', '.tar': 'archive', '.gz': 'archive',
    '.7z': 'archive', '.rar': 'archive', '.bz2': 'archive',
    '.dmg': 'installer', '.exe': 'installer', '.msi': 'installer',
    '.pkg': 'installer', '.deb': 'installer', '.rpm': 'installer',
    '.js': 'code', '.ts': 'code', '.py': 'code', '.java': 'code',
    '.cpp': 'code', '.c': 'code', '.h': 'code', '.css': 'code',
    '.html': 'code', '.json': 'code', '.xml': 'code', '.yaml': 'code',
    '.yml': 'code', '.md': 'code', '.sh': 'code',
    '.tmp': 'temp', '.crdownload': 'temp', '.part': 'temp',
  };
  return typeMap[ext] || 'other';
}
