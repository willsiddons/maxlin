import { formatBytes } from '../utils';

export default function ConfirmModal({ files, onConfirm, onCancel, isDeleting }) {
  const totalSize = files.reduce((sum, f) => sum + f.size, 0);

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl shadow-2xl max-w-lg w-full max-h-[80vh] flex flex-col">
        {/* Header */}
        <div className="p-5 border-b border-gray-200">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-amber-100 rounded-lg text-amber-600">
              <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
              </svg>
            </div>
            <div>
              <h2 className="text-lg font-semibold text-gray-900">Confirm Deletion</h2>
              <p className="text-sm text-gray-500">Files will be moved to trash, not permanently deleted</p>
            </div>
          </div>
        </div>

        {/* Summary */}
        <div className="p-5 border-b border-gray-200 bg-gray-50">
          <div className="flex justify-between text-sm">
            <span className="text-gray-600">Files to remove:</span>
            <span className="font-semibold">{files.length}</span>
          </div>
          <div className="flex justify-between text-sm mt-1">
            <span className="text-gray-600">Space to reclaim:</span>
            <span className="font-semibold text-green-600">{formatBytes(totalSize)}</span>
          </div>
        </div>

        {/* File list */}
        <div className="flex-1 overflow-y-auto p-5">
          <ul className="space-y-1.5">
            {files.map((file) => (
              <li key={file.path} className="text-xs text-gray-600 flex justify-between gap-2">
                <span className="truncate font-mono" title={file.relativePath}>
                  {file.relativePath}
                </span>
                <span className="text-gray-400 whitespace-nowrap">{formatBytes(file.size)}</span>
              </li>
            ))}
          </ul>
        </div>

        {/* Actions */}
        <div className="p-5 border-t border-gray-200 flex gap-3 justify-end">
          <button
            onClick={onCancel}
            disabled={isDeleting}
            className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 disabled:opacity-50 transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={onConfirm}
            disabled={isDeleting}
            className="px-4 py-2 text-sm font-medium text-white bg-red-600 rounded-lg hover:bg-red-700 disabled:opacity-50 transition-colors flex items-center gap-2"
          >
            {isDeleting ? (
              <>
                <svg className="animate-spin w-4 h-4" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                </svg>
                Moving to Trash...
              </>
            ) : (
              <>Move {files.length} files to Trash</>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
