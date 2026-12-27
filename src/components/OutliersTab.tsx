import type { ProjectDetail } from '../types/realEstate';

interface OutliersTabProps {
  project: ProjectDetail;
}

export function OutliersTab({ project }: OutliersTabProps) {
  const outliers = project.outliers || [];

  if (outliers.length === 0) {
    return (
      <div className="bg-white border border-slate-200 rounded-lg p-8 text-center text-xs text-slate-500">
        本建案目前無特殊偏離異常戶記錄。
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {outliers.map((item, idx) => {
        const isLow = item.tagClass === 'tag-low';
        const isHigh = item.tagClass === 'tag-high';
        const borderClass = isLow
          ? 'border-l-emerald-500'
          : isHigh
            ? 'border-l-rose-500'
            : 'border-l-amber-500';
        const badgeClass = isLow
          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
          : isHigh
            ? 'bg-rose-50 text-rose-700 border-rose-200'
            : 'bg-amber-50 text-amber-700 border-amber-200';

        return (
          <div
            key={idx}
            className={`bg-white border border-slate-200 border-l-4 ${borderClass} rounded-lg p-4`}
          >
            <div className="flex items-start justify-between gap-2 flex-wrap mb-2">
              <h3 className="text-sm font-bold text-slate-900">{item.title}</h3>
              <span
                className={`inline-flex items-center px-2 py-0.5 rounded border text-[11px] font-semibold ${badgeClass}`}
              >
                {item.tag}
              </span>
            </div>
            <div className="text-xs font-semibold text-slate-800 mb-1.5 tabular-nums">
              {item.priceInfo}
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">{item.desc}</p>
          </div>
        );
      })}
    </div>
  );
}
