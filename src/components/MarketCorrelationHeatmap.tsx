import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { ShieldAlert, AlertTriangle, Info, Sliders, RefreshCw, BarChart2 } from 'lucide-react';

interface CorrelationCell {
  league: string;
  market: string;
  coefficient: number;
  exposureUsd: number;
  liabilityOverlap: number; // calculated overlay liability index
}

const LEAGUES = ["EPL", "La Liga", "Serie A", "Bundesliga", "Ligue 1"];
const MARKETS = ["Match Odds 1X2", "Over/Under 2.5", "BTTS", "Asian Handicap", "Draw No Bet"];

// Base static matrix template that we modulate with stress sliding coefficients
const BASE_MATRIX: { [key: string]: { [key: string]: { coefficient: number; exposureUsd: number; liabilityOverlap: number } } } = {
  "EPL": {
    "Match Odds 1X2": { coefficient: 0.88, exposureUsd: 4500, liabilityOverlap: 0.92 },
    "Over/Under 2.5": { coefficient: 0.65, exposureUsd: 1200, liabilityOverlap: 0.58 },
    "BTTS": { coefficient: 0.42, exposureUsd: 800, liabilityOverlap: 0.35 },
    "Asian Handicap": { coefficient: 0.82, exposureUsd: 3100, liabilityOverlap: 0.85 },
    "Draw No Bet": { coefficient: 0.55, exposureUsd: 500, liabilityOverlap: 0.44 },
  },
  "La Liga": {
    "Match Odds 1X2": { coefficient: 0.72, exposureUsd: 2800, liabilityOverlap: 0.68 },
    "Over/Under 2.5": { coefficient: 0.31, exposureUsd: 600, liabilityOverlap: 0.25 },
    "BTTS": { coefficient: 0.50, exposureUsd: 950, liabilityOverlap: 0.42 },
    "Asian Handicap": { coefficient: 0.68, exposureUsd: 1900, liabilityOverlap: 0.61 },
    "Draw No Bet": { coefficient: 0.38, exposureUsd: 400, liabilityOverlap: 0.29 },
  },
  "Serie A": {
    "Match Odds 1X2": { coefficient: 0.45, exposureUsd: 1500, liabilityOverlap: 0.38 },
    "Over/Under 2.5": { coefficient: 0.22, exposureUsd: 750, liabilityOverlap: 0.18 },
    "BTTS": { coefficient: 0.35, exposureUsd: 500, liabilityOverlap: 0.24 },
    "Asian Handicap": { coefficient: 0.48, exposureUsd: 1200, liabilityOverlap: 0.40 },
    "Draw No Bet": { coefficient: 0.78, exposureUsd: 2600, liabilityOverlap: 0.81 },
  },
  "Bundesliga": {
    "Match Odds 1X2": { coefficient: 0.61, exposureUsd: 1800, liabilityOverlap: 0.55 },
    "Over/Under 2.5": { coefficient: 0.79, exposureUsd: 3400, liabilityOverlap: 0.84 },
    "BTTS": { coefficient: 0.85, exposureUsd: 2200, liabilityOverlap: 0.89 },
    "Asian Handicap": { coefficient: 0.52, exposureUsd: 900, liabilityOverlap: 0.45 },
    "Draw No Bet": { coefficient: 0.24, exposureUsd: 300, liabilityOverlap: 0.15 },
  },
  "Ligue 1": {
    "Match Odds 1X2": { coefficient: 0.35, exposureUsd: 900, liabilityOverlap: 0.28 },
    "Over/Under 2.5": { coefficient: 0.48, exposureUsd: 1100, liabilityOverlap: 0.42 },
    "BTTS": { coefficient: 0.52, exposureUsd: 700, liabilityOverlap: 0.48 },
    "Asian Handicap": { coefficient: 0.29, exposureUsd: 650, liabilityOverlap: 0.20 },
    "Draw No Bet": { coefficient: 0.18, exposureUsd: 200, liabilityOverlap: 0.10 },
  }
};

export function MarketCorrelationHeatmap() {
  const [stressFactor, setStressFactor] = useState<number>(1.0); // multiplicative stress modifier
  const [selectedCell, setSelectedCell] = useState<{ league: string; market: string } | null>({
    league: "EPL",
    market: "Match Odds 1X2"
  });

  const getCellColor = (coefficient: number) => {
    if (coefficient <= 0.35) return "bg-slate-900/60 hover:bg-slate-800 text-slate-400 border border-slate-950 hover:border-slate-800";
    if (coefficient <= 0.60) return "bg-indigo-950/20 hover:bg-indigo-950/40 text-indigo-300 border border-indigo-950/40 hover:border-indigo-800/60";
    if (coefficient <= 0.80) return "bg-amber-900/20 hover:bg-amber-900/40 text-amber-205 border border-amber-900/30 hover:border-amber-700/50";
    return "bg-rose-950/40 hover:bg-rose-950/60 text-rose-350 border border-rose-500/20 hover:border-rose-500/40 animate-pulse-slow";
  };

  const getRiskExplanation = (league: string, market: string, coeff: number, exposure: number) => {
    if (coeff > 0.80) {
      return {
        badge: "CRITICAL CO-EXPOSURE",
        badgeColor: "bg-rose-500/20 text-rose-450 border border-rose-500/20",
        desc: `Severe structural risk overlap identified. High correlation (${coeff.toFixed(2)}) combined with $${exposure.toLocaleString()} active exposure creates systemic vulnerability. A single match result could cascade liquidations across matching indices.`,
        advice: "Immediate recommendation: Hedge draw states or transition capital to uncorrelated categories (e.g. Italian SerieA Match Odds/DNB)."
      };
    }
    if (coeff > 0.60) {
      return {
        badge: "ELEVATED RISK COUPLING",
        badgeColor: "bg-amber-500/15 text-amber-400 border border-amber-500/25",
        desc: `Moderate-high coupling (${coeff.toFixed(2)}) is active. Bookmakers are pooling liabilities in this sector. Accumulator liability correlations show structural reliance on favorite goals or game-state outcomes.`,
        advice: "Recommendation: Cap total accumulator size to 3.5% of total bankroll allocations or balance with opposing Asian Handicap vectors."
      };
    }
    if (coeff > 0.35) {
      return {
        badge: "MODERATE COUPLING",
        badgeColor: "bg-indigo-500/15 text-indigo-400 border border-indigo-500/25",
        desc: `Normal systemic coupling (${coeff.toFixed(2)}). Standard league-to-market margins are in place. Volatility drift is self-contained.`,
        advice: "System status: Stable. Standard bet execution parameters apply."
      };
    }
    return {
      badge: "SAFELY UNCORRELATED",
      badgeColor: "bg-emerald-500/15 text-emerald-400 border border-emerald-500/20",
      desc: `Negligible exposure correlation (${coeff.toFixed(2)}) across this sector. Ideal asset bucket for diversification and hedging strategies.`,
      advice: "Recommended action: Optimal shelter sector to route hedging flow. Highly resistant to systematic market crashes."
    };
  };

  const resetStress = () => setStressFactor(1.0);

  const activeCellData = selectedCell ? {
    league: selectedCell.league,
    market: selectedCell.market,
    base: BASE_MATRIX[selectedCell.league][selectedCell.market]
  } : null;

  const currentCoefficient = activeCellData 
    ? Math.min(0.99, activeCellData.base.coefficient * stressFactor) 
    : 0;

  const currentExposure = activeCellData 
    ? activeCellData.base.exposureUsd * (1 + (stressFactor - 1) * 0.5) 
    : 0;

  const riskExplanation = activeCellData 
    ? getRiskExplanation(activeCellData.league, activeCellData.market, currentCoefficient, currentExposure) 
    : null;

  return (
    <div className="bg-slate-800/30 border border-slate-700/50 rounded-xl p-6 flex flex-col gap-5">
      <div className="flex justify-between items-start">
        <div className="flex items-center gap-2">
          <BarChart2 className="w-5 h-5 text-amber-400" />
          <h2 className="text-lg font-medium text-slate-100 tracking-tight">Market Cross-Correlation Matrix</h2>
        </div>
        <button 
          onClick={resetStress}
          title="Reset Stress Modifiers"
          className="p-1 hover:bg-slate-800 text-slate-500 hover:text-slate-350 rounded-md transition-colors"
        >
          <RefreshCw className="w-3.5 h-3.5" />
        </button>
      </div>

      <p className="text-[11px] text-slate-400 leading-relaxed max-w-sm">
        Assesses real-time co-variance overlays and systemic exposure leaks across leagues and markets. High overlapping risks trigger hedging alarms.
      </p>

      {/* Stress adjuster slider */}
      <div className="bg-slate-905 p-3 rounded-lg border border-slate-850/80 space-y-2">
        <div className="flex justify-between text-[10px] font-mono">
          <span className="text-slate-500 flex items-center gap-1">
            <Sliders className="w-3 h-3 text-slate-400" /> Systemic Portfolio Stress Adjuster
          </span>
          <span className={`font-bold uppercase ${stressFactor > 1.2 ? "text-rose-400 animate-pulse font-extrabold" : "text-amber-400"}`}>
            {stressFactor === 1.0 ? "Baseline (1.0x)" : `${stressFactor.toFixed(2)}x Stress`}
          </span>
        </div>
        <input 
          type="range"
          min="0.5"
          max="2.0"
          step="0.05"
          value={stressFactor}
          onChange={(e) => setStressFactor(parseFloat(e.target.value))}
          className="w-full accent-amber-500 h-1 bg-slate-800 rounded-lg cursor-pointer"
        />
      </div>

      <div className="space-y-4">
        {/* Heatmap Matrix Grid */}
        <div className="overflow-x-auto select-none pb-2 custom-scrollbar">
          <div className="min-w-[340px] text-[10px] font-mono">
            {/* Headers Row */}
            <div className="grid grid-cols-6 gap-1 mb-1.5 font-bold text-slate-550 border-b border-slate-850 pb-1.5 text-center">
              <div className="text-left font-sans text-slate-500 pl-1 font-semibold uppercase text-[9px] self-end">LEAGUE / MKT</div>
              {MARKETS.map((m) => (
                <div key={m} title={m} className="truncate text-[8px] tracking-tight hover:text-slate-400 transition-colors uppercase cursor-help">
                  {m === "Match Odds 1X2" ? "Match 1X2" : m === "Over/Under 2.5" ? "O/U 2.5" : m === "Asian Handicap" ? "Asian HC" : m}
                </div>
              ))}
            </div>

            {/* Matrix Data Rows */}
            <div className="space-y-1">
              {LEAGUES.map((league) => (
                <div key={league} className="grid grid-cols-6 gap-1 items-center">
                  {/* Row Header Label */}
                  <div className="text-left font-bold text-slate-400 font-sans pr-1 border-r border-slate-850 h-full flex items-center pl-1 text-[9px]">
                    {league}
                  </div>

                  {MARKETS.map((market) => {
                    const cell = BASE_MATRIX[league][market];
                    const activeCoeff = Math.min(0.99, cell.coefficient * stressFactor);
                    const isSelected = selectedCell?.league === league && selectedCell?.market === market;

                    return (
                      <div
                        key={market}
                        onClick={() => setSelectedCell({ league, market })}
                        className={`py-3 text-center rounded-md font-mono text-[10px] font-bold cursor-pointer transition-all duration-200 select-none ${getCellColor(activeCoeff)} ${
                          isSelected ? "ring-2 ring-amber-500 scale-[1.03] shadow-[0_0_12px_rgba(245,158,11,0.25)] border-amber-500/50" : ""
                        }`}
                      >
                        {activeCoeff.toFixed(2)}
                      </div>
                    );
                  })}
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Legend */}
        <div className="flex justify-between items-center bg-slate-905 p-2 rounded-lg border border-slate-850 text-[8px] font-mono text-slate-500 tracking-wider">
          <span className="uppercase">Correlation Spectrum:</span>
          <div className="flex gap-2">
            <span className="flex items-center gap-1"><span className="w-2 h-2 rounded bg-slate-900 border border-slate-800" /> Low (≤0.35)</span>
            <span className="flex items-center gap-1"><span className="w-2 h-2 rounded bg-indigo-950 border border-indigo-500/20" /> Mid (≤0.60)</span>
            <span className="flex items-center gap-1"><span className="w-2 h-2 rounded bg-amber-950 border border-amber-500/20" /> Elevated</span>
            <span className="flex items-center gap-1 animate-pulse"><span className="w-2 h-2 rounded bg-rose-950 border border-rose-500/20" /> Breach (≥0.81)</span>
          </div>
        </div>

        {/* Selected Cell Action Panel / Drilldown */}
        <AnimatePresence mode="wait">
          {selectedCell && activeCellData && riskExplanation && (
            <motion.div
              key={`${selectedCell.league}-${selectedCell.market}-${stressFactor}`}
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.15 }}
              className="bg-slate-900/60 rounded-xl p-4 border border-slate-800 space-y-3"
            >
              <div className="flex justify-between items-start flex-wrap gap-2">
                <div>
                  <h3 className="text-xs font-bold text-slate-200">
                    {selectedCell.league} // {selectedCell.market} Risk Sector
                  </h3>
                  <div className="flex items-center gap-3 mt-1.5">
                    <div className="text-[10px] text-slate-400 font-mono">
                      Exposure Index: <strong className="text-slate-200">${currentExposure.toLocaleString(undefined, { maximumFractionDigits: 0 })}</strong>
                    </div>
                    <div className="w-1.5 h-1.5 rounded-full bg-slate-800" />
                    <div className="text-[10px] text-slate-400 font-mono">
                      Liability Coeff: <strong className="text-slate-205">{(activeCellData.base.liabilityOverlap * stressFactor).toFixed(2)}</strong>
                    </div>
                  </div>
                </div>
                <span className={`px-2 py-0.5 rounded text-[8px] font-bold font-mono uppercase tracking-widest ${riskExplanation.badgeColor} self-start`}>
                  {riskExplanation.badge}
                </span>
              </div>

              <div className="bg-slate-950/40 p-2.5 rounded border border-slate-850 flex items-start gap-2.5">
                <Info className="w-3.5 h-3.5 text-slate-500 shrink-0 mt-0.5" />
                <div className="text-[10px] text-slate-400 leading-relaxed font-mono">
                  {riskExplanation.desc}
                </div>
              </div>

              <div className="bg-amber-500/5 p-2.5 rounded border border-amber-500/10 flex items-start gap-2.5">
                <ShieldAlert className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
                <div className="text-[10px] text-amber-300 font-bold leading-relaxed font-mono">
                  {riskExplanation.advice}
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
