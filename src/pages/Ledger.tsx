import React, { useState, useEffect } from 'react';
import { 
  Database, 
  TrendingUp, 
  AlertTriangle, 
  DownloadCloud, 
  Lock, 
  Unlock, 
  Plus, 
  Trash2, 
  CheckCircle, 
  XCircle, 
  HelpCircle, 
  RefreshCw,
  Coins,
  Sliders,
  ShieldCheck,
  ShieldX,
  PlusCircle,
  FileText
} from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell, AreaChart, Area, LineChart, Line } from 'recharts';
import * as d3 from 'd3';
import { calculateQuarterKelly } from '../lib/math';
import { appDb } from '../lib/db';
import { Transaction } from '../types';

const BOOKMAKERS = [
  { id: 'birdniger', identity: 'BirdNiger', realWorld: 'Bet9ja', minStake: 10 },
  { id: 'sportybird', identity: 'SportyBird', realWorld: 'SportyBet', minStake: 10 },
  { id: 'livescorebird', identity: 'LiveScoreBird', realWorld: 'LiveScore Bet', minStake: 10 },
  { id: '1xbird', identity: '1XBird', realWorld: '1xBet', minStake: 10 },
  { id: 'msport', identity: 'mSport', realWorld: 'mSport', minStake: 10 },
];

interface BankrollProfile {
  id: string; // profile_meta__<uuid>
  type: 'profile';
  name: string;
  startingBankroll: number;
  unitValue: number;
  isLocked: boolean;
  isManualBankroll: boolean;
  manualBankrollValue: number;
}

// D3.js powered responsive growth curve line chart
function BankrollGrowthD3Chart({ transactions, startingBankroll }: { transactions: any[], startingBankroll: number }) {
  // Sort chronological order (oldest first)
  const sortedHistory = [...transactions].sort((a,b) => new Date(a.dateTime).getTime() - new Date(b.dateTime).getTime());
  
  let currentBal = startingBankroll;
  const data = [{
    date: sortedHistory.length > 0 ? new Date(new Date(sortedHistory[0].dateTime).getTime() - 24*60*60*1000) : new Date(),
    balance: startingBankroll,
    index: 0
  }];

  sortedHistory.forEach((t, i) => {
    currentBal += (Number(t.netProfit) || 0);
    data.push({
      date: new Date(t.dateTime),
      balance: currentBal,
      index: i + 1
    });
  });

  const width = 600;
  const height = 220;
  const margin = { top: 15, right: 30, bottom: 25, left: 60 };

  // Generate range & scales using D3
  const xExtent = d3.extent(data, d => d.index) as [number, number];
  const xScale = d3.scaleLinear()
    .domain([0, xExtent[1] || 1])
    .range([margin.left, width - margin.right]);

  const yMin = d3.min(data, d => d.balance) as number;
  const yMax = d3.max(data, d => d.balance) as number;
  const yPad = Math.max((yMax - yMin) * 0.1, 1000);
  const yScale = d3.scaleLinear()
    .domain([Math.max(0, yMin - yPad), yMax + yPad])
    .range([height - margin.bottom, margin.top]);

  // Generators for line and background fill
  const lineGenerator = d3.line<any>()
    .x(d => xScale(d.index))
    .y(d => yScale(d.balance))
    .curve(d3.curveMonotoneX);

  const areaGenerator = d3.area<any>()
    .x(d => xScale(d.index))
    .y0(height - margin.bottom)
    .y1(d => yScale(d.balance))
    .curve(d3.curveMonotoneX);

  const linePath = lineGenerator(data) || "";
  const areaPath = areaGenerator(data) || "";

  const xTicks = xScale.ticks(Math.min(data.length, 6));
  const yTicks = yScale.ticks(4);

  return (
    <div className="w-full h-full relative p-2 bg-slate-950/40 rounded-xl border border-slate-900/60 overflow-hidden">
      <div className="absolute top-2 left-4 flex items-center gap-1.5 z-10 select-none">
        <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
        <span className="text-[10px] font-bold font-mono text-slate-400 uppercase tracking-widest">D3 SVG Growth Curve (Active Capital)</span>
      </div>
      <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-auto text-slate-500 font-mono text-[9px] font-semibold">
        <defs>
          <linearGradient id="growthGradient" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#10b981" stopOpacity="0.25" />
            <stop offset="100%" stopColor="#10b981" stopOpacity="0.0" />
          </linearGradient>
        </defs>

        {/* Horizontal grid lines */}
        {yTicks.map((t, idx) => (
          <g key={idx}>
            <line 
              x1={margin.left} 
              y1={yScale(t)} 
              x2={width - margin.right} 
              y2={yScale(t)} 
              stroke="#1e293b" 
              strokeDasharray="2,3" 
            />
            <text x={margin.left - 8} y={yScale(t) + 3} textAnchor="end" fill="#94a3b8">
              {t.toLocaleString('en-US', { maximumFractionDigits: 0 })}
            </text>
          </g>
        ))}

        {xTicks.map((t, idx) => (
          <g key={idx}>
            <line 
              x1={xScale(t)} 
              y1={margin.top} 
              x2={xScale(t)} 
              y2={height - margin.bottom} 
              stroke="#1e293b" 
              strokeDasharray="2,3" 
            />
            <text x={xScale(t)} y={height - margin.bottom + 12} textAnchor="middle" fill="#64748b">
              {t === 0 ? 'Start' : `Wager ${t}`}
            </text>
          </g>
        ))}

        {/* Shaded Area fill under line */}
        {areaPath && (
          <path d={areaPath} fill="url(#growthGradient)" />
        )}

        {/* Glow Line stroke */}
        {linePath && (
          <path 
            d={linePath} 
            fill="none" 
            stroke="#10b981" 
            strokeWidth="2" 
            strokeLinejoin="round"
            strokeLinecap="round"
          />
        )}

        {/* Points data trackers */}
        {data.map((d, idx) => (
          <g key={idx} className="group/dot cursor-crosshair">
            <circle 
              cx={xScale(d.index)} 
              cy={yScale(d.balance)} 
              r="2.5" 
              fill="#0f172a" 
              stroke="#10b981" 
              strokeWidth="1.5"
            />
            <circle 
              cx={xScale(d.index)} 
              cy={yScale(d.balance)} 
              r="6" 
              fill="#10b981" 
              className="opacity-0 hover:opacity-20 transition-all duration-150"
            />
            <title>{`Wager ${d.index}: NGN ${Math.round(d.balance).toLocaleString()}`}</title>
          </g>
        ))}
      </svg>
    </div>
  );
}

export default function Ledger() {
  // Profiles in database
  const [profiles, setProfiles] = useState<BankrollProfile[]>([]);
  const [activeProfileId, setActiveProfileId] = useState<string>('');
  
  // Transactions loaded in memory
  const [allTransactions, setAllTransactions] = useState<any[]>([]);
  
  // Sizing optimization fields
  const [winProb, setWinProb] = useState<number>(45.0);
  const [odds, setOdds] = useState<number>(2.50);
  
  // Add Transaction Form local states
  const [formBookmaker, setFormBookmaker] = useState<string>('birdniger');
  const [formCustomBookmaker, setFormCustomBookmaker] = useState<string>('');
  const [formMarket, setFormMarket] = useState<string>('Over 0.5 Goals');
  const [formOdds, setFormOdds] = useState<string>('1.85');
  const [formStake, setFormStake] = useState<string>('500');
  const [formResult, setFormResult] = useState<'pending' | 'won' | 'lost' | 'void'>('pending');
  const [formDateTime, setFormDateTime] = useState<string>('');

  // Add Profile Form local states
  const [newProfileName, setNewProfileName] = useState<string>('');
  const [newProfileBankroll, setNewProfileBankroll] = useState<string>('10000');
  const [newProfileUnit, setNewProfileUnit] = useState<string>('500');
  const [showCreateProfileModal, setShowCreateProfileModal] = useState<boolean>(false);

  // Manual Adjust form states
  const [isManualEdit, setIsManualEdit] = useState<boolean>(false);
  const [manualEditValue, setManualEditValue] = useState<string>('');

  // Loading indicator for DB interactions
  const [isDbLoading, setIsDbLoading] = useState<boolean>(true);

  // Search and filter states
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [filterBookmaker, setFilterBookmaker] = useState<string>('ALL');
  const [filterMarket, setFilterMarket] = useState<string>('ALL');
  const [filterStartDate, setFilterStartDate] = useState<string>('');
  const [filterEndDate, setFilterEndDate] = useState<string>('');

  // Visual Analytics Tabs: 'yield' | 'roi' | 'growth' | 'recharts_growth'
  const [visualTab, setVisualTab] = useState<'yield' | 'roi' | 'growth' | 'recharts_growth'>('yield');

  // 1. Core Data Hydration on mount & reload
  const hydrateData = async () => {
    setIsDbLoading(true);
    try {
      const dbRecords = await appDb.getTransactions() as any[];
      
      let loadedProfiles = dbRecords.filter(r => r.id && r.id.startsWith('profile_meta__')) as BankrollProfile[];
      let loadedTxns = dbRecords.filter(r => !r.id || !r.id.startsWith('profile_meta__'));
      
      setAllTransactions(loadedTxns);

      // If no bankroll profiles exist in databases, seed with standard quantitative baselines
      if (loadedProfiles.length === 0) {
        const defaultProfiles: BankrollProfile[] = [
          {
            id: 'profile_meta__1',
            type: 'profile',
            name: 'High-Risk Aggressive',
            startingBankroll: 15000,
            unitValue: 1000,
            isLocked: false,
            isManualBankroll: false,
            manualBankrollValue: 15000
          },
          {
            id: 'profile_meta__2',
            type: 'profile',
            name: 'Exchange Scalping',
            startingBankroll: 10000,
            unitValue: 500,
            isLocked: false,
            isManualBankroll: false,
            manualBankrollValue: 10000
          },
          {
            id: 'profile_meta__3',
            type: 'profile',
            name: 'Standard Conservative',
            startingBankroll: 25000,
            unitValue: 1000,
            isLocked: false,
            isManualBankroll: false,
            manualBankrollValue: 25000
          }
        ];

        for (const p of defaultProfiles) {
          await appDb.saveTransaction(p as any);
        }
        loadedProfiles = defaultProfiles;
      }

      setProfiles(loadedProfiles);
      
      // Determine which profile is active
      const savedActiveId = localStorage.getItem('activeProfileId');
      const exists = loadedProfiles.some(p => p.id === savedActiveId);
      if (savedActiveId && exists) {
        setActiveProfileId(savedActiveId);
      } else {
        setActiveProfileId(loadedProfiles[0].id);
        localStorage.setItem('activeProfileId', loadedProfiles[0].id);
      }
    } catch (err) {
      console.error("Hydration failed: ", err);
    } finally {
      setIsDbLoading(false);
    }
  };

  useEffect(() => {
    hydrateData();
  }, []);

  // Filter components corresponding to active profile details
  const activeProfile = profiles.find(p => p.id === activeProfileId) || profiles[0] || null;
  const activeTransactions = allTransactions.filter(t => t.profileId === activeProfileId);

  // Dynamic list of entities for filters from matching transactions
  const uniqueBookmakers = Array.from(new Set(activeTransactions.map(t => t.bookmaker))).filter(Boolean) as string[];
  const uniqueMarkets = Array.from(new Set(activeTransactions.map(t => t.market))).filter(Boolean) as string[];

  // Filter wagers according to query params
  const filteredTransactions = activeTransactions.filter(t => {
    const query = searchQuery.toLowerCase().trim();
    const matchesSearch = !query || 
      (t.bookmaker && t.bookmaker.toLowerCase().includes(query)) || 
      (t.market && t.market.toLowerCase().includes(query));

    const matchesBookmaker = filterBookmaker === 'ALL' || t.bookmaker === filterBookmaker;
    const matchesMarket = filterMarket === 'ALL' || t.market === filterMarket;

    const txnTime = new Date(t.dateTime).getTime();
    const matchesStartDate = !filterStartDate || txnTime >= new Date(filterStartDate + 'T00:00:00').getTime();
    const matchesEndDate = !filterEndDate || txnTime <= new Date(filterEndDate + 'T23:59:59').getTime();

    return matchesSearch && matchesBookmaker && matchesMarket && matchesStartDate && matchesEndDate;
  });

  // Auto-set the Manual edit input default value when active profile swaps
  useEffect(() => {
    if (activeProfile) {
      setManualEditValue(activeProfile.manualBankrollValue.toString());
      localStorage.setItem('activeProfileId', activeProfile.id);
    }
  }, [activeProfileId, activeProfile]);

  // Recalculations variables
  const startingBankroll = activeProfile ? activeProfile.startingBankroll : 10000;
  const unitValue = activeProfile ? activeProfile.unitValue : 500;
  
  // Sum cumulative net yields of matches belonging to this active profile
  const totalNetYield = activeTransactions.reduce((acc, t) => acc + (Number(t.netProfit) || 0), 0);
  
  // Real active dynamic bankroll calculation
  const calculatedBankroll = startingBankroll + totalNetYield;
  const liveBankroll = (activeProfile && activeProfile.isManualBankroll) 
    ? activeProfile.manualBankrollValue 
    : calculatedBankroll;

  // 1. Lock Sizing Calculations Control
  const isLocked = activeProfile ? activeProfile.isLocked : false;

  const handleToggleLock = async () => {
    if (!activeProfile) return;
    const updatedProfile: BankrollProfile = {
      ...activeProfile,
      isLocked: !activeProfile.isLocked
    };
    await appDb.saveTransaction(updatedProfile as any);
    setProfiles(prev => prev.map(p => p.id === updatedProfile.id ? updatedProfile : p));
  };

  // 2. Risk Management (Circuit Breakers & Stop Loss metrics)
  // Calculate today's loss in units for Daily Stop-Loss circuit breaker
  const getDailyLossStats = () => {
    const todayStr = new Date().toDateString();
    
    // Filter settled/unsettled wagers logged today
    const todaysTxns = activeTransactions.filter(t => {
      const tDate = new Date(t.dateTime).toDateString();
      return tDate === todayStr;
    });

    const netProfitToday = todaysTxns.reduce((acc, t) => acc + (Number(t.netProfit) || 0), 0);
    const lossToday = netProfitToday < 0 ? Math.abs(netProfitToday) : 0;
    const lossUnits = parseFloat((lossToday / unitValue).toFixed(4));
    
    return {
      netProfit: netProfitToday,
      lossUnits,
      isStopLossBreached: lossUnits >= 3.0
    };
  };

  const dailyLossInfo = getDailyLossStats();

  // Drawdown Calculations
  const getDrawdownStats = () => {
    // Collect chronological records to compute Peak Bankroll
    const sortedTxns = [...activeTransactions].sort((a,b) => new Date(a.dateTime).getTime() - new Date(b.dateTime).getTime());
    
    let currentBal = startingBankroll;
    let peakBal = startingBankroll;

    for (const t of sortedTxns) {
      currentBal += (Number(t.netProfit) || 0);
      if (currentBal > peakBal) {
        peakBal = currentBal;
      }
    }

    // Include the manual adjustable value context if manual is active
    if (activeProfile?.isManualBankroll) {
      const manualVal = activeProfile.manualBankrollValue;
      if (manualVal > peakBal) {
        peakBal = manualVal;
      }
      currentBal = manualVal;
    }

    const dropdownAmt = peakBal - currentBal;
    const drawdownPct = peakBal > 0 ? parseFloat(((dropdownAmt / peakBal) * 100).toFixed(2)) : 0;
    
    return {
      peakBankroll: peakBal,
      currentDynamicBankroll: currentBal,
      drawdownPct,
      isDrawdownBreached: drawdownPct >= 30.0
    };
  };

  const drawdownInfo = getDrawdownStats();

  // Export updated risk telemetry states to Local Storage instantly for live integration
  useEffect(() => {
    if (activeProfile) {
      localStorage.setItem('activeProfile_dailyLoss', dailyLossInfo.lossUnits.toString());
      localStorage.setItem('activeProfile_drawdown', drawdownInfo.drawdownPct.toString());
    }
  }, [activeProfileId, dailyLossInfo.lossUnits, drawdownInfo.drawdownPct]);

  // Listen to new trade execution sync events for real-time portfolio recalculations
  useEffect(() => {
    const handleSync = () => {
      hydrateData();
    };
    window.addEventListener('new-trade-executed', handleSync);
    return () => {
      window.removeEventListener('new-trade-executed', handleSync);
    };
  }, []);

  // Listen to keyboard shortcut focus events
  useEffect(() => {
    const handleFocusForm = () => {
      const el = document.getElementById('ledger-market-input');
      if (el) {
        el.focus();
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    };
    window.addEventListener('focus-ledger-form', handleFocusForm);
    return () => {
      window.removeEventListener('focus-ledger-form', handleFocusForm);
    };
  }, []);

  // 4. Trading Efficiency Calculation (Actual outcomes vs Quarter-Kelly optimized)
  const getTradingEfficiencyStats = () => {
    const settledTxns = activeTransactions.filter(t => t.result === 'won' || t.result === 'lost');
    
    let totalActualProfit = 0;
    let totalKellyProfit = 0;
    
    settledTxns.forEach(t => {
      const actualNet = Number(t.netProfit) || 0;
      totalActualProfit += actualNet;
      
      // Calculate optimized stake under quarter kelly assuming a 8% edge factor
      const targetOdds = Number(t.targetOdds) || 1.85;
      const modelWinProb = Math.min(0.95, (1.0 / targetOdds) * 1.08);
      const kellyFraction = calculateQuarterKelly(targetOdds, modelWinProb);
      const kellyStake = startingBankroll * kellyFraction;
      
      let kellyNetProfit = 0;
      if (t.result === 'won') {
        kellyNetProfit = kellyStake * (targetOdds - 1);
      } else if (t.result === 'lost') {
        kellyNetProfit = -kellyStake;
      }
      totalKellyProfit += parseFloat(kellyNetProfit.toFixed(2));
    });

    const efficiency = totalKellyProfit > 0 
      ? parseFloat(((totalActualProfit / totalKellyProfit) * 100).toFixed(1))
      : (totalActualProfit > 0 ? 100 : (totalActualProfit === 0 && totalKellyProfit === 0 ? 100 : 0));
    
    const gap = totalActualProfit - totalKellyProfit;
    
    return {
      totalActualProfit,
      totalKellyProfit,
      efficiency,
      gap
    };
  };

  const efficiencyStats = getTradingEfficiencyStats();

  // Calculations for Matrix Sizing
  const edge = (odds * (winProb / 100)) - 1;
  const edgePercent = (edge * 100).toFixed(1);
  
  // Sizing Formula using Quarter-Kelly Fraction
  const recStakePct = calculateQuarterKelly(odds, winProb / 100);
  const recStakeValue = liveBankroll * recStakePct;

  // Sync state & save Profile Details manually
  const saveProfileSettings = async (updated: BankrollProfile) => {
    await appDb.saveTransaction(updated as any);
    setProfiles(prev => prev.map(p => p.id === updated.id ? updated : p));
  };

  const handleToggleManualMode = async () => {
    if (!activeProfile) return;
    const updated: BankrollProfile = {
      ...activeProfile,
      isManualBankroll: !activeProfile.isManualBankroll,
      manualBankrollValue: liveBankroll // seed with current
    };
    await saveProfileSettings(updated);
  };

  const handleSaveManualValue = async () => {
    if (!activeProfile) return;
    const val = parseFloat(manualEditValue);
    if (isNaN(val) || val < 0) return;
    const updated: BankrollProfile = {
      ...activeProfile,
      manualBankrollValue: val
    };
    await saveProfileSettings(updated);
    setIsManualEdit(false);
  };

  // Profile management CRUD
  const handleCreateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newProfileName.trim()) return;

    const bankrollVal = parseFloat(newProfileBankroll) || 10000;
    const unitVal = parseFloat(newProfileUnit) || 500;
    
    const newProfile: BankrollProfile = {
      id: 'profile_meta__' + Date.now().toString() + '_' + Math.random().toString(36).substr(2, 4),
      type: 'profile',
      name: newProfileName,
      startingBankroll: bankrollVal,
      unitValue: unitVal,
      isLocked: false,
      isManualBankroll: false,
      manualBankrollValue: bankrollVal
    };

    await appDb.saveTransaction(newProfile as any);
    setProfiles(prev => [...prev, newProfile]);
    setActiveProfileId(newProfile.id);
    
    // reset form
    setNewProfileName('');
    setNewProfileBankroll('10000');
    setNewProfileUnit('500');
    setShowCreateProfileModal(false);
  };

  const handleDeleteProfile = async (idToDelete: string) => {
    if (profiles.length <= 1) {
      alert("At least one Portfolio ledger profile must remain active.");
      return;
    }
    if (!confirm("Are you sure you want to delete this bankroll profile and all associated data permanently?")) {
      return;
    }

    // Delete profile metadata
    await appDb.deleteTransaction(idToDelete);

    // Delete all linked transactions
    const txnsToDelete = allTransactions.filter(t => t.profileId === idToDelete);
    for (const t of txnsToDelete) {
      await appDb.deleteTransaction(t.id);
    }

    const remainingProfiles = profiles.filter(p => p.id !== idToDelete);
    setProfiles(remainingProfiles);
    setAllTransactions(prev => prev.filter(t => t.profileId !== idToDelete));
    
    const nextActive = remainingProfiles[0].id;
    setActiveProfileId(nextActive);
  };

  // Fill Sizing recommendation into Record input
  const handleQuickCopySizing = () => {
    if (recStakeValue > 0) {
      setFormStake(Math.max(10, Math.round(recStakeValue)).toString());
    }
  };

  // Transaction CRUD triggers
  const handleAddTransaction = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeProfile) return;

    const parsedOdds = parseFloat(formOdds);
    const parsedStake = parseFloat(formStake);
    if (isNaN(parsedOdds) || isNaN(parsedStake) || parsedOdds <= 1 || parsedStake <= 0) {
      alert("Please ensure Decimal Odds is greater than 1.0 and Stake is positive.");
      return;
    }

    // Calculate dynamic profit/loss projection
    let netProfit = 0;
    if (formResult === 'won') {
      netProfit = Number((parsedStake * (parsedOdds - 1)).toFixed(2));
    } else if (formResult === 'lost') {
      netProfit = -parsedStake;
    } else if (formResult === 'void' || formResult === 'pending') {
      netProfit = 0;
    }

    const bookmakerName = formBookmaker === 'custom' ? formCustomBookmaker || 'Custom Bookmaker' : formBookmaker;

    const newTxn: any = {
      id: 'txn_' + Date.now().toString() + '_' + Math.random().toString(36).substr(2, 4),
      profileId: activeProfileId,
      type: 'transaction',
      bookmaker: bookmakerName,
      market: formMarket || 'Sovereign Market',
      targetOdds: parsedOdds,
      stake: parsedStake,
      dateTime: formDateTime || new Date().toISOString(),
      result: formResult,
      netProfit
    };

    await appDb.saveTransaction(newTxn);
    setAllTransactions(prev => [newTxn, ...prev]);

    // reset forms
    setFormMarket('Over 0.5 Goals');
    setFormOdds('1.85');
    setFormStake('500');
    setFormResult('pending');
    setFormDateTime('');
  };

  // Delete transaction operation
  const handleDeleteTransaction = async (txnId: string) => {
    await appDb.deleteTransaction(txnId);
    setAllTransactions(prev => prev.filter(t => t.id !== txnId));
  };

  // Change outcome status inline
  const handleUpdateStatusInline = async (txnId: string, nextStatus: 'won' | 'lost' | 'void' | 'pending') => {
    const rawTxn = allTransactions.find(t => t.id === txnId);
    if (!rawTxn) return;

    let netProfit = 0;
    const parsedStake = Number(rawTxn.stake);
    const parsedOdds = Number(rawTxn.targetOdds);

    if (nextStatus === 'won') {
      netProfit = Number((parsedStake * (parsedOdds - 1)).toFixed(2));
    } else if (nextStatus === 'lost') {
      netProfit = -parsedStake;
    } else {
      netProfit = 0;
    }

    const updatedTxn = {
      ...rawTxn,
      result: nextStatus,
      netProfit
    };

    await appDb.saveTransaction(updatedTxn);
    setAllTransactions(prev => prev.map(t => t.id === txnId ? updatedTxn : t));
  };

  // Download dynamics CSV
  // Download dynamics CSV
  const downloadCSV = () => {
    const listToExport = filteredTransactions.length > 0 ? filteredTransactions : activeTransactions;
    const headers = "Date,Bookmaker,Market,Odds,Stake,Outcome,Net Yield (NGN)\n";
    const csvContent = listToExport.map(t => {
      const formattedDate = new Date(t.dateTime).toLocaleDateString();
      return `"${formattedDate}","${t.bookmaker}","${t.market}",${t.targetOdds},${t.stake},"${t.result || 'pending'}",${t.netProfit || 0}`;
    }).join("\n");
    
    const fullCSV = headers + csvContent;
    const blob = new Blob([fullCSV], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute("download", `portfolio_report_${activeProfile?.name.replace(/\s+/g, '_') || 'ledger'}_export.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // 3. Temporal Portfolio Analytics (3-day, Weekly, Monthly yields) Dynamic calculation
  const getTemporalYields = () => {
    const now = Date.now();
    const dayMs = 24 * 60 * 60 * 1000;

    const yield3Days = activeTransactions
      .filter(t => (now - new Date(t.dateTime).getTime()) <= 3 * dayMs)
      .reduce((acc, t) => acc + (Number(t.netProfit) || 0), 0);

    const yieldWeekly = activeTransactions
      .filter(t => (now - new Date(t.dateTime).getTime()) <= 7 * dayMs)
      .reduce((acc, t) => acc + (Number(t.netProfit) || 0), 0);

    const yieldMonthly = activeTransactions
      .filter(t => (now - new Date(t.dateTime).getTime()) <= 30 * dayMs)
      .reduce((acc, t) => acc + (Number(t.netProfit) || 0), 0);

    const yieldAllTime = activeTransactions
      .reduce((acc, t) => acc + (Number(t.netProfit) || 0), 0);

    return [
      { name: '3 Days', profit: parseFloat(yield3Days.toFixed(2)), color: yield3Days >= 0 ? '#10b981' : '#f43f5e' },
      { name: 'Weekly', profit: parseFloat(yieldWeekly.toFixed(2)), color: yieldWeekly >= 0 ? '#10b981' : '#f43f5e' },
      { name: 'Monthly', profit: parseFloat(yieldMonthly.toFixed(2)), color: yieldMonthly >= 0 ? '#10b981' : '#f43f5e' },
      { name: 'All-Time', profit: parseFloat(yieldAllTime.toFixed(2)), color: yieldAllTime >= 0 ? '#3b82f6' : '#f43f5e' }
    ];
  };

  const calculatedHorizonData = getTemporalYields();

  // Recharts ROI Chart data Calculation
  const getRoiData = () => {
    const sortedHistory = [...activeTransactions].sort((a,b) => new Date(a.dateTime).getTime() - new Date(b.dateTime).getTime());
    let runningNet = 0;
    let runningStakes = 0;

    const data = sortedHistory.map((t, idx) => {
      runningNet += (Number(t.netProfit) || 0);
      runningStakes += Number(t.stake);
      const roi = runningStakes > 0 ? (runningNet / runningStakes) * 100 : 0;
      return {
        name: `Wager ${idx + 1}`,
        ROI: parseFloat(roi.toFixed(2)),
        NetProfit: runningNet,
        Stake: t.stake,
      };
    });

    return data.length > 0 ? data : [{ name: '0', ROI: 0, NetProfit: 0, Stake: 0 }];
  };

  const processedRoiData = getRoiData();

  // Recharts Unified Growth and ROI trends data calculation
  const getGrowthDataRecharts = () => {
    const sortedHistory = [...activeTransactions].sort((a,b) => new Date(a.dateTime).getTime() - new Date(b.dateTime).getTime());
    let currentBal = startingBankroll;
    
    const data = [{
      name: 'Start',
      balance: currentBal,
      ROI: 0,
      netProfit: 0
    }];

    let runningNet = 0;
    let runningStakes = 0;

    sortedHistory.forEach((t, i) => {
      currentBal += (Number(t.netProfit) || 0);
      runningNet += (Number(t.netProfit) || 0);
      runningStakes += Number(t.stake);
      const roi = runningStakes > 0 ? (runningNet / runningStakes) * 100 : 0;
      data.push({
        name: `Wager ${i + 1}`,
        balance: currentBal,
        ROI: parseFloat(roi.toFixed(2)),
        netProfit: runningNet
      });
    });

    return data;
  };

  const rechartsGrowthData = getGrowthDataRecharts();

  if (isDbLoading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[400px] text-slate-400 space-y-4">
        <RefreshCw className="w-8 h-8 text-emerald-400 animate-spin" />
        <span className="font-mono text-sm uppercase">Loading Record Base...</span>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto space-y-6 animate-in fade-in duration-500 pb-12">
      
      {/* Alarming banners for Circuit Breakers */}
      {(dailyLossInfo.isStopLossBreached || drawdownInfo.isDrawdownBreached) && (
        <div className="space-y-3">
          {dailyLossInfo.isStopLossBreached && (
            <div className="bg-rose-500/10 border-2 border-rose-500/40 text-rose-400 p-4 rounded-xl flex items-start gap-3.5 animate-pulse">
              <ShieldX className="w-6 h-6 shrink-0 text-rose-500 mt-0.5" />
              <div className="space-y-1">
                <span className="font-bold text-sm uppercase tracking-wider font-mono">🚨 CIRCUIT BREAKER: DAILY STOP-LOSS ACTIVATED</span>
                <p className="text-xs text-rose-300">
                  Wagers registered today has brought the total loss to <strong className="font-bold underline">{dailyLossInfo.lossUnits.toFixed(2)} units</strong>. This exceeds the mandatory stop-loss boundary of <strong className="font-mono">3.0 units</strong>. Immediate cooling-off period suggested.
                </p>
              </div>
            </div>
          )}

          {drawdownInfo.isDrawdownBreached && (
            <div className="bg-amber-500/10 border-2 border-amber-500/40 text-amber-400 p-4 rounded-xl flex items-start gap-3.5">
              <AlertTriangle className="w-6 h-6 shrink-0 text-amber-500 mt-0.5" />
              <div className="space-y-1">
                <span className="font-bold text-sm uppercase tracking-wider font-mono">🚨 EMERGENCY KILL SWITCH: BANKROLL DRAWDOWN REACHED</span>
                <p className="text-xs text-amber-300">
                  Vortex Risk systems detected drawdown of <strong className="font-bold underline">{drawdownInfo.drawdownPct.toFixed(2)}%</strong> compared to historical peak balance of <strong className="font-mono">NGN {drawdownInfo.peakBankroll.toLocaleString()}</strong>. Standard limits permit max 30.0% drawdown. Bet sizing frozen to safeguard structural float.
                </p>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Main Structural Layout Block */}
      <div className="grid lg:grid-cols-12 gap-6 items-start">
        
        {/* Left Side: Record Base Navigation (Sidebar Profiles selector) */}
        <div className="lg:col-span-3 space-y-4">
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
               <span className="text-xs font-black font-mono text-slate-400 uppercase tracking-widest flex items-center gap-2">
                 <Database className="w-4 h-4 text-emerald-400 font-bold" /> Record Base
               </span>
               <button 
                 onClick={() => setShowCreateProfileModal(true)}
                 className="text-slate-400 hover:text-emerald-400 transition-colors"
                 title="Add Bankroll Profile"
               >
                 <PlusCircle className="w-5 h-5" />
               </button>
            </div>

            {/* List of profiles clickable sidebar */}
            <div className="space-y-2 max-h-[350px] overflow-y-auto pr-1">
              {profiles.map(p => {
                const isSelected = p.id === activeProfileId;
                
                // calculate running balance inline for sidebar display
                const pTxns = allTransactions.filter(t => t.profileId === p.id);
                const pNet = pTxns.reduce((acc, t) => acc + (Number(t.netProfit) || 0), 0);
                const pLiveBal = p.isManualBankroll ? p.manualBankrollValue : p.startingBankroll + pNet;

                // get today's loss inline for warning tag
                const todayStr = new Date().toDateString();
                const todayPTxns = pTxns.filter(t => new Date(t.dateTime).toDateString() === todayStr);
                const todayNetProfit = todayPTxns.reduce((acc, t) => acc + (Number(t.netProfit) || 0), 0);
                const pDrawdownLoss = todayNetProfit < 0 ? Math.abs(todayNetProfit) : 0;
                const pLossUnits = pDrawdownLoss / p.unitValue;
                const hasBreachedLimit = pLossUnits >= 3.0;

                return (
                  <div
                    key={p.id}
                    className={`p-3 rounded-lg border transition-all text-left relative overflow-hidden flex flex-col justify-between cursor-pointer ${
                      isSelected 
                        ? 'bg-emerald-500/10 border-emerald-500 shadow-md' 
                        : 'bg-slate-950 border-slate-850 hover:bg-slate-900'
                    }`}
                    onClick={() => setActiveProfileId(p.id)}
                  >
                    <div className="flex justify-between items-start">
                      <span className="font-bold text-xs truncate max-w-[130px] text-white">
                        {p.name}
                      </span>
                      {profiles.length > 1 && (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDeleteProfile(p.id);
                          }}
                          className="text-slate-600 hover:text-rose-400 transition-all p-0.5 rounded"
                          title="Delete Profile"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                    
                    <div className="mt-2.5 flex justify-between items-end">
                      <div>
                        <span className="text-[9px] text-slate-500 block uppercase font-mono font-bold">LIVE BALANCE</span>
                        <span className="font-mono text-xs font-bold text-emerald-400">
                          {pLiveBal.toLocaleString('en-US')}
                        </span>
                      </div>
                      
                      <div className="text-right space-y-1">
                        {p.isLocked && (
                          <span className="bg-amber-500/20 border border-amber-500/30 text-amber-500 text-[8px] px-1 py-0.5 rounded font-mono font-bold uppercase inline-block leading-none">
                            LKD
                          </span>
                        )}
                        {hasBreachedLimit && (
                          <span className="bg-rose-500/20 border border-rose-500/30 text-rose-500 text-[8px] px-1 py-0.5 ml-1 rounded font-mono font-bold uppercase inline-block leading-none animate-pulse">
                            LIMIT
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Embeddable Create profile inline card if modal is dismissed but clickable */}
          {showCreateProfileModal && (
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-3.5 animate-in slide-in-from-top-3">
              <div className="flex justify-between items-center border-b border-slate-850 pb-2">
                <span className="text-xs font-bold text-white font-mono uppercase">Setup New Profile</span>
                <span onClick={() => setShowCreateProfileModal(false)} className="text-slate-500 hover:text-white cursor-pointer text-xs font-bold">Cancel</span>
              </div>
              <form onSubmit={handleCreateProfile} className="space-y-3">
                <div>
                   <label className="text-[10px] text-slate-500 uppercase font-mono block mb-1">Profile Name</label>
                   <input 
                     type="text" 
                     placeholder="e.g. Exchange Scalping" 
                     value={newProfileName}
                     onChange={e => setNewProfileName(e.target.value)}
                     className="w-full bg-slate-950 border border-slate-800 rounded-lg p-2 font-mono text-xs text-white focus:border-emerald-500 outline-none"
                     required
                   />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-[10px] text-slate-500 uppercase font-mono block mb-1 font-medium">Starting Bankroll</label>
                    <input 
                      type="number" 
                      value={newProfileBankroll}
                      onChange={e => setNewProfileBankroll(e.target.value)}
                      className="w-full bg-slate-950 border border-slate-800 rounded-lg p-2 font-mono text-xs text-white focus:border-emerald-500 outline-none"
                      required
                    />
                  </div>
                  <div>
                    <label className="text-[10px] text-slate-500 uppercase font-mono block mb-1 font-medium">Unit Value (NGN)</label>
                    <input 
                      type="number" 
                      value={newProfileUnit}
                      onChange={e => setNewProfileUnit(e.target.value)}
                      className="w-full bg-slate-950 border border-slate-800 rounded-lg p-2 font-mono text-xs text-white focus:border-emerald-500 outline-none"
                      required
                    />
                  </div>
                </div>
                <button type="submit" className="w-full bg-emerald-500 hover:bg-emerald-400 text-black font-semibold py-1.5 rounded-lg transition-colors font-mono text-xs mt-2">
                   Add Profile & Shift →
                </button>
              </form>
            </div>
          )}

          {/* Quick Stats sidebar footer info */}
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-3.5 space-y-2 font-mono text-[10px] text-slate-500">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block font-sans">Active Risk Guard telemetry</span>
            <div className="flex justify-between">
              <span>Standard Loss Unit:</span>
              <span className="text-white">NGN {unitValue}</span>
            </div>
            <div className="flex justify-between">
              <span>Today's Log Net:</span>
              <span className={dailyLossInfo.netProfit >= 0 ? "text-emerald-400" : "text-rose-400"}>
                NGN {dailyLossInfo.netProfit.toFixed(2)}
              </span>
            </div>
            <div className="flex justify-between items-center group relative cursor-help">
              <span className="border-b border-dotted border-slate-600">Today Daily Loss:</span>
              <span className={dailyLossInfo.isStopLossBreached ? "text-rose-400 font-bold underline" : "text-slate-300 border-b border-dotted border-slate-600"}>
                {dailyLossInfo.lossUnits.toFixed(2)} / 3.0 units ℹ️
              </span>
              <div className="absolute left-0 bottom-full mb-1 w-64 bg-slate-950/95 border border-slate-800 p-3 rounded-lg shadow-2xl text-[10px] leading-relaxed text-slate-300 hidden group-hover:block z-50 pointer-events-none text-left backdrop-blur-md">
                <div className="font-bold text-rose-400 uppercase tracking-widest mb-1">STOP-LOSS CIRCUIT BREAKER</div>
                <p className="mb-1">
                  Derived as:
                  <br />
                  <strong className="text-white">Daily Loss Units = |Daily Net PnL| / Unit Value</strong>
                </p>
                <p className="text-slate-400">
                  Based on unit size <strong className="text-white">NGN {unitValue}</strong>. If cumulative losses logged on {new Date().toLocaleDateString(undefined, {month:'short', day:'numeric'})} exceed <strong className="text-rose-400 font-bold">3.0 units (NGN {(unitValue * 3).toLocaleString()})</strong>, a protective cooling-off gate triggers.
                </p>
              </div>
            </div>
            <div className="flex justify-between">
              <span>Drawdown Relative:</span>
              <span className={drawdownInfo.isDrawdownBreached ? "text-amber-400 font-bold" : "text-emerald-400"}>
                {drawdownInfo.drawdownPct.toFixed(1)}% / 30%
              </span>
            </div>
          </div>
        </div>

        {/* Right Side: Active Workspace content - 9 Cols */}
        <div className="lg:col-span-9 space-y-6">

          {/* Display Header for active portfolio details */}
          <div className="bg-slate-900/60 border border-slate-800 rounded-xl p-5 flex flex-wrap justify-between items-center gap-4">
            <div>
               <h2 className="text-xl font-bold tracking-tight text-white flex items-center gap-2">
                 <Coins className="w-5 h-5 text-emerald-400" />
                 {activeProfile ? activeProfile.name : "High-Risk Aggressive"}
               </h2>
               <p className="text-xs text-slate-400 font-mono mt-1">
                 Starting Capital: <span className="text-slate-300">NGN {startingBankroll.toLocaleString()}</span> | Cumulative Net: <span className={totalNetYield >= 0 ? 'text-emerald-400 font-semibold' : 'text-rose-400 font-semibold'}>
                   {totalNetYield >= 0 ? '+' : ''}{totalNetYield.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                 </span>
               </p>
            </div>

            {/* Locked calculations banner */}
            <div className="flex gap-2 items-center">
              <button
                onClick={handleToggleLock}
                className={`px-3 py-1.5 rounded-lg text-xs font-mono font-bold flex items-center gap-1.5 border transition-all ${
                  isLocked 
                    ? 'bg-amber-500/10 border-amber-500/30 text-amber-500' 
                    : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-white'
                }`}
                title="When locked, matrix changes won't shift calculated stakes"
              >
                {isLocked ? <Lock className="w-3.5 h-3.5 text-amber-500" /> : <Unlock className="w-3.5 h-3.5 text-slate-400" />}
                {isLocked ? 'CALCULATIONS LOCKED' : 'LOCK STAKE MATRIX'}
              </button>
            </div>
          </div>

          {/* Bankroll Values Cards */}
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
             {/* Card 1: Active Dynamic/Manual bankroll */}
             <div className="bg-slate-900/40 border border-slate-800 p-5 rounded-xl space-y-3">
                <div className="flex justify-between items-start">
                   <div>
                     <span className="text-xs text-slate-500 uppercase tracking-widest font-bold font-mono">Current Float Balance</span>
                     {isManualEdit ? (
                       <div className="flex items-center gap-2 mt-1">
                         <div className="bg-slate-950 px-2 py-1 rounded border border-slate-800 flex items-center">
                           <span className="text-slate-500 text-sm font-mono mr-1">NGN</span>
                           <input 
                             type="number" 
                             value={manualEditValue} 
                             onChange={e => setManualEditValue(e.target.value)} 
                             className="bg-transparent text-sm text-white font-mono outline-none w-28"
                           />
                         </div>
                         <button onClick={handleSaveManualValue} className="bg-emerald-500 hover:bg-emerald-400 text-black text-xs font-bold font-mono px-2 py-1.5 rounded uppercase font-medium">
                           Save
                         </button>
                         <button onClick={() => setIsManualEdit(false)} className="text-slate-400 hover:text-white text-xs font-mono px-1 py-1.5">
                           Cancel
                         </button>
                       </div>
                     ) : (
                       <div className="text-3xl font-mono text-white font-black mt-1">
                          NGN {liveBankroll.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                       </div>
                     )}
                   </div>
                   
                   {/* Manual Override Controls */}
                   <button 
                     onClick={handleToggleManualMode}
                     className={`px-2 py-1 text-[10px] font-mono rounded border uppercase transition-all ${
                       activeProfile?.isManualBankroll 
                         ? 'bg-indigo-500/10 border-indigo-500/30 text-indigo-400' 
                         : 'bg-slate-950 border-slate-850 text-slate-500 hover:text-slate-300'
                     }`}
                   >
                     {activeProfile?.isManualBankroll ? "MANUAL ACTIVE" : "CALCULATED LOGS"}
                   </button>
                </div>

                <div className="flex justify-between text-xs text-slate-400 pt-2 border-t border-slate-850/60 font-mono">
                  <span>Starting Capital: NGN {startingBankroll.toLocaleString()}</span>
                  {!isManualEdit && activeProfile?.isManualBankroll && (
                    <button onClick={() => {
                      setManualEditValue(liveBankroll.toString());
                      setIsManualEdit(true);
                    }} className="text-emerald-400 hover:underline">
                      Adjust Float
                    </button>
                  )}
                </div>
             </div>

             {/* Card 2: Risk telemetry quick glance */}
             <div className="bg-slate-900/40 border border-slate-800 p-5 rounded-xl flex flex-col justify-between">
                <div className="flex justify-between items-start">
                  <div>
                    <span className="text-xs text-slate-500 uppercase tracking-widest font-bold font-mono block">Recommended Stake (NGN)</span>
                    <span className="text-3xl font-mono text-emerald-400 font-bold block mt-1">
                      NGN {recStakeValue.toFixed(2)}
                    </span>
                  </div>
                  
                  <div className="group relative inline-block cursor-help text-right select-none">
                    <span className="text-[10px] text-emerald-400 font-mono italic font-bold border-b border-dotted border-emerald-500/50 pb-0.5">
                      Quarter-Kelly ℹ️
                    </span>
                    <div className="absolute right-0 bottom-full mb-2 w-72 bg-slate-950/95 border border-slate-800 p-3 rounded-lg shadow-2xl text-[10px] leading-relaxed text-slate-300 hidden group-hover:block z-50 pointer-events-none text-left backdrop-blur-md">
                      <div className="font-bold text-emerald-400 uppercase tracking-wider mb-1">STAKE DERIVATION FORMULA</div>
                      <p className="mb-2">
                        Quarter-Kelly optimizes risk-adjusted capital:
                        <br />
                        <strong className="text-white">f* = 0.25 × ( (b × p - q) / b )</strong>
                      </p>
                      <ul className="space-y-1 text-slate-400">
                        <li>• <strong className="text-slate-200">b</strong> = net fractional odds (Odds - 1)</li>
                        <li>• <strong className="text-slate-200">p</strong> = estimated win probability</li>
                        <li>• <strong className="text-slate-200">q</strong> = loss probability (1 - p)</li>
                      </ul>
                      <p className="mt-2 text-emerald-500 font-medium">
                        Using 25% allocation flattens portfolio variance and reduces risk of drawdown by over 75% compared to Full Kelly.
                      </p>
                    </div>
                  </div>
                </div>

                <div className="flex justify-between items-center text-xs pt-2 border-t border-slate-850/60">
                  <div className="flex items-center gap-1.5 text-slate-400 font-mono">
                    <span>Rec. Ratio:</span>
                    <strong className="text-white">{(recStakePct * 100).toFixed(2)}%</strong>
                  </div>
                  {recStakeValue > 0 && (
                     <button 
                       onClick={handleQuickCopySizing}
                       className="text-[10px] bg-slate-950 hover:bg-slate-850 border border-slate-850 px-2 py-1 rounded text-emerald-400 font-bold font-mono uppercase"
                     >
                       Auto-Fill to Intake
                     </button>
                  )}
                </div>
             </div>

             {/* Card 3: Trading Efficiency vs Quarter-Kelly Optima */}
             <div className="bg-slate-900/40 border border-slate-800 p-5 rounded-xl flex flex-col justify-between space-y-3">
                <div className="flex justify-between items-start">
                   <div>
                     <span className="text-xs text-slate-500 uppercase tracking-widest font-bold font-mono block">Trading Efficiency</span>
                     <span className={`text-2xl font-mono font-black block mt-1 ${efficiencyStats.efficiency >= 100 ? 'text-emerald-400' : efficiencyStats.efficiency >= 75 ? 'text-amber-400' : 'text-rose-400'}`}>
                       {efficiencyStats.efficiency.toFixed(1)}%
                     </span>
                   </div>
                   <div className="px-2 py-0.5 rounded bg-slate-950 border border-slate-850 text-[10px] font-mono font-bold uppercase tracking-wider text-slate-400">
                     Efficiency Gauge
                   </div>
                </div>

                <div className="text-[11px] text-slate-400 font-mono space-y-1 pt-1.5 border-t border-slate-850/60">
                  <div className="flex justify-between">
                    <span>Actual Profits:</span>
                    <span className={efficiencyStats.totalActualProfit >= 0 ? "text-emerald-400 font-bold" : "text-rose-400 font-bold"}>
                      NGN {efficiencyStats.totalActualProfit.toLocaleString('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span>Q-Kelly Optimized:</span>
                    <span className="text-slate-300">
                      NGN {efficiencyStats.totalKellyProfit.toLocaleString('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}
                    </span>
                  </div>
                  <div className="flex justify-between border-t border-slate-850/40 pt-1 mt-1 text-[10px]">
                    <span className="text-slate-500">Performance Gap:</span>
                    <span className={efficiencyStats.gap >= 0 ? "text-emerald-400 font-bold" : "text-rose-400 font-bold"}>
                      {efficiencyStats.gap >= 0 ? '+' : ''}NGN {efficiencyStats.gap.toLocaleString('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}
                    </span>
                  </div>
                </div>
             </div>
          </div>

          <div className="grid lg:grid-cols-2 gap-6">
            
            {/* Stake Optimization Matrix */}
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-4">
               <h2 className="text-xs font-bold text-slate-400 font-mono uppercase tracking-wider flex items-center gap-2 border-b border-slate-850 pb-3">
                  <TrendingUp className="w-4 h-4 text-emerald-400" />
                  Stake Optimization Matrix
                  {isLocked && <Lock className="w-3.5 h-3.5 text-amber-500 font-bold ml-auto" />}
               </h2>
               
               <div className="space-y-4">
                  {isLocked && (
                    <div className="bg-amber-500/5 text-amber-400 border border-amber-500/20 p-2.5 rounded-lg text-[10px] font-mono leading-tight">
                       ⚡ COLD CALCULATIONS LOCK: Sizing inputs frozen. Sizing output is secured. Toggle lock off to input manual changes or adjust probabilities.
                    </div>
                  )}

                  <div className="grid grid-cols-2 gap-4">
                     <div>
                        <label className="text-[10px] text-slate-500 uppercase tracking-widest font-bold block mb-1">Est. Win Prob (%)</label>
                        <input 
                          type="number" 
                          min="0"
                          max="100"
                          step="0.5"
                          value={winProb} 
                          disabled={isLocked}
                          onChange={e => setWinProb(Math.max(0, Math.min(100, Number(e.target.value))))} 
                          className={`w-full bg-slate-950 border rounded-lg p-2 font-mono text-sm text-white focus:border-emerald-500 outline-none ${isLocked ? 'border-amber-500/20 cursor-not-allowed opacity-40' : 'border-slate-800'}`} 
                        />
                     </div>
                     <div>
                        <label className="text-[10px] text-slate-500 uppercase tracking-widest font-bold block mb-1">Decimal Odds</label>
                        <input 
                          type="number" 
                          min="1.01"
                          step="0.05"
                          value={odds} 
                          disabled={isLocked}
                          onChange={e => setOdds(Math.max(1.01, Number(e.target.value)))} 
                          className={`w-full bg-slate-950 border rounded-lg p-2 font-mono text-sm text-white focus:border-emerald-500 outline-none ${isLocked ? 'border-amber-500/20 cursor-not-allowed opacity-40' : 'border-slate-800'}`} 
                        />
                     </div>
                  </div>

                  <div className="pt-3 border-t border-slate-850 flex justify-between items-end text-xs font-mono">
                     <div>
                        <div className="text-[10px] text-slate-500 uppercase tracking-widest font-bold">Calculated Edge</div>
                        <div className={`text-sm font-black mt-0.5 ${edge > 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                           {edge > 0 ? '+' : ''}{edgePercent}%
                        </div>
                     </div>
                     <div className="text-right">
                        <div className="text-[10px] text-slate-500 uppercase tracking-widest font-bold">Fraction Recommended</div>
                        <div className="text-sm font-black text-white mt-0.5">
                           NGN {recStakeValue.toFixed(2)}
                        </div>
                     </div>
                  </div>
                  
                  {recStakeValue > 0 && recStakeValue < 10 && (
                    <div className="bg-amber-500/10 border border-amber-500/20 p-2.5 rounded-lg flex gap-2 text-xs text-amber-200">
                        <AlertTriangle className="w-4 h-4 shrink-0 text-amber-400 mt-0.5" />
                        <p className="leading-snug"><strong>Minimum Stake Trap:</strong> Calculated stake falls beneath regional gateway minimums (NGN 10.00). Betting flat NGN 10.00 allocates excessive risk.</p>
                    </div>
                  )}
               </div>
            </div>

            {/* Record Transaction Form */}
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-4">
               <h2 className="text-xs font-bold text-slate-400 font-mono uppercase tracking-wider flex items-center gap-2 border-b border-slate-850 pb-3">
                  <Sliders className="w-4 h-4 text-emerald-400" />
                  Intake New Wager Record
               </h2>
               <form onSubmit={handleAddTransaction} className="space-y-3.5">
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                       <label className="text-[10px] text-slate-500 uppercase font-bold block mb-1">Bookmaker Interface</label>
                       <select 
                         value={formBookmaker}
                         onChange={e => setFormBookmaker(e.target.value)}
                         className="w-full bg-slate-950 border border-slate-800 rounded-lg p-2 font-mono text-xs text-white focus:border-emerald-400 outline-none"
                       >
                          {BOOKMAKERS.map(b => (
                             <option key={b.id} value={b.identity}>{b.identity} ({b.realWorld})</option>
                          ))}
                          <option value="custom">Custom...</option>
                       </select>
                    </div>

                    <div>
                       <label className="text-[10px] text-slate-500 uppercase font-bold block mb-1">Market Segment</label>
                       <input 
                         type="text" 
                         id="ledger-market-input" value={formMarket}
                         onChange={e => setFormMarket(e.target.value)}
                         className="w-full bg-slate-950 border border-slate-800 rounded-lg p-2 font-mono text-xs text-white focus:border-emerald-400 outline-none" 
                         required
                       />
                    </div>
                  </div>

                  {formBookmaker === 'custom' && (
                    <div className="animate-in fade-in duration-300">
                      <label className="text-[10px] text-slate-500 uppercase font-bold block mb-1">Custom Bookmaker Name</label>
                      <input 
                        type="text" 
                        placeholder="e.g. BetKing, Betway"
                        value={formCustomBookmaker}
                        onChange={e => setFormCustomBookmaker(e.target.value)}
                        className="w-full bg-slate-950 border border-slate-800 rounded-lg p-2 font-mono text-xs text-white focus:border-emerald-400 outline-none"
                      />
                    </div>
                  )}

                  <div className="grid grid-cols-3 gap-2">
                    <div>
                        <label className="text-[10px] text-slate-500 uppercase font-bold block mb-1">Decimal Odds</label>
                        <input 
                          type="number" 
                          step="0.01"
                          value={formOdds}
                          onChange={e => setFormOdds(e.target.value)}
                          className="w-full bg-slate-950 border border-slate-800 rounded-lg p-2 font-mono text-xs text-white focus:border-emerald-400 outline-none" 
                          required
                        />
                    </div>
                    <div>
                        <label className="text-[10px] text-slate-500 uppercase font-bold block mb-1">Stake (NGN)</label>
                        <input 
                          type="number" 
                          value={formStake}
                          onChange={e => setFormStake(e.target.value)}
                          className="w-full bg-slate-950 border border-slate-800 rounded-lg p-2 font-mono text-xs text-white focus:border-emerald-400 outline-none" 
                          required
                        />
                    </div>
                    <div>
                        <label className="text-[10px] text-slate-500 uppercase font-bold block mb-1">Initial Outcome</label>
                        <select
                          value={formResult}
                          onChange={e => setFormResult(e.target.value as any)}
                          className="w-full bg-slate-950 border border-slate-800 rounded-lg p-2 font-mono text-xs text-white focus:border-emerald-400 outline-none"
                        >
                          <option value="pending">Pending ⏳</option>
                          <option value="won">Won ✅</option>
                          <option value="lost">Lost ❌</option>
                          <option value="void">Void 🟡</option>
                        </select>
                    </div>
                  </div>

                  <div className="flex gap-2 items-center">
                    <div className="flex-1">
                      <label className="text-[10px] text-slate-500 uppercase font-bold block mb-1">Execution DateTime (Optional)</label>
                      <input 
                        type="datetime-local" 
                        value={formDateTime}
                        onChange={e => setFormDateTime(e.target.value)}
                        className="w-full bg-slate-950 border border-slate-800 rounded-lg p-1.5 font-mono text-[10px] text-white focus:border-emerald-400 outline-none"
                      />
                    </div>
                    
                    <button type="submit" className="bg-emerald-500 hover:bg-emerald-400 text-black font-semibold font-mono text-xs px-5 py-2.5 rounded-lg transition-all self-end mt-2 uppercase tracking-wide">
                       Commit Log
                    </button>
                  </div>
               </form>
            </div>
          </div>

          {/* Temporal Portfolio Horizon Analytics Dashboard Row */}
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 relative">
             <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-6 border-b border-slate-850/60 pb-4">
                  <div>
                    <h2 className="text-xs font-bold text-slate-400 font-mono uppercase tracking-wider flex items-center gap-2">
                      <TrendingUp className="w-4 h-4 text-emerald-400" />
                      Wager Yields & Capital Analytics
                    </h2>
                    <p className="text-[10px] text-slate-500 font-sans mt-0.5">Toggle analytics views across temporal scopes, growth curves, or ROI efficiency structures</p>
                  </div>
                  
                  {/* Premium Tabs Selection Buttons */}
                  <div className="bg-slate-950 border border-slate-850 p-1 rounded-lg flex items-center gap-1 font-mono text-[10px] select-none">
                     <button 
                       type="button"
                       onClick={() => setVisualTab('yield')}
                       className={`px-3 py-1.5 rounded-md transition-all font-bold cursor-pointer ${
                         visualTab === 'yield' ? 'bg-slate-800 text-emerald-400' : 'text-slate-400 hover:text-white'
                       }`}
                     >
                       ⏳ Temporal Yields
                     </button>
                     <button 
                       type="button"
                       onClick={() => setVisualTab('roi')}
                       className={`px-3 py-1.5 rounded-md transition-all font-bold cursor-pointer ${
                         visualTab === 'roi' ? 'bg-slate-800 text-blue-400' : 'text-slate-400 hover:text-white'
                       }`}
                     >
                       📊 Cumulative ROI %
                     </button>
                     <button 
                       type="button"
                       onClick={() => setVisualTab('growth')}
                       className={`px-3 py-1.5 rounded-md transition-all font-bold cursor-pointer ${
                         visualTab === 'growth' ? 'bg-slate-800 text-emerald-400' : 'text-slate-400 hover:text-white'
                       }`}
                     >
                       📈 Growth Curve (D3)
                     </button>
                     <button 
                       type="button"
                       onClick={() => setVisualTab('recharts_growth')}
                       className={`px-3 py-1.5 rounded-md transition-all font-bold cursor-pointer ${
                         visualTab === 'recharts_growth' ? 'bg-slate-800 text-teal-400' : 'text-slate-400 hover:text-white'
                       }`}
                     >
                       📊 Recharts Growth & ROI
                     </button>
                  </div>

                  <button onClick={downloadCSV} disabled={activeTransactions.length === 0} className="bg-slate-950 hover:bg-slate-850 disabled:opacity-40 border border-slate-850 text-slate-300 text-xs py-1.5 px-3 rounded-lg flex items-center gap-2 transition-colors font-mono self-end md:self-auto cursor-pointer">
                      <DownloadCloud className="w-4 h-4 text-emerald-400" />
                      Export CSV
                  </button>
             </div>

             {/* Dynamic Analytics View Render */}
             {visualTab === 'yield' && (
                <div className="space-y-6 animate-in fade-in duration-300">
                  <div className="grid md:grid-cols-4 gap-4">
                    {calculatedHorizonData.map((d, i) => (
                      <div key={i} className="bg-slate-950/60 border border-slate-850 p-3 rounded-lg font-mono">
                        <div className="text-[10px] text-slate-500 uppercase font-bold">{d.name} Yield</div>
                        <div className={`text-sm font-bold mt-1 ${d.profit >= 0 ? "text-emerald-400" : "text-rose-400"}`}>
                          NGN {d.profit.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="h-56 w-full bg-slate-950/40 p-3 rounded-xl border border-slate-950/10">
                     <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={calculatedHorizonData} margin={{ top: 10, right: 10, left: 10, bottom: 0 }}>
                           <XAxis dataKey="name" stroke="#64748b" fontSize={11} tickLine={false} axisLine={false} />
                           <Tooltip 
                              cursor={{ fill: '#1e293b', opacity: 0.6 }}
                              contentStyle={{ backgroundColor: '#020617', borderColor: '#1e293b', borderRadius: '12px', fontSize: '11px', fontFamily: 'monospace' }}
                              formatter={(value: number) => [`NGN ${value.toLocaleString()}`, 'Net Yield']}
                           />
                           <Bar dataKey="profit" radius={[4, 4, 0, 0]}>
                              {calculatedHorizonData.map((entry, index) => (
                                 <Cell key={`cell-${index}`} fill={entry.color} />
                              ))}
                           </Bar>
                        </BarChart>
                     </ResponsiveContainer>
                  </div>
                </div>
             )}

             {visualTab === 'roi' && (
                <div className="space-y-4 animate-in fade-in duration-300">
                  <div className="bg-slate-950/45 p-4 rounded-xl border border-slate-500/10 flex flex-col md:flex-row justify-between md:items-center gap-4 text-xs font-mono">
                     <div>
                        <span className="text-slate-550 block text-[9px] uppercase font-bold">Lifetime Profile Yield</span>
                        <strong className="text-emerald-400 text-lg font-bold font-mono">NGN {activeTransactions.reduce((acc, t) => acc + (Number(t.netProfit) || 0), 0).toLocaleString()}</strong>
                     </div>
                     <div>
                        <span className="text-slate-550 block text-[9px] uppercase font-bold">Total Capital Invested</span>
                        <strong className="text-purple-400 text-lg font-bold font-mono">NGN {activeTransactions.reduce((acc, t) => acc + Number(t.stake), 0).toLocaleString()}</strong>
                     </div>
                     <div>
                        <span className="text-slate-550 block text-[9px] uppercase font-bold">Return On Investment (ROI %)</span>
                        <strong className="text-blue-400 text-lg font-bold font-mono">
                           {activeTransactions.reduce((acc, t) => acc + Number(t.stake), 0) > 0 
                             ? ((activeTransactions.reduce((acc, t) => acc + (Number(t.netProfit) || 0), 0) / activeTransactions.reduce((acc, t) => acc + Number(t.stake), 0)) * 100).toFixed(2)
                             : "0.00"}%
                        </strong>
                     </div>
                  </div>

                  <div className="h-56 w-full bg-slate-950/40 p-3 rounded-xl border border-slate-500/10">
                     <ResponsiveContainer width="100%" height="100%">
                        <AreaChart data={processedRoiData} margin={{ top: 15, right: 15, left: -20, bottom: 0 }}>
                           <defs>
                              <linearGradient id="roiGradient2" x1="0" y1="0" x2="0" y2="1">
                                 <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.25}/>
                                 <stop offset="95%" stopColor="#3b82f6" stopOpacity={0}/>
                              </linearGradient>
                           </defs>
                           <XAxis dataKey="name" stroke="#64748b" fontSize={9} tickLine={false} axisLine={false} />
                           <YAxis stroke="#64748b" fontSize={9} tickLine={false} axisLine={false} tickFormatter={(v) => `${v}%`} />
                           <Tooltip 
                              contentStyle={{ backgroundColor: '#020617', borderColor: '#1e293b', borderRadius: '12px', fontSize: '11px', fontFamily: 'monospace' }}
                              formatter={(value: number) => [`${value}%`, 'Cumulative ROI']}
                           />
                           <Area type="monotone" dataKey="ROI" stroke="#3b82f6" strokeWidth={2} fillOpacity={1} fill="url(#roiGradient2)" />
                        </AreaChart>
                     </ResponsiveContainer>
                  </div>
                </div>
             )}

             {visualTab === 'growth' && (
                <div className="h-60 w-full animate-in fade-in duration-300">
                   <BankrollGrowthD3Chart transactions={activeTransactions} startingBankroll={startingBankroll} />
                </div>
             )}

             {visualTab === 'recharts_growth' && (
                <div className="space-y-4 animate-in fade-in duration-300">
                   <div className="bg-slate-950/45 p-4 rounded-xl border border-slate-500/10 grid grid-cols-1 md:grid-cols-3 gap-4 text-xs font-mono">
                      <div>
                         <span className="text-slate-500 block text-[9px] uppercase font-bold">Starting Float</span>
                         <strong className="text-blue-400 text-sm font-semibold">NGN {startingBankroll.toLocaleString()}</strong>
                      </div>
                      <div>
                         <span className="text-slate-500 block text-[9px] uppercase font-bold">Active Float Peak</span>
                         <strong className="text-emerald-400 text-sm font-semibold">
                            NGN {Math.max(...rechartsGrowthData.map(d => d.balance), startingBankroll).toLocaleString()}
                         </strong>
                      </div>
                      <div>
                         <span className="text-slate-500 block text-[9px] uppercase font-bold">Current Account Value</span>
                         <strong className="text-teal-400 text-sm font-semibold">
                            NGN {(rechartsGrowthData[rechartsGrowthData.length - 1]?.balance || startingBankroll).toLocaleString()}
                         </strong>
                      </div>
                   </div>

                   <div className="h-64 w-full bg-slate-950/40 p-3 rounded-xl border border-slate-500/10">
                      <ResponsiveContainer width="100%" height="100%">
                         <LineChart data={rechartsGrowthData} margin={{ top: 15, right: 15, left: -10, bottom: 0 }}>
                            <XAxis dataKey="name" stroke="#64748b" fontSize={9} tickLine={false} axisLine={false} />
                            <YAxis yAxisId="left" stroke="#2dd4bf" fontSize={9} tickLine={false} axisLine={false} tickFormatter={(v) => `₦${Math.round(v).toLocaleString()}`} />
                            <YAxis yAxisId="right" orientation="right" stroke="#a78bfa" fontSize={9} tickLine={false} axisLine={false} tickFormatter={(v) => `${v}%`} />
                            <Tooltip 
                               contentStyle={{ backgroundColor: '#020617', borderColor: '#1e293b', borderRadius: '12px', fontSize: '11px', fontFamily: 'monospace' }}
                               formatter={(value: number, name: string) => {
                                  if (name === "balance") return [`NGN ${Math.round(value).toLocaleString()}`, "Bankroll Balance"];
                                  return [`${value}%`, "ROI Trend"];
                               }}
                            />
                            <Line yAxisId="left" type="monotone" dataKey="balance" stroke="#2dd4bf" strokeWidth={2.5} dot={false} activeDot={{ r: 4 }} />
                            <Line yAxisId="right" type="monotone" dataKey="ROI" stroke="#a78bfa" strokeWidth={1.5} strokeDasharray="3 3" dot={false} />
                         </LineChart>
                      </ResponsiveContainer>
                   </div>
                </div>
             )}
          </div>

          {/* Historical Record Logs Listings Table */}
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-4">
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 border-b border-slate-850 pb-3">
               <h2 className="text-xs font-bold text-slate-400 font-mono uppercase tracking-wider flex items-center gap-2">
                  <FileText className="w-4 h-4 text-emerald-400" />
                  Historical Transactions ledger and wagers list ({activeTransactions.length})
               </h2>

               {/* Clear Filter button inline if active */}
               {(searchQuery || filterBookmaker !== 'ALL' || filterMarket !== 'ALL' || filterStartDate || filterEndDate) && (
                  <button 
                    onClick={() => {
                      setSearchQuery('');
                      setFilterBookmaker('ALL');
                      setFilterMarket('ALL');
                      setFilterStartDate('');
                      setFilterEndDate('');
                    }}
                    className="text-[10px] uppercase font-mono text-amber-500 hover:text-amber-300 font-bold tracking-wider"
                  >
                    Clear All Filters ×
                  </button>
               )}
            </div>

            {activeTransactions.length > 0 && (
              <div className="bg-slate-950 p-3.5 rounded-xl border border-slate-850/75 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-5 gap-3 text-xs font-mono select-none">
                <div className="space-y-1">
                  <span className="text-[9px] text-slate-500 uppercase font-bold block">Search Text</span>
                  <input
                    type="text"
                    placeholder="Search bookmaker/market"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full bg-slate-900 border border-slate-820 rounded px-2 px-1.5 text-slate-300 placeholder-slate-700 outline-none focus:border-emerald-500 text-xs font-sans"
                  />
                </div>
                <div className="space-y-1">
                  <span className="text-[9px] text-slate-500 uppercase font-bold block">Bookmaker</span>
                  <select
                    value={filterBookmaker}
                    onChange={(e) => setFilterBookmaker(e.target.value)}
                    className="w-full bg-slate-900 border border-slate-820 rounded px-2 py-1.5 text-slate-300 outline-none focus:border-emerald-500 cursor-pointer"
                  >
                    <option value="ALL">All Bookmakers</option>
                    {uniqueBookmakers.map(b => (
                      <option key={b} value={b}>{b}</option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1">
                  <span className="text-[9px] text-slate-500 uppercase font-bold block">Market Type</span>
                  <select
                    value={filterMarket}
                    onChange={(e) => setFilterMarket(e.target.value)}
                    className="w-full bg-slate-900 border border-slate-820 rounded px-2 py-1.5 text-slate-300 outline-none focus:border-emerald-500 cursor-pointer"
                  >
                    <option value="ALL">All Markets</option>
                    {uniqueMarkets.map(m => (
                      <option key={m} value={m}>{m}</option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1">
                  <span className="text-[9px] text-slate-500 uppercase font-bold block">From Date</span>
                  <input
                    type="date"
                    value={filterStartDate}
                    onChange={(e) => setFilterStartDate(e.target.value)}
                    className="w-full bg-slate-900 border border-slate-820 rounded px-2 py-1 text-slate-300 outline-none focus:border-emerald-500 text-[11px] font-sans"
                  />
                </div>
                <div className="space-y-1">
                  <span className="text-[9px] text-slate-500 uppercase font-bold block">To Date</span>
                  <input
                    type="date"
                    value={filterEndDate}
                    onChange={(e) => setFilterEndDate(e.target.value)}
                    className="w-full bg-slate-900 border border-slate-820 rounded px-2 py-1 text-slate-300 outline-none focus:border-emerald-500 text-[11px] font-sans"
                  />
                </div>
              </div>
            )}

            {activeTransactions.length === 0 ? (
              <div className="text-center py-8 text-slate-500 text-xs font-mono">
                No ledger records are associated with this Active profile. Formulate a wager above or switch Record Base to populate calculations.
              </div>
            ) : filteredTransactions.length === 0 ? (
              <div className="text-center py-10 bg-slate-950/20 rounded-xl border border-slate-850 border-dashed text-slate-500 text-xs font-mono space-y-2">
                <p>No transactions match your current search queries or filter constraints.</p>
                <button 
                  onClick={() => {
                    setSearchQuery('');
                    setFilterBookmaker('ALL');
                    setFilterMarket('ALL');
                    setFilterStartDate('');
                    setFilterEndDate('');
                  }}
                  className="bg-slate-900 hover:bg-slate-850 border border-slate-800 text-amber-500 hover:text-amber-400 px-3 py-1.5 rounded uppercase font-bold tracking-widest text-[9px] cursor-pointer"
                >
                  Clear Active Filters
                </button>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs font-mono">
                  <thead>
                    <tr className="border-b border-slate-850 text-slate-500 uppercase tracking-widest text-[9px] font-bold">
                      <th className="py-2.5 px-3">Date</th>
                      <th className="py-2.5 px-3">Bookmaker</th>
                      <th className="py-2.5 px-3">Market</th>
                      <th className="py-2.5 px-3">Odds</th>
                      <th className="py-2.5 px-3">Stake</th>
                      <th className="py-2.5 px-3">Status</th>
                      <th className="py-2.5 px-3 text-right">Net Profit</th>
                      <th className="py-2.5 px-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-850/50">
                    {filteredTransactions.map((t) => {
                      const formattedDate = new Date(t.dateTime).toLocaleDateString([], {
                        month: 'short',
                        day: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit'
                      });

                      const isWon = t.result === 'won';
                      const isLost = t.result === 'lost';
                      const isVoid = t.result === 'void';
                      const isPending = t.result === 'pending' || !t.result;

                      return (
                        <tr key={t.id} className="hover:bg-slate-950/40 text-slate-300">
                          <td className="py-3 px-3 whitespace-nowrap text-slate-500">{formattedDate}</td>
                          <td className="py-3 px-3 truncate max-w-[120px]" title={t.bookmaker}>{t.bookmaker}</td>
                          <td className="py-3 px-3 italic">{t.market}</td>
                          <td className="py-3 px-3 text-slate-400">{Number(t.targetOdds).toFixed(2)}</td>
                          <td className="py-3 px-3 font-semibold text-white">NGN {t.stake}</td>
                          <td className="py-3 px-3">
                            <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                              isWon ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/10' :
                              isLost ? 'bg-rose-500/15 text-rose-400 border border-rose-500/10' :
                              isVoid ? 'bg-amber-500/15 text-amber-500 border border-amber-500/10' :
                              'bg-slate-800 text-slate-400'
                            }`}>
                              {t.result || 'pending'}
                            </span>
                          </td>
                          <td className={`py-3 px-3 text-right font-bold ${
                            t.netProfit > 0 ? "text-emerald-400" :
                            t.netProfit < 0 ? "text-rose-400" : "text-slate-400"
                          }`}>
                            {t.netProfit > 0 ? '+' : ''}{t.netProfit?.toLocaleString() || '0.00'}
                          </td>
                          <td className="py-3 px-3 text-right">
                            <div className="flex justify-end gap-1.5">
                              {/* Quick toggle outcome buttons */}
                              <button 
                                onClick={() => handleUpdateStatusInline(t.id, 'won')}
                                className={`p-1 rounded ${isWon ? 'text-emerald-400 bg-emerald-500/10' : 'text-slate-600 hover:text-emerald-400 bg-slate-950'}`}
                                title="Set Won"
                              >
                                <CheckCircle className="w-3.5 h-3.5" />
                              </button>
                              <button 
                                onClick={() => handleUpdateStatusInline(t.id, 'lost')}
                                className={`p-1 rounded ${isLost ? 'text-rose-400 bg-rose-500/10' : 'text-slate-600 hover:text-rose-400 bg-slate-950'}`}
                                title="Set Lost"
                              >
                                <XCircle className="w-3.5 h-3.5" />
                              </button>
                              <button 
                                onClick={() => handleUpdateStatusInline(t.id, 'pending')}
                                className={`p-1 rounded text-slate-600 hover:text-slate-300 bg-slate-950 ${isPending ? 'text-slate-100 bg-slate-800' : ''}`}
                                title="Set Pending"
                              >
                                ⏳
                              </button>
                              <button 
                                onClick={() => handleDeleteTransaction(t.id)}
                                className="p-1 rounded text-slate-600 hover:text-rose-400 bg-slate-950 hover:bg-rose-500/15"
                                title="Delete Block"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>

      </div>

    </div>
  );
}
