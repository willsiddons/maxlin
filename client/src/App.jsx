import { useState, useMemo, useCallback } from 'react';
import ScanForm from './components/ScanForm';
import Dashboard from './components/Dashboard';
import ProgressBar from './components/ProgressBar';
import Filters from './components/Filters';
import FileTable from './components/FileTable';
import ConfirmModal from './components/ConfirmModal';
import { startScan, deleteFiles, connectProgress } from './api';
import { generateSessionId, formatBytes } from './utils';

const DEFAULT_FILTERS = {
  confidence: 'all',
  type: 'all',
  minSize: 0,
  olderThanDays: 0,
  search: '',
};

const CONFIDENCE_ORDER = { high: 0, medium: 1, low: 2 };

export default function App() {
  const [results, setResults] = useState(null);
  const [isScanning, setIsScanning] = useState(false);
  const [progress, setProgress] = useState(null);
  const [error, setError] = useState(null);

  const [filters, setFilters] = useState(DEFAULT_FILTERS);
  const [sortConfig, setSortConfig] = useState({ key: 'confidence', direction: 'asc' });

  const [selectedPaths, setSelectedPaths] = useState(new Set());
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteResult, setDeleteResult] = useState(null);

  // Start a scan
  const handleScan = useCallback(async (folderPath) => {
    setIsScanning(true);
    setError(null);
    setResults(null);
    setProgress(null);
    setSelectedPaths(new Set());
    setDeleteResult(null);

    const sessionId = generateSessionId();

    // Connect SSE for progress
    const es = connectProgress(sessionId, (data) => {
      if (data.type === 'progress') {
        setProgress(data);
      }
    });

    try {
      const data = await startScan(folderPath, sessionId);
      setResults(data);
    } catch (err) {
      setError(err.message);
    } finally {
      es.close();
      setIsScanning(false);
      setProgress(null);
    }
  }, []);

  // Filter and sort items
  const filteredItems = useMemo(() => {
    if (!results) return [];

    let items = [...results.items];

    // Apply filters
    if (filters.confidence !== 'all') {
      items = items.filter((i) => i.confidence === filters.confidence);
    }
    if (filters.type !== 'all') {
      items = items.filter((i) => i.type === filters.type);
    }
    if (filters.minSize > 0) {
      items = items.filter((i) => i.size >= filters.minSize);
    }
    if (filters.olderThanDays > 0) {
      const cutoff = Date.now() - filters.olderThanDays * 86400000;
      items = items.filter((i) => {
        if (!i.lastModified) return true;
        return new Date(i.lastModified).getTime() < cutoff;
      });
    }
    if (filters.search) {
      const q = filters.search.toLowerCase();
      items = items.filter((i) => i.name.toLowerCase().includes(q) || i.relativePath.toLowerCase().includes(q));
    }

    // Sort
    items.sort((a, b) => {
      const { key, direction } = sortConfig;
      let cmp = 0;

      if (key === 'confidence') {
        cmp = CONFIDENCE_ORDER[a.confidence] - CONFIDENCE_ORDER[b.confidence];
      } else if (key === 'size') {
        cmp = a.size - b.size;
      } else if (key === 'lastModified') {
        const aTime = a.lastModified ? new Date(a.lastModified).getTime() : 0;
        const bTime = b.lastModified ? new Date(b.lastModified).getTime() : 0;
        cmp = aTime - bTime;
      } else if (key === 'reasons') {
        cmp = (a.reasons[0]?.reason || '').localeCompare(b.reasons[0]?.reason || '');
      } else {
        const aVal = String(a[key] || '');
        const bVal = String(b[key] || '');
        cmp = aVal.localeCompare(bVal);
      }

      return direction === 'asc' ? cmp : -cmp;
    });

    return items;
  }, [results, filters, sortConfig]);

  // Sort handler
  const handleSort = useCallback((key) => {
    setSortConfig((prev) => ({
      key,
      direction: prev.key === key && prev.direction === 'asc' ? 'desc' : 'asc',
    }));
  }, []);

  // Selection handlers
  const toggleSelect = useCallback((filePath) => {
    setSelectedPaths((prev) => {
      const next = new Set(prev);
      if (next.has(filePath)) {
        next.delete(filePath);
      } else {
        next.add(filePath);
      }
      return next;
    });
  }, []);

  const selectAll = useCallback((paths) => {
    setSelectedPaths(new Set(paths));
  }, []);

  const deselectAll = useCallback(() => {
    setSelectedPaths(new Set());
  }, []);

  const selectAllHighConfidence = useCallback(() => {
    if (!results) return;
    const highPaths = filteredItems
      .filter((i) => i.confidence === 'high')
      .map((i) => i.path);
    setSelectedPaths(new Set(highPaths));
  }, [results, filteredItems]);

  // Delete handlers
  const handleDeleteClick = () => {
    if (selectedPaths.size === 0) return;
    setShowConfirmModal(true);
  };

  const handleConfirmDelete = async () => {
    setIsDeleting(true);
    setDeleteResult(null);

    try {
      const filePaths = [...selectedPaths];
      const result = await deleteFiles(filePaths);
      setDeleteResult(result);

      // Remove successfully deleted items from results
      if (results) {
        const deletedSet = new Set(result.results.filter((r) => r.success).map((r) => r.path));
        const remainingItems = results.items.filter((i) => !deletedSet.has(i.path));
        const deletedSize = results.items
          .filter((i) => deletedSet.has(i.path))
          .reduce((sum, i) => sum + i.size, 0);

        setResults({
          ...results,
          items: remainingItems,
          flaggedCount: remainingItems.length,
          reclaimableSize: results.reclaimableSize - deletedSize,
        });
        setSelectedPaths(new Set());
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setIsDeleting(false);
      setShowConfirmModal(false);
    }
  };

  // Get selected items for the confirmation modal
  const selectedItems = useMemo(() => {
    if (!results) return [];
    return results.items.filter((i) => selectedPaths.has(i.path));
  }, [results, selectedPaths]);

  const selectedSize = useMemo(() => {
    return selectedItems.reduce((sum, i) => sum + i.size, 0);
  }, [selectedItems]);

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-indigo-100 rounded-lg text-indigo-600">
              <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
              </svg>
            </div>
            <div>
              <h1 className="text-xl font-bold text-gray-900">DeclutterApp</h1>
              <p className="text-xs text-gray-500">Clean up bloated folders safely</p>
            </div>
          </div>
          {selectedPaths.size > 0 && (
            <button
              onClick={handleDeleteClick}
              className="px-4 py-2 text-sm font-medium text-white bg-red-600 rounded-lg hover:bg-red-700 transition-colors flex items-center gap-2"
            >
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
              </svg>
              Delete {selectedPaths.size} items ({formatBytes(selectedSize)})
            </button>
          )}
        </div>
      </header>

      {/* Main content */}
      <main className="max-w-7xl mx-auto px-4 py-6">
        <ScanForm onScan={handleScan} isScanning={isScanning} />

        {isScanning && <ProgressBar progress={progress} />}

        {error && (
          <div className="mb-6 bg-red-50 border border-red-200 rounded-lg p-4 text-sm text-red-700">
            <strong>Error:</strong> {error}
          </div>
        )}

        {deleteResult && (
          <div className="mb-6 bg-green-50 border border-green-200 rounded-lg p-4 text-sm text-green-700">
            Successfully moved {deleteResult.succeeded} file(s) to trash.
            {deleteResult.failed > 0 && (
              <span className="text-red-600"> {deleteResult.failed} file(s) failed.</span>
            )}
          </div>
        )}

        {results && (
          <>
            <Dashboard results={results} />
            <Filters filters={filters} onChange={setFilters} results={results} />
            <FileTable
              items={filteredItems}
              selectedPaths={selectedPaths}
              onToggleSelect={toggleSelect}
              onSelectAll={selectAll}
              onDeselectAll={deselectAll}
              onSelectAllHighConfidence={selectAllHighConfidence}
              sortConfig={sortConfig}
              onSort={handleSort}
            />
          </>
        )}

        {!results && !isScanning && !error && (
          <div className="text-center py-20 text-gray-400">
            <svg className="w-16 h-16 mx-auto mb-4 opacity-50" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-6l-2-2H5a2 2 0 00-2 2z" />
            </svg>
            <p className="text-lg">Enter a folder path above to start scanning</p>
            <p className="text-sm mt-2">DeclutterApp will analyze your files and suggest what to clean up</p>
          </div>
        )}
      </main>

      {/* Confirmation modal */}
      {showConfirmModal && (
        <ConfirmModal
          files={selectedItems}
          onConfirm={handleConfirmDelete}
          onCancel={() => setShowConfirmModal(false)}
          isDeleting={isDeleting}
        />
      )}
    </div>
  );
}
