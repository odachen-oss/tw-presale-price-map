import L from 'leaflet';
import { ArrowUpDown, MapPin } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { Landmark, ProjectSummary, SparklinePoint } from '../types/realEstate';

interface MapPanelProps {
  projects: ProjectSummary[];
  landmarks: Landmark[];
  selectedId: string;
  onSelectProject: (id: string) => void;
  districtFilter: string;
  onDistrictFilterChange: (d: string) => void;
  priceBandFilter: string;
  onPriceBandFilterChange: (b: string) => void;
  allProjects: ProjectSummary[];
  compactMapOnly?: boolean;
}

function Sparkline({ points }: { points: SparklinePoint[] }) {
  if (!points || points.length < 2) {
    return <span className="text-[11px] text-slate-400">—</span>;
  }
  const vals = points.map((p) => p.avg);
  const min = Math.min(...vals);
  const max = Math.max(...vals);
  const span = max - min || 1;
  const w = 52;
  const h = 18;
  const pts = vals
    .map((v, i) => {
      const x = (i / (vals.length - 1)) * w;
      const y = h - ((v - min) / span) * (h - 4) - 2;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');
  const delta = vals[vals.length - 1] - vals[0];
  const stroke = delta > 0.5 ? '#ef4444' : delta < -0.5 ? '#10b981' : '#64748b';
  return (
    <svg width={w} height={h} className="overflow-visible shrink-0">
      <polyline
        fill="none"
        stroke={stroke}
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
        points={pts}
      />
    </svg>
  );
}

export function MapPanel({
  projects,
  landmarks,
  selectedId,
  onSelectProject,
  districtFilter,
  onDistrictFilterChange,
  priceBandFilter,
  onPriceBandFilterChange,
  allProjects,
  compactMapOnly = false,
}: MapPanelProps) {
  const mapElRef = useRef<HTMLDivElement | null>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const markersRef = useRef<Record<string, L.Marker>>({});
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [sortBy, setSortBy] = useState<'priceDesc' | 'priceAsc' | 'countDesc'>('priceDesc');

  const districts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const p of allProjects) {
      counts.set(p.district, (counts.get(p.district) || 0) + 1);
    }
    return Array.from(counts.entries());
  }, [allProjects]);

  const sortedProjects = useMemo(() => {
    const copy = [...projects];
    copy.sort((a, b) => {
      const pa = parseFloat(a.kpi.mainPrice) || 0;
      const pb = parseFloat(b.kpi.mainPrice) || 0;
      if (sortBy === 'priceDesc') return pb - pa;
      if (sortBy === 'priceAsc') return pa - pb;
      return b.txCount - a.txCount;
    });
    return copy;
  }, [projects, sortBy]);

  // Initialize Leaflet map once
  useEffect(() => {
    if (!mapElRef.current || mapInstanceRef.current) return;

    const map = L.map(mapElRef.current, {
      center: [24.992, 121.5],
      zoom: 12,
      zoomControl: true,
    });

    const nlscEmap = L.tileLayer(
      'https://wmts.nlsc.gov.tw/wmts/EMAP/default/GoogleMapsCompatible/{z}/{y}/{x}',
      {
        maxZoom: 19,
        minZoom: 9,
        attribution: '&copy; 內政部國土測繪中心',
      }
    );

    const osm = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; OpenStreetMap',
    });

    nlscEmap.addTo(map);
    L.control
      .layers({
        '台灣電子地圖 (NLSC)': nlscEmap,
        'OpenStreetMap': osm,
      })
      .addTo(map);

    mapInstanceRef.current = map;

    return () => {
      map.remove();
      mapInstanceRef.current = null;
      markersRef.current = {};
    };
  }, []);

  // Render landmarks
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map || landmarks.length === 0) return;

    const layerGroup = L.layerGroup().addTo(map);
    for (const lm of landmarks) {
      L.circleMarker(lm.coord, {
        radius: 5,
        fillColor: '#475569',
        color: '#ffffff',
        weight: 1.5,
        opacity: 0.9,
        fillOpacity: 0.75,
      })
        .bindPopup(`<b>${lm.name}</b><br/><span style="font-size:12px;color:#64748b">${lm.desc}</span>`)
        .addTo(layerGroup);
    }
    return () => {
      layerGroup.remove();
    };
  }, [landmarks]);

  // Render project price pins
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map) return;

    Object.values(markersRef.current).forEach((m) => m.remove());
    markersRef.current = {};

    for (const p of projects) {
      const priceNum = parseFloat(p.kpi.mainPrice) || 0;
      const bg =
        priceNum >= 95
          ? '#dc2626'
          : priceNum >= 80
            ? '#2563eb'
            : '#059669';
      const isSelected = p.id === selectedId;
      const isHovered = p.id === hoveredId;

      const icon = L.divIcon({
        className: 'custom-price-pin',
        html: `<div class="price-pill ${isSelected ? 'is-selected' : ''} ${
          isHovered ? 'is-hovered' : ''
        }" style="background:${bg}">${p.kpi.mainPrice}萬</div>`,
        iconSize: [74, 28],
        iconAnchor: [37, 14],
      });

      const marker = L.marker(p.coord, {
        icon,
        zIndexOffset: isSelected ? 1000 : isHovered ? 500 : 0,
      }).addTo(map);

      marker.on('click', () => onSelectProject(p.id));
      marker.on('mouseover', () => setHoveredId(p.id));
      marker.on('mouseout', () => setHoveredId(null));

      markersRef.current[p.id] = marker;
    }
  }, [projects, selectedId, hoveredId, onSelectProject]);

  // Pan map smoothly when selected project changes
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map) return;
    const p = allProjects.find((x) => x.id === selectedId);
    if (p) {
      map.panTo(p.coord, { animate: true, duration: 0.45 });
    }
  }, [selectedId, allProjects]);

  return (
    <div className="flex flex-col h-full bg-white border-r border-slate-200">
      {/* Filter Chips */}
      <div className="px-3.5 py-2.5 border-b border-slate-200 flex items-center gap-2 overflow-x-auto shrink-0 bg-slate-50/70">
        <select
          value={districtFilter}
          onChange={(e) => onDistrictFilterChange(e.target.value)}
          className="h-8 px-2.5 rounded-md text-xs font-medium bg-white border border-slate-200 text-slate-700 focus:outline-none focus:border-blue-600 cursor-pointer"
        >
          <option value="ALL">全部行政區 ({allProjects.length})</option>
          {districts.map(([d, cnt]) => (
            <option key={d} value={d}>
              {d} ({cnt}案)
            </option>
          ))}
        </select>

        <select
          value={priceBandFilter}
          onChange={(e) => onPriceBandFilterChange(e.target.value)}
          className="h-8 px-2.5 rounded-md text-xs font-medium bg-white border border-slate-200 text-slate-700 focus:outline-none focus:border-blue-600 cursor-pointer"
        >
          <option value="ALL">全部單價帶</option>
          <option value="LOW">80萬以下 / 坪</option>
          <option value="MID">80 ~ 95萬 / 坪</option>
          <option value="HIGH">95萬以上 / 坪</option>
        </select>

        <div className="ml-auto flex items-center gap-2 text-[11px] text-slate-500 whitespace-nowrap">
          <span className="inline-flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-emerald-600" />
            &lt;80萬
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-blue-600" />
            80–95萬
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-red-600" />
            &gt;95萬
          </span>
        </div>
      </div>

      {/* Interactive Map */}
      <div
        className={`relative w-full ${
          compactMapOnly ? 'h-full min-h-[260px]' : 'h-[48%] min-h-[240px]'
        } bg-slate-100 shrink-0`}
      >
        <div ref={mapElRef} className="w-full h-full z-10" />
        <div className="absolute bottom-2.5 left-2.5 z-20 px-2.5 py-1 rounded bg-white/95 border border-slate-200 shadow-sm text-[11px] text-slate-600 pointer-events-none flex items-center gap-1">
          <MapPin className="w-3 h-3 text-blue-600" />
          <span>點選價格圖釘切換建案</span>
        </div>
      </div>

      {/* Sortable Project List */}
      {!compactMapOnly && (
        <div className="flex-1 flex flex-col min-h-0 border-t border-slate-200">
          <div className="px-3.5 py-2 bg-slate-50 border-b border-slate-200 flex items-center justify-between text-xs text-slate-500 shrink-0">
            <span className="font-semibold text-slate-700">
              指標建案列表（{sortedProjects.length} 案）
            </span>
            <button
              type="button"
              onClick={() =>
                setSortBy((prev) =>
                  prev === 'priceDesc'
                    ? 'priceAsc'
                    : prev === 'priceAsc'
                      ? 'countDesc'
                      : 'priceDesc'
                )
              }
              className="inline-flex items-center gap-1 text-slate-600 hover:text-slate-900 cursor-pointer font-medium"
            >
              <ArrowUpDown className="w-3 h-3" />
              <span>
                {sortBy === 'priceDesc'
                  ? '均價高→低'
                  : sortBy === 'priceAsc'
                    ? '均價低→高'
                    : '筆數多→少'}
              </span>
            </button>
          </div>

          <div className="flex-1 overflow-y-auto divide-y divide-slate-100">
            {sortedProjects.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-500">
                沒有符合篩選條件的建案
              </div>
            ) : (
              sortedProjects.map((p) => {
                const isSelected = p.id === selectedId;
                const isHovered = p.id === hoveredId;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => onSelectProject(p.id)}
                    onMouseEnter={() => setHoveredId(p.id)}
                    onMouseLeave={() => setHoveredId(null)}
                    className={`w-full text-left px-3.5 py-2.5 flex items-center justify-between gap-2 transition cursor-pointer ${
                      isSelected
                        ? 'bg-blue-50/80 border-l-2 border-l-blue-600'
                        : isHovered
                          ? 'bg-slate-50'
                          : 'bg-white hover:bg-slate-50'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span
                          className={`text-sm font-semibold truncate ${
                            isSelected ? 'text-blue-700' : 'text-slate-900'
                          }`}
                        >
                          {p.name}
                        </span>
                        <span className="text-[11px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 shrink-0">
                          {p.district}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
                        {p.txCount} 筆 · 最新 {p.latestDate}
                      </div>
                    </div>

                    <div className="flex items-center gap-3 shrink-0">
                      <Sparkline points={p.sparkline} />
                      <div className="text-right tabular-nums">
                        <div className="text-sm font-bold text-slate-900">
                          {p.kpi.mainPrice}
                          <span className="text-[11px] font-normal text-slate-500 ml-0.5">
                            萬
                          </span>
                        </div>
                      </div>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
