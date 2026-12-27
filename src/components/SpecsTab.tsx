import { ExternalLink } from 'lucide-react';
import type { ProjectDetail } from '../types/realEstate';

interface SpecsTabProps {
  project: ProjectDetail;
}

export function SpecsTab({ project }: SpecsTabProps) {
  return (
    <div className="space-y-4">
      <div className="bg-white border border-slate-200 rounded-lg p-4">
        <div className="flex items-center justify-between gap-2 mb-3">
          <h3 className="text-sm font-bold text-slate-900">建案規劃規格細節</h3>
          {project.url591 && (
            <a
              href={project.url591}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:text-blue-700"
            >
              <span>591 建案專頁</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          )}
        </div>

        <div className="divide-y divide-slate-100 text-xs sm:text-[13px]">
          {(project.specs || []).map((row) => (
            <div
              key={row.label}
              className="py-2.5 flex flex-col sm:flex-row sm:justify-between gap-1 sm:gap-6"
            >
              <span className="text-slate-500 shrink-0">{row.label}</span>
              <span className="text-slate-900 font-medium sm:text-right">
                {row.val}
              </span>
            </div>
          ))}
        </div>
      </div>

      {project.overviewTypes?.length > 0 && (
        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <h3 className="text-sm font-bold text-slate-900 mb-3">
            主要戶型坪數與總價帶
          </h3>
          <div className="divide-y divide-slate-100 text-xs sm:text-[13px]">
            {project.overviewTypes.map((row) => (
              <div
                key={row.label}
                className="py-2.5 flex flex-col sm:flex-row sm:justify-between gap-1 sm:gap-6"
              >
                <span className="text-slate-600 font-medium shrink-0">
                  {row.label}
                </span>
                <span className="text-slate-800 sm:text-right">{row.val}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
