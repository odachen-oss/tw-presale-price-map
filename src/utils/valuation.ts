import type {
  DeviationResult,
  ProjectDetail,
  QuarterStat,
  Transaction,
} from '../types/realEstate';

export function parseFloorNumber(floorStr: string): number {
  const n = parseInt(String(floorStr).replace(/\D/g, ''), 10);
  return Number.isNaN(n) ? 10 : n;
}

export function getEstimatedPrice(
  item: Pick<Transaction, 'floor' | 'unit'>,
  project: Pick<ProjectDetail, 'id' | 'calcUnits' | 'kpi'>
): number {
  const fl = parseFloorNumber(item.floor);

  // Special retail ground-floor handling for 大同新紀元 1F
  if (project.id === 'tatung' && fl === 1) {
    return 95.0;
  }

  const cfg = project.calcUnits?.[item.unit];
  if (!cfg) {
    const baseAvg = parseFloat(project.kpi?.mainPrice || '80') || 80;
    return Number((baseAvg - 10 * 0.35 + 0.35 * fl).toFixed(2));
  }
  return Number((cfg.basePrice + cfg.slope * fl).toFixed(2));
}

export function evaluateDeviation(
  actualPrice: number,
  estPrice: number,
  tolerance = 1.5
): DeviationResult {
  const diffPct = Number((((actualPrice - estPrice) / estPrice) * 100).toFixed(2));
  const abs = Math.abs(diffPct);

  if (abs <= tolerance) {
    return {
      diffPct,
      category: 'NORMAL',
      tier: 'normal',
      label: `${diffPct >= 0 ? '+' : ''}${diffPct.toFixed(1)}% 正常`,
      shortLabel: `${diffPct >= 0 ? '+' : ''}${diffPct.toFixed(1)}%`,
    };
  }

  if (diffPct < -tolerance) {
    if (diffPct < -(tolerance + 1.75)) {
      return {
        diffPct,
        category: 'GREEN',
        tier: 'green-3',
        label: `${diffPct.toFixed(1)}% 重度偏低`,
        shortLabel: `${diffPct.toFixed(1)}%`,
      };
    }
    if (diffPct < -(tolerance + 0.75)) {
      return {
        diffPct,
        category: 'GREEN',
        tier: 'green-2',
        label: `${diffPct.toFixed(1)}% 中度偏低`,
        shortLabel: `${diffPct.toFixed(1)}%`,
      };
    }
    return {
      diffPct,
      category: 'GREEN',
      tier: 'green-1',
      label: `${diffPct.toFixed(1)}% 輕度偏低`,
      shortLabel: `${diffPct.toFixed(1)}%`,
    };
  }

  if (diffPct > tolerance + 1.75) {
    return {
      diffPct,
      category: 'RED',
      tier: 'red-3',
      label: `+${diffPct.toFixed(1)}% 重度偏高`,
      shortLabel: `+${diffPct.toFixed(1)}%`,
    };
  }
  if (diffPct > tolerance + 0.75) {
    return {
      diffPct,
      category: 'RED',
      tier: 'red-2',
      label: `+${diffPct.toFixed(1)}% 中度偏高`,
      shortLabel: `+${diffPct.toFixed(1)}%`,
    };
  }
  return {
    diffPct,
    category: 'RED',
    tier: 'red-1',
    label: `+${diffPct.toFixed(1)}% 輕度偏高`,
    shortLabel: `+${diffPct.toFixed(1)}%`,
  };
}

export function getQuarterKey(dateStr: string): {
  key: string;
  short: string;
  label: string;
  year: number;
  quarter: number;
} | null {
  const parts = dateStr.split('/');
  if (parts.length < 2) return null;
  const y = parseInt(parts[0], 10);
  const m = parseInt(parts[1], 10);
  if (Number.isNaN(y) || Number.isNaN(m)) return null;
  const qNum = Math.floor((m - 1) / 3) + 1;
  return {
    key: `${y} Q${qNum}`,
    short: `${String(y).slice(-2)}Q${qNum}`,
    label: `${y} Q${qNum} (${(qNum - 1) * 3 + 1}–${qNum * 3}月)`,
    year: y,
    quarter: qNum,
  };
}

export function computeQuarterStats(project: ProjectDetail): QuarterStat[] {
  const tol = project.tolerance ?? 1.5;
  const map = new Map<
    string,
    { meta: NonNullable<ReturnType<typeof getQuarterKey>>; items: Transaction[] }
  >();

  for (const tx of project.transactions || []) {
    const q = getQuarterKey(tx.date);
    if (!q) continue;
    const entry = map.get(q.key);
    if (entry) {
      entry.items.push(tx);
    } else {
      map.set(q.key, { meta: q, items: [tx] });
    }
  }

  const sorted = Array.from(map.values()).sort((a, b) =>
    a.meta.year !== b.meta.year
      ? a.meta.year - b.meta.year
      : a.meta.quarter - b.meta.quarter
  );

  let prevDev: number | null = null;
  return sorted.map(({ meta, items }) => {
    const count = items.length;
    const avgPrice = items.reduce((s, it) => s + it.unitPrice, 0) / count;
    const devs = items.map((it) => {
      const est = getEstimatedPrice(it, project);
      return ((it.unitPrice - est) / est) * 100;
    });
    const meanDev = devs.reduce((s, d) => s + d, 0) / count;
    const variance =
      devs.reduce((s, d) => s + Math.pow(d - meanDev, 2), 0) / count;
    const sigma = Math.sqrt(variance);
    const matchCount = devs.filter((d) => Math.abs(d - meanDev) <= tol).length;
    const matchRate = (matchCount / count) * 100;
    const diffPp = prevDev !== null ? meanDev - prevDev : null;
    prevDev = meanDev;

    return {
      key: meta.key,
      short: meta.short,
      label: meta.label,
      year: meta.year,
      quarter: meta.quarter,
      count,
      avgPrice,
      meanDev,
      diffPp,
      sigma,
      matchRate,
    };
  });
}

export function generateProjectInsight(
  project: ProjectDetail,
  qStats: QuarterStat[]
): string {
  const tol = project.tolerance ?? 1.5;
  const txs = project.transactions || [];
  let bargainCount = 0;
  let premiumCount = 0;
  let lowestTx: Transaction | null = null;
  let highestTx: Transaction | null = null;

  for (const tx of txs) {
    const est = getEstimatedPrice(tx, project);
    const dev = evaluateDeviation(tx.unitPrice, est, tol);
    if (dev.category === 'GREEN') bargainCount++;
    if (dev.category === 'RED') premiumCount++;
    if (!lowestTx || tx.unitPrice < lowestTx.unitPrice) lowestTx = tx;
    if (!highestTx || tx.unitPrice > highestTx.unitPrice) highestTx = tx;
  }

  const validQ = qStats.filter((q) => q.count >= 10);
  let trendText = '各季價格表現相對平穩。';
  if (validQ.length >= 2) {
    const first = validQ[0];
    const last = validQ[validQ.length - 1];
    const diff = last.meanDev - first.meanDev;
    if (diff > 0.5) {
      trendText = `${first.short} 至 ${last.short} 同條件價位上行 +${diff.toFixed(1)} 個百分點，呈現溫和調價趨勢。`;
    } else if (diff < -0.5) {
      trendText = `${first.short} 至 ${last.short} 同條件價位回落 ${diff.toFixed(1)} 個百分點，價格相對親民。`;
    } else {
      trendText = `${first.short} 至 ${last.short} 同條件價位波動僅 ${diff >= 0 ? '+' : ''}${diff.toFixed(1)} 個百分點，定價相當穩定。`;
    }
  }

  const rangeText =
    lowestTx && highestTx
      ? `最低成交為 ${lowestTx.floor} ${lowestTx.unit}戶（${lowestTx.unitPrice.toFixed(1)}萬/坪），最高為 ${highestTx.floor} ${highestTx.unit}戶（${highestTx.unitPrice.toFixed(1)}萬/坪）。`
      : '';

  return `${project.name}已揭露 ${txs.length} 筆實登，扣車位均價 ${project.kpi.mainPrice} 萬/坪（容差 ±${tol.toFixed(2)}%）。${trendText}${rangeText}目前統計有 ${bargainCount} 筆讓利戶（低於模型預估）與 ${premiumCount} 筆溢價戶。`;
}

export function answerProjectQuestion(
  question: string,
  project: ProjectDetail,
  qStats: QuarterStat[]
): string {
  const q = question.trim().toLowerCase();
  const txs = project.transactions || [];
  const tol = project.tolerance ?? 1.5;

  if (!q) return '';

  if (q.includes('划算') || q.includes('便宜') || q.includes('讓利') || q.includes('低')) {
    const bargains = txs
      .map((t) => ({
        t,
        dev: evaluateDeviation(t.unitPrice, getEstimatedPrice(t, project), tol),
      }))
      .filter((x) => x.dev.category === 'GREEN')
      .sort((a, b) => a.dev.diffPct - b.dev.diffPct)
      .slice(0, 3);
    if (bargains.length === 0) {
      return `在 ±${tol.toFixed(2)}% 容差標準下，${project.name}暫無顯著低於模型預估的讓利戶，顯示建商價格底線相當堅挺。`;
    }
    const list = bargains
      .map(
        (x) =>
          `${x.t.floor} ${x.t.unit}戶（${x.t.unitPrice.toFixed(1)}萬/坪，${x.dev.diffPct.toFixed(1)}%）`
      )
      .join('、');
    return `以模型偏離度來看，最划算的讓利紀錄為：${list}。`;
  }

  if (q.includes('趨勢') || q.includes('漲') || q.includes('季')) {
    if (qStats.length === 0) return '目前尚無足夠季度統計資料。';
    const lines = qStats
      .map(
        (s) =>
          `${s.short}：均價 ${s.avgPrice.toFixed(1)}萬（${s.count}筆，指數 ${s.meanDev >= 0 ? '+' : ''}${s.meanDev.toFixed(2)}%）`
      )
      .join('；');
    return `各季實登表現：${lines}。`;
  }

  if (q.includes('車位')) {
    return `${project.name}平面車位均價約 ${project.kpi.parking} 萬，樓層估價器預估車位加計 ${project.parkingEst} 萬。`;
  }

  return generateProjectInsight(project, qStats);
}

export function deviationBadgeClasses(tier: DeviationResult['tier']): string {
  switch (tier) {
    case 'green-1':
      return 'bg-emerald-50 text-emerald-700 border-emerald-200';
    case 'green-2':
      return 'bg-emerald-100 text-emerald-800 border-emerald-300 font-semibold';
    case 'green-3':
      return 'bg-emerald-600 text-white border-emerald-700 font-bold';
    case 'red-1':
      return 'bg-rose-50 text-rose-700 border-rose-200';
    case 'red-2':
      return 'bg-rose-100 text-rose-800 border-rose-300 font-semibold';
    case 'red-3':
      return 'bg-rose-600 text-white border-rose-700 font-bold';
    default:
      return 'bg-slate-100 text-slate-600 border-slate-200';
  }
}
