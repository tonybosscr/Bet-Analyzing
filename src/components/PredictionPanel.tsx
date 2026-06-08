import React, { useState } from 'react';
import { 
  Layers, 
  Percent, 
  HelpCircle, 
  Award, 
  Zap, 
  Flame, 
  Activity, 
  TrendingUp, 
  Compass,
  Grid
} from 'lucide-react';

interface PredictionPanelProps {
  simulationData: any;
  homeTeamName: string;
  awayTeamName: string;
}

export function PredictionPanel({ simulationData, homeTeamName, awayTeamName }: PredictionPanelProps) {
  const [panelSection, setPanelSection] = useState<'grid' | 'heatmap'>('grid');

  if (!simulationData || !simulationData.marketMultiAnalysis) {
    return (
      <div className="bg-slate-900/40 border border-slate-800 rounded-xl p-8 text-center text-slate-500 italic">
        Awaiting simulation data calibration...
      </div>
    );
  }

  const { matchOdds, doubleChance, btts, goalLines, asianHandicap } = simulationData.marketMultiAnalysis;
  const correctScoreMatrix = simulationData.correctScoreMatrix;

  return (
    <div id="prediction-panel" className="bg-slate-900/40 border border-slate-800 rounded-xl overflow-hidden flex flex-col shadow-xl">
      {/* Panel Header */}
      <div className="bg-slate-950/60 border-b border-slate-800 px-5 py-4 flex justify-between items-center flex-wrap gap-4 select-none">
        <div className="flex items-center gap-2">
          <Activity className="w-5 h-5 text-emerald-400" />
          <div>
            <h2 className="text-sm font-bold text-slate-200 tracking-tight font-mono uppercase">
              Tactical Predictor Engine Panel
            </h2>
            <p className="text-[10px] text-slate-500 font-sans mt-0.5">
              Live probability matrix computed via Bayesian Poisson equations
            </p>
          </div>
        </div>

        {/* View Mode Selectors */}
        <div className="flex bg-slate-900 border border-slate-800 rounded-lg p-0.5 text-xs font-mono">
          <button
            onClick={() => setPanelSection('grid')}
            className={`px-3 py-1 rounded transition-all flex items-center gap-1.5 cursor-pointer ${
              panelSection === 'grid' 
                ? 'bg-emerald-500 text-slate-950 font-bold' 
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Grid className="w-3.5 h-3.5" />
            Market Grid
          </button>
          <button
            onClick={() => setPanelSection('heatmap')}
            className={`px-3 py-1 rounded transition-all flex items-center gap-1.5 cursor-pointer ${
              panelSection === 'heatmap' 
                ? 'bg-emerald-500 text-slate-950 font-bold' 
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Compass className="w-3.5 h-3.5" />
            Score Heatmap
          </button>
        </div>
      </div>

      {/* Panel Body */}
      <div className="p-5">
        {panelSection === 'grid' ? (
          <div className="grid md:grid-cols-2 gap-6">
            {/* Market column 1 */}
            <div className="space-y-6">
              {/* Part A: 1X2 Traditional Odds */}
              {matchOdds && (
                <div className="space-y-3 bg-slate-950/40 border border-slate-850 p-4 rounded-xl">
                  <div className="flex justify-between items-center border-b border-slate-850 pb-2">
                    <span className="text-[10px] font-bold text-slate-400 font-mono uppercase tracking-wider flex items-center gap-1.5">
                      <TrendingUp className="w-3.5 h-3.5 text-emerald-400" /> Match Winners (1X2)
                    </span>
                    <span className="text-[9px] text-emerald-400 font-mono font-semibold">Active Calibrated</span>
                  </div>

                  <div className="grid grid-cols-3 gap-2 text-center font-mono">
                    <div className="bg-slate-900/60 p-2.5 rounded-lg border border-slate-800">
                      <span className="text-slate-500 text-[10px] block truncate">{homeTeamName} (1)</span>
                      <span className="text-emerald-400 font-bold text-sm block mt-1">{(matchOdds.homeWin * 100).toFixed(1)}%</span>
                      <span className="text-[8px] text-slate-500 block mt-0.5">@{matchOdds.homeWin > 0 ? (1 / matchOdds.homeWin).toFixed(2) : '—'}</span>
                    </div>
                    <div className="bg-slate-900/60 p-2.5 rounded-lg border border-slate-800">
                      <span className="text-slate-500 text-[10px] block font-semibold">Draw (X)</span>
                      <span className="text-slate-200 font-bold text-sm block mt-1">{(matchOdds.draw * 100).toFixed(1)}%</span>
                      <span className="text-[8px] text-slate-500 block mt-0.5">@{matchOdds.draw > 0 ? (1 / matchOdds.draw).toFixed(2) : '—'}</span>
                    </div>
                    <div className="bg-slate-900/60 p-2.5 rounded-lg border border-slate-800">
                      <span className="text-slate-500 text-[10px] block truncate">{awayTeamName} (2)</span>
                      <span className="text-rose-450 font-bold text-sm block mt-1" style={{ color: '#fb7185' }}>{(matchOdds.awayWin * 100).toFixed(1)}%</span>
                      <span className="text-[8px] text-slate-500 block mt-0.5">@{matchOdds.awayWin > 0 ? (1 / matchOdds.awayWin).toFixed(2) : '—'}</span>
                    </div>
                  </div>
                </div>
              )}

              {/* Part B: Double Chance Options */}
              {doubleChance && (
                <div className="space-y-3 bg-slate-950/40 border border-slate-850 p-4 rounded-xl">
                  <span className="text-[10px] font-bold text-slate-400 font-mono uppercase tracking-wider block border-b border-slate-850 pb-2">
                    Double Chance Options
                  </span>

                  <div className="space-y-2 font-mono text-xs">
                    <div className="flex justify-between items-center bg-slate-900/40 p-2 rounded border border-slate-800">
                      <span className="text-slate-400 text-[10px]">{homeTeamName} or Draw (1X)</span>
                      <div className="flex items-center gap-3">
                        <div className="w-16 bg-slate-800 h-1.5 rounded-full overflow-hidden shrink-0 hidden sm:block">
                          <div className="bg-emerald-500 h-full rounded-full" style={{ width: `${doubleChance.homeOrDraw * 100}%` }}></div>
                        </div>
                        <span className="text-emerald-400 font-bold">{(doubleChance.homeOrDraw * 100).toFixed(1)}%</span>
                      </div>
                    </div>
                    <div className="flex justify-between items-center bg-slate-900/40 p-2 rounded border border-slate-800">
                      <span className="text-slate-400 text-[10px]">{homeTeamName} or {awayTeamName} (12)</span>
                      <div className="flex items-center gap-3">
                        <div className="w-16 bg-slate-800 h-1.5 rounded-full overflow-hidden shrink-0 hidden sm:block">
                          <div className="bg-blue-500 h-full rounded-full" style={{ width: `${doubleChance.homeOrAway * 100}%` }}></div>
                        </div>
                        <span className="text-blue-400 font-bold">{(doubleChance.homeOrAway * 100).toFixed(1)}%</span>
                      </div>
                    </div>
                    <div className="flex justify-between items-center bg-slate-900/40 p-2 rounded border border-slate-800">
                      <span className="text-slate-400 text-[10px]">{awayTeamName} or Draw (X2)</span>
                      <div className="flex items-center gap-3">
                        <div className="w-16 bg-slate-800 h-1.5 rounded-full overflow-hidden shrink-0 hidden sm:block">
                          <div className="bg-indigo-500 h-full rounded-full" style={{ width: `${doubleChance.awayOrDraw * 100}%` }}></div>
                        </div>
                        <span className="text-indigo-400 font-bold">{(doubleChance.awayOrDraw * 100).toFixed(1)}%</span>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Part C: BTTS */}
              {btts && (
                <div className="space-y-2 bg-slate-950/40 border border-slate-850 p-4 rounded-xl">
                  <span className="text-[10px] font-bold text-slate-400 font-mono uppercase tracking-wider block border-b border-slate-850 pb-2">
                    Both Teams to Score (BTTS)
                  </span>

                  <div className="grid grid-cols-2 gap-3 text-center font-mono text-xs pt-1">
                    <div className="bg-slate-900/40 p-2 rounded border border-slate-800 flex justify-between px-3">
                      <span className="text-slate-500">Yes (Goal Joint)</span>
                      <span className="text-emerald-400 font-bold">{(btts.yes * 100).toFixed(1)}%</span>
                    </div>
                    <div className="bg-slate-900/40 p-2 rounded border border-slate-800 flex justify-between px-3">
                      <span className="text-slate-500">No (Defensive Dry)</span>
                      <span className="text-rose-400 font-bold">{(btts.no * 100).toFixed(1)}%</span>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Market column 2 */}
            <div className="space-y-6">
              {/* Part D: Over / Under Spread Grid */}
              {goalLines && (
                <div className="space-y-3 bg-slate-950/40 border border-slate-850 p-4 rounded-xl">
                  <span className="text-[10px] font-bold text-slate-400 font-mono uppercase tracking-wider block border-b border-slate-850 pb-2 flex justify-between items-center">
                    <span>Over/Under Goal Spread Matrix</span>
                    <span className="text-[8px] text-slate-600 lowercase font-medium">Binned Poisson</span>
                  </span>

                  <div className="space-y-1.5 text-xs font-mono max-h-[160px] overflow-y-auto scrollbar-thin scrollbar-thumb-slate-800">
                    <div className="grid grid-cols-3 text-[9px] text-slate-500 pb-1 border-b border-slate-850 font-bold">
                      <span>LINE</span>
                      <span className="text-right">OVER %</span>
                      <span className="text-right">UNDER %</span>
                    </div>
                    {goalLines.map((gl: any, idx: number) => (
                      <div key={idx} className="grid grid-cols-3 py-1 border-b border-slate-850/60 items-center">
                        <span className="text-slate-300 font-medium">O/U {gl.line}</span>
                        <span className="text-right text-emerald-400 font-bold">{(gl.over * 100).toFixed(1)}%</span>
                        <span className="text-right text-slate-400">{(gl.under * 100).toFixed(1)}%</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Part E: Asian Handicap Spread */}
              {asianHandicap && (
                <div className="space-y-3 bg-slate-950/40 border border-slate-850 p-4 rounded-xl">
                  <span className="text-[10px] font-bold text-slate-400 font-mono uppercase tracking-wider block border-b border-slate-850 pb-2 flex justify-between items-center">
                    <span>Asian Handicap Derivatives</span>
                    <span className="text-[8px] text-slate-600 lowercase font-medium">Split Draw Risks</span>
                  </span>

                  <div className="space-y-1.5 text-xs font-mono max-h-[165px] overflow-y-auto scrollbar-thin scrollbar-thumb-slate-800">
                    <div className="grid grid-cols-4 text-[9px] text-slate-500 pb-1 border-b border-slate-850 font-bold">
                      <span>LINE</span>
                      <span className="text-right text-emerald-400">HOME %</span>
                      <span className="text-right text-slate-400">PUSH %</span>
                      <span className="text-right text-rose-400">AWAY %</span>
                    </div>
                    {asianHandicap.map((ah: any, idx: number) => (
                      <div key={idx} className="grid grid-cols-4 py-1 border-b border-slate-850/60 items-center">
                        <span className="text-slate-300 font-bold">{ah.line > 0 ? `+${ah.line.toFixed(2)}` : ah.line === 0 ? '0.00' : ah.line.toFixed(2)}</span>
                        <span className="text-right text-emerald-450 font-semibold text-emerald-400">{(ah.homeWinFull * 100).toFixed(1)}%</span>
                        <span className="text-right text-slate-550 text-slate-500">{(ah.push * 100).toFixed(1)}%</span>
                        <span className="text-right text-rose-400 font-semibold">
                          {((ah.awayWinFull + (ah.awayWinHalf || 0)) * 100).toFixed(1)}%
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        ) : (
          /* Score Heatmap Panel View Mode */
          <div className="space-y-4">
            <div className="bg-slate-950/40 border border-slate-850 p-4 rounded-xl space-y-3 font-mono">
              <div className="text-center border-b border-slate-850 pb-2">
                <span className="text-[10px] text-slate-400 uppercase tracking-widest font-bold">
                  Bivariate Poisson Correct Score Analytical Grid
                </span>
                <p className="text-[9px] text-slate-500 mt-1">
                  Highlights the joint probabilities of highest probability scorelines. Green accents indicate elite model convergence peaks.
                </p>
              </div>

              {correctScoreMatrix && correctScoreMatrix.length > 0 ? (
                <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8 gap-2 pt-2">
                  {correctScoreMatrix.slice(0, 18).map((cs: any, idx: number) => {
                    const probPercent = cs.probability * 100;
                    let bgClass = "bg-slate-900 border-slate-850 text-slate-450";
                    if (probPercent > 12) {
                      bgClass = "bg-emerald-500/10 border-emerald-500/40 text-emerald-400 font-bold shadow-[0_0_8px_rgba(16,185,129,0.08)]";
                    } else if (probPercent > 7) {
                      bgClass = "bg-emerald-950/30 border-emerald-500/20 text-emerald-300";
                    } else if (probPercent > 3) {
                      bgClass = "bg-slate-900/60 border-slate-800 text-slate-300";
                    }

                    return (
                      <div key={idx} className={`p-2.5 rounded-lg border text-center transition-all ${bgClass}`}>
                        <span className="block text-[8px] text-slate-550 text-slate-500 font-sans uppercase">Scoreline</span>
                        <span className="block text-sm font-bold mt-0.5">{cs.score}</span>
                        <span className="block text-[10px] mt-1 text-slate-400">{probPercent.toFixed(1)}%</span>
                        <span className="block text-[8px] text-slate-600 mt-0.5 font-sans">@{cs.probability > 0 ? (0.91 / cs.probability).toFixed(1) : '—'}</span>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="py-8 text-center text-slate-500 text-xs italic">
                  Joint correct-score distributions unavailable.
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
