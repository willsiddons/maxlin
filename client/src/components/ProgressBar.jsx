export default function ProgressBar({ progress }) {
  if (!progress) return null;

  const { phase, scanned, total, currentFile } = progress;

  const pct = total ? Math.round((scanned / total) * 100) : 0;
  const phaseLabel = phase === 'scanning' ? 'Scanning files' : 'Analyzing duplicates';

  return (
    <div className="mb-6 bg-white rounded-lg border border-gray-200 p-4">
      <div className="flex justify-between text-sm mb-2">
        <span className="text-gray-600 font-medium">{phaseLabel}...</span>
        <span className="text-gray-500">
          {scanned?.toLocaleString()}{total ? ` / ${total.toLocaleString()}` : ''} files
          {total ? ` (${pct}%)` : ''}
        </span>
      </div>
      <div className="w-full bg-gray-100 rounded-full h-2 overflow-hidden">
        <div
          className="bg-indigo-600 h-2 rounded-full transition-all duration-300"
          style={{ width: total ? `${pct}%` : '100%' }}
        />
      </div>
      {currentFile && (
        <p className="text-xs text-gray-400 mt-2 truncate">
          {currentFile}
        </p>
      )}
    </div>
  );
}
