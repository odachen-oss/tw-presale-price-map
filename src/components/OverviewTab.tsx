import { Send, Sparkles } from 'lucide-react';
import { useMemo, useState } from 'react';
import type { ProjectDetail, QuarterStat, TabId } from '../types/realEstate';
import {
  answerProjectQuestion,
  deviationBadgeClasses,
  evaluateDeviation,
  generateProjectInsight,
  getEstimatedPrice,
  parseFloorNumber,
} from '../utils/valuation';

interface OverviewTabProps {
  project: ProjectDetail;
  qStats: QuarterStat[];
  onNavigateTab: (tab: TabId) => void;
}

export function OverviewTab({ project, qStats, onNavigateTab }: OverviewTabProps) {
  const [question, setQuestion] = useState('');
  const [answer, setAnswer] = useState<string | null>(null);
  const [highlightedIndex, setHighlightedIndex] = useState<number | null>(null);

  const tol = project.tolerance ?? 1.5;
  const insight = useMemo(
    () => generateProjectInsight(project, qStats),
    [project, qStats]
  );

  // Latest quarter delta vs previous quarter
  const qoqDelta = useMemo(() => {
    if (qStats.length < 2) return null;
    const last = qStats[qStats.length - 1];
    const prev = qStats[qStats.length - 2];
    if (!prev.avgPrice) return null;
    return ((last.avgPrice - prev.avgPrice) / prev.avgPrice) * 100;
  }, [qStats]);

  // Scatter points (floor vs unitPrice)
  const scatterData = useMemo(() => {
    const txs = (project.transactions || []).slice(0, 120);
    return txs.map((tx, idx) => {
      const floorNum = parseFloorNumber(tx.floor);
      const est = getEstimatedPrice(tx, project);
      const dev = evaluateDeviation(tx.unitPrice, est, tol);
      return { idx, tx, floorNum, est, dev };
    });
  }, [project, tol]);

  const previewTxs = useMemo(() => {
    const txs = [...(project.transactions || [])].sort((a, b) =>
      b.date.localeCompare(a.date)
    );
    if (highlightedIndex !== null && project.transactions[highlightedIndex]) {
      const picked = project.transactions[highlightedIndex];
      const rest = txs.filter((x) => x !== picked).slice(0, 5);
      return [picked, ...rest];
    }
    return txs.slice(0, 6);
  }, [project.transactions, highlightedIndex]);

  const handleAsk = (e: React.FormEvent) => {
    e.preventDefault();
    if (!question.trim()) return;
    setAnswer(answerProjectQuestion(question, project, qStats));
  };

  // Scatter SVG bounds
  const minFl = project.minFloor || 2;
  const maxFl = Math.max(project.maxFloor || 20, minFl + 2);
  const prices = scatterData.map((d) => d.tx.unitPrice);
  const minP = prices.length ? Math.floor(Math.min(...prices) - 2) : 70;
  const maxP = prices.length ? Math.ceil(Math.max(...prices) + 2) : 95;
  const pSpan = maxP - minP || 10;

  return (
    <div className="space-y-4">
      {/* 4 KPI Stat Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white border border-slate-200 rounded-lg p-3.5">
          <div className="text-xs text-slate-500 font-medium">扣車位均價</div>
          <div className="mt-1 flex items-baseline gap-1.5 flex-wrap">
            <span className="text-2xl font-bold text-slate-900 tabular-nums">
              {project.kpi.mainPrice}
            </span>
            <span className="text-xs text-slate-500">萬/坪</span>
          </div>
          {qoqDelta !== null && (
            <div className="mt-1.5">
              <span
                className={`inline-flex items-center px-1.5 py-0.5 rounded text-[11px] font-semibold tabular-nums ${
                  qoqDelta >= 0
                    ? 'bg-emerald-50 text-emerald-700'
                    : 'bg-rose-50 text-rose-700'
                }`}
              >
                {qoqDelta >= 0 ? '+' : ''}
                {qoqDelta.toFixed(1)}% 較上季
              </span>
            </div>
          )}
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-3.5">
          <div className="text-xs text-slate-500 font-medium">單價區間 (扣車)</div>
          <div className="mt-1 text-lg font-bold text-slate-900 tabular-nums">
            {project.kpi.range}
          </div>
          <div className="mt-1.5 text-[11px] text-slate-500">
            模型容差 ±{tol.toFixed(2)}%
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-3.5">
          <div className="text-xs text-slate-500 font-medium">已揭露筆數</div>
          <div className="mt-1 flex items-baseline gap-1">
            <span className="text-2xl font-bold text-slate-900 tabular-nums">
              {project.transactions.length}
            </span>
            <span className="text-xs text-slate-500">筆</span>
          </div>
          <div className="mt-1.5 text-[11px] text-slate-500 tabular-nums">
            最新 {project.latestDate || project.transactions[0]?.date || '—'}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-3.5">
          <div className="text-xs text-slate-500 font-medium">平面車位均價</div>
          <div className="mt-1 flex items-baseline gap-1">
            <span className="text-2xl font-bold text-slate-900 tabular-nums">
              {project.kpi.parking.replace(/萬$/, '')}
            </span>
            <span className="text-xs text-slate-500">萬</span>
          </div>
          <div className="mt-1.5 text-[11px] text-slate-500">
            {project.kpi.type1Title} {project.kpi.type1Price}
          </div>
        </div>
      </div>

      {/* Gemini AI Insight Card */}
      <div className="bg-white border border-slate-200 rounded-lg p-4">
        <div className="flex items-center justify-between gap-2 mb-2">
          <div className="flex items-center gap-1.5 text-sm font-bold text-slate-900">
            <Sparkles className="w-4 h-4 text-blue-600" />
            <span>Gemini 分析摘要</span>
          </div>
          <span className="text-[11px] text-slate-400">依實登統計自動生成</span>
        </div>
        <p className="text-xs sm:text-[13px] text-slate-600 leading-relaxed">
          {insight}
        </p>

        {answer && (
          <div className="mt-3 p-3 rounded-md bg-blue-50/70 border border-blue-200 text-xs sm:text-[13px] text-slate-800 leading-relaxed">
            <span className="font-semibold text-blue-700">Gemini 回覆：</span>
            {answer}
          </div>
        )}

        <form onSubmit={handleAsk} className="mt-3 flex items-center gap-2">
          <input
            type="text"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="問 Gemini（例如：哪幾個樓層最划算？近期漲幅趨勢？）"
            className="flex-1 h-9 px-3 text-xs sm:text-sm bg-slate-50 border border-slate-200 rounded-md focus:outline-none focus:bg-white focus:border-blue-600"
          />
          <button
            type="submit"
            className="h-9 px-3.5 rounded-md bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
          >
            <span>發送</span>
            <Send className="w-3.5 h-3.5" />
          </button>
        </form>
      </div>

      {/* Dual Charts: Quarterly Trend + Scatter Plot */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        {/* Quarterly Trend */}
        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-bold text-slate-900">季度均價走勢與成交量</h3>
            <span className="text-[11px] text-slate-400">
              {qStats.length} 個季度
            </span>
          </div>

          {qStats.length === 0 ? (
            <div className="h-36 flex items-center justify-center text-xs text-slate-400">
              尚無季度資料
            </div>
          ) : (
            <div className="w-full overflow-x-auto">
              <svg viewBox="0 0 360 155" className="w-full h-40 overflow-visible">
                {(() => {
                  const avgs = qStats.map((q) => q.avgPrice);
                  const maxCnt = Math.max(...qStats.map((q) => q.count), 1);
                  const yMin = Math.floor(Math.min(...avgs) - 2);
                  const yMax = Math.ceil(Math.max(...avgs) + 2);
                  const ySpan = yMax - yMin || 5;
                  const left = 36;
                  const right = 340;
                  const top = 16;
                  const bottom = 122;
                  const colW = (right - left) / qStats.length;

                  const linePts = qStats
                    .map((q, i) => {
                      const cx = left + i * colW + colW / 2;
                      const cy =
                        bottom - ((q.avgPrice - yMin) / ySpan) * (bottom - top);
                      return `${cx.toFixed(1)},${cy.toFixed(1)}`;
                    })
                    .join(' ');

                  return (
                    <>
                      <line
                        x1={left}
                        y1={bottom}
                        x2={right}
                        y2={bottom}
                        stroke="#e2e8f0"
                      />
                      <text
                        x={left - 6}
                        y={top + 4}
                        fontSize="10"
                        fill="#94a3b8"
                        textAnchor="end"
                      >
                        {yMax}萬
                      </text>
                      <text
                        x={left - 6}
                        y={bottom}
                        fontSize="10"
                        fill="#94a3b8"
                        textAnchor="end"
                      >
                        {yMin}萬
                      </text>

                      {qStats.map((q, i) => {
                        const cx = left + i * colW + colW / 2;
                        const barH = (q.count / maxCnt) * 34;
                        return (
                          <g key={q.key}>
                            <rect
                              x={cx - 10}
                              y={bottom - barH}
                              width={20}
                              height={Math.max(barH, 2)}
                              rx={2}
                              fill="#dbeafe"
                            />
                            <text
                              x={cx}
                              y={bottom + 14}
                              fontSize="10"
                              fill="#64748b"
                              textAnchor="middle"
                            >
                              {q.short}
                            </text>
                            <text
                              x={cx}
                              y={bottom + 26}
                              fontSize="9"
                              fill="#94a3b8"
                              textAnchor="middle"
                            >
                              {q.count}筆
                            </text>
                          </g>
                        );
                      })}

                      <polyline
                        fill="none"
                        stroke="#2563eb"
                        strokeWidth="2.2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        points={linePts}
                      />

                      {qStats.map((q, i) => {
                        const cx = left + i * colW + colW / 2;
                        const cy =
                          bottom - ((q.avgPrice - yMin) / ySpan) * (bottom - top);
                        return (
                          <g key={`dot-${q.key}`}>
                            <circle
                              cx={cx}
                              cy={cy}
                              r={3.5}
                              fill="#ffffff"
                              stroke="#2563eb"
                              strokeWidth="2"
                            />
                            <text
                              x={cx}
                              y={cy - 7}
                              fontSize="10"
                              fontWeight="600"
                              fill="#1e293b"
                              textAnchor="middle"
                            >
                              {q.avgPrice.toFixed(1)}
                            </text>
                          </g>
                        );
                      })}
                    </>
                  );
                })()}
              </svg>
            </div>
          )}
        </div>

        {/* Floor vs Price Deviation Scatter Plot */}
        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="flex items-center justify-between gap-2 mb-3 flex-wrap">
            <h3 className="text-sm font-bold text-slate-900">樓層與單價偏離散佈圖</h3>
            <div className="flex items-center gap-2.5 text-[11px] text-slate-500">
              <span className="inline-flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-emerald-500" />
                划算
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-slate-400" />
                正常 ±{tol}%
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-rose-500" />
                溢價
              </span>
            </div>
          </div>

          <svg viewBox="0 0 360 155" className="w-full h-40 overflow-visible">
            <line x1={36} y1={122} x2={342} y2={122} stroke="#e2e8f0" />
            <line
              x1={36}
              y1={20}
              x2={342}
              y2={20}
              stroke="#f1f5f9"
              strokeDasharray="3 3"
            />
            <line
              x1={36}
              y1={71}
              x2={342}
              y2={71}
              stroke="#f1f5f9"
              strokeDasharray="3 3"
            />
            <text x={30} y={24} fontSize="10" fill="#94a3b8" textAnchor="end">
              {maxP}萬
            </text>
            <text x={30} y={74} fontSize="10" fill="#94a3b8" textAnchor="end">
              {Math.round((maxP + minP) / 2)}萬
            </text>
            <text x={30} y={124} fontSize="10" fill="#94a3b8" textAnchor="end">
              {minP}萬
            </text>
            <text x={42} y={138} fontSize="10" fill="#94a3b8">
              {minFl}F
            </text>
            <text x={188} y={138} fontSize="10" fill="#94a3b8" textAnchor="middle">
              {Math.round((minFl + maxFl) / 2)}F
            </text>
            <text x={340} y={138} fontSize="10" fill="#94a3b8" textAnchor="end">
              {maxFl}F
            </text>

            {scatterData.map(({ idx, tx, floorNum, dev }) => {
              const x =
                40 +
                ((Math.min(Math.max(floorNum, minFl), maxFl) - minFl) /
                  (maxFl - minFl)) *
                  298;
              const y = 122 - ((tx.unitPrice - minP) / pSpan) * 102;
              const fill =
                dev.category === 'GREEN'
                  ? '#10b981'
                  : dev.category === 'RED'
                    ? '#ef4444'
                    : '#94a3b8';
              const isSelected = highlightedIndex === idx;
              return (
                <circle
                  key={`${tx.date}-${tx.floor}-${tx.unit}-${idx}`}
                  cx={x}
                  cy={y}
                  r={isSelected ? 6 : 3.8}
                  fill={fill}
                  fillOpacity={isSelected ? 1 : 0.8}
                  stroke={isSelected ? '#0f172a' : '#ffffff'}
                  strokeWidth={isSelected ? 2 : 0.8}
                  className="cursor-pointer transition-all"
                  onClick={() =>
                    setHighlightedIndex(highlightedIndex === idx ? null : idx)
                  }
                >
                  <title>{`${tx.floor} ${tx.unit}戶｜${tx.unitPrice.toFixed(
                    1
                  )}萬/坪（${dev.label}）`}</title>
                </circle>
              );
            })}
          </svg>
          <div className="text-[11px] text-slate-400 text-right">
            點擊圖點可於下方明細標記該筆交易
          </div>
        </div>
      </div>

      {/* Recent Transactions Preview Table */}
      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between">
          <h3 className="text-sm font-bold text-slate-900">近期實價登錄明細</h3>
          <button
            type="button"
            onClick={() => onNavigateTab('transactions')}
            className="text-xs font-semibold text-blue-600 hover:text-blue-700 cursor-pointer"
          >
            查看全部 {project.transactions.length} 筆 →
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-500">
                <th className="py-2.5 px-3 font-semibold">成交日</th>
                <th className="py-2.5 px-3 font-semibold">樓層 / 戶別</th>
                <th className="py-2.5 px-3 font-semibold text-right">坪數</th>
                <th className="py-2.5 px-3 font-semibold text-right">扣車單價</th>
                <th className="py-2.5 px-3 font-semibold text-right">模型估價</th>
                <th className="py-2.5 px-3 font-semibold">偏離</th>
                <th className="py-2.5 px-3 font-semibold text-right">總價</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 tabular-nums">
              {previewTxs.map((tx, i) => {
                const est = getEstimatedPrice(tx, project);
                const dev = evaluateDeviation(tx.unitPrice, est, tol);
                const isHighlighted =
                  highlightedIndex !== null &&
                  project.transactions[highlightedIndex] === tx;
                return (
                  <tr
                    key={`${tx.date}-${tx.floor}-${tx.unit}-${i}`}
                    className={
                      isHighlighted ? 'bg-blue-50/70' : 'hover:bg-slate-50'
                    }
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
                      {tx.unitPrice.toFixed(1)}萬
                    </td>
                    <td className="py-2.5 px-3 text-right text-slate-500">
                      {est.toFixed(1)}萬
                    </td>
                    <td className="py-2.5 px-3">
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded border text-[11px] ${deviationBadgeClasses(
                          dev.tier
                        )}`}
                      >
                        {dev.shortLabel}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-right text-slate-700">
                      {tx.price}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Key Characteristics */}
      {project.overviewAnalysis?.length > 0 && (
        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <h3 className="text-sm font-bold text-slate-900 mb-2.5">
            戶別格局與價差核心特徵
          </h3>
          <div className="divide-y divide-slate-100 text-xs sm:text-[13px]">
            {project.overviewAnalysis.map((row) => (
              <div
                key={row.label}
                className="py-2 flex flex-col sm:flex-row sm:justify-between gap-1 sm:gap-4"
              >
                <span className="text-slate-500 shrink-0">{row.label}</span>
                <span
                  className="text-slate-800 font-medium sm:text-right"
                  dangerouslySetInnerHTML={{ __html: row.val }}
                />
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
