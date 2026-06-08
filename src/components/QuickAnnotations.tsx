import React, { useState, useEffect } from 'react';
import { Edit3, X, Trash2, Clipboard, ChevronDown, ChevronUp, Clock, Check } from 'lucide-react';

interface Annotation {
  id: string;
  note: string;
  timestamp: string;
  matchName: string;
}

interface QuickAnnotationsProps {
  activeMatchName?: string;
}

export function QuickAnnotations({ activeMatchName }: QuickAnnotationsProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [noteText, setNoteText] = useState('');
  const [annotations, setAnnotations] = useState<Annotation[]>([]);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Load from localStorage on mount
  useEffect(() => {
    const saved = localStorage.getItem('vortex_annotations');
    if (saved) {
      try {
        setAnnotations(JSON.parse(saved));
      } catch (e) {
        console.error('Failed to parse annotations', e);
      }
    }
  }, []);

  // Save to localStorage whenever list changes
  const saveNotes = (updated: Annotation[]) => {
    setAnnotations(updated);
    localStorage.setItem('vortex_annotations', JSON.stringify(updated));
  };

  const handleSaveNote = (e: React.FormEvent) => {
    e.preventDefault();
    if (!noteText.trim()) return;

    const newNote: Annotation = {
      id: 'note_' + Date.now() + '_' + Math.random().toString(36).substr(2, 4),
      note: noteText.trim(),
      timestamp: new Date().toLocaleTimeString('en-US', { hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit' }),
      matchName: activeMatchName || 'General Observation',
    };

    saveNotes([newNote, ...annotations]);
    setNoteText('');

    // Trigger subtle click audio feedback
    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (AudioCtx) {
        const ctx = new AudioCtx();
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.frequency.setValueAtTime(650, ctx.currentTime);
        gain.gain.setValueAtTime(0.02, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.1);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start();
        osc.stop(ctx.currentTime + 0.1);
      }
    } catch {}
  };

  const handleDeleteNote = (id: string) => {
    saveNotes(annotations.filter((n) => n.id !== id));
  };

  const handleCopyNote = (id: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1200);
  };

  const clearAllNote = () => {
    if (confirm('Clear all observations permanently?')) {
      saveNotes([]);
    }
  };

  return (
    <div className="fixed bottom-6 right-6 z-40 font-mono text-xs select-none">
      {/* Collapsed floating badge */}
      {!isOpen && (
        <button
          onClick={() => setIsOpen(true)}
          className="flex items-center gap-1.5 px-3 py-2.5 bg-slate-900/90 border border-slate-800 text-slate-300 hover:text-white rounded-full shadow-xl hover:shadow-[0_0_15px_rgba(245,158,11,0.08)] backdrop-blur transition-all active:scale-95 cursor-pointer font-bold uppercase tracking-wider text-[10px]"
        >
          <Edit3 className="w-4 h-4 text-amber-500 animate-pulse" />
          <span>Quick Annotations</span>
          {annotations.length > 0 && (
            <span className="bg-amber-500 text-slate-950 font-bold px-1.5 py-0.2 rounded-full text-[8px]">
              {annotations.length}
            </span>
          )}
        </button>
      )}

      {/* Expanded Notepad block */}
      {isOpen && (
        <div className="w-[300px] sm:w-[320px] bg-slate-900/95 border border-slate-800 rounded-2xl shadow-2xl overflow-hidden backdrop-blur-md flex flex-col max-h-[380px] animate-in slide-in-from-bottom duration-200">
          {/* Header */}
          <div className="bg-slate-950 p-3.5 border-b border-slate-855 flex items-center justify-between select-none">
            <div className="flex items-center gap-2">
              <Edit3 className="w-3.5 h-3.5 text-amber-500" />
              <div>
                <span className="text-[10px] font-bold text-white uppercase tracking-wider block">Trade Notes Notepad</span>
                <span className="text-[8px] text-slate-500 block truncate max-w-[150px]">{activeMatchName || 'No Match Active'}</span>
              </div>
            </div>
            <div className="flex items-center gap-1">
              {annotations.length > 0 && (
                <button
                  onClick={clearAllNote}
                  className="text-[8px] uppercase tracking-wider text-slate-500 hover:text-rose-400 font-bold hover:bg-slate-900/60 transition-all px-1.5 py-0.5 rounded cursor-pointer"
                  title="Clear all"
                >
                  Clear
                </button>
              )}
              <button
                onClick={() => setIsOpen(false)}
                className="text-slate-500 hover:text-white p-1 rounded transition-all cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Form */}
          <form onSubmit={handleSaveNote} className="p-3 bg-slate-950/20 border-b border-slate-855 space-y-2 shrink-0">
            <textarea
              value={noteText}
              onChange={(e) => setNoteText(e.target.value)}
              placeholder="Jot down match sentiment observations/triggers correlating with wagers..."
              rows={2}
              maxLength={200}
              className="w-full bg-slate-950 rounded-lg p-2 border border-slate-850 focus:border-amber-500 focus:ring-0 text-slate-100 text-[10px] font-normal font-sans tracking-wide leading-relaxed outline-none resize-none placeholder:text-slate-655"
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  handleSaveNote(e);
                }
              }}
            />
            <div className="flex justify-between items-center text-[8px] text-slate-500 select-none">
              <span>Press Enter to save</span>
              <button
                type="submit"
                disabled={!noteText.trim()}
                className="px-2.5 py-1 rounded bg-amber-500 hover:bg-amber-400 disabled:opacity-30 disabled:hover:bg-amber-500 text-slate-950 font-bold uppercase tracking-wider transition-all cursor-pointer select-none"
              >
                Log note
              </button>
            </div>
          </form>

          {/* List of notes */}
          <div className="flex-1 overflow-y-auto p-3 space-y-2.5 max-h-[180px]">
            {annotations.length === 0 ? (
              <div className="text-center py-6 text-slate-500 font-sans text-[10px] select-none leading-relaxed">
                No active observations entered.<br />Jot down real-time alerts or live commentary correlation triggers.
              </div>
            ) : (
              annotations.map((item) => (
                <div
                  key={item.id}
                  className="p-2.5 rounded-lg bg-slate-950/40 border border-slate-850 hover:border-slate-810 group transition-all space-y-1 relative"
                >
                  <div className="flex justify-between items-center text-[8px] text-slate-550 select-none border-b border-slate-900/50 pb-1 mb-1">
                    <span className="font-bold flex items-center gap-1 text-slate-400">
                      <Clock className="w-2.5 h-2.5 text-amber-500/85" />
                      {item.timestamp}
                    </span>
                    <span className="truncate max-w-[110px] text-slate-500" title={item.matchName}>
                      {item.matchName}
                    </span>
                  </div>
                  
                  <p className="text-slate-200 text-[10px] font-sans selection:bg-amber-500/20 leading-relaxed break-words whitespace-pre-wrap">
                    {item.note}
                  </p>

                  {/* Actions overlay hover */}
                  <div className="absolute right-1.5 bottom-1.5 flex gap-1 items-center opacity-0 group-hover:opacity-100 transition-opacity">
                    <button
                      onClick={() => handleCopyNote(item.id, `[${item.timestamp} - ${item.matchName}] ${item.note}`)}
                      className="p-1 rounded bg-slate-950 hover:bg-slate-800 text-slate-400 hover:text-white transition-all cursor-pointer"
                      title="Copy note"
                    >
                      {copiedId === item.id ? (
                        <Check className="w-2.5 h-2.5 text-emerald-400" />
                      ) : (
                        <Clipboard className="w-2.5 h-2.5" />
                      )}
                    </button>
                    <button
                      onClick={() => handleDeleteNote(item.id)}
                      className="p-1 rounded bg-slate-950 hover:bg-slate-800 text-slate-400 hover:text-rose-450 transition-all cursor-pointer"
                      title="Delete note"
                    >
                      <Trash2 className="w-2.5 h-2.5" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
export default QuickAnnotations;
