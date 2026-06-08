const fs = require('fs');
let file = fs.readFileSync('src/pages/Dashboard.tsx', 'utf8');

// Normalize line endings to avoid CRLF mismatch on multi-line matches
file = file.replace(/\r\n/g, '\n');

// 1. Over/Under Unders
const ouUnderTarget = `                                       <td className="p-4">
                                          <div className="flex flex-col">
                                             <span className="font-bold text-slate-300">{(ou.under * 100).toFixed(1)}%</span>
                                             <span className="text-[10px] text-slate-500 font-mono">Fair Odds: {ou.under > 0 ? (1 / ou.under).toFixed(2) : 'N/A'}</span>
                                          </div>
                                       </td>`;
const ouUnderReplacement = `                                       <td className={\`p-4 transition-all duration-300 \${bestBets?.over_under?.key === 'under_' + ou.line ? 'bg-amber-500/10 border-l-2 border-amber-500 shadow-inner' : ''}\`}>
                                          <div className="flex flex-col relative">
                                             {bestBets?.over_under?.key === 'under_' + ou.line && (
                                                <span className="absolute -top-3.5 -left-1 text-[8px] text-amber-500 font-extrabold flex items-center gap-0.5 animate-pulse uppercase">
                                                   <Star className="w-2.5 h-2.5 fill-current" /> Best Under EV
                                                </span>
                                             )}
                                             <span className="font-bold text-slate-300">{(ou.under * 100).toFixed(1)}%</span>
                                             <span className="text-[10px] text-slate-500">Fair Odds: {ou.under > 0 ? (1 / ou.under).toFixed(2) : 'N/A'}</span>
                                          </div>
                                       </td>`;

// Let's also check if without font-mono is present:
const ouUnderTargetNoFontMono = `                                       <td className="p-4">
                                          <div className="flex flex-col">
                                             <span className="font-bold text-slate-300">{(ou.under * 100).toFixed(1)}%</span>
                                             <span className="text-[10px] text-slate-500">Fair Odds: {ou.under > 0 ? (1 / ou.under).toFixed(2) : 'N/A'}</span>
                                          </div>
                                       </td>`;

if (file.includes(ouUnderTarget)) {
   file = file.replace(ouUnderTarget, ouUnderReplacement);
   console.log('ouUnderTarget replaced successfully!');
} else if (file.includes(ouUnderTargetNoFontMono)) {
   file = file.replace(ouUnderTargetNoFontMono, ouUnderReplacement);
   console.log('ouUnderTargetNoFontMono replaced successfully!');
} else {
   console.log('UNABLE TO MATCH ouUnderTarget');
}

// 2. Over/Under Overs
const ouOverTarget = `                                       <td className="p-4 text-right">
                                          <div className="flex flex-col items-end">
                                             <span className="font-bold text-blue-400">{(ou.over * 100).toFixed(1)}%</span>
                                             <span className="text-[10px] text-slate-500">Fair Odds: {ou.over > 0 ? (1 / ou.over).toFixed(2) : 'N/A'}</span>
                                          </div>
                                       </td>`;
const ouOverReplacement = `                                       <td className={\`p-4 text-right transition-all duration-300 \${bestBets?.over_under?.key === 'over_' + ou.line ? 'bg-amber-500/10 border-r-2 border-amber-500 shadow-inner' : ''}\`}>
                                          <div className="flex flex-col items-end relative">
                                             {bestBets?.over_under?.key === 'over_' + ou.line && (
                                                <span className="absolute -top-3.5 -right-1 text-[8px] text-amber-500 font-extrabold flex items-center gap-0.5 animate-pulse uppercase">
                                                   Best Over EV <Star className="w-2.5 h-2.5 fill-current" />
                                                </span>
                                             )}
                                             <span className="font-bold text-blue-400">{(ou.over * 100).toFixed(1)}%</span>
                                             <span className="text-[10px] text-slate-500">Fair Odds: {ou.over > 0 ? (1 / ou.over).toFixed(2) : 'N/A'}</span>
                                          </div>
                                       </td>`;

if (file.includes(ouOverTarget)) {
   file = file.replace(ouOverTarget, ouOverReplacement);
   console.log('ouOverTarget replaced successfully!');
} else {
   console.log('UNABLE TO MATCH ouOverTarget');
}

// 3. Asian O/U Overs
const asianOuOverTarget = `                                       <td className="p-4 text-emerald-400">{(aou.overWinFull * 100).toFixed(1)}%</td>
                                       <td className="p-4 text-emerald-500">{(aou.overWinHalf * 100).toFixed(1)}%</td>`;
const asianOuOverReplacement = `                                       <td className={\`p-4 text-emerald-400 transition-all duration-300 \${bestBets?.asian_ou?.key === 'over_' + aou.line ? 'bg-amber-500/10 font-bold border-y border-amber-500/30' : ''}\`}>{(aou.overWinFull * 100).toFixed(1)}%</td>
                                       <td className={\`p-4 text-emerald-500 transition-all duration-300 \${bestBets?.asian_ou?.key === 'over_' + aou.line ? 'bg-amber-500/10 font-bold border-y border-amber-500/30' : ''}\`}>{(aou.overWinHalf * 100).toFixed(1)}%</td>`;

if (file.includes(asianOuOverTarget)) {
   file = file.replace(asianOuOverTarget, asianOuOverReplacement);
   console.log('asianOuOverTarget replaced successfully!');
} else {
   console.log('UNABLE TO MATCH asianOuOverTarget');
}

// 4. Asian O/U Unders
const asianOuUnderTarget = `                                       <td className="p-4 text-rose-500">{(aou.underWinHalf * 100).toFixed(1)}%</td>
                                       <td className="p-4 text-rose-400">{(aou.underWinFull * 100).toFixed(1)}%</td>`;
const asianOuUnderReplacement = `                                       <td className={\`p-4 text-rose-500 transition-all duration-300 \${bestBets?.asian_ou?.key === 'under_' + aou.line ? 'bg-amber-500/10 font-bold border-y border-amber-500/30' : ''}\`}>{(aou.underWinHalf * 100).toFixed(1)}%</td>
                                       <td className={\`p-4 text-rose-400 transition-all duration-300 \${bestBets?.asian_ou?.key === 'under_' + aou.line ? 'bg-amber-500/10 font-bold border-y border-amber-500/30' : ''}\`}>{(aou.underWinFull * 100).toFixed(1)}%</td>`;

if (file.includes(asianOuUnderTarget)) {
   file = file.replace(asianOuUnderTarget, asianOuUnderReplacement);
   console.log('asianOuUnderTarget replaced successfully!');
} else {
   console.log('UNABLE TO MATCH asianOuUnderTarget');
}

// 5. Asian Handicap Homes
const asianHcHomeTarget = `                                       <td className="p-4 text-emerald-400">{(ah.homeWinFull * 100).toFixed(1)}%</td>
                                       <td className="p-4 text-emerald-500">{(ah.homeWinHalf * 100).toFixed(1)}%</td>`;
const asianHcHomeReplacement = `                                       <td className={\`p-4 text-emerald-400 transition-all duration-300 \${bestBets?.asian_handicap?.key === 'home_' + ah.line ? 'bg-amber-500/10 font-bold border-y border-amber-500/30' : ''}\`}>{(ah.homeWinFull * 100).toFixed(1)}%</td>
                                       <td className={\`p-4 text-emerald-500 transition-all duration-300 \${bestBets?.asian_handicap?.key === 'home_' + ah.line ? 'bg-amber-500/10 font-bold border-y border-amber-500/30' : ''}\`}>{(ah.homeWinHalf * 100).toFixed(1)}%</td>`;

if (file.includes(asianHcHomeTarget)) {
   file = file.replace(asianHcHomeTarget, asianHcHomeReplacement);
   console.log('asianHcHomeTarget replaced successfully!');
} else {
   console.log('UNABLE TO MATCH asianHcHomeTarget');
}

// 6. Asian Handicap Aways
const asianHcAwayTarget = `                                       <td className="p-4 text-rose-500">{(ah.awayWinHalf * 100).toFixed(1)}%</td>
                                       <td className="p-4 text-rose-400">{(ah.awayWinFull * 100).toFixed(1)}%</td>`;
const asianHcAwayReplacement = `                                       <td className={\`p-4 text-rose-500 transition-all duration-300 \${bestBets?.asian_handicap?.key === 'away_' + ah.line ? 'bg-amber-500/10 font-bold border-y border-amber-500/30' : ''}\`}>{(ah.awayWinHalf * 100).toFixed(1)}%</td>
                                       <td className={\`p-4 text-rose-400 transition-all duration-300 \${bestBets?.asian_handicap?.key === 'away_' + ah.line ? 'bg-amber-500/10 font-bold border-y border-amber-500/30' : ''}\`}>{(ah.awayWinFull * 100).toFixed(1)}%</td>`;

if (file.includes(asianHcAwayTarget)) {
   file = file.replace(asianHcAwayTarget, asianHcAwayReplacement);
   console.log('asianHcAwayTarget replaced successfully!');
} else {
   console.log('UNABLE TO MATCH asianHcAwayTarget');
}

fs.writeFileSync('src/pages/Dashboard.tsx', file, 'utf8');
console.log('Completed highlights upgrade on Dashboard.tsx successfully!');
