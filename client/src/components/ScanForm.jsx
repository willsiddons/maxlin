import { useState, useCallback } from 'react';

export default function ScanForm({ onScan, isScanning }) {
  const [folderPath, setFolderPath] = useState('');
  const [isDragOver, setIsDragOver] = useState(false);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (folderPath.trim()) {
      onScan(folderPath.trim());
    }
  };

  const handleDragOver = useCallback((e) => {
    e.preventDefault();
    e.stopPropagation();
    if (!isScanning) setIsDragOver(true);
  }, [isScanning]);

  const handleDragLeave = useCallback((e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(false);
  }, []);

  const handleDrop = useCallback((e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(false);
    if (isScanning) return;

    // Try to get the folder path from the dropped items
    const items = e.dataTransfer.items;
    if (items && items.length > 0) {
      const item = items[0];
      // webkitGetAsEntry gives us directory info in supported browsers
      if (item.webkitGetAsEntry) {
        const entry = item.webkitGetAsEntry();
        if (entry) {
          setFolderPath(entry.fullPath || entry.name);
          return;
        }
      }
    }

    // Fallback: use the file path from dropped files
    const files = e.dataTransfer.files;
    if (files && files.length > 0) {
      // The File object has a path property in Electron/Node environments
      // In browsers, we get the file name; the user may need to adjust
      const file = files[0];
      const droppedPath = file.path || file.name;
      setFolderPath(droppedPath);
    }

    // Also check for plain text (e.g. dragged from file manager address bar)
    const text = e.dataTransfer.getData('text/plain');
    if (text && !files?.length) {
      setFolderPath(text.trim());
    }
  }, [isScanning]);

  return (
    <form onSubmit={handleSubmit} className="mb-6">
      <div
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        className={`
          relative rounded-xl border-2 border-dashed transition-all duration-200
          ${isDragOver
            ? 'border-indigo-400 bg-indigo-50 scale-[1.01] shadow-lg'
            : 'border-gray-200 bg-white'
          }
          ${isScanning ? 'opacity-60 pointer-events-none' : ''}
        `}
      >
        {/* Drop overlay */}
        {isDragOver && (
          <div className="absolute inset-0 flex items-center justify-center z-10 rounded-xl bg-indigo-50/80 backdrop-blur-sm">
            <div className="text-center">
              <svg className="w-10 h-10 mx-auto mb-2 text-indigo-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-6l-2-2H5a2 2 0 00-2 2z" />
              </svg>
              <p className="text-sm font-medium text-indigo-700">Drop folder here</p>
            </div>
          </div>
        )}

        <div className="p-5">
          {/* Input row */}
          <div className="flex gap-3">
            <div className="flex-1 relative">
              <div className="absolute inset-y-0 left-0 flex items-center pl-3 pointer-events-none text-gray-400">
                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-6l-2-2H5a2 2 0 00-2 2z" />
                </svg>
              </div>
              <input
                type="text"
                value={folderPath}
                onChange={(e) => setFolderPath(e.target.value)}
                placeholder="Enter folder path, e.g. /Users/you/Downloads"
                className="w-full pl-10 pr-4 py-2.5 rounded-lg border border-gray-300 bg-white focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 outline-none transition-colors text-sm"
                disabled={isScanning}
              />
            </div>
            <button
              type="submit"
              disabled={isScanning || !folderPath.trim()}
              className="px-5 py-2.5 bg-indigo-600 text-white rounded-lg font-medium text-sm hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors flex items-center gap-2"
            >
              {isScanning ? (
                <>
                  <svg className="animate-spin w-4 h-4" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                  </svg>
                  Scanning...
                </>
              ) : (
                <>
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                  </svg>
                  Scan Folder
                </>
              )}
            </button>
          </div>

          {/* Hint text */}
          <p className="mt-2.5 text-xs text-gray-400 text-center">
            or drag and drop a folder here
          </p>
        </div>
      </div>
    </form>
  );
}
