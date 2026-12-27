import { ArrowLeftRight, Sparkles } from 'lucide-react';
import { useMemo, useState } from 'react';
import type { CompareSpec, ProjectDetail, ProjectSummary } from '../types/realEstate';

interface CompareTabProps {
  currentProject: ProjectDetail;
  allProjects: ProjectSummary[];
  compareSpecs: Record<string, CompareSpec>;
  onSelectProject: (id: string) => void;
}

export function CompareTab({
  currentProject,
  allProjects,
  compareSpecs,
  onSelectProject,
}: CompareTabProps) {
  const defaultTarget = useMemo(() => {
    const other = allProjects.find((p) => p.id !== currentProject.id);
    return other?.id || '';
  }, [allProjects, currentProject.id]);

  const [targetId, setTargetId] = useState<string>(defaultTarget);

  const effectiveTargetId =
    targetId && targetId !== currentProject.id ? targetId : defaultTarget;

  const leftSpec = compareSpecs[currentProject.id];
  const rightSpec = effectiveTargetId ? compareSpecs[effectiveTargetId] : null;
  const rightSummary = allProjects.find((p) => p.id === effectiveTargetId);

  const leftPrice = parseFloat(currentProject.kpi.mainPrice) || 0;
  const rightPrice = rightSummary ? parseFloat(rightSummary.kpi.mainPrice) || 0 : 0;
  const priceDiff = leftPrice - rightPrice;

  const rows: { label: string; key: keyof CompareSpec; emphasize?: boolean }[] = [
    { label: '基地位置', key: 'location' },
    { label: '基地規模與樓層', key: 'scale' },
    { label: '總戶數與性質', key: 'units' },
    { label: '捷運與重大交通', key: 'transit' },
    { label: '扣車位成交均價', key: 'avgPrice', emphasize: true },
    { label: '單價區間 (扣車)', key: 'priceRange' },
    { label: '總價帶分佈', key: 'totalRange' },
    { label: '主力房型總價', key: 'mainTypes' },
    { label: '核心特點與定位', key: 'summary' },
  ];

  const handleSwap = () => {
    if (!effectiveTargetId) return;
    const prevLeft = currentProject.id;
    onSelectProject(effectiveTargetId);
    setTargetId(prevLeft);
  };

  return (
    <div className="space-y-4">
      {/* Selector Bar */}
      <div className="bg-white border border-slate-200 rounded-lg p-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-md bg-blue-50 border border-blue-200 text-xs font-bold text-blue-700">
          <span className="w-2 h-2 rounded-full bg-blue-600" />
          <span>
            {currentProject.name}（{currentProject.district}）
          </span>
        </div>

        <button
          type="button"
          onClick={handleSwap}
          title="互換左右建案"
          className="h-8 w-8 rounded-md border border-slate-200 bg-white hover:bg-slate-50 flex items-center justify-center text-slate-600 cursor-pointer"
        >
          <ArrowLeftRight className="w-3.5 h-3.5" />
        </button>

        <div className="flex items-center gap-2 flex-1 min-w-[200px] justify-end">
          <span className="text-xs text-slate-500 font-medium whitespace-nowrap">
            挑選對比建案：
          </span>
          <select
            value={effectiveTargetId}
            onChange={(e) => setTargetId(e.target.value)}
            className="h-9 px-3 rounded-md text-xs sm:text-sm font-semibold bg-white border border-slate-300 text-slate-900 focus:outline-none focus:border-blue-600 cursor-pointer"
          >
            {allProjects
              .filter((p) => p.id !== currentProject.id)
              .map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}（{p.district} · 均{p.kpi.mainPrice}萬）
                </option>
              ))}
          </select>
        </div>
      </div>

      {/* Side-by-Side KPI Comparison */}
      {rightSummary && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 tabular-nums">
          <div className="bg-white border border-slate-200 rounded-lg p-3.5">
            <div className="flex items-center justify-between gap-1">
              <span className="text-xs text-slate-500">扣車位均價</span>
              <span
                className={`text-[11px] px-1.5 py-0.5 rounded font-semibold ${
                  priceDiff >= 0
                    ? 'bg-rose-50 text-rose-700'
                    : 'bg-emerald-50 text-emerald-700'
                }`}
              >
                {priceDiff >= 0 ? '+' : ''}
                {priceDiff.toFixed(1)} 萬/坪
              </span>
            </div>
            <div className="mt-1.5 flex items-baseline justify-between">
              <span className="text-xl font-bold text-blue-600">
                {currentProject.kpi.mainPrice}
                <span className="text-[11px] font-normal text-slate-500 ml-0.5">
                  萬
                </span>
              </span>
              <span className="text-xs text-slate-500">
                vs {rightSummary.kpi.mainPrice} 萬
              </span>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-lg p-3.5">
            <div className="text-xs text-slate-500">單價區間</div>
            <div className="mt-1.5 text-sm font-bold text-slate-900">
              {currentProject.kpi.range}
            </div>
            <div className="mt-1 text-xs text-slate-500">
              vs {rightSummary.kpi.range}
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-lg p-3.5">
            <div className="text-xs text-slate-500">已揭露筆數</div>
            <div className="mt-1.5 flex items-baseline justify-between">
              <span className="text-xl font-bold text-slate-900">
                {currentProject.transactions.length}
                <span className="text-[11px] font-normal text-slate-500 ml-0.5">
                  筆
                </span>
              </span>
              <span className="text-xs text-slate-500">
                vs {rightSummary.txCount} 筆
              </span>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-lg p-3.5">
            <div className="text-xs text-slate-500">平面車位均價</div>
            <div className="mt-1.5 flex items-baseline justify-between">
              <span className="text-xl font-bold text-slate-900">
                {currentProject.kpi.parking.replace(/萬$/, '')}
                <span className="text-[11px] font-normal text-slate-500 ml-0.5">
                  萬
                </span>
              </span>
              <span className="text-xs text-slate-500">
                vs {rightSummary.kpi.parking.replace(/萬$/, '')} 萬
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Gemini Two-Project Comparison Insight */}
      {leftSpec && rightSpec && (
        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="flex items-center gap-1.5 text-sm font-bold text-slate-900 mb-2">
            <Sparkles className="w-4 h-4 text-blue-600" />
            <span>Gemini 雙案對比分析</span>
          </div>
          <ul className="space-y-1.5 text-xs sm:text-[13px] text-slate-600 leading-relaxed list-disc pl-4">
            <li>
              <b className="text-slate-800">價格差距：</b>
              {currentProject.name}均價 {leftPrice.toFixed(1)} 萬/坪，與{' '}
              {rightSummary?.name}（{rightPrice.toFixed(1)} 萬/坪）相差{' '}
              <b className="text-slate-900">
                {Math.abs(priceDiff).toFixed(1)} 萬/坪
              </b>
              。
            </li>
            <li>
              <b className="text-slate-800">交通與規模：</b>
              {currentProject.name}主打「{leftSpec.transit}」（{leftSpec.scale}
              ）；{rightSummary?.name}則為「{rightSpec.transit}」（
              {rightSpec.scale}）。
            </li>
            <li>
              <b className="text-slate-800">交易熱度：</b>
              目前已揭露實登分別為 {currentProject.transactions.length} 筆與{' '}
              {rightSummary?.txCount} 筆。
            </li>
          </ul>
        </div>
      )}

      {/* 9-Row Detailed Comparison Table */}
      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs sm:text-[13px] border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200">
                <th className="py-3 px-4 text-left font-semibold text-slate-600 w-1/5">
                  比較項目
                </th>
                <th className="py-3 px-4 text-left font-bold text-blue-700 w-2/5">
                  {leftSpec?.name || currentProject.name}
                </th>
                <th className="py-3 px-4 text-left font-bold text-emerald-700 w-2/5">
                  {rightSpec?.name || rightSummary?.name || '—'}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map((r) => (
                <tr key={r.key} className="hover:bg-slate-50">
                  <td className="py-3 px-4 font-semibold text-slate-600 bg-slate-50/50">
                    {r.label}
                  </td>
                  <td
                    className={`py-3 px-4 text-slate-800 ${
                      r.emphasize ? 'font-bold text-blue-700 tabular-nums' : ''
                    }`}
                    dangerouslySetInnerHTML={{
                      __html: leftSpec ? leftSpec[r.key] : '—',
                    }}
                  />
                  <td
                    className={`py-3 px-4 text-slate-800 ${
                      r.emphasize ? 'font-bold text-emerald-700 tabular-nums' : ''
                    }`}
                    dangerouslySetInnerHTML={{
                      __html: rightSpec ? rightSpec[r.key] : '—',
                    }}
                  />
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
