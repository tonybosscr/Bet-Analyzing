import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Keyboard, X, RotateCcw, HelpCircle, Save } from 'lucide-react';
import { appDb } from '../lib/db';

interface ShortcutConfig {
  navDashboard: string;
  navSimulation: string;
  navLedger: string;
  navHedging: string;
  fastHedge: string;
  logBet: string;
  switchProfile: string;
}

const DEFAULT_SHORTCUTS: ShortcutConfig = {
  navDashboard: '1',
  navSimulation: '2',
  navLedger: '3',
  navHedging: '4',
  fastHedge: 'f',
  logBet: 'b',
  switchProfile: 'p',
};

export function GlobalShortcuts({ onFastHedge }: { onFastHedge: () => void }) {
  const navigate = useNavigate();
  const [shortcuts, setShortcuts] = useState<ShortcutConfig>(DEFAULT_SHORTCUTS);
  const [showPanel, setShowPanel] = useState(false);
  const [listeningForAction, setListeningForAction] = useState<keyof ShortcutConfig | null>(null);

  // Load shortcuts from localStorage
  useEffect(() => {
    const saved = localStorage.getItem('vortex_shortcuts');
    if (saved) {
      try {
        setShortcuts({ ...DEFAULT_SHORTCUTS, ...JSON.parse(saved) });
      } catch (e) {
        console.error('Failed to parse shortcuts', e);
      }
    }
  }, []);

  // Keyboard shortcut listener
  useEffect(() => {
    const handleKeyDown = async (e: KeyboardEvent) => {
      // Avoid triggering when typing in inputs/textareas
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes((e.target as HTMLElement).tagName)) return;
      
      const key = e.key.toLowerCase();

      // Cycle profile helper
      const cycleProfile = async () => {
        try {
          const records = await appDb.getTransactions();
          const profiles = records.filter(r => r.id && r.id.startsWith('profile_meta__'));
          if (profiles.length === 0) return;
          
          const activeId = localStorage.getItem('activeProfileId') || profiles[0].id;
          const currentIndex = profiles.findIndex(p => p.id === activeId);
          const nextIndex = (currentIndex + 1) % profiles.length;
          const nextProfile = profiles[nextIndex];
          
          localStorage.setItem('activeProfileId', nextProfile.id);
          window.dispatchEvent(new CustomEvent('new-trade-executed'));
          window.dispatchEvent(new CustomEvent('profile-switched', { detail: { nextId: nextProfile.id } }));
          
          // Micro sound alert
          try {
            const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
            if (AudioCtx) {
              const ctx = new AudioCtx();
              const osc = ctx.createOscillator();
              const gain = ctx.createGain();
              osc.frequency.setValueAtTime(580, ctx.currentTime);
              gain.gain.setValueAtTime(0.04, ctx.currentTime);
              gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.12);
              osc.connect(gain);
              gain.connect(ctx.destination);
              osc.start();
              osc.stop(ctx.currentTime + 0.12);
            }
          } catch {}
        } catch (err) {
          console.error(err);
        }
      };

      if (key === shortcuts.navDashboard) {
        navigate('/');
      } else if (key === shortcuts.navSimulation) {
        navigate('/simulation');
      } else if (key === shortcuts.navLedger) {
        navigate('/ledger');
      } else if (key === shortcuts.navHedging) {
        navigate('/hedging');
      } else if (key === shortcuts.fastHedge) {
        onFastHedge();
      } else if (key === shortcuts.logBet) {
        navigate('/ledger');
        // Let component mount if navigating first, then trigger focus
        setTimeout(() => {
          window.dispatchEvent(new CustomEvent('focus-ledger-form'));
        }, 150);
      } else if (key === shortcuts.switchProfile) {
        await cycleProfile();
      } else if (e.key === '?') {
        setShowPanel(prev => !prev);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [navigate, shortcuts, onFastHedge]);

  // Handle re-binding key
  const handleRebind = (action: keyof ShortcutConfig) => {
    setListeningForAction(action);
  };

  useEffect(() => {
    if (!listeningForAction) return;

    const handleKeyCapture = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();

      const newKey = e.key.toLowerCase();
      
      // Ignore modifier keys
      if (['control', 'shift', 'alt', 'meta', 'escape'].includes(newKey)) {
        setListeningForAction(null);
        return;
      }

      const updated = {
        ...shortcuts,
        [listeningForAction]: newKey,
      };

      setShortcuts(updated);
      localStorage.setItem('vortex_shortcuts', JSON.stringify(updated));
      setListeningForAction(null);
    };

    window.addEventListener('keydown', handleKeyCapture, true);
    return () => window.removeEventListener('keydown', handleKeyCapture, true);
  }, [listeningForAction, shortcuts]);

  const resetToDefault = () => {
    setShortcuts(DEFAULT_SHORTCUTS);
    localStorage.setItem('vortex_shortcuts', JSON.stringify(DEFAULT_SHORTCUTS));
  };

  return (
    <>
      {/* Floating Toggle Controls Button */}
      <button
        onClick={() => setShowPanel(true)}
        className="fixed bottom-6 left-6 z-50 p-2.5 bg-slate-900/90 hover:bg-slate-850 text-slate-400 hover:text-white rounded-full border border-slate-800 backdrop-blur shadow-lg hover:shadow-emerald-500/5 transition-all text-xs flex items-center gap-1.5 cursor-pointer font-mono font-bold uppercase select-none active:scale-95 group"
        title="Speed Keyboard Hotkeys (Press ? to toggle)"
      >
        <Keyboard className="w-4 h-4 text-emerald-400 group-hover:rotate-12 transition-transform duration-300" />
        <span className="hidden lg:inline text-[10px] tracking-wider">Configure Hotkeys</span>
      </button>

      {/* Shortcuts Rebinding Dialog Overlay */}
      {showPanel && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-xs z-50 flex items-center justify-center p-4 animate-in fade-in duration-200">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl max-w-sm w-full p-6 space-y-5 shadow-2xl relative overflow-hidden">
            {/* Background Accent Gradients */}
            <div className="absolute top-0 right-0 w-24 h-24 bg-gradient-to-br from-emerald-500/10 to-transparent blur-xl pointer-events-none" />
            
            <div className="flex justify-between items-start">
              <div className="space-y-1">
                <h3 className="text-sm font-bold text-slate-100 flex items-center gap-2 font-mono uppercase tracking-wider">
                  <Keyboard className="w-4 h-4 text-emerald-400" />
                  Speed Hotkey Panel
                </h3>
                <p className="text-[10px] text-slate-400">
                  Configure custom triggers to accelerate portfolio management and match navigation.
                </p>
              </div>
              <button
                onClick={() => setShowPanel(false)}
                className="text-slate-500 hover:text-white rounded p-1 transition-all"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2 pt-2 border-t border-slate-800/60 max-h-[300px] overflow-y-auto pr-1">
              {[
                { key: 'navDashboard', label: 'Go to Dashboard' },
                { key: 'navSimulation', label: 'Go to Simulation' },
                { key: 'navLedger', label: 'Go to Ledger' },
                { key: 'navHedging', label: 'Go to Hedging' },
                { key: 'fastHedge', label: 'Trigger Fast Hedge' },
                { key: 'logBet', label: 'Log New Bet (Intake Form)' },
                { key: 'switchProfile', label: 'Switch Active Profile (Cycle)' },
              ].map((shortcut) => {
                const actionKey = shortcut.key as keyof ShortcutConfig;
                const isListening = listeningForAction === actionKey;
                const currentBoundKey = shortcuts[actionKey];

                return (
                  <div
                    key={shortcut.key}
                    className="flex justify-between items-center p-2 rounded-lg bg-slate-950/35 border border-slate-850/50 hover:border-slate-800/80 transition-all font-mono text-xs"
                  >
                    <span className="text-slate-400 text-[11px] font-sans font-medium">{shortcut.label}</span>
                    <button
                      onClick={() => handleRebind(actionKey)}
                      className={`px-3 py-1 text-[11px] font-bold uppercase rounded-md tracking-wider border cursor-pointer transition-all ${
                        isListening
                          ? 'bg-amber-500 text-black border-amber-400 animate-pulse'
                          : 'bg-slate-900 border-slate-800 hover:border-slate-700 text-emerald-400 hover:text-emerald-300 shadow-sm'
                      }`}
                    >
                      {isListening ? 'PRESS ANY KEY' : `[ ${currentBoundKey} ]`}
                    </button>
                  </div>
                );
              })}
            </div>

            <div className="flex gap-2 pt-3 border-t border-slate-850/60 font-mono text-[10px]">
              <button
                onClick={resetToDefault}
                className="flex-1 py-2 rounded-lg bg-slate-950/40 hover:bg-slate-950 border border-slate-850 hover:border-slate-800 text-slate-400 hover:text-white transition-all font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Defaults
              </button>
              <button
                onClick={() => setShowPanel(false)}
                className="flex-1 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold tracking-wide uppercase transition-all flex items-center justify-center gap-1.5 cursor-pointer shadow-md"
              >
                <Save className="w-3.5 h-3.5" />
                Apply Keys
              </button>
            </div>
            
            <p className="text-[9px] text-slate-500 text-center font-mono pt-1">
              Tip: Press <kbd className="text-slate-300">[?]</kbd> anytime outside of inputs to toggle this HUD.
            </p>
          </div>
        </div>
      )}
    </>
  );
}
