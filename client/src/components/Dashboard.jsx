import { formatBytes } from '../utils';

export default function Dashboard({ results }) {
  if (!results) return null;

  const stats = [
    {
      label: 'Total Folder Size',
      value: formatBytes(results.totalSize),
      sub: `${results.totalFiles.toLocaleString()} files scanned`,
      icon: (
        <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-6l-2-2H5a2 2 0 00-2 2z" />
        </svg>
      ),
      color: 'text-gray-600 bg-gray-100',
    },
    {
      label: 'Reclaimable Space',
      value: formatBytes(results.reclaimableSize),
      sub: `${((results.reclaimableSize / results.totalSize) * 100 || 0).toFixed(1)}% of total`,
      icon: (
        <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
        </svg>
      ),
      color: 'text-red-600 bg-red-100',
    },
    {
      label: 'Flagged Items',
      value: results.flaggedCount.toLocaleString(),
      sub: `${results.items.filter((i) => i.confidence === 'high').length} high confidence`,
      icon: (
        <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4.5c-.77-.833-2.694-.833-3.464 0L3.34 16.5c-.77.833.192 2.5 1.732 2.5z" />
        </svg>
      ),
      color: 'text-amber-600 bg-amber-100',
    },
  ];

  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
      {stats.map((stat) => (
        <div
          key={stat.label}
          className="bg-white rounded-lg border border-gray-200 p-5 flex items-start gap-4"
        >
          <div className={`p-2.5 rounded-lg ${stat.color}`}>{stat.icon}</div>
          <div>
            <p className="text-sm text-gray-500">{stat.label}</p>
            <p className="text-2xl font-semibold mt-0.5">{stat.value}</p>
            <p className="text-xs text-gray-400 mt-1">{stat.sub}</p>
          </div>
        </div>
      ))}
    </div>
  );
}
