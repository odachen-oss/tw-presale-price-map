import {
  ArrowLeftRight,
  Bookmark,
  Calculator,
  ExternalLink,
  Map as MapIcon,
  MapPin,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CompareTab } from './components/CompareTab';
import { FloorEstimatorTab } from './components/FloorEstimatorTab';
import { MapPanel } from './components/MapPanel';
import { OutliersTab } from './components/OutliersTab';
import { OverviewTab } from './components/OverviewTab';
import { SpecsTab } from './components/SpecsTab';
import { TopBar } from './components/TopBar';
import { TransactionsTab } from './components/TransactionsTab';
import type {
  CompareSpec,
  Landmark,
  ProjectDetail,
  ProjectsMeta,
  TabId,
} from './types/realEstate';
import { computeQuarterStats } from './utils/valuation';

const TABS: { id: TabId; label: string }[] = [
  { id: 'overview', label: '實登總覽' },
  { id: 'transactions', label: '逐筆實登明細' },
  { id: 'calculator', label: '樓層估價' },
  { id: 'outliers', label: '偏離異常戶' },
  { id: 'compare', label: '建案對比' },
  { id: 'specs', label: '規劃規格' },
];

export function App() {
  const [meta, setMeta] = useState<ProjectsMeta | null>(null);
  const [compareSpecs, setCompareSpecs] = useState<Record<string, CompareSpec>>(
    {}
  );
  const [landmarks, setLandmarks] = useState<Landmark[]>([]);
  const [selectedId, setSelectedId] = useState<string>(() => {
    const hash = window.location.hash.replace(/^#\/?/, '').trim();
    return hash || 'baoya';
  });
  const [activeTab, setActiveTab] = useState<TabId>('overview');
  const [currentDetail, setCurrentDetail] = useState<ProjectDetail | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const detailCache = useRef<Record<string, ProjectDetail>>({});

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [districtFilter, setDistrictFilter] = useState('ALL');
  const [priceBandFilter, setPriceBandFilter] = useState('ALL');
  const [showWatchlistOnly, setShowWatchlistOnly] = useState(false);

  // Mobile view switcher ('map' vs 'detail')
  const [mobileShowMap, setMobileShowMap] = useState(false);

  // Watchlist persisted in localStorage
  const [watchlist, setWatchlist] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem('stitch_tw_re_watchlist');
      return raw ? JSON.parse(raw) : ['baoya'];
    } catch {
      return ['baoya'];
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem('stitch_tw_re_watchlist', JSON.stringify(watchlist));
    } catch {
      // ignore storage errors
    }
  }, [watchlist]);

  // Initial lightweight fetch: index, compareSpecs, landmarks
  useEffect(() => {
    let cancelled = false;
    const base = import.meta.env.BASE_URL;
    Promise.all([
      fetch(`${base}data/projects.json`).then((r) => r.json()),
      fetch(`${base}data/compareSpecs.json`).then((r) => r.json()),
      fetch(`${base}data/landmarks.json`).then((r) => r.json()),
    ])
      .then(([m, c, l]) => {
        if (cancelled) return;
        setMeta(m as ProjectsMeta);
        setCompareSpecs(c as Record<string, CompareSpec>);
        setLandmarks(l as Landmark[]);
      })
      .catch((err) => {
        if (!cancelled) setErrorMsg(`資料載入失敗：${String(err)}`);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  // Load individual project JSON on-demand
  useEffect(() => {
    if (!selectedId) return;
    window.location.hash = `#/${selectedId}`;

    const cached = detailCache.current[selectedId];
    if (cached) {
      setCurrentDetail(cached);
      return;
    }

    let cancelled = false;
    setLoadingDetail(true);
    const base = import.meta.env.BASE_URL;
    fetch(`${base}data/projects/${selectedId}.json`)
      .then((r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.json();
      })
      .then((data: ProjectDetail) => {
        if (cancelled) return;
        detailCache.current[selectedId] = data;
        setCurrentDetail(data);
        setLoadingDetail(false);
      })
      .catch((err) => {
        if (!cancelled) {
          setErrorMsg(`無法載入建案資料 (${selectedId})：${String(err)}`);
          setLoadingDetail(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [selectedId]);

  const handleSelectProject = useCallback((id: string) => {
    setSelectedId(id);
    setMobileShowMap(false);
  }, []);

  const toggleWatchlist = useCallback((id: string) => {
    setWatchlist((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  }, []);

  const filteredProjects = useMemo(() => {
    if (!meta) return [];
    const kw = searchQuery.trim().toLowerCase();
    return meta.projects.filter((p) => {
      if (showWatchlistOnly && !watchlist.includes(p.id)) return false;
      if (districtFilter !== 'ALL' && p.district !== districtFilter) return false;
      const priceNum = parseFloat(p.kpi.mainPrice) || 0;
      if (priceBandFilter === 'LOW' && priceNum >= 80) return false;
      if (priceBandFilter === 'MID' && (priceNum < 80 || priceNum > 95))
        return false;
      if (priceBandFilter === 'HIGH' && priceNum <= 95) return false;
      if (kw) {
        const hay = `${p.name} ${p.subName} ${p.district} ${p.address} ${p.tagText}`.toLowerCase();
        if (!hay.includes(kw)) return false;
      }
      return true;
    });
  }, [
    meta,
    searchQuery,
    districtFilter,
    priceBandFilter,
    showWatchlistOnly,
    watchlist,
  ]);

  const currentSummary = useMemo(
    () => meta?.projects.find((p) => p.id === selectedId) || null,
    [meta, selectedId]
  );

  const qStats = useMemo(
    () => (currentDetail ? computeQuarterStats(currentDetail) : []),
    [currentDetail]
  );

  return (
    <div className="min-h-screen lg:h-screen flex flex-col bg-slate-50 text-slate-900 lg:overflow-hidden">
      <TopBar
        meta={meta}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        watchlistCount={watchlist.length}
        showWatchlistOnly={showWatchlistOnly}
        onToggleWatchlistOnly={() => setShowWatchlistOnly((v) => !v)}
        isCurrentWatchlisted={watchlist.includes(selectedId)}
        onToggleCurrentWatchlist={() => toggleWatchlist(selectedId)}
      />

      {errorMsg && (
        <div className="bg-rose-50 border-b border-rose-200 px-4 py-2 text-xs text-rose-700">
          {errorMsg}
        </div>
      )}

      {/* Main Split View */}
      <main className="flex-1 flex flex-col lg:flex-row min-h-0 pb-14 lg:pb-0">
        {/* Left Panel (40% on desktop) */}
        <section
          className={`w-full lg:w-[40%] xl:w-[38%] lg:h-full min-h-0 ${
            mobileShowMap ? 'block h-[calc(100vh-115px)]' : 'hidden lg:block'
          }`}
        >
          <MapPanel
            projects={filteredProjects}
            allProjects={meta?.projects || []}
            landmarks={landmarks}
            selectedId={selectedId}
            onSelectProject={handleSelectProject}
            districtFilter={districtFilter}
            onDistrictFilterChange={setDistrictFilter}
            priceBandFilter={priceBandFilter}
            onPriceBandFilterChange={setPriceBandFilter}
          />
        </section>

        {/* Right Panel (60% on desktop) */}
        <section
          className={`flex-1 flex flex-col min-w-0 lg:h-full bg-slate-50 ${
            mobileShowMap ? 'hidden lg:flex' : 'flex'
          }`}
        >
          {/* Project Header + Tabs */}
          {currentDetail && (
            <div className="bg-white border-b border-slate-200 px-4 lg:px-6 pt-4 shrink-0">
              <div className="flex items-center gap-1.5 text-xs text-slate-500 mb-1.5">
                <span>{currentDetail.city}</span>
                <span>›</span>
                <span>{currentDetail.district}</span>
                <span>›</span>
                <span className="font-semibold text-slate-800">
                  {currentDetail.name}
                </span>
              </div>

              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
                      {currentDetail.name}
                    </h1>
                    {currentDetail.tagText && (
                      <span className="text-[11px] px-2 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-200 font-semibold">
                        {currentDetail.tagText}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-500 mt-1 flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <span>{currentDetail.address.replace(/^📍\s*/, '')}</span>
                  </p>
                </div>

                <div className="flex items-center gap-2 text-xs">
                  <span className="px-2.5 py-1 rounded bg-slate-50 border border-slate-200 text-slate-600 tabular-nums">
                    揭露期程：{currentDetail.dateSpan || currentSummary?.dateSpan || '—'}
                  </span>
                  {currentDetail.url591 && (
                    <a
                      href={currentDetail.url591}
                      target="_blank"
                      rel="noreferrer"
                      className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1 rounded bg-white border border-slate-200 text-blue-600 hover:bg-slate-50 font-medium"
                    >
                      <span>591專頁</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                </div>
              </div>

              {/* Segmented Tab Bar */}
              <nav className="flex items-center gap-1 mt-4 overflow-x-auto -mb-px">
                {TABS.map((t) => {
                  const active = activeTab === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setActiveTab(t.id)}
                      className={`px-3.5 py-2.5 text-xs sm:text-[13px] font-semibold border-b-2 whitespace-nowrap transition cursor-pointer ${
                        active
                          ? 'border-blue-600 text-blue-600'
                          : 'border-transparent text-slate-500 hover:text-slate-800'
                      }`}
                    >
                      {t.label}
                    </button>
                  );
                })}
              </nav>
            </div>
          )}

          {/* Tab Content */}
          <div className="flex-1 overflow-y-auto p-4 lg:p-6">
            {loadingDetail && !currentDetail ? (
              <div className="p-10 text-center text-sm text-slate-500">
                載入建案實登資料中...
              </div>
            ) : currentDetail ? (
              <>
                {activeTab === 'overview' && (
                  <OverviewTab
                    project={currentDetail}
                    qStats={qStats}
                    onNavigateTab={setActiveTab}
                  />
                )}
                {activeTab === 'transactions' && (
                  <TransactionsTab project={currentDetail} qStats={qStats} />
                )}
                {activeTab === 'calculator' && (
                  <FloorEstimatorTab project={currentDetail} />
                )}
                {activeTab === 'outliers' && (
                  <OutliersTab project={currentDetail} />
                )}
                {activeTab === 'compare' && (
                  <CompareTab
                    currentProject={currentDetail}
                    allProjects={meta?.projects || []}
                    compareSpecs={compareSpecs}
                    onSelectProject={handleSelectProject}
                  />
                )}
                {activeTab === 'specs' && <SpecsTab project={currentDetail} />}
              </>
            ) : null}

            <footer className="mt-6 pt-4 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400">
              <span>資料來源：內政部實價登錄、5168實價登錄比價王、591新建案、樂居</span>
              <span>免責聲明：本平台數據僅供市場分析參考，實際成交條件以買賣契約為準。</span>
            </footer>
          </div>
        </section>
      </main>

      {/* Mobile Bottom Navigation */}
      <nav className="lg:hidden fixed bottom-0 inset-x-0 z-50 bg-white border-t border-slate-200 grid grid-cols-4 h-14">
        <button
          type="button"
          onClick={() => setMobileShowMap(true)}
          className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium ${
            mobileShowMap ? 'text-blue-600' : 'text-slate-500'
          }`}
        >
          <MapIcon className="w-4 h-4" />
          <span>地圖</span>
        </button>
        <button
          type="button"
          onClick={() => {
            setMobileShowMap(false);
            setActiveTab('compare');
          }}
          className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium ${
            !mobileShowMap && activeTab === 'compare'
              ? 'text-blue-600'
              : 'text-slate-500'
          }`}
        >
          <ArrowLeftRight className="w-4 h-4" />
          <span>建案對比</span>
        </button>
        <button
          type="button"
          onClick={() => {
            setMobileShowMap(false);
            setActiveTab('calculator');
          }}
          className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium ${
            !mobileShowMap && activeTab === 'calculator'
              ? 'text-blue-600'
              : 'text-slate-500'
          }`}
        >
          <Calculator className="w-4 h-4" />
          <span>樓層估價</span>
        </button>
        <button
          type="button"
          onClick={() => {
            setShowWatchlistOnly((v) => !v);
            setMobileShowMap(true);
          }}
          className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium ${
            showWatchlistOnly ? 'text-blue-600' : 'text-slate-500'
          }`}
        >
          <Bookmark className="w-4 h-4" />
          <span>追蹤清單</span>
        </button>
      </nav>
    </div>
  );
}

export default App;
