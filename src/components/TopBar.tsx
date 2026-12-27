import { Bookmark, Building2, Search, X } from 'lucide-react';
import type { ProjectsMeta } from '../types/realEstate';

interface TopBarProps {
  meta: ProjectsMeta | null;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  watchlistCount: number;
  showWatchlistOnly: boolean;
  onToggleWatchlistOnly: () => void;
  isCurrentWatchlisted: boolean;
  onToggleCurrentWatchlist: () => void;
}

export function TopBar({
  meta,
  searchQuery,
  onSearchChange,
  watchlistCount,
  showWatchlistOnly,
  onToggleWatchlistOnly,
  isCurrentWatchlisted,
  onToggleCurrentWatchlist,
}: TopBarProps) {
  return (
    <header className="sticky top-0 z-50 border-b border-slate-200 bg-white/95 backdrop-blur px-4 lg:px-6 py-2.5 flex flex-wrap items-center justify-between gap-3">
      <div className="flex items-center gap-3 min-w-0">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-slate-900 text-white flex items-center justify-center shrink-0">
            <Building2 className="w-4 h-4" />
          </div>
          <span className="font-bold text-slate-900 text-base tracking-tight whitespace-nowrap">
            雙北預售實登地圖
          </span>
        </div>

        <div className="relative flex-1 min-w-[200px] sm:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="搜尋建案、行政區、捷運站..."
            className="w-full h-9 pl-9 pr-8 text-sm bg-slate-50 border border-slate-200 rounded-md focus:outline-none focus:bg-white focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15 transition"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              aria-label="清除搜尋"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      <div className="flex items-center gap-2.5 flex-wrap">
        {meta && (
          <div className="hidden md:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-slate-50 border border-slate-200 text-xs text-slate-600 tabular-nums">
            <span className="w-2 h-2 rounded-full bg-emerald-500" />
            <span>
              資料更新 {meta.calibratedDate} · {meta.projectCount}案 ·{' '}
              {meta.totalTransactions.toLocaleString()}筆
            </span>
          </div>
        )}

        <button
          type="button"
          onClick={onToggleWatchlistOnly}
          className={`inline-flex items-center gap-1.5 h-9 px-3 rounded-md text-xs font-medium border transition cursor-pointer ${
            showWatchlistOnly
              ? 'bg-blue-50 text-blue-700 border-blue-300'
              : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
          }`}
          title="篩選已追蹤建案"
        >
          <span>追蹤清單</span>
          <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 tabular-nums font-semibold">
            {watchlistCount}
          </span>
        </button>

        <button
          type="button"
          onClick={onToggleCurrentWatchlist}
          className={`inline-flex items-center gap-1.5 h-9 px-3 rounded-md text-xs font-semibold border transition cursor-pointer ${
            isCurrentWatchlisted
              ? 'bg-slate-900 text-white border-slate-900'
              : 'bg-white text-slate-800 border-slate-200 hover:bg-slate-50'
          }`}
        >
          <Bookmark
            className={`w-3.5 h-3.5 ${isCurrentWatchlisted ? 'fill-current' : ''}`}
          />
          <span>{isCurrentWatchlisted ? '已追蹤' : '加入追蹤'}</span>
        </button>
      </div>
    </header>
  );
}
