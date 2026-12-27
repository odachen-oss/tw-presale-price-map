import { Info, Search } from 'lucide-react';
import { useMemo, useState } from 'react';
import type { ProjectDetail, QuarterStat } from '../types/realEstate';
import {
  deviationBadgeClasses,
  evaluateDeviation,
  getEstimatedPrice,
  getQuarterKey,
} from '../utils/valuation';

interface TransactionsTabProps {
  project: ProjectDetail;
  qStats: QuarterStat[];
}

export function TransactionsTab({ project, qStats }: TransactionsTabProps) {
  const [selectedQuarter, setSelectedQuarter] = useState<string | null>(null);
  const [sortOrder, setSortOrder] = useState<
    'DATE_DESC' | 'DATE_ASC' | 'PRICE_DESC' | 'PRICE_ASC'
  >('DATE_DESC');
  const [devFilter, setDevFilter] = useState<
    'ALL' | 'OUTLIERS' | 'GREEN' | 'RED' | 'NORMAL'
  >('ALL');
  const [typeFilter, setTypeFilter] = useState('ALL');
  const [unitFilter, setUnitFilter] = useState('ALL');
  const [keyword, setKeyword] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);

  const tol = project.tolerance ?? 1.5;

  const uniqueTypes = useMemo(
    () => Array.from(new Set(project.transactions.map((t) => t.type).filter(Boolean))),
    [project.transactions]
  );
  const uniqueUnits = useMemo(
    () =>
      Array.from(new Set(project.transactions.map((t) => t.unit).filter(Boolean))).sort(),
    [project.transactions]
  );

  const filtered = useMemo(() => {
    const kw = keyword.trim().toLowerCase();
    const list = project.transactions.filter((tx) => {
      if (selectedQuarter) {
        const q = getQuarterKey(tx.date);
        if (!q || q.key !== selectedQuarter) return false;
      }
      if (typeFilter !== 'ALL' && tx.type !== typeFilter) return false;
      if (unitFilter !== 'ALL' && tx.unit !== unitFilter) return false;

      const est = getEstimatedPrice(tx, project);
      const dev = evaluateDeviation(tx.unitPrice, est, tol);

      if (devFilter === 'OUTLIERS' && dev.category === 'NORMAL') return false;
      if (devFilter === 'GREEN' && dev.category !== 'GREEN') return false;
      if (devFilter === 'RED' && dev.category !== 'RED') return false;
      if (devFilter === 'NORMAL' && dev.category !== 'NORMAL') return false;

      if (kw) {
        const hay = `${tx.date} ${tx.tower || ''} ${tx.unit} ${tx.floor} ${tx.type} ${tx.unitPrice} ${tx.price} ${dev.label}`.toLowerCase();
        if (!hay.includes(kw)) return false;
      }
      return true;
    });

    list.sort((a, b) => {
      if (sortOrder === 'DATE_DESC') return b.date.localeCompare(a.date);
      if (sortOrder === 'DATE_ASC') return a.date.localeCompare(b.date);
      if (sortOrder === 'PRICE_DESC') return b.unitPrice - a.unitPrice;
      return a.unitPrice - b.unitPrice;
    });

    return list;
  }, [
    project,
    selectedQuarter,
    typeFilter,
    unitFilter,
    devFilter,
    keyword,
    sortOrder,
    tol,
  ]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pageSlice = filtered.slice(
    (safePage - 1) * pageSize,
    safePage * pageSize
  );

  return (
    <div className="space-y-4">
      {/* Quarter Stats Summary */}
      {qStats.length > 0 && (
        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="flex items-center justify-between gap-2 mb-3 flex-wrap">
            <div>
              <h3 className="text-sm font-bold text-slate-900">季度價格趨勢</h3>
              <p className="text-[11px] text-slate-500">
                點選季度列可篩選下方明細（樣本不足 10 筆以淡色標示）
              </p>
            </div>
            {selectedQuarter && (
              <button
                type="button"
                onClick={() => {
                  setSelectedQuarter(null);
                  setPage(1);
                }}
                className="text-xs px-2.5 py-1 rounded bg-blue-50 text-blue-700 border border-blue-200 font-semibold cursor-pointer"
              >
                清除篩選：{selectedQuarter}
              </button>
            )}
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs border-collapse text-center tabular-nums">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-500">
                  <th className="py-2 px-2.5 text-left font-semibold">季度</th>
                  <th className="py-2 px-2.5 font-semibold">筆數</th>
                  <th className="py-2 px-2.5 font-semibold">均價 (萬/坪)</th>
                  <th className="py-2 px-2.5 font-semibold">價位指數</th>
                  <th className="py-2 px-2.5 font-semibold">季增 (pp)</th>
                  <th className="py-2 px-2.5 font-semibold">季內 σ</th>
                  <th className="py-2 px-2.5 font-semibold">
                    季內吻合率 (±{tol.toFixed(2)}%)
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {qStats.map((s) => {
                  const isSel = selectedQuarter === s.key;
                  const lowSample = s.count < 10;
                  return (
                    <tr
                      key={s.key}
                      onClick={() => {
                        setSelectedQuarter(isSel ? null : s.key);
                        setPage(1);
                      }}
                      className={`cursor-pointer transition ${
                        isSel ? 'bg-blue-50/80 font-semibold' : 'hover:bg-slate-50'
                      } ${lowSample ? 'text-slate-400' : 'text-slate-800'}`}
                    >
                      <td className="py-2 px-2.5 text-left">
                        {s.label}
                        {lowSample && (
                          <span className="ml-1.5 text-[10px] px-1 py-0.5 rounded bg-slate-100 text-slate-500">
                            樣本不足
                          </span>
                        )}
                      </td>
                      <td className="py-2 px-2.5">{s.count}</td>
                      <td className="py-2 px-2.5">{s.avgPrice.toFixed(2)}</td>
                      <td
                        className={`py-2 px-2.5 font-semibold ${
                          s.meanDev >= 0 ? 'text-rose-600' : 'text-emerald-600'
                        }`}
                      >
                        {s.meanDev >= 0 ? '+' : ''}
                        {s.meanDev.toFixed(2)}%
                      </td>
                      <td className="py-2 px-2.5">
                        {s.diffPp !== null
                          ? `${s.diffPp >= 0 ? '+' : ''}${s.diffPp.toFixed(2)}`
                          : '—'}
                      </td>
                      <td className="py-2 px-2.5">{s.sigma.toFixed(2)}%</td>
                      <td className="py-2 px-2.5 font-semibold">
                        {s.matchRate.toFixed(1)}%
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Filters Toolbar */}
      <div className="bg-white border border-slate-200 rounded-lg p-3 space-y-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 min-w-[180px]">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={keyword}
              onChange={(e) => {
                setKeyword(e.target.value);
                setPage(1);
              }}
              placeholder="搜尋樓層、戶別或關鍵字 (如 26F, B3)..."
              className="w-full h-8 pl-8 pr-3 text-xs bg-slate-50 border border-slate-200 rounded-md focus:outline-none focus:bg-white focus:border-blue-600"
            />
          </div>

          <select
            value={sortOrder}
            onChange={(e) =>
              setSortOrder(e.target.value as typeof sortOrder)
            }
            className="h-8 px-2.5 text-xs font-semibold text-blue-700 bg-blue-50 border border-blue-200 rounded-md cursor-pointer"
          >
            <option value="DATE_DESC">排序：近期優先 (新→舊)</option>
            <option value="DATE_ASC">排序：早期優先 (舊→新)</option>
            <option value="PRICE_DESC">排序：單價高→低</option>
            <option value="PRICE_ASC">排序：單價低→高</option>
          </select>

          <select
            value={devFilter}
            onChange={(e) => {
              setDevFilter(e.target.value as typeof devFilter);
              setPage(1);
            }}
            className="h-8 px-2.5 text-xs bg-white border border-slate-200 rounded-md cursor-pointer"
          >
            <option value="ALL">全部偏離狀態</option>
            <option value="OUTLIERS">僅看偏離個案 (&gt; ±{tol}%)</option>
            <option value="GREEN">僅看讓利戶 (低於預估)</option>
            <option value="RED">僅看溢價戶 (高於預估)</option>
            <option value="NORMAL">僅看正常區間 (±{tol}%)</option>
          </select>

          <select
            value={unitFilter}
            onChange={(e) => {
              setUnitFilter(e.target.value);
              setPage(1);
            }}
            className="h-8 px-2.5 text-xs bg-white border border-slate-200 rounded-md cursor-pointer"
          >
            <option value="ALL">全部戶別</option>
            {uniqueUnits.map((u) => (
              <option key={u} value={u}>
                {u}戶
              </option>
            ))}
          </select>

          <select
            value={typeFilter}
            onChange={(e) => {
              setTypeFilter(e.target.value);
              setPage(1);
            }}
            className="h-8 px-2.5 text-xs bg-white border border-slate-200 rounded-md cursor-pointer"
          >
            <option value="ALL">全部房型</option>
            {uniqueTypes.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
          <Info className="w-3.5 h-3.5 text-slate-400 shrink-0" />
          <span>
            偏離評估依各案樓層迴歸基準計算，本案容差常模為 ±{tol.toFixed(2)}%（同時顯示漲跌幅數值以便色盲與無障礙辨識）。
          </span>
        </div>
      </div>

      {/* Data Table */}
      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-500">
                <th className="py-2.5 px-3 font-semibold">成交日</th>
                <th className="py-2.5 px-3 font-semibold">樓層 / 戶別</th>
                <th className="py-2.5 px-3 font-semibold text-right">坪數</th>
                <th className="py-2.5 px-3 font-semibold text-right">扣車單價</th>
                <th className="py-2.5 px-3 font-semibold text-right">模型基準</th>
                <th className="py-2.5 px-3 font-semibold">偏離評估</th>
                <th className="py-2.5 px-3 font-semibold text-right">官方總價</th>
                <th className="py-2.5 px-3 font-semibold">車位拆分</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 tabular-nums">
              {pageSlice.length === 0 ? (
                <tr>
                  <td
                    colSpan={8}
                    className="py-10 px-4 text-center text-slate-500"
                  >
                    查無符合目前篩選條件之實價登錄紀錄。
                  </td>
                </tr>
              ) : (
                pageSlice.map((tx, idx) => {
                  const est = getEstimatedPrice(tx, project);
                  const dev = evaluateDeviation(tx.unitPrice, est, tol);
                  return (
                    <tr
                      key={`${tx.date}-${tx.floor}-${tx.unit}-${idx}`}
                      className="hover:bg-slate-50"
                    >
                      <td className="py-2.5 px-3 text-slate-600">{tx.date}</td>
                      <td className="py-2.5 px-3 font-medium text-slate-900">
                        {tx.tower ? `${tx.tower}-` : ''}
                        {tx.unit} ({tx.floor})
                      </td>
                      <td className="py-2.5 px-3 text-right text-slate-600">
                        {tx.ping}坪
                      </td>
                      <td className="py-2.5 px-3 text-right font-bold text-slate-900">
                        {tx.unitPrice.toFixed(2)}萬
                      </td>
                      <td className="py-2.5 px-3 text-right text-slate-500">
                        {est.toFixed(2)}萬
                      </td>
                      <td className="py-2.5 px-3">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded border text-[11px] ${deviationBadgeClasses(
                            dev.tier
                          )}`}
                        >
                          {dev.label}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-right text-slate-700">
                        {tx.price}
                      </td>
                      <td className="py-2.5 px-3 text-slate-500">
                        {tx.parking}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="px-4 py-2.5 border-t border-slate-200 bg-slate-50/60 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
          <div className="tabular-nums">
            共 {filtered.length} 筆（第 {safePage} / {totalPages} 頁）
          </div>
          <div className="flex items-center gap-2">
            <select
              value={pageSize}
              onChange={(e) => {
                setPageSize(Number(e.target.value));
                setPage(1);
              }}
              className="h-7 px-2 bg-white border border-slate-200 rounded text-xs cursor-pointer"
            >
              <option value={15}>每頁 15 筆</option>
              <option value={20}>每頁 20 筆</option>
              <option value={50}>每頁 50 筆</option>
              <option value={1000}>顯示全部</option>
            </select>
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="h-7 px-2.5 bg-white border border-slate-200 rounded disabled:opacity-40 cursor-pointer"
            >
              上一頁
            </button>
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="h-7 px-2.5 bg-white border border-slate-200 rounded disabled:opacity-40 cursor-pointer"
            >
              下一頁
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
