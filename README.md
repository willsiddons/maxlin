# DeclutterApp

A local web application that helps you clean up bloated folders (like your Downloads folder). It scans directories, analyzes files using smart heuristics, and lets you safely move clutter to the OS trash.

## Tech Stack

- **Frontend:** React + Vite + Tailwind CSS
- **Backend:** Node.js + Express
- **Structure:** Monorepo with `/client` and `/server` workspaces

## Quick Start

```bash
npm install
npm run dev
```

This starts both the server (port 3001) and client (port 5173) concurrently.

- Open http://localhost:5173 in your browser
- Enter a folder path and click "Scan Folder"

## How It Works

### Analysis Heuristics

**High confidence** (red):
- Large files (>500MB) not accessed in 3+ months
- Duplicate files (identical content hash)
- Temp/partial downloads (`.tmp`, `.crdownload`, `.part`)
- System junk (`.DS_Store`, `Thumbs.db`)
- Empty files and folders

**Medium confidence** (yellow):
- Files not modified in 6+ months
- Old installer files (`.dmg`, `.exe`, `.msi`, `.pkg`) older than 7 days
- Near-duplicate filenames (`report.pdf` / `report (1).pdf`)
- Archives with matching extracted folders

**Low confidence** (blue):
- Screenshots older than 30 days
- Deeply nested files with no recent activity

### Safety

- Files are **moved to OS trash**, never permanently deleted
- Explicit confirmation required before every deletion
- Protected directories (`.git`, etc.) are never scanned or flagged
- System-critical paths (`/`, `/usr`, etc.) are blocked from scanning

### Ignore Patterns

Create a `.declutterignore` file in the folder you're scanning to exclude paths (uses `.gitignore` syntax):

```
*.important
my-backups/
*.env
```

## API

| Endpoint | Method | Description |
|---|---|---|
| `/api/scan` | POST | Scan a folder. Body: `{ folderPath, sessionId? }` |
| `/api/delete` | POST | Move files to trash. Body: `{ files: string[] }` |
| `/api/scan/progress/:sessionId` | GET | SSE stream for scan progress |

## Project Structure

```
├── client/          # React + Vite frontend
│   └── src/
│       ├── components/
│       │   ├── ConfirmModal.jsx
│       │   ├── Dashboard.jsx
│       │   ├── FileTable.jsx
│       │   ├── Filters.jsx
│       │   ├── ProgressBar.jsx
│       │   └── ScanForm.jsx
│       ├── api.js
│       ├── utils.js
│       ├── App.jsx
│       └── main.jsx
├── server/          # Express backend
│   └── src/
│       ├── index.js
│       └── scanner.js
└── package.json     # Root workspace config
```
