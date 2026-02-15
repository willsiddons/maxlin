import { CONFIDENCE_CONFIG } from '../utils';

export default function Filters({ filters, onChange, results }) {
  if (!results) return null;

  const types = [...new Set(results.items.map((i) => i.type))].sort();

  const update = (key, value) => {
    onChange({ ...filters, [key]: value });
  };

  return (
    <div className="mb-4 bg-white rounded-lg border border-gray-200 p-4">
      <div className="flex flex-wrap items-center gap-4">
        {/* Confidence filter */}
        <div>
          <label className="text-xs font-medium text-gray-500 block mb-1">Confidence</label>
          <select
            value={filters.confidence}
            onChange={(e) => update('confidence', e.target.value)}
            className="text-sm border border-gray-300 rounded-md px-2 py-1.5 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-200 outline-none"
          >
            <option value="all">All levels</option>
            {Object.entries(CONFIDENCE_CONFIG).map(([key, conf]) => (
              <option key={key} value={key}>{conf.label}</option>
            ))}
          </select>
        </div>

        {/* File type filter */}
        <div>
          <label className="text-xs font-medium text-gray-500 block mb-1">File Type</label>
          <select
            value={filters.type}
            onChange={(e) => update('type', e.target.value)}
            className="text-sm border border-gray-300 rounded-md px-2 py-1.5 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-200 outline-none"
          >
            <option value="all">All types</option>
            {types.map((t) => (
              <option key={t} value={t}>{t}</option>
            ))}
          </select>
        </div>

        {/* Size range filter */}
        <div>
          <label className="text-xs font-medium text-gray-500 block mb-1">Min Size</label>
          <select
            value={filters.minSize}
            onChange={(e) => update('minSize', Number(e.target.value))}
            className="text-sm border border-gray-300 rounded-md px-2 py-1.5 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-200 outline-none"
          >
            <option value={0}>Any size</option>
            <option value={1024}>1 KB+</option>
            <option value={1048576}>1 MB+</option>
            <option value={10485760}>10 MB+</option>
            <option value={104857600}>100 MB+</option>
            <option value={524288000}>500 MB+</option>
            <option value={1073741824}>1 GB+</option>
          </select>
        </div>

        {/* Date range filter */}
        <div>
          <label className="text-xs font-medium text-gray-500 block mb-1">Older Than</label>
          <select
            value={filters.olderThanDays}
            onChange={(e) => update('olderThanDays', Number(e.target.value))}
            className="text-sm border border-gray-300 rounded-md px-2 py-1.5 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-200 outline-none"
          >
            <option value={0}>Any date</option>
            <option value={7}>7 days</option>
            <option value={30}>30 days</option>
            <option value={90}>3 months</option>
            <option value={180}>6 months</option>
            <option value={365}>1 year</option>
          </select>
        </div>

        {/* Search */}
        <div className="flex-1 min-w-[200px]">
          <label className="text-xs font-medium text-gray-500 block mb-1">Search</label>
          <input
            type="text"
            value={filters.search}
            onChange={(e) => update('search', e.target.value)}
            placeholder="Filter by filename..."
            className="w-full text-sm border border-gray-300 rounded-md px-2 py-1.5 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-200 outline-none"
          />
        </div>
      </div>
    </div>
  );
}
