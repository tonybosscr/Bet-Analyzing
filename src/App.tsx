import React, { useState, useEffect } from 'react';
import { BrowserRouter, Routes, Route, Link, useNavigate, useLocation } from 'react-router-dom';
import { Database, Activity, Calculator, LayoutDashboard, Sun, Moon, Zap } from 'lucide-react';

import Dashboard from './pages/Dashboard';
import Simulation from './pages/Simulation';
import Ledger from './pages/Ledger';
import Hedging from './pages/Hedging';
import { GlobalShortcuts } from './components/GlobalShortcuts';

function Layout({ children }: { children: React.ReactNode }) {
  const [theme, setTheme] = useState<'dark' | 'light'>('dark');
  const [fastHedgeActive, setFastHedgeActive] = useState(false);
  const [syncStatus, setSyncStatus] = useState<'connected' | 'reconnecting' | 'disconnected'>('connected');
  const location = useLocation();

  const handleReconnect = () => {
    if (syncStatus === 'reconnecting') return;
    setSyncStatus('reconnecting');
    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (AudioCtx) {
        const ctx = new AudioCtx();
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.frequency.setValueAtTime(450, ctx.currentTime);
        gain.gain.setValueAtTime(0.04, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.15);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start();
        osc.stop(ctx.currentTime + 0.15);
      }
    } catch {}

    setTimeout(() => {
      setSyncStatus('connected');
      try {
        const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
        if (AudioCtx) {
          const ctx = new AudioCtx();
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.frequency.setValueAtTime(800, ctx.currentTime);
          gain.gain.setValueAtTime(0.04, ctx.currentTime);
          gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.2);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start();
          osc.stop(ctx.currentTime + 0.2);
        }
      } catch {}
    }, 1200);
  };

  useEffect(() => {
    if (theme === 'light') {
      document.documentElement.classList.add('theme-light');
    } else {
      document.documentElement.classList.remove('theme-light');
    }
  }, [theme]);

  const handleFastHedge = () => {
    setFastHedgeActive(true);
    setTimeout(() => setFastHedgeActive(false), 3000);
  };

  const isActive = (path: string) => location.pathname === path;

  return (
    <div className={`min-h-screen bg-slate-900 text-slate-100 font-sans flex flex-col transition-colors duration-300 ${theme === 'light' ? 'theme-light' : ''}`}>
      <GlobalShortcuts onFastHedge={handleFastHedge} />
      
      {fastHedgeActive && (
        <div className="fixed top-24 left-1/2 -translate-x-1/2 z-50 bg-emerald-500 text-black font-bold px-6 py-3 rounded-full flex items-center gap-2 shadow-[0_0_30px_rgba(16,185,129,0.3)] animate-in fade-in slide-in-from-top-4 font-mono text-sm uppercase">
          <Zap className="w-4 h-4 fill-current text-current" />
          <span>Fast-Hedge Triggered</span>
        </div>
      )}

      <header className="border-b border-slate-700/65 bg-slate-900/35 p-3.5 sticky top-0 z-40 backdrop-blur-md">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="p-1.5 bg-gradient-to-tr from-emerald-500/20 to-blue-500/20 border border-emerald-500/30 rounded-lg shadow-sm">
              <Activity className="w-5 h-5 text-emerald-400 animate-pulse" />
            </div>
            <div className="flex flex-col">
              <span className="font-bold tracking-tight text-white text-md uppercase">Vortex Dynamic</span>
              <span className="text-[9px] font-mono text-slate-500 uppercase tracking-widest leading-none mt-0.5">Quant Trading Client</span>
            </div>
          </div>

          {/* Real-time Sync Status Widget */}
          <div className="hidden lg:flex items-center gap-3 bg-slate-950/45 px-3 py-1.5 rounded-xl border border-slate-800/80 font-mono text-[10px] select-none">
            <div className="flex items-center gap-2">
              <span className="relative flex h-2 w-2">
                <span className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${syncStatus === 'connected' ? 'bg-emerald-400' : syncStatus === 'reconnecting' ? 'bg-amber-400' : 'bg-rose-400'}`} />
                <span className={`relative inline-flex rounded-full h-2 w-2 ${syncStatus === 'connected' ? 'bg-emerald-500' : syncStatus === 'reconnecting' ? 'bg-amber-500' : 'bg-rose-500'}`} />
              </span>
              <span className="text-slate-400 font-semibold uppercase tracking-wider">
                {syncStatus === 'connected' ? 'SYNCED' : syncStatus === 'reconnecting' ? 'SYNCING...' : 'DISCONNECTED'}
              </span>
            </div>
            
            {syncStatus !== 'connected' ? (
              <button
                onClick={handleReconnect}
                disabled={syncStatus === 'reconnecting'}
                className="px-2 py-0.5 rounded bg-slate-800 border border-slate-700 hover:bg-slate-700 font-extrabold uppercase text-[9px] text-amber-400 cursor-pointer transition-all active:scale-95 disabled:opacity-50"
              >
                {syncStatus === 'reconnecting' ? 'RECONNECTING...' : 'RECONNECT'}
              </button>
            ) : (
              <button
                onClick={() => setSyncStatus('disconnected')}
                className="px-1.5 py-0.5 rounded text-[8px] font-bold text-slate-650 hover:text-rose-450 cursor-pointer hover:bg-slate-900 transition-all uppercase"
                title="Force disconnect to test system recovery"
              >
                Simulate Drop
              </button>
            )}
          </div>
          
          <nav className="flex items-center gap-1 sm:gap-3 text-xs md:text-sm font-medium">
             <Link 
               to="/" 
               className={`px-3 py-1.5 rounded-lg transition-all flex items-center gap-2 border ${
                 isActive('/') 
                   ? 'bg-slate-800 border-slate-700 text-white shadow-sm font-semibold' 
                   : 'text-slate-400 hover:text-white border-transparent'
               }`}
             >
                <LayoutDashboard className="w-3.5 h-3.5 text-emerald-400" />
                <span className="hidden md:inline">Dashboard</span>
             </Link>
             <Link 
               to="/simulation" 
               className={`px-3 py-1.5 rounded-lg transition-all flex items-center gap-2 border ${
                 isActive('/simulation') 
                   ? 'bg-slate-800 border-slate-700 text-white shadow-sm font-semibold' 
                   : 'text-slate-400 hover:text-emerald-400 border-transparent'
               }`}
             >
                <Activity className="w-3.5 h-3.5 text-emerald-400" />
                <span className="hidden md:inline">Simulation</span>
             </Link>
             <Link 
               to="/ledger" 
               className={`px-3 py-1.5 rounded-lg transition-all flex items-center gap-2 border ${
                 isActive('/ledger') 
                   ? 'bg-slate-800 border-slate-700 text-white shadow-sm font-semibold' 
                   : 'text-slate-400 hover:text-blue-400 border-transparent'
               }`}
             >
                <Database className="w-3.5 h-3.5 text-blue-400" />
                <span className="hidden md:inline">Ledger</span>
             </Link>
             <Link 
               to="/hedging" 
               className={`px-3 py-1.5 rounded-lg transition-all flex items-center gap-2 border ${
                 isActive('/hedging') 
                   ? 'bg-slate-800 border-slate-700 text-white shadow-sm font-semibold' 
                   : 'text-slate-400 hover:text-rose-400 border-transparent'
               }`}
             >
                <Calculator className="w-3.5 h-3.5 text-rose-400" />
                <span className="hidden md:inline">Hedging</span>
             </Link>
             
             <div className="w-[1px] h-5 bg-slate-800 mx-1"></div>

             <button 
                onClick={() => setTheme(t => t === 'dark' ? 'light' : 'dark')}
                className="p-2 bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white rounded-lg transition-all border border-slate-700"
                title="Toggle Theme"
             >
                {theme === 'dark' ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
             </button>
          </nav>
        </div>
      </header>

      <main className="flex-1 w-full p-3 sm:p-5 lg:p-7 overflow-x-hidden">
        {children}
      </main>
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <Layout>
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/simulation" element={<Simulation />} />
          <Route path="/ledger" element={<Ledger />} />
          <Route path="/hedging" element={<Hedging />} />
        </Routes>
      </Layout>
    </BrowserRouter>
  );
}
