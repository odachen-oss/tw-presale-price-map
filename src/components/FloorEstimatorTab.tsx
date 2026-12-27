import { Calculator, Minus, Plus, Sparkles } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import type { ProjectDetail } from '../types/realEstate';
import { deviationBadgeClasses, evaluateDeviation } from '../utils/valuation';

interface FloorEstimatorTabProps {
  project: ProjectDetail;
}

export function FloorEstimatorTab({ project }: FloorEstimatorTabProps) {
  const unitKeys = useMemo(
    () => Object.keys(project.calcUnits || {}),
    [project.calcUnits]
  );

  const [unitKey, setUnitKey] = useState(
    project.defaultUnit && project.calcUnits?.[project.defaultUnit]
      ? project.defaultUnit
      : unitKeys[0] || ''
  );
  const minFloor = project.minFloor || 2;
  const maxFloor = project.maxFloor || 32;
  const [floor, setFloor] = useState(project.defaultFloor || 10);
  const [quotedPriceStr, setQuotedPriceStr] = useState('');

  useEffect(() => {
    setUnitKey(
      project.defaultUnit && project.calcUnits?.[project.defaultUnit]
        ? project.defaultUnit
        : Object.keys(project.calcUnits || {})[0] || ''
    );
    setFloor(project.defaultFloor || 10);
    setQuotedPriceStr('');
  }, [project]);

  const unitCfg = project.calcUnits?.[unitKey];
  const ping = unitCfg?.ping || 30;
  const slope = unitCfg?.slope || 0.35;
  const tol = project.tolerance ?? 1.5;

  const estPrice = useMemo(() => {
    if (project.id === 'tatung' && floor === 1) return 95.0;
    if (!unitCfg) return parseFloat(project.kpi.mainPrice || '80') || 80;
    return Number((unitCfg.basePrice + unitCfg.slope * floor).toFixed(2));
  }, [project, unitCfg, floor]);

  const lowRange = estPrice * (1 - tol / 100);
  const highRange = estPrice * (1 + tol / 100);
  const netTotal = Math.round(ping * estPrice);
  const withParking = netTotal + (project.parkingEst || 250);

  const quotedNum = parseFloat(quotedPriceStr);
  const hasQuote = !Number.isNaN(quotedNum) && quotedNum > 0;
  const quoteDev = hasQuote ? evaluateDeviation(quotedNum, estPrice, tol) : null;

  // Position on gauge from -4% to +4%
  const gaugePct = quoteDev
    ? Math.min(98, Math.max(2, ((quoteDev.diffPct + 4) / 8) * 100))
    : 50;

  return (
    <div className="space-y-4">
      {/* Main Estimator + Fair Price Checker Card */}
      <div className="bg-white border border-slate-200 rounded-lg p-4 sm:p-5">
        <div className="flex items-start justify-between gap-2 mb-4 flex-wrap">
          <div>
            <h3 className="text-sm sm:text-base font-bold text-slate-900 flex items-center gap-1.5">
              <Calculator className="w-4 h-4 text-blue-600" />
              <span>排除車位金額試算與合理價檢查</span>
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              依據同建案實登樓層迴歸係數推估，協助快速檢核業務報價
            </p>
          </div>
          <span className="text-xs px-2.5 py-1 rounded-md bg-slate-100 text-slate-700 font-medium tabular-nums">
            樓層係數 +{slope.toFixed(2)} 萬/層
          </span>
        </div>

        {/* Inputs */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mb-4">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              目標戶別格局
            </label>
            <select
              value={unitKey}
              onChange={(e) => setUnitKey(e.target.value)}
              className="w-full h-10 px-3 text-xs sm:text-sm bg-slate-50 border border-slate-200 rounded-md focus:outline-none focus:bg-white focus:border-blue-600 cursor-pointer"
            >
              {unitKeys.map((k) => {
                const cfg = project.calcUnits[k];
                return (
                  <option key={k} value={k}>
                    {cfg.name || `${k}戶 (${cfg.ping}坪)`}
                  </option>
                );
              })}
            </select>
          </div>

          <div>
            <div className="flex items-center justify-between text-xs font-semibold text-slate-600 mb-1">
              <span>目標樓層 ({minFloor}F ~ {maxFloor}F)</span>
              <span className="text-blue-600 font-bold tabular-nums">{floor}F</span>
            </div>
            <div className="flex items-center gap-2 h-10 px-2 bg-slate-50 border border-slate-200 rounded-md">
              <button
                type="button"
                onClick={() => setFloor((f) => Math.max(minFloor, f - 1))}
                aria-label="降低樓層"
                className="w-7 h-7 rounded bg-white border border-slate-200 flex items-center justify-center text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                <Minus className="w-3.5 h-3.5" />
              </button>
              <input
                type="range"
                min={minFloor}
                max={maxFloor}
                value={floor}
                onChange={(e) => setFloor(Number(e.target.value))}
                className="flex-1 accent-blue-600 cursor-pointer"
              />
              <button
                type="button"
                onClick={() => setFloor((f) => Math.min(maxFloor, f + 1))}
                aria-label="提高樓層"
                className="w-7 h-7 rounded bg-white border border-slate-200 flex items-center justify-center text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              業務報價（萬/坪，選填）
            </label>
            <div className="relative">
              <input
                type="number"
                step="0.1"
                value={quotedPriceStr}
                onChange={(e) => setQuotedPriceStr(e.target.value)}
                placeholder={`例如 ${(estPrice + 1.5).toFixed(1)}`}
                className="w-full h-10 pl-3 pr-12 text-sm bg-slate-50 border border-slate-200 rounded-md tabular-nums focus:outline-none focus:bg-white focus:border-blue-600"
              />
              <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-400">
                萬/坪
              </span>
            </div>
          </div>
        </div>

        {/* Result Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 p-3.5 rounded-lg bg-slate-50 border border-slate-200 tabular-nums">
          <div>
            <div className="text-[11px] text-slate-500">房屋權狀坪數</div>
            <div className="text-base font-bold text-slate-900 mt-0.5">
              {ping.toFixed(2)} 坪
            </div>
          </div>
          <div>
            <div className="text-[11px] text-slate-500">基準推估單價</div>
            <div className="text-base font-bold text-blue-600 mt-0.5">
              {estPrice.toFixed(2)} 萬/坪
            </div>
          </div>
          <div>
            <div className="text-[11px] text-slate-500">
              合理區間 (±{tol.toFixed(2)}%)
            </div>
            <div className="text-sm font-bold text-slate-800 mt-0.5">
              {lowRange.toFixed(1)}~{highRange.toFixed(1)} 萬
            </div>
          </div>
          <div>
            <div className="text-[11px] text-slate-500">排除車位純房屋</div>
            <div className="text-base font-bold text-slate-900 mt-0.5">
              {netTotal.toLocaleString()} 萬元
            </div>
          </div>
          <div className="col-span-2 sm:col-span-1">
            <div className="text-[11px] text-slate-500">
              含預估車位 (+{project.parkingEst || 250}萬)
            </div>
            <div className="text-base font-bold text-slate-900 mt-0.5">
              約 {withParking.toLocaleString()} 萬
            </div>
          </div>
        </div>

        {/* Fair Price Gauge */}
        <div className="mt-4 p-3.5 rounded-lg border border-slate-200 bg-white">
          <div className="flex items-center justify-between gap-2 mb-2 flex-wrap">
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-slate-900">
                報價合理性檢核
              </span>
              {quoteDev ? (
                <span
                  className={`inline-flex items-center px-2 py-0.5 rounded border text-xs ${deviationBadgeClasses(
                    quoteDev.tier
                  )}`}
                >
                  {quoteDev.label}
                </span>
              ) : (
                <span className="text-[11px] text-slate-400">
                  於上方輸入「業務報價」即可即時檢核偏離度
                </span>
              )}
            </div>
            {hasQuote && (
              <span className="text-xs text-slate-600 tabular-nums">
                報價 <b>{quotedNum.toFixed(1)}</b> 萬 vs 推估{' '}
                <b className="text-blue-600">{estPrice.toFixed(1)}</b> 萬
              </span>
            )}
          </div>

          <div className="relative h-2.5 rounded-full bg-slate-100 overflow-hidden">
            {/* Green left zone, normal center zone, red right zone */}
            <div
              className="absolute inset-y-0 left-0 bg-emerald-200"
              style={{ width: '40%' }}
            />
            <div
              className="absolute inset-y-0 bg-slate-300"
              style={{ left: '40%', width: '20%' }}
            />
            <div
              className="absolute inset-y-0 right-0 bg-rose-200"
              style={{ width: '40%' }}
            />
            {hasQuote && (
              <div
                className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-3.5 h-3.5 rounded-full bg-slate-900 border-2 border-white shadow"
                style={{ left: `${gaugePct}%` }}
              />
            )}
          </div>
          <div className="flex justify-between text-[10px] text-slate-400 mt-1">
            <span>低於行情 (-4%)</span>
            <span>合理區間 (±{tol.toFixed(2)}%)</span>
            <span>偏高 (+4%)</span>
          </div>

          <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-start gap-2 text-xs text-slate-600 leading-relaxed">
            <Sparkles className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
            <span>
              {quoteDev
                ? quoteDev.category === 'RED'
                  ? `目前報價 ${quotedNum.toFixed(1)} 萬/坪高於 ${floor}F 模型基準 ${(
                      quotedNum - estPrice
                    ).toFixed(1)} 萬/坪，建議參考同戶型近期實登作為議價空間（約 ${Math.abs(
                      quoteDev.diffPct
                    ).toFixed(1)}%）。`
                  : quoteDev.category === 'GREEN'
                    ? `目前報價 ${quotedNum.toFixed(1)} 萬/坪低於 ${floor}F 模型基準 ${(
                        estPrice - quotedNum
                      ).toFixed(1)} 萬/坪，屬於相對划算的入手價位。`
                    : `目前報價 ${quotedNum.toFixed(1)} 萬/坪落在本案合理常模區間（±${tol.toFixed(
                        2
                      )}%）內，符合樓層定價邏輯。`
                : `本戶別每上升一層平均溢價約 +${slope.toFixed(
                    2
                  )} 萬/坪，${floor}F 基準預估為 ${estPrice.toFixed(
                    2
                  )} 萬/坪；輸入業務開價可立即評估議價空間。`}
            </span>
          </div>
        </div>
      </div>

      {/* Representative Unit Floor Price Matrix */}
      {project.matrixHeaders?.length > 0 && project.matrixRows?.length > 0 && (
        <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900">
              代表戶型基準樓層價格矩陣參考
            </h3>
            <span className="text-[11px] text-slate-400">
              單位：單價 (萬/坪) / 純房屋總價 (萬)
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs border-collapse text-left tabular-nums">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-500">
                  {project.matrixHeaders.map((h) => (
                    <th key={h} className="py-2.5 px-3 font-semibold whitespace-nowrap">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {project.matrixRows.map((row, idx) => (
                  <tr key={idx} className="hover:bg-slate-50">
                    {row.map((cell, cIdx) => (
                      <td
                        key={cIdx}
                        className="py-2.5 px-3 text-slate-700 whitespace-nowrap"
                        dangerouslySetInnerHTML={{ __html: cell }}
                      />
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
