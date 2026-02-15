import { formatBytes, formatDate, CONFIDENCE_CONFIG, FILE_TYPE_ICONS } from '../utils';

function ConfidenceBadge({ level }) {
  const conf = CONFIDENCE_CONFIG[level];
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium border ${conf.color}`}>
      {conf.label}
    </span>
  );
}

function SortIcon({ column, sortConfig }) {
  if (sortConfig.key !== column) {
    return <span className="text-gray-300 ml-1">&#8597;</span>;
  }
  return (
    <span className="text-indigo-600 ml-1">
      {sortConfig.direction === 'asc' ? '&#8593;' : '&#8595;'}
    </span>
  );
}

export default function FileTable({
  items,
  selectedPaths,
  onToggleSelect,
  onSelectAll,
  onDeselectAll,
  onSelectAllHighConfidence,
  sortConfig,
  onSort,
}) {
  const allSelected = items.length > 0 && items.every((item) => selectedPaths.has(item.path));

  const handleToggleAll = () => {
    if (allSelected) {
      onDeselectAll();
    } else {
      onSelectAll(items.map((i) => i.path));
    }
  };

  const columns = [
    { key: 'name', label: 'Filename' },
    { key: 'relativePath', label: 'Path' },
    { key: 'size', label: 'Size' },
    { key: 'lastModified', label: 'Last Modified' },
    { key: 'type', label: 'Type' },
    { key: 'reasons', label: 'Bloat Reason' },
    { key: 'confidence', label: 'Confidence' },
  ];

  if (items.length === 0) {
    return (
      <div className="bg-white rounded-lg border border-gray-200 p-8 text-center text-gray-500">
        No items match the current filters.
      </div>
    );
  }

  return (
    <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
      {/* Action bar */}
      <div className="px-4 py-3 border-b border-gray-100 flex items-center justify-between bg-gray-50">
        <div className="flex items-center gap-3">
          <button
            onClick={handleToggleAll}
            className="text-xs px-2.5 py-1 rounded-md bg-gray-100 text-gray-700 hover:bg-gray-200 border border-gray-200 transition-colors"
          >
            {allSelected ? 'Deselect all' : 'Select all'}
          </button>
          <button
            onClick={onSelectAllHighConfidence}
            className="text-xs px-2.5 py-1 rounded-md bg-red-50 text-red-700 hover:bg-red-100 border border-red-200 transition-colors"
          >
            Select all high-confidence
          </button>
          <span className="text-sm text-gray-500">
            {selectedPaths.size} of {items.length} selected
          </span>
        </div>
        <span className="text-xs text-gray-400">{items.length} items shown</span>
      </div>

      {/* Table */}
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-gray-200 bg-gray-50">
              {columns.map((col) => (
                <th
                  key={col.key}
                  onClick={() => onSort(col.key)}
                  className="px-4 py-3 text-left font-medium text-gray-600 cursor-pointer hover:text-gray-900 select-none whitespace-nowrap"
                >
                  {col.label}
                  <SortIcon column={col.key} sortConfig={sortConfig} />
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {items.map((item) => {
              const isSelected = selectedPaths.has(item.path);
              return (
                <tr
                  key={item.path}
                  onClick={() => onToggleSelect(item.path)}
                  className={`
                    cursor-pointer select-none transition-all duration-150
                    ${isSelected
                      ? 'bg-indigo-50 shadow-[inset_0_0_0_1px_rgba(99,102,241,0.3)]'
                      : 'hover:bg-indigo-50/50 hover:shadow-[inset_0_0_0_1px_rgba(99,102,241,0.15)]'
                    }
                  `}
                >
                  <td className="px-4 py-2.5 font-medium text-gray-900 max-w-[200px] truncate" title={item.name}>
                    <div className="flex items-center gap-2">
                      <div className={`
                        w-5 h-5 rounded border-2 flex items-center justify-center flex-shrink-0 transition-colors
                        ${isSelected
                          ? 'bg-indigo-600 border-indigo-600'
                          : 'border-gray-300 bg-white'
                        }
                      `}>
                        {isSelected && (
                          <svg className="w-3 h-3 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                            <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                          </svg>
                        )}
                      </div>
                      <span className="text-gray-400 text-xs font-mono">{FILE_TYPE_ICONS[item.type] || 'file'}</span>
                      <span className="truncate">{item.name}</span>
                    </div>
                  </td>
                  <td className="px-4 py-2.5 text-gray-500 max-w-[250px] truncate text-xs font-mono" title={item.relativePath}>
                    {item.relativePath}
                  </td>
                  <td className="px-4 py-2.5 text-gray-600 whitespace-nowrap font-mono text-xs">
                    {formatBytes(item.size)}
                  </td>
                  <td className="px-4 py-2.5 text-gray-500 whitespace-nowrap text-xs">
                    {formatDate(item.lastModified)}
                  </td>
                  <td className="px-4 py-2.5 text-gray-500 capitalize text-xs">
                    {item.type}
                  </td>
                  <td className="px-4 py-2.5 max-w-[250px]">
                    <div className="flex flex-wrap gap-1">
                      {item.reasons.map((r, i) => (
                        <span
                          key={i}
                          className="inline-block text-xs text-gray-600 bg-gray-100 rounded px-1.5 py-0.5"
                          title={r.reason}
                        >
                          {r.reason.length > 40 ? r.reason.slice(0, 37) + '...' : r.reason}
                        </span>
                      ))}
                    </div>
                  </td>
                  <td className="px-4 py-2.5">
                    <ConfidenceBadge level={item.confidence} />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
