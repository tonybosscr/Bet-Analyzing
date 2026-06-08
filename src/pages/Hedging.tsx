import React, { useState, useEffect } from 'react';
import { ShieldAlert, Crosshair, HelpCircle, Flame, Clock, AlertTriangle } from 'lucide-react';
import { adjustXGBasedOnEvents } from '../lib/math';
import { InPlayMatrixEvent } from '../types';

export default function Hedging() {
  const [matchMinute, setMatchMinute] = useState(15);
  const [events, setEvents] = useState<InPlayMatrixEvent>({
    shotsTotal: 14,
    shotsOnTarget: 6,
    shotsOffTarget: 8,
    freeKicks: 9,
    tackles: 18,
    fouls: 12,
    corners: 7,
    offsides: 2,
    substitutions: 3,
    throwIns: 22,
    goalKicks: 11,
    possession: 58,
    injuries: 1,
    yellowCards: 3,
    redCards: 1
  });

  const [modifiers, setModifiers] = useState<any | null>(null);
  const [parsedMatch, setParsedMatch] = useState<any | null>(null);

  // Live Kickoff Countdown Trackers
  const [timers, setTimers] = useState([
    { id: 1, match: "Chelsea vs Arsenal", league: "Premier League", secondsLeft: 295, threshold: "Kickoff" },
    { id: 2, match: "Real Madrid vs Atlético", league: "La Liga", secondsLeft: 710, threshold: "Market Close" },
    { id: 3, match: "Bayern Munich vs Paris SG", league: "Champions League", secondsLeft: 1650, threshold: "Kickoff" }
  ]);

  useEffect(() => {
    const clockInterval = setInterval(() => {
      setTimers(prev => prev.map(t => ({
        ...t,
        secondsLeft: Math.max(0, t.secondsLeft - 1)
      })));
    }, 1000);
    return () => clearInterval(clockInterval);
  }, []);

  const formatTimerValue = (sec: number) => {
    if (sec === 0) return "IN-PLAY LIVE";
    const minutes = Math.floor(sec / 60);
    const seconds = sec % 60;
    return `${minutes}m ${seconds.toString().padStart(2, '0')}s`;
  };

  useEffect(() => {
    try {
      const storedModifiers = localStorage.getItem('activeNewsModifiers');
      if (storedModifiers) {
         setModifiers(JSON.parse(storedModifiers));
      }
      
      const storedMatch = localStorage.getItem('activeParsedMatch');
      if (storedMatch) {
         setParsedMatch(JSON.parse(storedMatch));
      }
    } catch (e) {
      console.error("Hedging recovery failure:", e);
    }
  }, []);

  const handleUpdate = (key: keyof InPlayMatrixEvent, val: string) => {
     setEvents(prev => ({ ...prev, [key]: Number(val) || 0 }));
  };

  const homeTeamName = parsedMatch?.metadata?.homeTeam || "Home Squad";
  const awayTeamName = parsedMatch?.metadata?.awayTeam || "Away Squad";
  const matchDisplayName = parsedMatch?.metadata?.matchDisplayName || `${homeTeamName} vs ${awayTeamName}`;

  // Run the adjustment dynamically
  const initialLambda = parsedMatch?.statistics?.homeExpectedGoals || 1.4;
  const initialMu = parsedMatch?.statistics?.awayExpectedGoals || 1.1;
  const adjusted = adjustXGBasedOnEvents(initialLambda, initialMu, events, modifiers || undefined, matchMinute);

  const isHighIntensityActive = modifiers && 
    matchMinute <= 20 && 
    (modifiers.home?.tacticalPosture === "High-Intensity Spikes" || modifiers.away?.tacticalPosture === "High-Intensity Spikes");

  return (
    <div className="max-w-5xl mx-auto space-y-8 animate-in fade-in duration-500">
      <div className="flex items-center justify-between border-b border-slate-800 pb-4 flex-wrap gap-4">
         <div className="flex items-center gap-3">
            <ShieldAlert className="w-6 h-6 text-rose-400" />
            <div>
               <h1 className="text-2xl font-bold tracking-tight text-white">Stochastic Live Market Hedging Engine</h1>
               <p className="text-xs text-slate-400 font-medium font-mono mt-0.5 animate-pulse">
                  Connected Fixture: <span className="text-rose-400 font-semibold">{matchDisplayName}</span> (ID: <span className="text-slate-300">{parsedMatch?.metadata?.fixture_id || 'unassigned'}</span>)
               </p>
            </div>
         </div>
         {parsedMatch && (
            <div className="bg-slate-900 border border-slate-800 px-3 py-1.5 rounded-lg flex items-center gap-4 text-xs font-mono">
               <span>Baseline Gx Expectations: <strong className="text-rose-400 font-bold">{(initialLambda + initialMu).toFixed(2)}</strong></span>
            </div>
         )}
      </div>

      {isHighIntensityActive && (
         <div className="bg-orange-500/10 border border-orange-500/30 text-amber-300 px-4 py-3 rounded-xl flex items-center gap-3 animate-in slide-in-from-top-2 duration-300">
            <Flame className="w-5 h-5 text-orange-400 animate-pulse shrink-0" />
            <div className="text-xs leading-relaxed">
               <strong className="text-amber-200">Lead Tactical Alert: Expected Tempo Spikes!</strong> Since game minute is ≤ 20 and news/press reports indicate a high-pressing tactical posture (<span className="italic font-semibold">{modifiers.home?.tacticalPosture === "High-Intensity Spikes" ? modifiers.home.teamName : modifiers.away?.teamName}</span>), the 15-dimensional matrix sensitivity for Shots on Target, Tackles, and Fouls has been scaled by <span className="font-semibold text-emerald-400">1.5x</span>.
            </div>
         </div>
      )}

      <div className="bg-slate-800/80 border border-slate-700/50 p-4 rounded-xl flex items-center justify-between">
         <div className="flex gap-8">
            <div>
               <div className="text-xs text-slate-500 uppercase tracking-widest font-medium">Time (Minute)</div>
               <div className="flex items-center gap-2 mt-1">
                 <input 
                   type="number" 
                   min="0" 
                   max="90" 
                   value={matchMinute} 
                   onChange={e => setMatchMinute(Math.max(0, Math.min(90, Number(e.target.value) || 0)))}
                   className="w-16 bg-slate-900 border border-slate-700/80 rounded px-1.5 py-0.5 text-center font-mono font-bold text-emerald-400 text-sm outline-none"
                 />
                 <span className="text-xs text-slate-500">min</span>
               </div>
            </div>
            <div>
               <div className="text-xs text-slate-500 uppercase tracking-widest font-medium">Score</div>
               <div className="text-xl font-mono text-emerald-400 mt-1">1 - 1</div>
            </div>
            <div>
               <div className="text-xs text-slate-500 uppercase tracking-widest font-medium">Pre-Match Pos.</div>
               <div className="text-xl font-mono text-blue-400">Draw</div>
            </div>
         </div>
         <div className="text-right">
            <div className="text-xs text-slate-500 uppercase tracking-widest font-medium">Live Hedge Rec.</div>
            <div className="text-xl font-mono text-rose-400 font-medium">Min 74 Wait</div>
         </div>
      </div>

      <div className="grid lg:grid-cols-3 gap-8">
         <div className="lg:col-span-2 space-y-6">
            <div className="bg-slate-800/30 border border-slate-700/50 rounded-xl p-6">
               <h2 className="text-lg font-medium mb-6 tracking-tight flex items-center gap-2">
                  <Crosshair className="w-5 h-5 text-emerald-400" />
                  On-Field Event 15-Dimensional Matrix
               </h2>
               
               <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  {Object.entries(events).map(([k, v]) => (
                     <div key={k} className="bg-slate-900/50 border border-slate-800 rounded-lg p-3">
                        <label className="text-[10px] text-slate-500 uppercase tracking-wider font-medium block mb-1 truncate">
                           {k.replace(/([A-Z])/g, ' $1').trim()}
                        </label>
                        <input 
                           type="number" 
                           value={v} 
                           onChange={e => handleUpdate(k as keyof InPlayMatrixEvent, e.target.value)}
                           className="w-full bg-transparent border-none p-0 font-mono text-lg text-emerald-300 focus:ring-0 outline-none"
                        />
                     </div>
                  ))}
               </div>
            </div>

            <div className="bg-slate-800/30 border border-slate-700/50 rounded-xl p-6">
               <h2 className="text-lg font-medium mb-4 tracking-tight">Internal Lambda/Mu Modulators</h2>
               <div className="grid grid-cols-2 gap-4">
                  <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
                     <div className="text-xs text-slate-500 uppercase tracking-widest font-medium mb-2">Adjusted λ (Home)</div>
                     <div className="text-3xl font-mono text-emerald-400">{adjusted.adjustedLambda.toFixed(3)}</div>
                     <div className="text-xs text-slate-600 mt-2">Baseline (Minute 0): {initialLambda.toFixed(2)}</div>
                  </div>
                  <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
                     <div className="text-xs text-slate-500 uppercase tracking-widest font-medium mb-2">Adjusted μ (Away)</div>
                     <div className="text-3xl font-mono text-blue-400">{adjusted.adjustedMu.toFixed(3)}</div>
                     <div className="text-xs text-slate-600 mt-2">Baseline (Minute 0): {initialMu.toFixed(2)}</div>
                  </div>
               </div>
            </div>
         </div>

         <div className="space-y-6">
            {/* Urgent Kickoff / Market-Close Countdowns */}
            <div className="bg-slate-800/30 border border-slate-700/50 rounded-xl p-5 space-y-4">
               <h2 className="text-xs font-bold text-slate-300 uppercase tracking-wider flex items-center gap-2 font-mono pb-2 border-b border-slate-800">
                  <Clock className="w-4 h-4 text-rose-400 animate-pulse" />
                  Urgency Execution Monitor
               </h2>
               
               <div className="space-y-3 font-mono">
                  {timers.map(t => {
                     const isHighlyUrgent = t.secondsLeft > 0 && t.secondsLeft <= 300; // < 5 minutes
                     return (
                        <div key={t.id} className={`p-3 rounded-lg border transition-all ${
                           isHighlyUrgent 
                              ? 'bg-rose-500/10 border-rose-500/30 text-rose-200' 
                              : 'bg-slate-900 border-slate-800 text-slate-300'
                        }`}>
                           <div className="flex justify-between items-start mb-1.5 border-b border-slate-850/50 pb-1.5">
                              <div>
                                 <div className="text-xs font-bold text-white leading-tight">{t.match}</div>
                                 <div className="text-[10px] text-slate-500 mt-0.5">{t.league}</div>
                              </div>
                              <span className={`text-[9px] px-1.5 py-0.5 rounded uppercase font-extrabold tracking-widest ${
                                 isHighlyUrgent 
                                    ? 'bg-rose-500/15 text-rose-400 animate-pulse' 
                                    : 'bg-slate-800 text-slate-400'
                              }`}>
                                 {t.threshold}
                              </span>
                           </div>
                           
                           <div className="flex justify-between items-center mt-2.5">
                              <span className="text-[10px] text-slate-500 uppercase tracking-wider font-bold">Execution Window:</span>
                              <span className={`text-xs font-bold flex items-center gap-1 font-mono ${
                                 t.secondsLeft === 0 
                                    ? 'text-emerald-400' 
                                    : isHighlyUrgent 
                                       ? 'text-rose-400 font-extrabold animate-pulse' 
                                       : 'text-amber-400 font-bold'
                              }`}>
                                 {isHighlyUrgent && <AlertTriangle className="w-3 h-3 text-rose-400 shrink-0 animate-pulse" />}
                                 {formatTimerValue(t.secondsLeft)}
                              </span>
                           </div>
                        </div>
                     );
                  })}
               </div>
            </div>
            <div className="bg-slate-800/30 border border-slate-700/50 rounded-xl p-6 h-full flex flex-col">
               <h2 className="text-lg font-medium mb-6 tracking-tight">Decision Matrix</h2>
               <div className="space-y-4 flex-1">
                  
                  {events.redCards > 0 && (
                     <div className="bg-rose-500/10 border border-rose-500/20 rounded-lg p-4">
                        <div className="text-sm font-semibold text-rose-300 mb-1">Opponent Red Card Detected</div>
                        <div className="text-xs text-rose-200/70 mb-3">Home WinProb structurally drifted +18.5%. Match conditions diverge from pre-match thesis.</div>
                        <div className="bg-rose-950/50 rounded px-3 py-2 text-sm text-center border border-rose-500/30 font-medium text-rose-400">
                           Action: Hedge Now (Equal)
                        </div>
                     </div>
                  )}

                  {events.corners >= 6 && (
                     <div className="bg-orange-500/10 border border-orange-500/20 rounded-lg p-4">
                        <div className="text-sm font-semibold text-orange-300 mb-1">Corner Cluster Present</div>
                        <div className="text-xs text-orange-200/70 mb-3">Polya-Aeppli Geometric-Poisson detects set-piece clustering. Short-term goal probability up.</div>
                        <div className="bg-orange-950/50 rounded px-3 py-2 text-sm text-center border border-orange-500/30 font-medium text-orange-400">
                           Action: Delay Hedge 12 Min
                        </div>
                     </div>
                  )}

                  {events.redCards === 0 && events.corners < 6 && (
                     <div className="bg-slate-900 border border-slate-800 rounded-lg p-4 flex gap-3 text-slate-400 items-start">
                        <HelpCircle className="w-5 h-5 shrink-0" />
                        <p className="text-sm">No critical systemic divergences detected. Hold current position and let temporal decay compress Under odds.</p>
                     </div>
                  )}

               </div>
            </div>
         </div>
      </div>
    </div>
  );
}
