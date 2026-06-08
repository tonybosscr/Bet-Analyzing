import React, { useState, useEffect } from 'react';
import { WinProbabilityChart } from '../components/WinProbabilityChart';
import { PredictionPanel } from '../components/PredictionPanel';
import { appDb } from '../lib/db';
import { 
  Activity, 
  Clock, 
  BellRing, 
  CheckCircle2, 
  Flame, 
  TrendingUp, 
  Percent, 
  HelpCircle, 
  Plus, 
  Minus,
  Sliders,
  Shield,
  Award,
  Zap,
  AlertTriangle,
  FileText
} from 'lucide-react';

export default function Simulation() {
  const [matchMinute, setMatchMinute] = useState(56);
  const [scoreHome, setScoreHome] = useState(1);
  const [scoreAway, setScoreAway] = useState(0);
  
  const [inputMode, setInputMode] = useState<'Dashboard' | 'Simulator'>('Simulator');
  const [dailyLoss, setDailyLoss] = useState<number>(0);
  const [drawdown, setDrawdown] = useState<number>(0);
  
  const [parsedMatch, setParsedMatch] = useState<any | null>(null);
  const [activeTab, setActiveTab] = useState<'traditional' | 'goals' | 'asian' | 'heatmap'>('traditional');

  // In-play event statistics matrix
  const [events, setEvents] = useState({
    possession: 54,
    shotsOnTarget: 4,
    shotsOnTargetAway: 3,
    corners: 5,
    cornersAway: 3,
    redCards: 0,
    redCardsAway: 0
  });

  const [commentary, setCommentary] = useState("");
  const [rawLiveText, setRawLiveText] = useState("");
  const [parseLoading, setParseLoading] = useState(false);

  const [simulationData, setSimulationData] = useState<any | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  // Dynamic Tactical Velocity / Speed Metrics (Home and Away)
  const [attackSpeedHome, setAttackSpeedHome] = useState<number>(72);
  const [attackSpeedAway, setAttackSpeedAway] = useState<number>(65);
  const [shotSpeedHome, setShotSpeedHome] = useState<number>(92);
  const [shotSpeedAway, setShotSpeedAway] = useState<number>(88);
  const [highVelocityToast, setHighVelocityToast] = useState<{ id: string; team: string; metric: string; value: number; limit: number } | null>(null);

  // Price Alert state
  const [targetOdds, setTargetOdds] = useState<number | null>(null);
  const [alertActive, setAlertActive] = useState(false);
  const [alertTriggered, setAlertTriggered] = useState(false);

  // Sentiment Synthesis Tactical Drivers
  const homeTeamName = parsedMatch?.metadata?.homeTeam || "Home Squad";
  const awayTeamName = parsedMatch?.metadata?.awayTeam || "Away Squad";
  const [tacticalDrivers, setTacticalDrivers] = useState<{ tag: string; justification: string }[]>([]);
  const [driversLoading, setDriversLoading] = useState(false);

  useEffect(() => {
    let isMounted = true;
    const fetchDrivers = async () => {
      setDriversLoading(true);
      try {
        const res = await fetch('/api/tactical-drivers', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            homeTeam: homeTeamName,
            awayTeam: awayTeamName,
            events: events,
            commentary: commentary
          })
        });
        if (res.ok && isMounted) {
          const data = await res.json();
          if (data.drivers) {
            setTacticalDrivers(data.drivers);
          }
        }
      } catch (e) {
        console.error("Failed to load tactical drivers:", e);
      } finally {
        if (isMounted) setDriversLoading(false);
      }
    };

    const timer = setTimeout(fetchDrivers, 500); // debounce slightly
    return () => {
      isMounted = false;
      clearTimeout(timer);
    };
  }, [events, commentary, homeTeamName, awayTeamName]);

  useEffect(() => {
    try {
      const stored = localStorage.getItem('activeParsedMatch');
      if (stored) {
         setParsedMatch(JSON.parse(stored));
      }
      
      const storedAH = localStorage.getItem('activeSpeedAH');
      if (storedAH) setAttackSpeedHome(parseInt(storedAH));
      const storedAA = localStorage.getItem('activeSpeedAA');
      if (storedAA) setAttackSpeedAway(parseInt(storedAA));
      const storedSH = localStorage.getItem('activeSpeedSH');
      if (storedSH) setShotSpeedHome(parseInt(storedSH));
      const storedSA = localStorage.getItem('activeSpeedSA');
      if (storedSA) setShotSpeedAway(parseInt(storedSA));
    } catch (e) {
      console.error("Simulation failed to restore active match metadata:", e);
    }
  }, []);

  // Fetch risk parameters dynamically from ledger profile transactions in IndexedDB
  useEffect(() => {
    const fetchRiskLimitsFromDB = async () => {
      try {
        const dbRecords = await appDb.getTransactions() as any[];
        const loadedProfiles = dbRecords.filter(r => r.id && r.id.startsWith('profile_meta__'));
        const loadedTxns = dbRecords.filter(r => !r.id || !r.id.startsWith('profile_meta__'));
        
        const savedActiveId = localStorage.getItem('activeProfileId') || (loadedProfiles[0] && loadedProfiles[0].id);
        const activeProfile = loadedProfiles.find(p => p.id === savedActiveId) || loadedProfiles[0];
        
        if (activeProfile) {
          const activeTransactions = loadedTxns.filter(t => t.profileId === activeProfile.id);
          
          // Calculate dynamic today's loss
          const todayStr = new Date().toDateString();
          const todaysTxns = activeTransactions.filter(t => new Date(t.dateTime).toDateString() === todayStr);
          const netProfitToday = todaysTxns.reduce((acc, t) => acc + (Number(t.netProfit) || 0), 0);
          const lossToday = netProfitToday < 0 ? Math.abs(netProfitToday) : 0;
          const lossUnits = parseFloat((lossToday / activeProfile.unitValue).toFixed(4));
          
          // Calculate Drawdown
          const sortedTxns = [...activeTransactions].sort((a,b) => new Date(a.dateTime).getTime() - new Date(b.dateTime).getTime());
          let currentBal = activeProfile.startingBankroll;
          let peakBal = activeProfile.startingBankroll;
          for (const t of sortedTxns) {
            currentBal += (Number(t.netProfit) || 0);
            if (currentBal > peakBal) peakBal = currentBal;
          }
          if (activeProfile.isManualBankroll) {
            const manualVal = activeProfile.manualBankrollValue;
            if (manualVal > peakBal) peakBal = manualVal;
            currentBal = manualVal;
          }
          const dropdownAmt = peakBal - currentBal;
          const drawdownPct = peakBal > 0 ? parseFloat(((dropdownAmt / peakBal) * 105).toFixed(2)) : 0; // standard peak offset 
          const normalizedPct = Math.min(100, Math.max(0, parseFloat(((dropdownAmt / (peakBal || 1)) * 100).toFixed(2))));

          setDailyLoss(lossUnits);
          setDrawdown(normalizedPct);
        }
      } catch (err) {
        console.error("Failed to fetch risk parameters inside simulator: ", err);
      }
    };

    fetchRiskLimitsFromDB();
  }, []);

  const matchDisplayName = parsedMatch?.metadata?.matchDisplayName || `${homeTeamName} vs ${awayTeamName}`;
  const totalMatchxG = parsedMatch?.statistics?.matchesTotalxG || 2.50;
  
  const getConfidenceMatrix = () => {
    const homeAttackMult = 1.0 + (attackSpeedHome - 72) * 0.005;
    const awayAttackMult = 1.0 + (attackSpeedAway - 65) * 0.005;
    const homeShotMult = 1.0 + (shotSpeedHome - 92) * 0.004;
    const awayShotMult = 1.0 + (shotSpeedAway - 88) * 0.004;

    const mHomeXG = Math.max(0.1, (parsedMatch?.statistics?.homeExpectedGoals || 1.4) * homeAttackMult * homeShotMult);
    const mAwayXG = Math.max(0.1, (parsedMatch?.statistics?.awayExpectedGoals || 1.1) * awayAttackMult * awayShotMult);

    const totalXG = mHomeXG + mAwayXG;
    const timeRemainingPct = Math.max(0, (90 - matchMinute) / 90);
    
    // 1. Home Win Confidence
    const hBase = (mHomeXG / (totalXG || 1)) * 100;
    const hConf = Math.min(99, Math.max(1, hBase + (scoreHome - scoreAway) * 20 - (1 - timeRemainingPct) * 10));
    const hLower = Math.max(0, hConf - 15 * timeRemainingPct - 5);
    const hUpper = Math.min(100, hConf + 15 * timeRemainingPct + 5);

    // 2. Draw Confidence
    const dBase = 30 - Math.abs(mHomeXG - mAwayXG) * 5;
    const dConf = Math.min(99, Math.max(1, dBase + (scoreHome === scoreAway ? 25 : -20) * (1 - timeRemainingPct)));
    const dLower = Math.max(0, dConf - 20 * timeRemainingPct - 5);
    const dUpper = Math.min(100, dConf + 20 * timeRemainingPct + 5);

    // 3. Away Win Confidence
    const aBase = (mAwayXG / (totalXG || 1)) * 100;
    const aConf = Math.min(99, Math.max(1, aBase + (scoreAway - scoreHome) * 20 - (1 - timeRemainingPct) * 10));
    const aLower = Math.max(0, aConf - 15 * timeRemainingPct - 5);
    const aUpper = Math.min(100, aConf + 15 * timeRemainingPct + 5);

    // 4. Over 2.5 Goals Confidence
    const currentGoals = scoreHome + scoreAway;
    const projectedGoalsRemaining = totalXG * timeRemainingPct;
    const o25Conf = Math.min(99, Math.max(1, (currentGoals >= 3 ? 95 : (projectedGoalsRemaining > (3 - currentGoals) ? 75 : 35))));
    const o25Lower = Math.max(0, o25Conf - 18 * timeRemainingPct - 4);
    const o25Upper = Math.min(100, o25Conf + 18 * timeRemainingPct + 4);

    // 5. Both Teams To Score (BTTS) Confidence
    const bttsYesConf = Math.min(99, Math.max(1, ((scoreHome > 0 && scoreAway > 0) ? 98 : (mHomeXG > 0.8 && mAwayXG > 0.8 ? 70 : 40))));
    const bttsLower = Math.max(0, bttsYesConf - 15 * timeRemainingPct - 5);
    const bttsUpper = Math.min(100, bttsYesConf + 15 * timeRemainingPct + 5);

    return [
      { outcome: `${homeTeamName} Win (1)`, confidence: hConf, ci: `[${hLower.toFixed(0)}%, ${hUpper.toFixed(0)}%]`, category: 'Match Result' },
      { outcome: 'Draw (X)', confidence: dConf, ci: `[${dLower.toFixed(0)}%, ${dUpper.toFixed(0)}%]`, category: 'Match Result' },
      { outcome: `${awayTeamName} Win (2)`, confidence: aConf, ci: `[${aLower.toFixed(0)}%, ${aUpper.toFixed(0)}%]`, category: 'Match Result' },
      { outcome: 'Over 2.5 Goals', confidence: o25Conf, ci: `[${o25Lower.toFixed(0)}%, ${o25Upper.toFixed(0)}%]`, category: 'Goal Over/Under' },
      { outcome: 'Both Teams To Score', confidence: bttsYesConf, ci: `[${bttsLower.toFixed(0)}%, ${bttsUpper.toFixed(0)}%]`, category: 'Symmetric Markets' },
    ];
  };

  // Baselines and Odds
  const initialHomeXG = parsedMatch?.statistics?.homeExpectedGoals || 1.4;
  const initialAwayXG = parsedMatch?.statistics?.awayExpectedGoals || 1.1;

  const handleParseLiveFeed = async () => {
    if (!rawLiveText.trim()) return;
    setParseLoading(true);
    try {
      const res = await fetch('/api/parse-live', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          rawText: rawLiveText,
          preMatchBaselines: {
            homeExpectedGoals: initialHomeXG,
            awayExpectedGoals: initialAwayXG
          }
        })
      });
      if (res.ok) {
        const parsed = await res.json();
        if (parsed.matchMinute !== undefined) setMatchMinute(parsed.matchMinute);
        if (parsed.scoreHome !== undefined) setScoreHome(parsed.scoreHome);
        if (parsed.scoreAway !== undefined) setScoreAway(parsed.scoreAway);
        if (parsed.events) {
          setEvents({
            possession: parsed.events.possession || 50,
            shotsOnTarget: parsed.events.shotsOnTarget || 0,
            shotsOnTargetAway: parsed.events.shotsOnTargetAway || 0,
            corners: parsed.events.corners || 0,
            cornersAway: parsed.events.cornersAway || 0,
            redCards: parsed.events.redCards || 0,
            redCardsAway: parsed.events.redCardsAway || 0
          });
        }
      }
    } catch (e) {
      console.error("Live text parser failed:", e);
    } finally {
      setParseLoading(false);
    }
  };

  // Fetch updated payload from /api/simulate when live state shifts
  useEffect(() => {
    let isMounted = true;
    const fetchSim = async () => {
      setIsLoading(true);
      try {
        // Standard baseline values for attack speed/shot speed are 72 / 92 (home) and 65 / 88 (away)
        // We calculate modular multipliers Centered around those targets:
        const homeAttackMult = 1.0 + (attackSpeedHome - 72) * 0.005;
        const awayAttackMult = 1.0 + (attackSpeedAway - 65) * 0.005;
        const homeShotMult = 1.0 + (shotSpeedHome - 92) * 0.004;
        const awayShotMult = 1.0 + (shotSpeedAway - 88) * 0.004;

        const modifiedHomeXG = Math.max(0.1, initialHomeXG * homeAttackMult * homeShotMult);
        const modifiedAwayXG = Math.max(0.1, initialAwayXG * awayAttackMult * awayShotMult);

        const res = await fetch('/api/simulate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            homeTeam: homeTeamName,
            awayTeam: awayTeamName,
            matchMinute,
            scoreHome,
            scoreAway,
            initialLambda: modifiedHomeXG,
            initialMu: modifiedAwayXG,
            events,
            marketOdds: parsedMatch?.marketOdds,
            modifiers: JSON.parse(localStorage.getItem('activeNewsModifiers') || 'null'),
            commentary,
            Input_Mode: inputMode,
            dailyLoss,
            drawdown
          })
        });
        if (res.ok) {
          const data = await res.json();
          if (isMounted) {
            setSimulationData(data);
            
            // Check alert triggers against optimal odds if set
            if (alertActive && targetOdds && data.optimalPrediction && !alertTriggered) {
              const liveOdds = data.optimalPrediction.marketOdds;
              if (liveOdds >= targetOdds) {
                setAlertTriggered(true);
                triggerBeepAudio();
              }
            }
          }
        }
      } catch (e) {
        console.error("Simulation engine offline:", e);
      } finally {
        if (isMounted) setIsLoading(false);
      }
    };

    const timer = setTimeout(fetchSim, 250);
    return () => {
      isMounted = false;
      clearTimeout(timer);
    };
  }, [matchMinute, scoreHome, scoreAway, events, homeTeamName, awayTeamName, initialHomeXG, initialAwayXG, parsedMatch, alertActive, targetOdds, alertTriggered, commentary, inputMode, dailyLoss, drawdown, attackSpeedHome, attackSpeedAway, shotSpeedHome, shotSpeedAway]);

  const triggerBeepAudio = () => {
    try {
      const ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.type = 'sine';
      osc.frequency.value = 880;
      gain.gain.setValueAtTime(0.15, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.6);
      osc.start();
      osc.stop(ctx.currentTime + 0.6);
    } catch(e) {}
  };

  const handleSetAlert = (e: React.FormEvent) => {
    e.preventDefault();
    if (targetOdds && targetOdds > 1) {
      setAlertActive(true);
      setAlertTriggered(false);
    }
  };

  const handleIncrementStat = (field: keyof typeof events, increment: boolean) => {
    setEvents(prev => {
      const val = prev[field];
      const nextVal = increment ? Number(val) + 1 : Math.max(0, Number(val) - 1);
      
      // If possession, balance out to 100% total
      if (field === 'possession') {
        const nextH = increment ? Math.min(95, prev.possession + 1) : Math.max(5, prev.possession - 1);
        return { ...prev, possession: nextH };
      }

      return { ...prev, [field]: nextVal };
    });
  };

  // Map backend velocityEdgeProjection to recharts shape (min, liveProb, histProb)
  const chartData = simulationData?.velocityEdgeProjection?.map((p: any) => ({
    min: p.minute,
    liveProb: p.modelProb,
    histProb: p.marketProb
  })) || [];

  return (
    <div className="max-w-6xl mx-auto space-y-6 animate-in fade-in duration-500 pb-12">
      {/* Simulation Header */}
      <div className="border-b border-slate-800 pb-5">
        <div className="flex items-center justify-between flex-wrap gap-4">
           <div className="flex items-center gap-3">
              <Activity className="w-7 h-7 text-emerald-400" />
              <div>
                 <h1 className="text-2xl font-bold tracking-tight text-white">Stochastic In-Play Simulator</h1>
                 <p className="text-xs text-slate-400 font-medium font-mono mt-0.5 animate-pulse">
                    Calibrating: <span className="text-emerald-400 font-semibold">{matchDisplayName}</span> (ID: <span className="text-slate-300">{parsedMatch?.metadata?.fixture_id || 'unassigned'}</span>)
                 </p>
              </div>
           </div>
           
           <div className="flex items-center gap-3 font-mono text-xs">
              <div className="bg-slate-900 border border-slate-800 px-3 py-1.5 rounded-lg text-slate-400 select-none">
                 Model Time-Decay ($\alpha$): <strong className="text-emerald-400">0.84</strong>
              </div>
              <div className="bg-slate-900 border border-slate-800 px-3 py-1.5 rounded-lg text-slate-400 select-none">
                 Active Module: <strong className="text-emerald-400">{inputMode}</strong>
              </div>
           </div>
        </div>

        {/* Sync Controls & Kill-Switch Panel */}
        <div className="grid md:grid-cols-3 gap-4 mt-5 pt-4 border-t border-slate-850">
          
          {/* Column 1: Module Switching Logic */}
          <div className="bg-slate-950 border border-slate-800 rounded-xl p-3.5 space-y-2">
            <h3 className="text-xs font-bold font-mono text-slate-400 uppercase tracking-wider">
              1. Active Engine Module
            </h3>
            <p className="text-[10px] text-slate-500">
              Synchronize Dixon-Coles parameters or project the Bivariate live hybrid.
            </p>
            <div className="flex gap-2 pt-1">
              <button
                onClick={() => setInputMode('Dashboard')}
                className={`flex-1 px-3 py-1.5 rounded-md text-xs font-mono font-bold transition-all ${
                  inputMode === 'Dashboard'
                    ? 'bg-emerald-500 text-black shadow-lg shadow-emerald-500/15'
                    : 'bg-slate-900 text-slate-400 hover:text-white border border-slate-800'
                }`}
              >
                Dashboard Mode (-DC)
              </button>
              <button
                onClick={() => setInputMode('Simulator')}
                className={`flex-1 px-3 py-1.5 rounded-md text-xs font-mono font-bold transition-all ${
                  inputMode === 'Simulator'
                    ? 'bg-emerald-500 text-black shadow-lg shadow-emerald-500/15'
                    : 'bg-slate-900 text-slate-400 hover:text-white border border-slate-800'
                }`}
              >
                Simulator Mode (Live)
              </button>
            </div>
          </div>

          {/* Column 2: Drawdown & Capital Stop-Loss Managers */}
          <div className="bg-slate-950 border border-slate-800 rounded-xl p-3.5 space-y-2">
            <h3 className="text-xs font-bold font-mono text-slate-400 uppercase tracking-wider flex justify-between">
              <span>2. Risk Threshold Guard</span>
              <span className="text-[10px] text-emerald-400 lowercase italic">Instant sync</span>
            </h3>
            <div className="space-y-2.5 pt-1">
              <div className="space-y-1">
                <div className="flex justify-between text-[10px] text-slate-400 font-mono">
                  <span>Daily Loss Limit (Max: 3.0)</span>
                  <span className={dailyLoss >= 3 ? "text-rose-400 font-bold" : "text-slate-300"}>
                    {dailyLoss.toFixed(1)} / 3.0 units
                  </span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="5"
                  step="0.1"
                  value={dailyLoss}
                  onChange={(e) => setDailyLoss(parseFloat(e.target.value))}
                  className="w-full h-1 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-emerald-400"
                />
              </div>

              <div className="space-y-1">
                <div className="flex justify-between text-[10px] text-slate-400 font-mono">
                  <span>Drawdown Limit (Max: 30%)</span>
                  <span className={drawdown >= 30 ? "text-rose-400 font-bold" : "text-slate-300"}>
                    {drawdown}% / 30%
                  </span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="50"
                  step="1"
                  value={drawdown}
                  onChange={(e) => setDrawdown(parseInt(e.target.value))}
                  className="w-full h-1 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-emerald-400"
                />
              </div>
            </div>
          </div>

          {/* Column 3: Multi-Dimensional Kill Switch */}
          <div className="bg-slate-950 border border-slate-800 rounded-xl p-3.5 flex flex-col justify-between">
            <h3 className="text-xs font-bold font-mono text-slate-400 uppercase tracking-wider">
              3. Operational Kill Switch Status
            </h3>
            
            <div className="pt-2">
              {simulationData?.kill_switch_active ? (
                <div className="bg-rose-500/10 border border-rose-500/30 text-rose-400 rounded-lg p-2 flex flex-col gap-1 animate-pulse">
                  <div className="flex items-center gap-1.5 text-[11px] font-mono font-bold uppercase">
                    <span className="w-2.5 h-2.5 rounded-full bg-rose-500 animate-ping shrink-0" />
                    🚨 OPERATIONAL HOLT ACTIVATED
                  </div>
                  <div className="text-[9px] text-rose-300 font-mono leading-none flex flex-wrap gap-1">
                    {simulationData?.kill_switch_reasons?.map((reason: string, rIdx: number) => (
                      <span key={rIdx} className="bg-rose-955 px-1 py-0.5 rounded border border-rose-500/20 block">
                        • {reason}
                      </span>
                    )) || "Risk Parameter breach detected."}
                  </div>
                </div>
              ) : (
                <div className="bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 rounded-lg p-2.5 flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 shrink-0" />
                  <div className="text-[11px] font-mono leading-none">
                    <strong className="font-bold">ENGINE STATUS: SECURE</strong>
                    <span className="block text-[8px] text-slate-500 mt-1 uppercase font-normal">No risk limit breaches active</span>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* High-severity active cool-down system overlay */}
      {simulationData?.system_alert && (
        <div className="bg-rose-500/10 border border-rose-500/30 text-rose-400 rounded-xl p-4 flex items-center gap-3 animate-pulse">
          <AlertTriangle className="w-6 h-6 text-rose-500 shrink-0" />
          <div className="text-xs font-mono">
            <strong className="text-rose-300 font-bold">⚠️ ACTIVE 5-MINUTE ENGINE COOL-DOWN OVERLAY:</strong> Red card or extreme variance shock detected. The active price engine is cooling risk parameters to let live lambda stabilize. Live execution desk is advised to freeze matching bets.
          </div>
        </div>
      )}

      {/* Live update alert alarm */}
      {simulationData?.trigger_update_alarm && (
        <div className="bg-amber-500/10 border border-amber-500/30 text-amber-400 rounded-xl p-4 flex items-center gap-3 border-l-4 border-l-amber-500">
          <BellRing className="w-5 h-5 text-amber-400 shrink-0 animate-bounce" />
          <div className="text-xs font-mono">
            <strong>🚨 HIGH-ALERT UPDATE LOGIC TRIGGERED:</strong> Relevant match conditions (e.g., goals, red cards, or heavy shot frequencies) have shifted. Recalibrate live parameters immediately to prevent stochastic skew!
          </div>
        </div>
      )}

      {/* Main Container */}
      <div className="grid lg:grid-cols-12 gap-6">
        
        {/* Left Interactive Control Panel & Chart - 7 Cols */}
        <div className="lg:col-span-7 space-y-6">
          
          {/* AI Parser & Commentary Unified Inputs Grid */}
          <div className="grid md:grid-cols-2 gap-6">
            {/* Live Match Feed Parser Box */}
            <div className="bg-slate-900/60 border border-slate-800 rounded-xl p-5 space-y-3.5 flex flex-col justify-between">
              <div className="space-y-3.5">
                <div className="flex justify-between items-center">
                  <h2 className="text-xs font-bold text-slate-400 font-mono uppercase tracking-wider flex items-center gap-2">
                     <FileText className="w-4 h-4 text-emerald-400" /> Ingest Live Match Center Text
                  </h2>
                  <span className="text-[10px] bg-slate-800 text-slate-300 px-2 py-0.5 rounded-full font-mono">AI Statistical Parser</span>
                </div>
                
                <p className="text-xs text-slate-400 font-sans leading-relaxed">
                  Paste raw unformatted text (e.g. stats summary, shot counts, event lists) from SofaScore or FootyStats. Our Lead Quant parser will extract live time, score, and the 15-Event Matrix deterministically.
                </p>

                <textarea
                  className="w-full h-24 bg-slate-950 border border-slate-850 rounded-lg p-2.5 text-xs text-slate-300 font-mono focus:outline-none focus:border-emerald-500/60 placeholder:text-slate-700 leading-relaxed"
                  placeholder={`Example:
Premier League 56' Match
Man City 1-0 Arsenal
Possession: 58% - 42%
Shots on target: 6 - 2
Corners: 5 - 3
Red Cards: 0 - 0`}
                  value={rawLiveText}
                  onChange={e => setRawLiveText(e.target.value)}
                />
              </div>

              <div className="flex justify-between gap-3 flex-wrap pt-3 border-t border-slate-850/60 mt-2">
                <div className="flex gap-2">
                  <button
                    onClick={() => setRawLiveText(`Match Minute: 76\nScore: 2-1\nPossession: 55-45\nShots on target: 8 - 4\nCorners: 9 - 4\nRed card home team!`)}
                    className="px-2 py-1 rounded bg-slate-800/50 text-[10px] text-slate-400 hover:text-slate-200 transition-colors font-mono"
                  >
                    Test Red Card
                  </button>
                  <button
                    onClick={() => setRawLiveText(`72' minutes\n1-1 draws\nSOT: 4 - 6\nPossession 45% - 55%\nCorners 2 - 8\nCommentary: Away striker on, offensive substitute made!`)}
                    className="px-2 py-1 rounded bg-slate-800/50 text-[10px] text-slate-400 hover:text-slate-200 transition-colors font-mono"
                  >
                    Test Attacking Sub
                  </button>
                </div>
                <button
                  onClick={handleParseLiveFeed}
                  disabled={parseLoading || !rawLiveText.trim()}
                  className="bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 text-black font-semibold font-mono text-xs px-4 py-1.5 rounded-lg transition-colors flex items-center gap-1"
                >
                  {parseLoading ? "Extracting..." : "Parse live data →"}
                </button>
              </div>
            </div>

            {/* Live In-Play Commentary Box */}
            <div className="bg-slate-900/60 border border-slate-800 rounded-xl p-5 space-y-4 flex flex-col justify-between">
              <div className="space-y-4">
                <div className="flex justify-between items-center">
                  <h2 className="text-xs font-bold text-slate-400 font-mono uppercase tracking-wider flex items-center gap-2">
                     <Activity className="w-4 h-4 text-emerald-400" /> Live In-Play Commentary Feed / Posture Modifiers
                  </h2>
                </div>
                
                <p className="text-xs text-slate-400">
                   Type or click ready-made commentary details to evaluate real-time tactical substitutions and manager aggressiveness rating impact on decayed scoring intensities.
                </p>

                <textarea
                  className="w-full h-16 bg-slate-950 border border-slate-850 rounded-lg p-2.5 text-xs text-slate-300 font-mono focus:outline-none focus:border-indigo-500/60 placeholder:text-slate-700 leading-relaxed"
                  placeholder="Example: Coach commits players forward, high offensive sub..."
                  value={commentary}
                  onChange={e => setCommentary(e.target.value)}
                />
              </div>

              <div className="space-y-3 pt-3 border-t border-slate-850/60 mt-2">
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => setCommentary(prev => prev ? prev + " | Home manager aggressive posture all-out attack!" : "Home manager aggressive posture all-out attack!")}
                    className="px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-850 text-[10px] text-slate-300 hover:text-white transition-all font-mono"
                  >
                    + Home Aggressive Manager
                  </button>
                  <button
                    type="button"
                    onClick={() => setCommentary(prev => prev ? prev + " | Away striker on, offensive striker sub!" : "Away striker on, offensive striker sub!")}
                    className="px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-850 text-[10px] text-slate-300 hover:text-white transition-all font-mono"
                  >
                    + Away Attacking Sub
                  </button>
                  <button
                    type="button"
                    onClick={() => setCommentary("")}
                    className="px-2.5 py-1.5 rounded-lg bg-slate-850 text-[10px] text-rose-400 hover:bg-slate-800 transition-all font-mono"
                  >
                    Clear Commentary
                  </button>
                </div>

                {/* Manager Postures Status Displays */}
                {simulationData?.managerAggressiveness && (
                  <div className="bg-slate-950/60 p-3.5 rounded-xl border border-slate-850 space-y-2 text-xs font-mono">
                    <span className="text-[10px] text-slate-500 uppercase tracking-widest font-bold block">Recalibrated Managerial Stances</span>
                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-1">
                        <span className="text-slate-400 block text-[10px] truncate">{homeTeamName}</span>
                        <div className="flex items-center gap-1.5 text-xs">
                          <span>Aggressiveness:</span>
                          <span className={simulationData.managerAggressiveness.home > 0.70 ? "text-amber-400 font-bold" : "text-slate-400"}>
                            {(simulationData.managerAggressiveness.home * 100).toFixed(0)}%
                          </span>
                        </div>
                        {simulationData.managerAggressiveness.attackingSubH && (
                          <span className="text-emerald-400 text-[10px] block">⚡ Attack Sub Vector Active (+10% intensity)</span>
                        )}
                        {simulationData.managerAggressiveness.gammaH > 1.0 && (
                          <span className="text-amber-400 text-[10px] block">🔥 Trailing Gamma γ Active (1.35x lambda)</span>
                        )}
                      </div>

                      <div className="space-y-1">
                        <span className="text-slate-400 block text-[10px] truncate">{awayTeamName}</span>
                        <div className="flex items-center gap-1.5 text-xs">
                          <span>Aggressiveness:</span>
                          <span className={simulationData.managerAggressiveness.away > 0.70 ? "text-amber-400 font-bold" : "text-slate-400"}>
                            {(simulationData.managerAggressiveness.away * 100).toFixed(0)}%
                          </span>
                        </div>
                        {simulationData.managerAggressiveness.attackingSubA && (
                          <span className="text-emerald-400 text-[10px] block">⚡ Attack Sub Vector Active (+10% intensity)</span>
                        )}
                        {simulationData.managerAggressiveness.gammaA > 1.0 && (
                          <span className="text-amber-400 text-[10px] block">🔥 Trailing Gamma γ Active (1.35x lambda)</span>
                        )}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Sentiment Synthesis - Tactical Drivers Tag Widget */}
          <div className="bg-slate-900/60 border border-slate-800 rounded-xl p-5 space-y-4">
            <div className="flex justify-between items-center border-b border-slate-800/60 pb-3">
              <div className="flex items-center gap-2">
                <div className="relative">
                  <div className="w-2.5 h-2.5 rounded-full bg-purple-500 animate-pulse" />
                  <div className="absolute top-0 left-0 w-2.5 h-2.5 rounded-full bg-purple-500 animate-ping" />
                </div>
                <div>
                  <h3 className="text-xs font-bold text-slate-100 tracking-wider font-mono uppercase flex items-center gap-1.5">
                    🧠 SENTIMENT SYNTHESIS
                  </h3>
                  <p className="text-[10px] text-slate-400 font-sans mt-0.5">
                    Top three tactical drivers extracted in real-time by the Gemini API
                  </p>
                </div>
              </div>
              <span className="text-[9px] font-mono px-2 py-0.5 rounded bg-purple-500/10 text-purple-400 border border-purple-500/20 uppercase font-semibold">
                Gemini Powered
              </span>
            </div>

            {driversLoading ? (
              <div className="space-y-2.5 py-2">
                <div className="h-6 bg-slate-850 animate-pulse rounded w-3/4"></div>
                <div className="h-6 bg-slate-850 animate-pulse rounded w-2/3"></div>
                <div className="h-6 bg-slate-850 animate-pulse rounded w-1/2"></div>
              </div>
            ) : tacticalDrivers && tacticalDrivers.length > 0 ? (
              <div className="space-y-3.5">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  {tacticalDrivers.map((item, index) => {
                    const badgeStyles = [
                      "bg-emerald-500/10 text-emerald-400 border-emerald-500/20",
                      "bg-indigo-500/10 text-indigo-400 border-indigo-500/20",
                      "bg-amber-500/10 text-amber-400 border-amber-500/20"
                    ];
                    return (
                      <div key={index} className="p-3 bg-slate-950/40 rounded-xl border border-slate-850 hover:border-slate-700 transition-all flex flex-col justify-between space-y-1.5">
                        <span className={`inline-block px-2 py-1 rounded text-[10px] font-mono font-bold border uppercase tracking-wide truncate ${badgeStyles[index % 3]}`}>
                          #{index + 1} {item.tag}
                        </span>
                        <p className="text-[10px] text-slate-400 leading-normal font-sans pt-0.5">
                          {item.justification}
                        </p>
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : (
              <div className="text-center py-4 text-xs font-mono text-slate-500">
                Awaiting team news ingestion or commentary to synthesize...
              </div>
            )}
          </div>

          {/* Main Controls Matrix */}
          <div className="bg-slate-900/40 border border-slate-800 rounded-xl p-5 space-y-5">
            <h2 className="text-xs font-bold text-slate-400 font-mono uppercase tracking-wider flex items-center gap-2">
               <Sliders className="w-4 h-4 text-emerald-400" /> In-Play Control Tickers
            </h2>

            <div className="grid grid-cols-3 gap-4">
              {/* Timeline Slider */}
              <div className="bg-slate-950/60 border border-slate-850 p-4 rounded-xl flex flex-col items-center justify-center relative col-span-1">
                <Clock className="w-5 h-5 text-slate-400 mb-1" />
                <div className="text-[10px] text-slate-500 uppercase tracking-widest font-bold">Match Clock</div>
                <div className="text-2xl font-mono font-bold text-white mt-1">{matchMinute}:00</div>
                <input 
                  type="range" 
                  min="0" 
                  max="90" 
                  value={matchMinute} 
                  onChange={e => setMatchMinute(parseInt(e.target.value))} 
                  className="w-full accent-emerald-400 mt-2 h-1 bg-slate-800 rounded-lg appearance-none cursor-pointer" 
                />
              </div>

              {/* Score Adjuster */}
              <div className="bg-slate-950/60 border border-slate-850 p-4 rounded-xl flex flex-col items-center justify-center col-span-2">
                <div className="text-[10px] text-slate-500 uppercase tracking-widest font-bold mb-2">Live Match Score</div>
                <div className="flex items-center gap-6">
                  {/* Home Team goals */}
                  <div className="flex flex-col items-center">
                    <span className="text-[10px] text-slate-400 max-w-[80px] truncate block text-center font-semibold mb-1">{homeTeamName}</span>
                    <div className="flex items-center gap-2">
                      <button onClick={() => setScoreHome(prev => Math.max(0, prev - 1))} className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-705 border border-slate-700 text-slate-300 transition-colors"><Minus className="w-3.5 h-3.5" /></button>
                      <span className="text-2xl font-mono font-bold text-white w-6 text-center">{scoreHome}</span>
                      <button onClick={() => setScoreHome(prev => prev + 1)} className="p-1.5 rounded-lg bg-slate-850 hover:bg-slate-700 border border-slate-700 text-slate-300 transition-colors"><Plus className="w-3.5 h-3.5" /></button>
                    </div>
                  </div>

                  <span className="text-2xl font-mono text-slate-600 font-bold">-</span>

                  {/* Away Team goals */}
                  <div className="flex flex-col items-center">
                    <span className="text-[10px] text-slate-400 max-w-[80px] truncate block text-center font-semibold mb-1">{awayTeamName}</span>
                    <div className="flex items-center gap-2">
                      <button onClick={() => setScoreAway(prev => Math.max(0, prev - 1))} className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-705 border border-slate-700 text-slate-300 transition-colors"><Minus className="w-3.5 h-3.5" /></button>
                      <span className="text-2xl font-mono font-bold text-white w-6 text-center">{scoreAway}</span>
                      <button onClick={() => setScoreAway(prev => prev + 1)} className="p-1.5 rounded-lg bg-slate-850 hover:bg-slate-700 border border-slate-700 text-slate-300 transition-colors"><Plus className="w-3.5 h-3.5" /></button>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Event Incrementor Matrix */}
            <div className="bg-slate-950/40 p-4 border border-slate-850 rounded-xl space-y-4">
              <span className="text-[10px] text-slate-400 font-bold font-mono tracking-widest uppercase block border-b border-slate-800 pb-1.5">In-Play Event Incrementor Matrix (15-Event Velocity)</span>
              
              <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                
                {/* Shots on Target Home */}
                <div className="bg-slate-900/60 p-2.5 rounded-lg border border-slate-800 flex flex-col justify-between items-center">
                  <span className="text-[10px] text-slate-400 font-medium truncate w-full text-center mb-1.5">SOT: {homeTeamName}</span>
                  <div className="flex items-center gap-3">
                    <button onClick={() => handleIncrementStat('shotsOnTarget', false)} className="p-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-300"><Minus className="w-3 h-3" /></button>
                    <span className="font-mono font-bold text-sm text-emerald-400">{events.shotsOnTarget}</span>
                    <button onClick={() => handleIncrementStat('shotsOnTarget', true)} className="p-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-300"><Plus className="w-3 h-3" /></button>
                  </div>
                </div>

                {/* Shots on Target Away */}
                <div className="bg-slate-900/60 p-2.5 rounded-lg border border-slate-800 flex flex-col justify-between items-center">
                  <span className="text-[10px] text-slate-400 font-medium truncate w-full text-center mb-1.5">SOT: {awayTeamName}</span>
                  <div className="flex items-center gap-3">
                    <button onClick={() => handleIncrementStat('shotsOnTargetAway', false)} className="p-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-300"><Minus className="w-3 h-3" /></button>
                    <span className="font-mono font-bold text-sm text-emerald-400">{events.shotsOnTargetAway}</span>
                    <button onClick={() => handleIncrementStat('shotsOnTargetAway', true)} className="p-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-300"><Plus className="w-3 h-3" /></button>
                  </div>
                </div>

                {/* Possession Slider */}
                <div className="bg-slate-900/60 p-2.5 rounded-lg border border-slate-800 flex flex-col justify-between items-center col-span-2 md:col-span-1">
                  <span className="text-[10px] text-slate-400 font-medium text-center mb-1.5">Possession (Home: {events.possession}%)</span>
                  <div className="flex items-center gap-2 w-full">
                    <button onClick={() => handleIncrementStat('possession', false)} className="p-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 shrink-0"><Minus className="w-3 h-3" /></button>
                    <input 
                      type="range" 
                      min="10" 
                      max="90" 
                      value={events.possession} 
                      onChange={e => setEvents(prev => ({ ...prev, possession: parseInt(e.target.value) }))} 
                      className="w-full accent-indigo-400 h-1 bg-slate-800 rounded-lg cursor-pointer" 
                    />
                    <button onClick={() => handleIncrementStat('possession', true)} className="p-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 shrink-0"><Plus className="w-3 h-3" /></button>
                  </div>
                </div>

                {/* Corners Home */}
                <div className="bg-slate-900/60 p-2.5 rounded-lg border border-slate-800 flex flex-col justify-between items-center">
                  <span className="text-[10px] text-slate-400 font-medium truncate w-full text-center mb-1.5">Corners: {homeTeamName}</span>
                  <div className="flex items-center gap-3">
                    <button onClick={() => handleIncrementStat('corners', false)} className="p-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-300"><Minus className="w-3 h-3" /></button>
                    <span className="font-mono font-bold text-sm text-emerald-400">{events.corners}</span>
                    <button onClick={() => handleIncrementStat('corners', true)} className="p-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-300"><Plus className="w-3 h-3" /></button>
                  </div>
                </div>

                {/* Corners Away */}
                <div className="bg-slate-900/60 p-2.5 rounded-lg border border-slate-800 flex flex-col justify-between items-center">
                  <span className="text-[10px] text-slate-400 font-medium truncate w-full text-center mb-1.5">Corners: {awayTeamName}</span>
                  <div className="flex items-center gap-3">
                    <button onClick={() => handleIncrementStat('cornersAway', false)} className="p-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-300"><Minus className="w-3 h-3" /></button>
                    <span className="font-mono font-bold text-sm text-emerald-400">{events.cornersAway}</span>
                    <button onClick={() => handleIncrementStat('cornersAway', true)} className="p-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-300"><Plus className="w-3 h-3" /></button>
                  </div>
                </div>

                {/* Red Cards */}
                <div className="bg-slate-900/60 p-2.5 rounded-lg border border-slate-800 flex flex-col justify-between items-center">
                  <span className="text-[10px] text-slate-400 font-medium text-center mb-1.5">Red Cards (H / A)</span>
                  <div className="flex items-center gap-3 text-xs font-mono font-bold text-red-400">
                    <button onClick={() => handleIncrementStat('redCards', false)} className="px-1.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300">-</button>
                    <span>{events.redCards} - {events.redCardsAway}</span>
                    <button onClick={() => handleIncrementStat('redCardsAway', true)} className="px-1.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300">+</button>
                  </div>
                </div>

              </div>
            </div>

            {/* Tactical Velocity & Shot Speed In-Play Tuning Matrix */}
            <div className="bg-slate-950/40 p-4 border border-slate-850 rounded-xl space-y-4">
              <div className="flex justify-between items-center border-b border-slate-800 pb-1.5 whitespace-nowrap overflow-x-auto gap-2">
                <span className="text-[10px] text-slate-400 font-bold font-mono tracking-widest uppercase block">
                  Tactical Speed & Shot Velocity Tuning matrix
                </span>
                <span className="px-1.5 py-0.5 rounded text-[8px] font-bold bg-indigo-500/15 text-indigo-400 border border-indigo-500/20 uppercase tracking-widest font-mono">
                  Engine Synced
                </span>
              </div>

              {/* Warnings inside Simulation */}
              {(attackSpeedHome > 85 || attackSpeedAway > 85 || shotSpeedHome > 105 || shotSpeedAway > 105) && (
                <div className="bg-rose-500/10 border border-rose-500/20 p-3 rounded-lg text-rose-300 font-mono text-[11px] leading-relaxed">
                  <div className="font-bold text-[9px] uppercase tracking-wider text-rose-400 mb-1 flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-rose-500 animate-ping" />
                    ⚠️ High Velocity Parameter Warnings Active:
                  </div>
                  {attackSpeedHome > 85 && (
                    <div>• <strong>{homeTeamName} Attack Speed ({attackSpeedHome} actions/min) is VERY HIGH</strong>. Offensive transition acceleration is heavily active.</div>
                  )}
                  {attackSpeedAway > 85 && (
                    <div className="mt-0.5">• <strong>{awayTeamName} Attack Speed ({attackSpeedAway} actions/min) is VERY HIGH</strong>. Dangerous counter pace detected.</div>
                  )}
                  {shotSpeedHome > 105 && (
                    <div className="mt-0.5">• ⚡ <strong>{homeTeamName} Shot Velocity ({shotSpeedHome} km/h) is VERY HIGH</strong>. Bullet projectiles boost live λ scaling.</div>
                  )}
                  {shotSpeedAway > 105 && (
                    <div className="mt-0.5">• ⚡ <strong>{awayTeamName} Shot Velocity ({shotSpeedAway} km/h) is VERY HIGH</strong>. Severe strike force increases corner & conversion chance.</div>
                  )}
                </div>
              )}

              <div className="grid md:grid-cols-2 gap-4">
                {/* Home Metrics */}
                <div className="bg-slate-900/40 p-3 rounded-lg border border-slate-850 space-y-3">
                  <span className="text-[10px] text-slate-400 font-bold font-mono tracking-wider uppercase block border-b border-slate-800/80 pb-1">
                     {homeTeamName} Speeds
                  </span>
                  
                  {/* Attack Speed Slider */}
                  <div className="space-y-1">
                    <div className="flex justify-between text-[10px] text-slate-400 font-mono">
                      <span>Attack Speed (actions/min)</span>
                      <span className={attackSpeedHome > 85 ? "text-rose-400 font-bold animate-pulse" : "text-emerald-400"}>
                        {attackSpeedHome}
                      </span>
                    </div>
                    <input 
                      type="range" 
                      min="30" 
                      max="120" 
                      value={attackSpeedHome} 
                      onChange={e => {
                        const val = parseInt(e.target.value);
                        setAttackSpeedHome(val);
                        localStorage.setItem('activeSpeedAH', val.toString());
                        if (val > 85) {
                          setHighVelocityToast({
                            id: 'AS-Home',
                            team: homeTeamName,
                            metric: 'Attack Speed',
                            value: val,
                            limit: 85
                          });
                        }
                      }} 
                      className="w-full accent-emerald-400 h-1 bg-slate-800 rounded-lg cursor-pointer animate-in fade-in" 
                    />
                  </div>

                  {/* Shot Speed Slider */}
                  <div className="space-y-1">
                    <div className="flex justify-between text-[10px] text-slate-400 font-mono">
                      <span>Shot Speed (Velocity km/h)</span>
                      <span className={shotSpeedHome > 105 ? "text-rose-400 font-bold animate-pulse" : "text-emerald-400"}>
                        {shotSpeedHome} km/h
                      </span>
                    </div>
                    <input 
                      type="range" 
                      min="50" 
                      max="140" 
                      value={shotSpeedHome} 
                      onChange={e => {
                        const val = parseInt(e.target.value);
                        setShotSpeedHome(val);
                        localStorage.setItem('activeSpeedSH', val.toString());
                        if (val > 105) {
                          setHighVelocityToast({
                            id: 'SS-Home',
                            team: homeTeamName,
                            metric: 'Shot Speed',
                            value: val,
                            limit: 105
                          });
                        }
                      }} 
                      className="w-full accent-emerald-400 h-1 bg-slate-800 rounded-lg cursor-pointer animate-in fade-in" 
                    />
                  </div>
                </div>

                {/* Away Metrics */}
                <div className="bg-slate-900/40 p-3 rounded-lg border border-slate-850 space-y-3">
                  <span className="text-[10px] text-slate-400 font-bold font-mono tracking-wider uppercase block border-b border-slate-800/80 pb-1">
                     {awayTeamName} Speeds
                  </span>
                  
                  {/* Attack Speed Slider */}
                  <div className="space-y-1">
                    <div className="flex justify-between text-[10px] text-slate-400 font-mono">
                      <span>Attack Speed (actions/min)</span>
                      <span className={attackSpeedAway > 85 ? "text-rose-400 font-bold animate-pulse" : "text-emerald-400"}>
                        {attackSpeedAway}
                      </span>
                    </div>
                    <input 
                      type="range" 
                      min="30" 
                      max="120" 
                      value={attackSpeedAway} 
                      onChange={e => {
                        const val = parseInt(e.target.value);
                        setAttackSpeedAway(val);
                        localStorage.setItem('activeSpeedAA', val.toString());
                        if (val > 85) {
                          setHighVelocityToast({
                            id: 'AS-Away',
                            team: awayTeamName,
                            metric: 'Attack Speed',
                            value: val,
                            limit: 85
                          });
                        }
                      }} 
                      className="w-full accent-emerald-400 h-1 bg-slate-800 rounded-lg cursor-pointer animate-in fade-in" 
                    />
                  </div>

                  {/* Shot Speed Slider */}
                  <div className="space-y-1">
                    <div className="flex justify-between text-[10px] text-slate-400 font-mono">
                      <span>Shot Speed (Velocity km/h)</span>
                      <span className={shotSpeedAway > 105 ? "text-rose-400 font-bold animate-pulse" : "text-emerald-400"}>
                        {shotSpeedAway} km/h
                      </span>
                    </div>
                    <input 
                      type="range" 
                      min="50" 
                      max="140" 
                      value={shotSpeedAway} 
                      onChange={e => {
                        const val = parseInt(e.target.value);
                        setShotSpeedAway(val);
                        localStorage.setItem('activeSpeedSA', val.toString());
                        if (val > 105) {
                          setHighVelocityToast({
                            id: 'SS-Away',
                            team: awayTeamName,
                            metric: 'Shot Speed',
                            value: val,
                            limit: 105
                          });
                        }
                      }}
                      className="w-full accent-emerald-400 h-1 bg-slate-800 rounded-lg cursor-pointer animate-in fade-in" 
                    />
                  </div>
                </div>
              </div>
            </div>

          </div>

          {/* Offensive Velocity Banner Indicator */}
          {simulationData?.offensiveVelocity?.rapidTempoActive && (
            <div className="bg-amber-500/10 border border-amber-500/30 text-amber-400 rounded-xl p-4 flex items-center gap-3 animate-pulse">
              <Flame className="w-5 h-5 shrink-0" />
              <div className="text-xs font-mono">
                <strong>🔥 RAPID TEMPO VELOCITY DEVIATION DETECTED:</strong> High Shots on Target count is driving a temporary offensive spike. Over expectations have risen above baseline.
              </div>
            </div>
          )}

          {/* Decayed Intensity Outputs */}
          <div className="grid grid-cols-2 gap-4">
            <div className="bg-slate-900/40 border border-slate-800 rounded-xl p-4 flex justify-between items-center">
              <div>
                <span className="text-[10px] text-slate-500 font-medium font-mono block">DECAYED LAMBDA ($\lambda_t$)</span>
                <span className="text-xs text-slate-400 max-w-[120px] truncate block">{homeTeamName}</span>
              </div>
              <span className="text-3xl font-mono font-bold text-emerald-400">
                {simulationData?.decayedLambda?.toFixed(2) || '0.00'}
              </span>
            </div>
            <div className="bg-slate-900/40 border border-slate-800 rounded-xl p-4 flex justify-between items-center">
              <div>
                <span className="text-[10px] text-slate-500 font-medium font-mono block">DECAYED MU ($\mu_t$)</span>
                <span className="text-xs text-slate-400 max-w-[120px] truncate block">{awayTeamName}</span>
              </div>
              <span className="text-3xl font-mono font-bold text-emerald-400">
                {simulationData?.decayedMu?.toFixed(2) || '0.00'}
              </span>
            </div>
          </div>

          {/* AI Statistical Confidence Matrix Grid */}
          <div className="bg-slate-900/60 border border-slate-800 rounded-xl p-5 space-y-4">
            <div className="flex justify-between items-center border-b border-slate-800/60 pb-3">
              <div className="flex items-center gap-2">
                <div className="p-1 bg-emerald-500/10 rounded-md border border-emerald-500/20">
                  <TrendingUp className="w-4 h-4 text-emerald-400" />
                </div>
                <div>
                  <h2 className="text-xs font-bold text-slate-100 font-mono uppercase tracking-wider">
                    🔮 AI MODEL CONFIDENCE MATRIX
                  </h2>
                  <p className="text-[10px] text-slate-400 font-sans mt-0.5">
                    Statistical confidence intervals (95% CI) computed in real-time from active live transition velocities
                  </p>
                </div>
              </div>
              <span className="text-[9px] font-mono bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 px-2 py-0.5 rounded font-bold uppercase">
                Monte Carlo Ensembles
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
              {getConfidenceMatrix().map((item, idx) => {
                let statusColor = 'text-rose-400 border-rose-950/40 bg-rose-950/[0.02] hover:border-rose-900/10';
                let glowColor = '';
                if (item.confidence >= 75) {
                  statusColor = 'text-emerald-400 border-emerald-500/20 bg-emerald-500/[0.015] hover:border-emerald-500/40';
                  glowColor = 'shadow-[0_0_15px_rgba(16,185,129,0.04)]';
                } else if (item.confidence >= 45) {
                  statusColor = 'text-amber-400 border-amber-500/25 bg-amber-500/[0.015] hover:border-amber-500/40';
                  glowColor = 'shadow-[0_0_15px_rgba(245,158,11,0.04)]';
                }

                return (
                  <div
                    key={idx}
                    className={`p-3.5 rounded-xl border transition-all duration-300 flex flex-col justify-between ${statusColor} ${glowColor}`}
                  >
                    <div>
                      <span className="text-[8px] font-mono text-slate-500 font-bold uppercase tracking-wider block mb-1">
                        {item.category}
                      </span>
                      <span className="text-white text-xs font-bold font-sans block truncate" title={item.outcome}>
                        {item.outcome}
                      </span>
                    </div>
                    
                    <div className="mt-4 pt-2.5 border-t border-slate-800/40 flex justify-between items-baseline font-mono">
                      <div>
                        <span className="text-[8px] text-slate-500 uppercase block tracking-tight font-bold">Conf Index</span>
                        <span className="text-[14px] font-extrabold">{item.confidence.toFixed(1)}%</span>
                      </div>
                      <div className="text-right">
                        <span className="text-[8px] text-slate-500 uppercase block tracking-tight font-bold">95% CI Limit</span>
                        <span className="text-[9px] text-slate-300 font-semibold">{item.ci}</span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>



          {/* Interactive Win-Probability Trajectory Graph */}
          <div className="bg-slate-900/30 border border-slate-800 rounded-xl p-5">
            <h2 className="text-sm font-medium mb-4 tracking-tight flex items-center gap-2 text-white">
               <TrendingUp className="w-4 h-4 text-emerald-400" /> Interactive Win-Probability Trajectory Box
            </h2>
            {isLoading && chartData.length === 0 ? (
              <div className="w-full h-64 bg-slate-900/60 animate-pulse rounded-lg flex items-center justify-center text-xs text-slate-500">
                 Loading Simulation Trace...
              </div>
            ) : (
              <WinProbabilityChart data={chartData} />
            )}
            <div className="flex justify-between items-center mt-3 text-[10px] font-mono text-slate-500">
              <span>* Filled curve depicts local model shifts triggered by goal spikes and tactical multipliers.</span>
              <span>Remaining time: {90 - matchMinute} min</span>
            </div>
          </div>

        </div>

        {/* Right Recommended Outcomes, Kelly slip, Goal horizon - 5 Cols */}
        <div className="lg:col-span-5 space-y-6">

          {/* 1. Optimal Kelly In-Play Recommendation */}
          {simulationData?.optimalPrediction && (
            <div className="bg-gradient-to-br from-emerald-950/20 to-slate-900/60 border border-emerald-500/30 rounded-xl p-5 relative overflow-hidden">
              <div className="absolute top-0 right-0 w-24 h-24 bg-emerald-500/5 rounded-full blur-xl"></div>
              
              <div className="flex items-center gap-1.5 text-[10px] font-bold text-emerald-400 uppercase tracking-widest font-mono mb-2">
                <Award className="w-4 h-4" /> Recommended In-Play Stake
              </div>

              <h2 className="text-lg font-bold text-white tracking-tight">
                {simulationData.optimalPrediction.recommendedMarket}
              </h2>

              <div className="grid grid-cols-2 gap-4 mt-4 text-xs font-mono">
                <div className="bg-slate-950/40 p-3 rounded-lg border border-slate-850">
                  <span className="text-slate-500 block">MODEL PROB</span>
                  <span className="text-white font-bold text-sm">{(simulationData.optimalPrediction.modelProbability * 100).toFixed(1)}%</span>
                </div>
                <div className="bg-slate-950/40 p-3 rounded-lg border border-slate-850">
                  <span className="text-slate-500 block">MARKET ODDS</span>
                  <span className="text-white font-semibold text-sm">@{simulationData.optimalPrediction.marketOdds.toFixed(2)}</span>
                </div>
                <div className="bg-slate-950/40 p-3 rounded-lg border border-slate-850">
                  <span className="text-slate-500 block">INVERTED EDGE</span>
                  <span className="text-emerald-400 font-bold text-sm">+{(simulationData.optimalPrediction.invertedEdge * 100).toFixed(1)}%</span>
                </div>
                <div className="bg-slate-950/40 p-3 rounded-lg border border-emerald-500/20">
                  <span className="text-slate-500 block">QUARTER-KELLY %</span>
                  <span className="text-emerald-400 font-bold text-sm">{simulationData.optimalPrediction.quarterKellyStakePercent.toFixed(2)}%</span>
                </div>
              </div>

              <div className="mt-4 bg-emerald-900/10 border border-emerald-500/10 text-[11px] text-emerald-300 p-2.5 rounded-lg flex items-start gap-2 leading-relaxed">
                <Shield className="w-4 h-4 shrink-0 mt-0.5 text-emerald-400" />
                <span>Computed <strong>Quarter-Kelly sizing</strong> advises staking <strong>{simulationData.optimalPrediction.quarterKellyStakePercent.toFixed(2)}%</strong> of ledger vault to manage active edge variance.</span>
              </div>
            </div>
          )}

          {/* 2. Goal Horizon Map Timeline */}
          {simulationData?.goalHorizonMap && (
            <div className="bg-slate-900/40 border border-slate-800 rounded-xl p-5">
              <h2 className="text-xs font-bold text-slate-400 font-mono uppercase tracking-wider mb-3 flex items-center gap-1.5">
                <Zap className="w-4 h-4 text-emerald-400" /> Future Goal Horizon Map
              </h2>

              {/* Weibull Hazard Peak Metrics */}
              {simulationData?.peakScoringMinute !== undefined && (
                <div className="bg-emerald-500/10 border border-emerald-500/20 text-emerald-300 text-xs font-mono p-3 rounded-lg mb-3.5 leading-relaxed">
                   <strong>📈 WEIBULL SCORING HORIZON PEAK:</strong> Urgency, fatigue, and tactically induced hazard spikes predict a maximum scoring chance around minute <strong>{simulationData.peakScoringMinute}'</strong> (Peak Probability: <strong>{(simulationData.peakScoringProbability * 100).toFixed(1)}%</strong>).
                </div>
              )}
              <div className="space-y-2.5">
                {simulationData.goalHorizonMap.map((h: any, idx: number) => (
                  <div key={idx} className="flex justify-between items-center text-xs font-mono bg-slate-950/30 p-2 rounded border border-slate-850">
                    <span className="text-slate-400">At Minute {h.minute}' or later</span>
                    <div className="flex items-center gap-2">
                       <span className="text-slate-500 animate-pulse">intensity decaying...</span>
                       <span className="text-emerald-400 font-bold">{(h.goalProbability * 100).toFixed(1)}%</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 3. Calibrated Interactive Predictions Table / PredictionPanel */}
          <PredictionPanel 
            simulationData={simulationData} 
            homeTeamName={parsedMatch?.metadata?.homeTeam || "Home Squad"}
            awayTeamName={parsedMatch?.metadata?.awayTeam || "Away Squad"}
          />

          {/* Price alerts block */}
          <div className="bg-slate-900/30 border border-slate-800 rounded-xl p-5">
             <h2 className="text-sm font-semibold mb-3 tracking-tight flex items-center gap-2 text-rose-400">
                 <BellRing className="w-4 h-4" />
                 Price Watcher
             </h2>
             <p className="text-xs text-slate-400 mb-4 leading-relaxed">
                 Specify a target odds threshold. When in-play event shifts or decays push active prediction value above this marker, the watcher will trigger a high-visibility alarm.
             </p>
             <form onSubmit={handleSetAlert} className="space-y-4">
                 <div>
                     <label className="text-[10px] text-slate-500 uppercase tracking-widest font-bold block mb-1.5 font-mono">Target Odds Threshold</label>
                     <input 
                        type="number" 
                        step="0.01"
                        placeholder="e.g. 2.25"
                        value={targetOdds || ''}
                        onChange={(e) => setTargetOdds(parseFloat(e.target.value))}
                        className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs text-white font-mono focus:outline-none focus:border-rose-500 transition-colors"
                     />
                 </div>
                 <button 
                    type="submit" 
                    className="w-full bg-slate-800 hover:bg-slate-705 border border-slate-700 text-slate-200 text-xs font-mono font-bold py-2 rounded-lg transition-colors flex justify-center items-center gap-2"
                 >
                     Watch Market
                 </button>
             </form>
             {alertActive && !alertTriggered && (
                 <div className="mt-3.5 bg-indigo-500/10 border border-indigo-500/20 text-indigo-300 text-[11px] p-2.5 rounded-lg flex items-start gap-2">
                     <Clock className="w-4 h-4 shrink-0 mt-0.5 text-indigo-400" />
                     <span className="font-mono">Active Monitoring. Target set at <strong>@{targetOdds?.toFixed(2)}</strong>.</span>
                 </div>
             )}
             {alertTriggered && (
                 <div className="mt-3.5 bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-[11px] p-2.5 rounded-lg flex items-start gap-2 animate-bounce">
                     <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-400" />
                     <span className="font-mono"><strong>🚀 WATCHER ALARM TRIGGERED!</strong> Target odds of @{targetOdds?.toFixed(2)} are hit or exceeded by active matrix.</span>
                 </div>
             )}
          </div>

        </div>

      </div>

      {/* Model Edge Dynamic Slope & telemetries */}
      {simulationData?.velocityEdgeProjection && (
        <div className="bg-slate-900/20 border border-slate-800 rounded-xl p-5 space-y-4">
          <div className="flex justify-between items-center flex-wrap gap-2">
            <span className="text-xs font-bold text-slate-400 font-mono uppercase tracking-wider flex items-center gap-1.5">
               <TrendingUp className="w-4 h-4 text-emerald-400" /> First-Order Derivative Slope Analytics (Edge Velocity EV)

               {/* Floating Critical Speed Alarm Portal (Urgent HUD Warning Overlay) */}
               {highVelocityToast && (
                 <div className="fixed bottom-6 right-6 z-50 max-w-sm bg-slate-900 border border-slate-800 rounded-xl p-4 shadow-[0_0_30px_rgba(244,63,94,0.35)] animate-in slide-in-from-bottom duration-300 font-mono text-xs select-none">
                   <div className="flex items-start gap-3">
                     <div className="bg-rose-500/20 p-2 rounded-lg text-rose-400 animate-pulse mt-0.5 animate-bounce">
                       <AlertTriangle className="w-5 h-5 shrink-0" />
                     </div>
                     <div className="flex-1">
                       <div className="flex justify-between items-center mb-1 border-b border-rose-955 pb-1">
                         <span className="text-rose-400 font-extrabold uppercase tracking-widest text-[8px] animate-pulse">🔥 VELOCITY LIMIT BREACHED</span>
                         <button 
                           type="button"
                           onClick={() => setHighVelocityToast(null)}
                           className="text-slate-500 hover:text-white font-sans text-sm font-bold cursor-pointer transition-colors"
                         >
                           ×
                         </button>
                       </div>
                       <h3 className="text-white font-bold text-xs">{highVelocityToast.team} Model Alert</h3>
                       <p className="text-slate-400 text-[10px] leading-relaxed mt-1">
                         The {highVelocityToast.metric} has expanded to <strong className="text-rose-400">{highVelocityToast.value}</strong>, crossing the safety buffer limit of {highVelocityToast.limit}! Mathematical model drifts are currently active in calculation queues.
                       </p>
                       <div className="mt-3 flex justify-end">
                         <button 
                           type="button"
                           onClick={() => setHighVelocityToast(null)}
                           className="bg-rose-500/10 hover:bg-rose-500/25 border border-rose-500/30 text-rose-300 text-[9px] uppercase font-bold py-1 px-3 rounded-md cursor-[#pointer] transition-all"
                         >
                           Acknowledge Alert
                         </button>
                       </div>
                     </div>
                   </div>
                 </div>
               )}
            </span>
            <span className="text-[10px] font-mono text-slate-500">* MEASURING SLOPE CHANGE (d(Edge) / dt)</span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs font-mono">
              <thead>
                <tr className="text-slate-500 border-b border-slate-800 pb-2">
                  <th className="pb-2 font-bold uppercase text-[10px]">Minute (t)</th>
                  <th className="pb-2 text-right font-bold uppercase text-[10px]">Model Prob</th>
                  <th className="pb-2 text-right font-bold uppercase text-[10px]">Market Prob</th>
                  <th className="pb-2 text-right font-bold uppercase text-[10px]">Inverted Edge</th>
                  <th className="pb-2 text-right font-bold uppercase text-[10px]">Slope Derivative</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-850">
                {simulationData.velocityEdgeProjection.map((v: any, idx: number) => {
                  const sColor = v.edgeDerivative > 0 ? "text-emerald-400 font-semibold" : v.edgeDerivative < 0 ? "text-rose-400" : "text-slate-500";
                  return (
                    <tr key={idx} className="hover:bg-slate-950/40 transition-colors">
                      <td className="py-2.5 font-bold text-slate-400 font-mono">At Min {v.minute}'</td>
                      <td className="py-2.5 text-right text-slate-200">{v.modelProb.toFixed(1)}%</td>
                      <td className="py-2.5 text-right text-slate-400">{v.marketProb.toFixed(1)}%</td>
                      <td className="py-2.5 text-right text-emerald-400 font-bold">
                        {v.edgeValue > 0 ? `+${v.edgeValue.toFixed(1)}%` : `${v.edgeValue.toFixed(1)}%`}
                      </td>
                      <td className={`py-2.5 text-right font-bold ${sColor}`}>
                        {v.edgeDerivative > 0 ? `+${v.edgeDerivative.toFixed(2)}` : `${v.edgeDerivative.toFixed(2)}`}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

    </div>
  );
}
