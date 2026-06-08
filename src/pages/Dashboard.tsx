import React, { useState, useEffect } from "react";
import { MatchData } from "../types";
import { calculateDixonColesProbabilities } from "../lib/math";
import {
  Play,
  FileJson,
  Loader2,
  Gauge,
  TrendingUp,
  Search,
  ShieldAlert,
  Timer,
  RefreshCw,
  Pause,
  Play as PlayIcon,
  Award,
  Layers,
  Percent,
  Flame,
  Star,
  Crown,
  Activity,
} from "lucide-react";
import { RiskExposureChart } from "../components/RiskExposureChart";
import { MarketCorrelationHeatmap } from "../components/MarketCorrelationHeatmap";
import { appDb } from "../lib/db";
import { VolatilityGauge } from "../components/VolatilityGauge";
import { QuickAnnotations } from "../components/QuickAnnotations";

export default function Dashboard() {
  const [rawData, setRawData] = useState("");
  const [dailySummary, setDailySummary] = useState<{
    pnl: number;
    tradesCount: number;
    avgStake: number;
  }>({
    pnl: 0,
    tradesCount: 0,
    avgStake: 0,
  });
  const [loading, setLoading] = useState(false);
  const [parsedData, setParsedData] = useState<MatchData | null>(null);
  const [probabilitiesState, setProbabilities] = useState<any | null>(null);
  const [baselineProbabilities, setBaselineProbabilities] = useState<
    any | null
  >(null);
  const [activeMarketTab, setActiveMarketTab] = useState<
    | "1x2"
    | "btts"
    | "correct_score"
    | "over_under"
    | "asian_ou"
    | "asian_handicap"
  >("1x2");

  // Web Audio alert play sound helper
  const playVelocityAlertSound = () => {
    try {
      const AudioCtx =
        window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();

      const playBeep = (freq: number, start: number, duration: number) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(freq, start);
        gain.gain.setValueAtTime(0.08, start);
        gain.gain.exponentialRampToValueAtTime(0.001, start + duration);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(start);
        osc.stop(start + duration);
      };

      playBeep(880, ctx.currentTime, 0.12);
      playBeep(1100, ctx.currentTime + 0.15, 0.22);
    } catch (e) {
      console.error("Audio trigger issue:", e);
    }
  };

  const [tradeAlertToast, setTradeAlertToast] = useState<{
    name: string;
    key: string;
    prob: number;
    odds: number;
    edge: number;
    type: string;
  } | null>(null);

  const [tradingPerformance, setTradingPerformance] = useState<{
    totalTrades: number;
    wonTrades: number;
    lostTrades: number;
    winLossRatio: number;
    winRate: number;
    totalProfit: number;
    roi: number;
  }>({
    totalTrades: 0,
    wonTrades: 0,
    lostTrades: 0,
    winLossRatio: 0,
    winRate: 0,
    totalProfit: 0,
    roi: 0,
  });

  const loadPerformanceMetrics = async () => {
    try {
      const records = await appDb.getTransactions();
      const transactions = records.filter(
        (r) => !r.id || !r.id.startsWith("profile_meta__"),
      );
      const settled = transactions.filter(
        (t) => t.result === "won" || t.result === "lost",
      );
      const won = settled.filter((t) => t.result === "won").length;
      const lost = settled.filter((t) => t.result === "lost").length;
      const totalProfit = transactions.reduce(
        (acc, t) => acc + (Number(t.netProfit) || 0),
        0,
      );
      const totalStaked = transactions.reduce(
        (acc, t) => acc + Number(t.stake),
        0,
      );

      setTradingPerformance({
        totalTrades: transactions.length,
        wonTrades: won,
        lostTrades: lost,
        winLossRatio: lost > 0 ? parseFloat((won / lost).toFixed(2)) : won,
        winRate:
          settled.length > 0
            ? parseFloat(((won / settled.length) * 100).toFixed(1))
            : 0,
        totalProfit,
        roi:
          totalStaked > 0
            ? parseFloat(((totalProfit / totalStaked) * 100).toFixed(2))
            : 0,
      });

      // Daily ledger Summary Calculations
      const todayStr = new Date().toISOString().split('T')[0];
      const todayTxns = transactions.filter(t => {
        if (!t.dateTime) return false;
        try {
          return t.dateTime.startsWith(todayStr);
        } catch {
          return false;
        }
      });
      const todayPnL = todayTxns.reduce((acc, t) => acc + (Number(t.netProfit) || 0), 0);
      const todayTradesCount = todayTxns.length;
      const todayTotalStake = todayTxns.reduce((acc, t) => acc + (Number(t.stake) || 0), 0);
      const todayAvgStake = todayTradesCount > 0 ? parseFloat((todayTotalStake / todayTradesCount).toFixed(2)) : 0;

      setDailySummary({
        pnl: todayPnL,
        tradesCount: todayTradesCount,
        avgStake: todayAvgStake,
      });
    } catch (e) {
      console.error("Metrics hydration failed:", e);
    }
  };

  // User model setting toggle: Raw baseline stats vs AI Sentiment adjusted view
  const [predictionViewMode, setPredictionViewMode] = useState<
    "raw" | "sentiment"
  >("sentiment");

  // Internal high-fidelity system logs dictionary
  const [systemLogs, setSystemLogs] = useState<
    Array<{
      id: string;
      timestamp: string;
      level: "info" | "warn" | "error";
      message: string;
      details?: string;
    }>
  >([]);

  const logStep = (
    level: "info" | "warn" | "error",
    message: string,
    details?: string,
  ) => {
    const newLog = {
      id: Math.random().toString(36).substring(2, 9),
      timestamp: new Date().toLocaleTimeString(),
      level,
      message,
      details,
    };
    setSystemLogs((prev) => [newLog, ...prev]);
    console.log(`[${level.toUpperCase()}] ${message}`, details || "");
  };

  const probabilities =
    predictionViewMode === "raw" && baselineProbabilities
      ? baselineProbabilities
      : probabilitiesState;

  // New states
  const [sentiment, setSentiment] = useState<string>("");
  const [sentimentLoading, setSentimentLoading] = useState(false);

  const [newsQuery, setNewsQuery] = useState("");
  const [newsResult, setNewsResult] = useState<string>("");
  const [newsLoading, setNewsLoading] = useState(false);
  const [newsError, setNewsError] = useState<string | null>(null);
  const [parseError, setParseError] = useState<string | null>(null);
  const [activeNoticeMessage, setActiveNoticeMessage] = useState<string | null>(
    null,
  );

  // High-fidelity active news modifiers state for Dixon-Coles adjustments
  const [newsModifiers, setNewsModifiers] = useState<any | null>(null);

  // Dynamic Tactical Velocity / Speed Metrics (Home and Away)
  const [attackSpeedHome, setAttackSpeedHome] = useState<number>(72);
  const [attackSpeedAway, setAttackSpeedAway] = useState<number>(65);
  const [shotSpeedHome, setShotSpeedHome] = useState<number>(92);
  const [shotSpeedAway, setShotSpeedAway] = useState<number>(88);
  const [highVelocityToast, setHighVelocityToast] = useState<{
    id: string;
    team: string;
    metric: string;
    value: number;
    limit: number;
  } | null>(null);

  // Hydrate states from localStorage on initialization to prevent data wipe-out
  useEffect(() => {
    logStep("info", "Sports Betting AI system booting...");
    logStep("info", "Dixon-Coles bivariate calculations thread: RUNNING.");
    try {
      const storedMatch = localStorage.getItem("activeParsedMatch");
      if (storedMatch) {
        const parsed = JSON.parse(storedMatch);
        setParsedData(parsed);
        logStep(
          "info",
          `Retrieved cached parsed matchup: ${parsed?.metadata?.matchDisplayName || "Match"}`,
        );
        if (parsed?.metadata?.homeTeam && parsed?.metadata?.awayTeam) {
          setNewsQuery(
            `${parsed.metadata.homeTeam} vs ${parsed.metadata.awayTeam} tactical news injuries`,
          );
        }
      } else {
        logStep("warn", "No cached parsed fixture found in local memory.");
      }
      const storedSentiment = localStorage.getItem("activeSentiment");
      if (storedSentiment) {
        setSentiment(storedSentiment);
        logStep("info", "Retrieved cached NLP Market Sentiment summary.");
      }
      const storedNewsResult = localStorage.getItem("activeNewsResult");
      if (storedNewsResult) {
        setNewsResult(storedNewsResult);
      }
      const storedModifiers = localStorage.getItem("activeNewsModifiers");
      if (storedModifiers) {
        setNewsModifiers(JSON.parse(storedModifiers));
        logStep("info", "Retrieved active NLP team news modifiers.");
      }
      const storedNotice = localStorage.getItem("activeNoticeMessage");
      if (storedNotice) {
        setActiveNoticeMessage(storedNotice);
      }
      const storedAH = localStorage.getItem("activeSpeedAH");
      if (storedAH) setAttackSpeedHome(parseInt(storedAH));
      const storedAA = localStorage.getItem("activeSpeedAA");
      if (storedAA) setAttackSpeedAway(parseInt(storedAA));
      const storedSH = localStorage.getItem("activeSpeedSH");
      if (storedSH) setShotSpeedHome(parseInt(storedSH));
      const storedSA = localStorage.getItem("activeSpeedSA");
      if (storedSA) setShotSpeedAway(parseInt(storedSA));
    } catch (e: any) {
      console.error("Local storage state recovery error:", e);
      logStep(
        "error",
        "State restoration from local storage failed.",
        e?.message || String(e),
      );
    }
  }, []);

  // Audio Alert Service for High Priority Shifts & Stop Loss Triggers
  const playAudioAlert = (type: "shift" | "stop-loss" | "success") => {
    try {
      const AudioCtx =
        window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();

      const playBeep = (
        freq: number,
        start: number,
        duration: number,
        typeSound: "sine" | "sawtooth" | "triangle" = "sine",
      ) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = typeSound;
        osc.frequency.setValueAtTime(freq, start);
        gain.gain.setValueAtTime(0.08, start);
        gain.gain.exponentialRampToValueAtTime(0.001, start + duration);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(start);
        osc.stop(start + duration);
      };

      if (type === "shift") {
        playBeep(523.25, ctx.currentTime, 0.25, "sawtooth");
        playBeep(659.25, ctx.currentTime + 0.3, 0.35, "sawtooth");
      } else if (type === "stop-loss") {
        playBeep(330.0, ctx.currentTime, 0.4, "sawtooth");
        playBeep(261.63, ctx.currentTime + 0.45, 0.5, "sawtooth");
      } else if (type === "success") {
        playBeep(880, ctx.currentTime, 0.1, "sine");
        playBeep(1320, ctx.currentTime + 0.12, 0.25, "sine");
      }
    } catch (e) {
      console.error("Audio trigger issue:", e);
    }
  };

  const [successToast, setSuccessToast] = useState<string | null>(null);

  const handleExecuteQuickTrade = async (betName: string, oddsVal: number) => {
    try {
      const activeProfileId =
        localStorage.getItem("activeProfileId") || "profile_meta__1";
      const stakeVal = 500; // flat trade wager sizes

      const newTxn: any = {
        id:
          "txn_" +
          Date.now().toString() +
          "_" +
          Math.random().toString(36).substr(2, 4),
        profileId: activeProfileId,
        type: "transaction",
        bookmaker: "BirdNiger",
        market: betName,
        targetOdds: oddsVal,
        stake: stakeVal,
        dateTime: new Date().toISOString(),
        result: "pending",
        netProfit: 0,
      };

      await appDb.saveTransaction(newTxn);
      playAudioAlert("success");
      setSuccessToast(`${betName} @${oddsVal}`);

      // Emit event for real-time synchronization
      window.dispatchEvent(new CustomEvent("new-trade-executed"));

      setTimeout(() => {
        setSuccessToast(null);
      }, 4000);
    } catch (e) {
      console.error("Direct wager submission failed:", e);
    }
  };

  useEffect(() => {
    loadPerformanceMetrics();
    const handleSync = () => {
      loadPerformanceMetrics();
    };
    window.addEventListener("new-trade-executed", handleSync);
    return () => {
      window.removeEventListener("new-trade-executed", handleSync);
    };
  }, []);

  // Monitor Stop Loss trigger breach states from localStorage in real-time
  useEffect(() => {
    const checkStopLoss = () => {
      const dailyUnits = parseFloat(
        localStorage.getItem("activeProfile_dailyLoss") || "0",
      );
      const drawdownPct = parseFloat(
        localStorage.getItem("activeProfile_drawdown") || "0",
      );

      if (dailyUnits >= 3.0 || drawdownPct >= 30.0) {
        playAudioAlert("stop-loss");
        logStep(
          "error",
          `CIRCUIT BREAKER: Stop-loss breached (Loss: ${dailyUnits} units, Drawdown: ${drawdownPct}%).`,
        );
      }
    };

    const interval = setInterval(checkStopLoss, 10000);
    checkStopLoss();
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    if (bestBets && bestBets.overall && bestBets.overall.edge >= 0.12) {
      const overall = bestBets.overall;
      setTradeAlertToast({
        name: overall.name,
        key: overall.key,
        prob: overall.prob,
        odds: overall.odds,
        edge: overall.edge,
        type: overall.type,
      });
      playAudioAlert("shift");
    } else {
      setTradeAlertToast(null);
    }
  }, [probabilitiesState, baselineProbabilities]);

  const getHomeAdjXG = () => {
    if (!parsedData || !newsModifiers) return 0;
    const baseXG = parsedData.statistics.homeExpectedGoals;
    const fatigue = Math.max(0.92, 1.0 - (newsModifiers.home.fatigueTax || 0));
    const relaxation =
      (newsModifiers.home.motivationFactor || 0) < 0.35 ||
      newsModifiers.home.tacticalPosture === "Management Strategies"
        ? 0.86
        : 1.0;
    const injuryAtt =
      newsModifiers.home.injuryCriticality === "primary playmakers"
        ? 0.88
        : 1.0;
    const injuryDef =
      newsModifiers.away.injuryCriticality === "defensive anchors" ? 1.12 : 1.0;
    const value =
      baseXG *
      fatigue *
      (newsModifiers.home.pedigreeMultiplier || 1.0) *
      (1.0 + (newsModifiers.home.motivationFactor || 0) * 0.16) *
      (1.0 + (newsModifiers.home.sentimentScore || 0) * 0.12) *
      relaxation *
      injuryAtt *
      injuryDef;
    return Math.max(0.1, value);
  };

  const getAwayAdjXG = () => {
    if (!parsedData || !newsModifiers) return 0;
    const baseXG = parsedData.statistics.awayExpectedGoals;
    const fatigue = Math.max(0.92, 1.0 - (newsModifiers.away.fatigueTax || 0));
    const relaxation =
      (newsModifiers.away.motivationFactor || 0) < 0.35 ||
      newsModifiers.away.tacticalPosture === "Management Strategies"
        ? 0.86
        : 1.0;
    const injuryAtt =
      newsModifiers.away.injuryCriticality === "primary playmakers"
        ? 0.88
        : 1.0;
    const injuryDef =
      newsModifiers.home.injuryCriticality === "defensive anchors" ? 1.12 : 1.0;
    const value =
      baseXG *
      fatigue *
      (newsModifiers.away.pedigreeMultiplier || 1.0) *
      (1.0 + (newsModifiers.away.motivationFactor || 0) * 0.16) *
      (1.0 + (newsModifiers.away.sentimentScore || 0) * 0.12) *
      relaxation *
      injuryAtt *
      injuryDef;
    return Math.max(0.1, value);
  };

  // Reactive expected goals predictive calculations engine
  useEffect(() => {
    if (
      !parsedData?.statistics?.homeExpectedGoals ||
      !parsedData?.statistics?.awayExpectedGoals
    )
      return;

    // Standard baseline values for attack speed/shot speed are 72 / 92 (home) and 65 / 88 (away)
    // We calculate modular multipliers Centered around those targets:
    const homeAttackMult = 1.0 + (attackSpeedHome - 72) * 0.005;
    const awayAttackMult = 1.0 + (attackSpeedAway - 65) * 0.005;
    const homeShotMult = 1.0 + (shotSpeedHome - 92) * 0.004;
    const awayShotMult = 1.0 + (shotSpeedAway - 88) * 0.004;

    const modifiedHomeXG = Math.max(
      0.1,
      parsedData.statistics.homeExpectedGoals * homeAttackMult * homeShotMult,
    );
    const modifiedAwayXG = Math.max(
      0.1,
      parsedData.statistics.awayExpectedGoals * awayAttackMult * awayShotMult,
    );

    const base = calculateDixonColesProbabilities(
      modifiedHomeXG,
      modifiedAwayXG,
      undefined,
    );
    setBaselineProbabilities(base);

    const probs = calculateDixonColesProbabilities(
      modifiedHomeXG,
      modifiedAwayXG,
      newsModifiers || undefined,
    );
    setProbabilities(probs);
  }, [
    parsedData,
    newsModifiers,
    attackSpeedHome,
    attackSpeedAway,
    shotSpeedHome,
    shotSpeedAway,
  ]);

  // Analytics Engine: Discrepancy Finder for Best Winnable & Profitable Bets
  const getBestBets = () => {
    if (!probabilities || !parsedData) return null;

    const base = baselineProbabilities || probabilities;
    const marketOdds = parsedData.marketOdds || {
      oddsHome: 2.1,
      oddsDraw: 3.2,
      oddsAway: 3.4,
      oddsOver25: 1.85,
      oddsUnder25: 1.85,
    };
    const homeTeam = parsedData.metadata.homeTeam || "Home";
    const awayTeam = parsedData.metadata.awayTeam || "Away";

    const bets: any = {};

    // Helper for synthetic odds if not provided in marketOdds
    const hWinOdds = marketOdds.oddsHome || 0.94 / Math.max(0.01, base.homeWin);
    const drawWinOdds = marketOdds.oddsDraw || 0.94 / Math.max(0.01, base.draw);
    const aWinOdds = marketOdds.oddsAway || 0.94 / Math.max(0.01, base.awayWin);

    const candidates1X2 = [
      {
        name: `${homeTeam} Win`,
        key: "home",
        prob: probabilities.homeWin,
        odds: hWinOdds,
        type: "1x2",
      },
      {
        name: "Draw",
        key: "draw",
        prob: probabilities.draw,
        odds: drawWinOdds,
        type: "1x2",
      },
      {
        name: `${awayTeam} Win`,
        key: "away",
        prob: probabilities.awayWin,
        odds: aWinOdds,
        type: "1x2",
      },
      {
        name: `${homeTeam} or Draw (1X)`,
        key: "1X",
        prob: probabilities.homeWin + probabilities.draw,
        odds:
          (1 / (1 / Math.max(0.1, hWinOdds) + 1 / Math.max(0.1, drawWinOdds))) *
          0.95,
        type: "1x2",
      },
      {
        name: `${homeTeam} or ${awayTeam} (12)`,
        key: "12",
        prob: probabilities.homeWin + probabilities.awayWin,
        odds:
          (1 / (1 / Math.max(0.1, hWinOdds) + 1 / Math.max(0.1, aWinOdds))) *
          0.95,
        type: "1x2",
      },
      {
        name: `${awayTeam} or Draw (X2)`,
        key: "X2",
        prob: probabilities.awayWin + probabilities.draw,
        odds:
          (1 / (1 / Math.max(0.1, aWinOdds) + 1 / Math.max(0.1, drawWinOdds))) *
          0.95,
        type: "1x2",
      },
    ].map((c) => ({
      ...c,
      edge: c.prob * c.odds - 1,
    }));

    // Find best 1X2 bet
    const scored1x2 = candidates1X2.map((c) => {
      const multiplier = c.edge > 0 ? 1.0 + c.edge * 1.5 : 1.0 + c.edge;
      return { ...c, score: c.prob * multiplier };
    });
    scored1x2.sort((a, b) => b.score - a.score);
    bets["1x2"] = scored1x2[0];

    // BTTS Market
    const bttsYesOdds = marketOdds.oddsOver25
      ? marketOdds.oddsOver25 * 0.98
      : 0.94 / Math.max(0.01, base.bothTeamsToScore.yes);
    const bttsNoOdds = marketOdds.oddsUnder25
      ? marketOdds.oddsUnder25 * 1.06
      : 0.94 / Math.max(0.01, base.bothTeamsToScore.no);

    const candidatesBTTS = [
      {
        name: "BTTS - Yes",
        key: "yes",
        prob: probabilities.bothTeamsToScore.yes,
        odds: bttsYesOdds,
        edge: probabilities.bothTeamsToScore.yes * bttsYesOdds - 1,
        type: "btts",
      },
      {
        name: "BTTS - No",
        key: "no",
        prob: probabilities.bothTeamsToScore.no,
        odds: bttsNoOdds,
        edge: probabilities.bothTeamsToScore.no * bttsNoOdds - 1,
        type: "btts",
      },
    ];
    const scoredBTTS = candidatesBTTS.map((c) => {
      const multiplier = c.edge > 0 ? 1.0 + c.edge * 1.5 : 1.0 + c.edge;
      return { ...c, score: c.prob * multiplier };
    });
    scoredBTTS.sort((a, b) => b.score - a.score);
    bets["btts"] = scoredBTTS[0];

    // Correct Scores
    const sortedCS = [...probabilities.correctScores].sort(
      (a, b) => b.prob - a.prob,
    );
    const bestCS = sortedCS[0];
    const baseCS =
      base.correctScores.find((c: any) => c.score === bestCS.score) || bestCS;
    const csOdds = 0.82 / Math.max(0.005, baseCS.prob);
    bets["correct_score"] = {
      name: `Score: ${bestCS.score}`,
      key: bestCS.score,
      prob: bestCS.prob,
      odds: csOdds,
      edge: bestCS.prob * csOdds - 1,
      type: "correct_score",
    };

    // Over / Under
    const candidatesOU: any[] = [];
    probabilities.overUnder.forEach((ou: any) => {
      const baseOU = base.overUnder.find((b: any) => b.line === ou.line) || ou;
      let overOdds = 0.94 / Math.max(0.01, baseOU.over);
      let underOdds = 0.94 / Math.max(0.01, baseOU.under);
      if (ou.line === 2.5) {
        if (marketOdds.oddsOver25) overOdds = marketOdds.oddsOver25;
        if (marketOdds.oddsUnder25) underOdds = marketOdds.oddsUnder25;
      }
      candidatesOU.push({
        name: `Over ${ou.line}`,
        key: `over_${ou.line}`,
        prob: ou.over,
        odds: overOdds,
        edge: ou.over * overOdds - 1,
        line: ou.line,
        side: "over",
        type: "over_under",
      });
      candidatesOU.push({
        name: `Under ${ou.line}`,
        key: `under_${ou.line}`,
        prob: ou.under,
        odds: underOdds,
        edge: ou.under * underOdds - 1,
        line: ou.line,
        side: "under",
        type: "over_under",
      });
    });

    // Filter liquid lines (1.5 - 4.5) to avoid extremities
    const filteredOU = candidatesOU.filter(
      (c) => c.line >= 1.5 && c.line <= 4.5 && c.prob > 0.15 && c.prob < 0.85,
    );
    const scoredOU = (filteredOU.length > 0 ? filteredOU : candidatesOU).map(
      (c) => {
        const multiplier = c.edge > 0 ? 1.0 + c.edge * 2.0 : 1.0 + c.edge;
        return { ...c, score: c.prob * multiplier };
      },
    );
    scoredOU.sort((a, b) => b.score - a.score);
    bets["over_under"] = scoredOU[0];

    // Asian Over / Under
    const candidatesAsianOU: any[] = [];
    probabilities.asianOverUnder.forEach((aou: any) => {
      const baseAou =
        base.asianOverUnder.find((b: any) => b.line === aou.line) || aou;
      const overProb = aou.overWinFull + aou.overWinHalf * 0.5 + aou.push * 0.2;
      const baseOver =
        baseAou.overWinFull + baseAou.overWinHalf * 0.5 + baseAou.push * 0.2;
      const overOdds = 0.94 / Math.max(0.05, baseOver);

      const underProb =
        aou.underWinFull + aou.underWinHalf * 0.5 + aou.push * 0.2;
      const baseUnder =
        baseAou.underWinFull + baseAou.underWinHalf * 0.5 + baseAou.push * 0.2;
      const underOdds = 0.94 / Math.max(0.05, baseUnder);

      candidatesAsianOU.push({
        name: `Asian Over ${aou.line.toFixed(2)}`,
        key: `over_${aou.line}`,
        prob: overProb,
        odds: overOdds,
        edge: overProb * overOdds - 1,
        line: aou.line,
        side: "over",
        type: "asian_ou",
      });
      candidatesAsianOU.push({
        name: `Asian Under ${aou.line.toFixed(2)}`,
        key: `under_${aou.line}`,
        prob: underProb,
        odds: underOdds,
        edge: underProb * underOdds - 1,
        line: aou.line,
        side: "under",
        type: "asian_ou",
      });
    });
    const filteredAsianOU = candidatesAsianOU.filter(
      (c) => c.line >= 1.5 && c.line <= 3.5 && c.prob > 0.2 && c.prob < 0.8,
    );
    const scoredAsianOU = (
      filteredAsianOU.length > 0 ? filteredAsianOU : candidatesAsianOU
    ).map((c) => {
      const multiplier = c.edge > 0 ? 1.0 + c.edge * 2.0 : 1.0 + c.edge;
      return { ...c, score: c.prob * multiplier };
    });
    scoredAsianOU.sort((a, b) => b.score - a.score);
    bets["asian_ou"] = scoredAsianOU[0];

    // Asian Handicap
    const candidatesAH: any[] = [];
    probabilities.asianHandicap.forEach((ah: any) => {
      const baseAh =
        base.asianHandicap.find((b: any) => b.line === ah.line) || ah;
      const homeProb = ah.homeWinFull + ah.homeWinHalf * 0.5 + ah.push * 0.2;
      const baseHome =
        baseAh.homeWinFull + baseAh.homeWinHalf * 0.5 + baseAh.push * 0.2;
      const homeOdds = 0.94 / Math.max(0.05, baseHome);

      const awayProb = ah.awayWinFull + ah.awayWinHalf * 0.5 + ah.push * 0.2;
      const baseAway =
        baseAh.awayWinFull + baseAh.awayWinHalf * 0.5 + baseAh.push * 0.2;
      const awayOdds = 0.94 / Math.max(0.05, baseAway);

      candidatesAH.push({
        name: `Handicap ${ah.line > 0 ? `+${ah.line.toFixed(2)}` : ah.line === 0 ? "0.00" : ah.line.toFixed(2)} (${homeTeam})`,
        key: `home_${ah.line}`,
        prob: homeProb,
        odds: homeOdds,
        edge: homeProb * homeOdds - 1,
        line: ah.line,
        side: "home",
        type: "asian_handicap",
      });
      candidatesAH.push({
        name: `Handicap ${-ah.line > 0 ? `+${(-ah.line).toFixed(2)}` : -ah.line === 0 ? "0.00" : (-ah.line).toFixed(2)} (${awayTeam})`,
        key: `away_${ah.line}`,
        prob: awayProb,
        odds: awayOdds,
        edge: awayProb * awayOdds - 1,
        line: ah.line,
        side: "away",
        type: "asian_handicap",
      });
    });
    const filteredAH = candidatesAH.filter(
      (c) => Math.abs(c.line) <= 1.5 && c.prob > 0.25 && c.prob < 0.75,
    );
    const scoredAH = (filteredAH.length > 0 ? filteredAH : candidatesAH).map(
      (c) => {
        const multiplier = c.edge > 0 ? 1.0 + c.edge * 2.0 : 1.0 + c.edge;
        return { ...c, score: c.prob * multiplier };
      },
    );
    scoredAH.sort((a, b) => b.score - a.score);
    bets["asian_handicap"] = scoredAH[0];

    // Compute Overall Highest Edge Champion over liquid winnable lines
    const allCandidates = [
      bets["1x2"],
      bets["btts"],
      bets["over_under"],
      bets["asian_ou"],
      bets["asian_handicap"],
    ].filter(Boolean);

    const safeCandidates = allCandidates.filter((c) => c.prob >= 0.35);
    const sortedOverall = [
      ...(safeCandidates.length > 0 ? safeCandidates : allCandidates),
    ].sort((a, b) => b.edge - a.edge);
    bets["overall"] = sortedOverall[0];

    return bets;
  };

  const bestBets = getBestBets();

  // Sync Timer State
  const [syncInterval] = useState(60);
  const [timeRemaining, setTimeRemaining] = useState(60);
  const [timerPaused, setTimerPaused] = useState(false);

  useEffect(() => {
    if (timerPaused) return;
    const interval = setInterval(() => {
      setTimeRemaining((prev) => {
        if (prev <= 1) {
          // Trigger a silent sync / refresh here
          return syncInterval;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [timerPaused, syncInterval]);

  const handleManualSync = () => {
    setTimeRemaining(syncInterval);
  };

  // Mock data for Risk Exposure
  const riskData = [
    { market: "Over 2.5 Goals", value: 3500, color: "#3b82f6" },
    { market: "Home Win", value: 5000, color: "#10b981" },
    { market: "BTTS - Yes", value: 1500, color: "#f59e0b" },
    { market: "Draw", value: 2500, color: "#8b5cf6" },
  ];

  const handleParse = async () => {
    if (!rawData.trim()) {
      logStep(
        "warn",
        "Input trigger error: Paste raw matchup text before running AI parsing.",
      );
      return;
    }
    setLoading(true);
    setSentimentLoading(true);
    setParseError(null);
    setActiveNoticeMessage(null);
    setNewsModifiers(null); // Reset news modifiers for the new fixture
    setNewsResult("");

    logStep(
      "info",
      "Initiating unstructured match copy-paste raw data ingestion.",
    );

    // Clear old match states from localStorage
    localStorage.removeItem("activeNewsModifiers");
    localStorage.removeItem("activeNewsResult");
    localStorage.removeItem("activeSentiment");
    localStorage.removeItem("activeNoticeMessage");

    try {
      logStep(
        "info",
        "Posting data payload to Express parsing proxy /api/parse.",
      );
      const res = await fetch("/api/parse", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rawData }),
      });
      if (!res.ok) {
        throw new Error(
          `Parse endpoint returned status ${res.status}. Data formatting anomaly.`,
        );
      }
      const data = await res.json();
      setParsedData(data);
      logStep(
        "info",
        "Parser response retrieved. Data transformation schema loaded.",
        `Metadata ID mapped: ${data?.metadata?.fixture_id || "unassigned"}`,
      );

      localStorage.setItem("activeParsedMatch", JSON.stringify(data));
      if (data.metadata?.fixture_id) {
        localStorage.setItem(
          `fixture_${data.metadata.fixture_id}`,
          JSON.stringify(data),
        );
      }

      // Pre-fill target news queries based on parsed team labels
      if (data?.metadata?.homeTeam && data?.metadata?.awayTeam) {
        setNewsQuery(
          `${data.metadata.homeTeam} vs ${data.metadata.awayTeam} tactical news injuries`,
        );
      }

      if (data.fallback && data.noticeMessage) {
        setActiveNoticeMessage(data.noticeMessage);
        localStorage.setItem("activeNoticeMessage", data.noticeMessage);
        logStep(
          "warn",
          "Express parsing fallback triggered: custom heuristic parser employed.",
        );
      }

      let probs = null;
      if (
        data.statistics?.homeExpectedGoals &&
        data.statistics?.awayExpectedGoals
      ) {
        logStep(
          "info",
          "Triggering Dixon-Coles baseline Poisson engine solvers.",
          `Home expected goals lambda: ${data.statistics.homeExpectedGoals.toFixed(2)}, Away expected goals mu: ${data.statistics.awayExpectedGoals.toFixed(2)}`,
        );
        probs = calculateDixonColesProbabilities(
          data.statistics.homeExpectedGoals,
          data.statistics.awayExpectedGoals,
        );
        setProbabilities(probs);
        logStep(
          "info",
          "Dixon-Coles baseline calculations complete. Fair odds matrix generated.",
        );
      } else {
        logStep(
          "error",
          "Transform failure: Parsed statistics are missing expected goals parameters.",
        );
        throw new Error("Missing expected goals stats.");
      }

      // Fetch Sentiment
      if (probs) {
        logStep(
          "info",
          "Sending request to NLP market sentiment aggregator endpoint /api/sentiment.",
        );
        const sentRes = await fetch("/api/sentiment", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            fixture: data.metadata,
            data: {
              ...data.statistics,
              probabilities: probs,
              odds: data.marketOdds,
            },
          }),
        });
        if (sentRes.ok) {
          const sentData = await sentRes.json();
          setSentiment(sentData.text);
          localStorage.setItem("activeSentiment", sentData.text);
          logStep("info", "NLP market sentiment summary fetched successfully.");
          if (sentData.fallback && !data.fallback) {
            const noticeStr =
              "Market sentiment generated using secure heuristic model.";
            setActiveNoticeMessage(noticeStr);
            localStorage.setItem("activeNoticeMessage", noticeStr);
            logStep(
              "warn",
              "Gemini quota limits active. Sentiment computed via local heuristic.",
            );
          }
        } else {
          logStep(
            "warn",
            `Express /api/sentiment endpoint rejected payload with status ${sentRes.status}`,
          );
        }
      }
    } catch (e: any) {
      console.error(e);
      const errMessage =
        e.message || "Error occurred while processing statistics.";
      setParseError(errMessage);
      logStep(
        "error",
        "Critical raw data parser transform exception.",
        errMessage,
      );
    } finally {
      setLoading(false);
      setSentimentLoading(false);
    }
  };

  const handleFetchNews = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newsQuery.trim()) {
      logStep("warn", "Search trigger error: Empty tactical query entered.");
      return;
    }
    setNewsLoading(true);
    setNewsError(null);
    logStep(
      "info",
      `Scraping live bulletins and situational data for query: "${newsQuery}"`,
    );
    try {
      logStep(
        "info",
        "Posting payload to Gemini NLP extraction proxy /api/news.",
      );
      const res = await fetch("/api/news", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          query: newsQuery,
          homeTeam: parsedData?.metadata?.homeTeam,
          awayTeam: parsedData?.metadata?.awayTeam,
        }),
      });
      if (!res.ok) {
        throw new Error(
          "Aggregator rate limits: team bulletin service unavailable.",
        );
      }
      const data = await res.json();
      setNewsModifiers(data);
      localStorage.setItem("activeNewsModifiers", JSON.stringify(data));
      setNewsResult(data.analysisSummary || "");
      localStorage.setItem("activeNewsResult", data.analysisSummary || "");
      logStep(
        "info",
        "Gemini AI news extraction completed successfully.",
        `Modifiers mapped: home Sentiment=${data.home?.sentimentScore?.toFixed(2)}, away Sentiment=${data.away?.sentimentScore?.toFixed(2)}`,
      );

      if (data.fallback) {
        const warnText =
          "Real-time Gemini queries are fully loaded. Generated modeled team squad report.";
        setNewsError(warnText);
        logStep(
          "warn",
          "Gemini live search quota limits active. Rendered safe modeled roster report.",
        );
      }
    } catch (err: any) {
      console.error(err);
      const errMessage = err.message || "Unable to scan real-time bulletins.";
      setNewsError(errMessage);
      logStep(
        "error",
        "NLP tactical modifiers scraping exception.",
        errMessage,
      );
    } finally {
      setNewsLoading(false);
    }
  };

  return (
    <div className="max-w-[1400px] mx-auto space-y-6 px-4 md:px-6 py-6 animate-in fade-in duration-500">
      {/* Performance Summary Widget HUD */}
      <div className="bg-slate-900/60 border border-slate-800 rounded-xl p-5 shadow-inner">
        <div className="flex items-center justify-between border-b border-slate-800 pb-3 mb-4">
          <div className="flex items-center gap-2">
            <Award className="w-5 h-5 text-amber-400 font-bold" />
            <div>
              <h2 className="text-sm font-bold text-slate-100 tracking-tight font-mono uppercase">
                Real-Time Trading Performance Summary
              </h2>
              <p className="text-[10px] text-slate-400 mt-0.5">
                Aggregate performance telemetry derived from active ledger
                records.
              </p>
            </div>
          </div>
          <button
            onClick={loadPerformanceMetrics}
            className="text-[10px] font-mono text-emerald-400 hover:text-emerald-300 font-bold uppercase tracking-wider flex items-center gap-1 bg-slate-950 px-2.5 py-1 rounded border border-slate-800 transition-all cursor-pointer"
          >
            <RefreshCw className="w-2.5 h-2.5" /> Re-sync Ledger
          </button>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
          <div className="bg-slate-950/40 p-3 rounded-lg border border-slate-800">
            <span className="text-slate-500 block text-[9px] uppercase font-bold font-mono">
              Total Bets
            </span>
            <strong className="text-white text-lg font-mono font-medium block mt-1">
              {tradingPerformance.totalTrades}
            </strong>
          </div>
          <div className="bg-slate-950/40 p-3 rounded-lg border border-slate-800">
            <span className="text-slate-500 block text-[9px] uppercase font-bold font-mono">
              Win Record
            </span>
            <strong className="text-emerald-400 text-lg font-mono font-medium block mt-1">
              {tradingPerformance.wonTrades} W
            </strong>
          </div>
          <div className="bg-slate-950/40 p-3 rounded-lg border border-slate-800">
            <span className="text-slate-500 block text-[9px] uppercase font-bold font-mono">
              Loss Record
            </span>
            <strong className="text-rose-400 text-lg font-mono font-medium block mt-1">
              {tradingPerformance.lostTrades} L
            </strong>
          </div>
          <div className="bg-slate-950/40 p-3 rounded-lg border border-slate-800">
            <span className="text-slate-500 block text-[9px] uppercase font-bold font-mono">
              Win/Loss Ratio
            </span>
            <strong className="text-blue-400 text-lg font-mono font-medium block mt-1">
              {tradingPerformance.winLossRatio > 0
                ? `${tradingPerformance.winLossRatio}:1`
                : "0:0"}
            </strong>
          </div>
          <div className="bg-slate-950/40 p-3 rounded-lg border border-slate-800">
            <span className="text-slate-500 block text-[9px] uppercase font-bold font-mono">
              Win Rate
            </span>
            <strong className="text-indigo-400 text-lg font-mono font-medium block mt-1">
              {tradingPerformance.winRate}%
            </strong>
          </div>
          <div className="bg-slate-950/40 p-3 rounded-lg border border-slate-800">
            <span className="text-slate-500 block text-[9px] uppercase font-bold font-mono">
              Cumulative Profit
            </span>
            <strong
              className={`${tradingPerformance.totalProfit >= 0 ? "text-emerald-400" : "text-rose-400"} text-lg font-mono font-bold block mt-1`}
            >
              {tradingPerformance.totalProfit >= 0 ? "+" : ""}₦
              {tradingPerformance.totalProfit.toLocaleString("en-US", {
                minimumFractionDigits: 2,
              })}
            </strong>
          </div>
        </div>

        {/* Dynamic Intraday Ledger Summary Dashboard Widget */}
        <div className="bg-slate-950/25 p-4 border border-slate-800/80 rounded-xl space-y-3 mt-4">
          <div className="flex justify-between items-center border-b border-slate-850/60 pb-2">
            <span className="text-[10px] font-mono text-emerald-400 font-bold uppercase tracking-wider flex items-center gap-1.5">
              <Activity className="w-3.5 h-3.5 text-emerald-400" /> Intraday Ledger Activity Audit
            </span>
            <span className="text-[9px] font-mono text-slate-500 uppercase">
              Today: {new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
            </span>
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="bg-slate-900/30 p-3 rounded-xl border border-slate-850/60 flex justify-between items-center">
              <div>
                <span className="text-slate-500 block text-[9px] uppercase font-bold font-mono font-semibold">Today's P&L Yield</span>
                <span className={`text-[15px] font-mono font-bold block mt-1 ${dailySummary.pnl >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                  {dailySummary.pnl >= 0 ? '+' : ''}₦{dailySummary.pnl.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </span>
              </div>
              <span className={`text-[10px] font-mono font-bold px-1.5 py-0.5 rounded ${dailySummary.pnl >= 0 ? 'bg-emerald-500/10 text-emerald-400' : 'bg-rose-500/10 text-rose-400'}`}>
                {dailySummary.pnl >= 0 ? 'Surplus' : 'Deficit'}
              </span>
            </div>

            <div className="bg-slate-900/30 p-3 rounded-xl border border-slate-850/60 flex justify-between items-center">
              <div>
                <span className="text-slate-500 block text-[9px] uppercase font-bold font-mono font-semibold">Wagers Logged Today</span>
                <span className="text-[15px] font-mono font-bold text-indigo-400 block mt-1">
                  {dailySummary.tradesCount} trades
                </span>
              </div>
              <span className="text-[10px] font-mono font-bold bg-indigo-500/10 text-indigo-400 px-1.5 py-0.5 rounded">
                Active Count
              </span>
            </div>

            <div className="bg-slate-900/30 p-3 rounded-xl border border-slate-850/60 flex justify-between items-center">
              <div>
                <span className="text-slate-500 block text-[9px] uppercase font-bold font-mono font-semibold">Average Intake Stake</span>
                <span className="text-[15px] font-mono font-bold text-blue-400 block mt-1">
                  ₦{dailySummary.avgStake.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </span>
              </div>
              <span className="text-[10px] font-mono font-bold bg-blue-500/10 text-blue-400 px-1.5 py-0.5 rounded">
                Kelly Normal
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Sync Header */}
      <div className="flex justify-end items-center gap-4 bg-slate-800/30 border border-slate-700/50 px-4 py-2 rounded-xl">
        <span className="text-xs font-semibold text-slate-400 uppercase tracking-widest flex items-center gap-2">
          <Timer className="w-4 h-4 text-emerald-400" />
          Next Sync:
        </span>
        <div className="font-mono font-medium text-slate-200">
          00:{timeRemaining.toString().padStart(2, "0")}
        </div>
        <div className="flex gap-2 border-l border-slate-700 pl-4 ml-2">
          <button
            onClick={() => setTimerPaused(!timerPaused)}
            className="p-1.5 bg-slate-800 hover:bg-slate-700 text-slate-400 rounded transition-colors"
            title={timerPaused ? "Resume Sync" : "Pause Sync"}
          >
            {timerPaused ? (
              <PlayIcon className="w-4 h-4" />
            ) : (
              <Pause className="w-4 h-4" />
            )}
          </button>
          <button
            onClick={handleManualSync}
            className="p-1.5 bg-slate-800 hover:bg-slate-700 text-slate-400 rounded transition-colors"
            title="Manual Refresh"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {activeNoticeMessage && (
        <div className="bg-amber-500/10 border border-amber-500/30 rounded-xl p-4 flex items-start gap-3 animate-in slide-in-from-top-4 duration-300">
          <span className="p-1 px-2 rounded bg-amber-500/20 text-amber-400 font-mono text-[10px] uppercase font-bold tracking-wider shrink-0 mt-0.5">
            Notice
          </span>
          <span className="text-xs text-amber-300 font-medium leading-relaxed">
            {activeNoticeMessage}
          </span>
        </div>
      )}

      {parseError && (
        <div className="bg-rose-500/10 border border-rose-500/30 rounded-xl p-4 flex items-start gap-3 animate-in slide-in-from-top-4 duration-300">
          <span className="p-1 px-2 rounded bg-rose-500/20 text-rose-400 font-mono text-[10px] uppercase font-bold tracking-wider shrink-0 mt-0.5">
            Error
          </span>
          <span className="text-xs text-rose-300 font-medium leading-relaxed">
            {parseError}
          </span>
        </div>
      )}

      {parsedData && (
        <div className="space-y-6">
          <div className="bg-slate-800/40 border border-slate-700/50 rounded-xl p-6 flex flex-col md:flex-row justify-between items-start md:items-center gap-4 animate-in fade-in duration-300">
            <div>
              <div className="text-[10px] font-bold text-emerald-400 uppercase tracking-widest font-mono mb-1.5 flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 bg-emerald-500 rounded-full animate-pulse"></span>
                Active Fixture Identity Loaded (ID:{" "}
                {parsedData.metadata.fixture_id})
              </div>
              <h2 className="text-2xl font-bold text-white tracking-tight flex items-center gap-3">
                {parsedData.metadata.matchDisplayName ||
                  `${parsedData.metadata.homeTeam} vs ${parsedData.metadata.awayTeam}`}
              </h2>
              <div className="text-xs text-slate-400 mt-1 font-mono flex items-center gap-4">
                <span>
                  League:{" "}
                  <span className="text-slate-200">
                    {parsedData.metadata.leagueName || "Unknown"}
                  </span>
                </span>
                <span>
                  Round:{" "}
                  <span className="text-amber-400">
                    {parsedData.metadata.matchRound || "N/A"}
                  </span>
                </span>
              </div>
            </div>

            <div className="bg-slate-900/60 border border-slate-800 p-4 rounded-lg flex flex-col md:flex-row gap-6 text-xs font-mono shrink-0">
              <div>
                <span className="text-slate-500 block">HOME BASELINE xG</span>
                <span className="text-slate-200 font-bold text-sm">
                  {(parsedData.statistics.homeExpectedGoals || 0).toFixed(2)}
                </span>
              </div>
              <div className="border-l border-slate-800 pl-4">
                <span className="text-slate-500 block">AWAY BASELINE xG</span>
                <span className="text-slate-200 font-bold text-sm">
                  {(parsedData.statistics.awayExpectedGoals || 0).toFixed(2)}
                </span>
              </div>
              <div className="border-l border-slate-800 pl-4">
                <span className="text-slate-500 block">MATCH TOTAL xG</span>
                <span className="text-emerald-400 font-semibold font-mono font-bold text-sm">
                  {(
                    parsedData.statistics.matchesTotalxG ||
                    parsedData.statistics.homeExpectedGoals +
                      parsedData.statistics.awayExpectedGoals
                  ).toFixed(2)}
                </span>
              </div>
            </div>
          </div>
        </div>
      )}

      {parsedData && (
        <>
          {/* Tactical Velocity Diagnostics Core */}
          <div className="bg-slate-800/40 border border-slate-700/50 rounded-xl p-6 space-y-4 animate-in fade-in duration-300">
            <div className="flex justify-between items-center border-b border-slate-800/60 pb-3">
              <div className="flex items-center gap-2">
                <Flame className="w-5 h-5 text-amber-500" />
                <div>
                  <h3 className="text-sm font-bold text-slate-100 tracking-tight font-mono uppercase">
                    Pace & Shot Velocity Diagnostics Core
                  </h3>
                  <p className="text-[10px] text-slate-400 font-sans mt-0.5">
                    Fine-tune team attack frequencies and projectile shot speed
                    to shape match modeling calculations.
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] text-slate-500 font-mono uppercase">
                  Velocity Override:
                </span>
                <span className="px-2 py-0.5 rounded text-[9px] font-bold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 uppercase tracking-widest font-mono">
                  ONLINE
                </span>
              </div>
            </div>

            {/* High Velocity Warning Notifications */}
            {(attackSpeedHome > 85 ||
              attackSpeedAway > 85 ||
              shotSpeedHome > 105 ||
              shotSpeedAway > 105) && (
              <div className="space-y-2 bg-rose-500/10 border border-rose-500/20 p-4 rounded-lg">
                <div className="flex items-start gap-3">
                  <span className="px-2 py-0.5 rounded bg-rose-500/20 text-rose-400 text-[10px] shrink-0 font-bold uppercase font-mono tracking-wider mt-0.5 animate-pulse">
                    Velocity Alert Triggered
                  </span>
                  <div className="text-xs text-rose-300 leading-relaxed font-mono">
                    {attackSpeedHome > 85 && (
                      <div>
                        ⚠️{" "}
                        <strong>
                          [{parsedData.metadata.homeTeam}] Attack Speed reaches{" "}
                          {attackSpeedHome} actions/min (EXTREMELY HIGH)
                        </strong>
                        . High-press transition pace will skew default
                        scorelines upward!
                      </div>
                    )}
                    {attackSpeedAway > 85 && (
                      <div className="mt-1">
                        ⚠️{" "}
                        <strong>
                          [{parsedData.metadata.awayTeam}] Attack Speed reaches{" "}
                          {attackSpeedAway} actions/min (EXTREMELY HIGH)
                        </strong>
                        . Expect rapid counter transfers and penalty risk
                        spikes.
                      </div>
                    )}
                    {shotSpeedHome > 105 && (
                      <div className="mt-1">
                        ⚡{" "}
                        <strong>
                          [{parsedData.metadata.homeTeam}] Shot Release velocity
                          clocked at {shotSpeedHome} km/h (EXTREMELY HIGH)
                        </strong>
                        . Heavy projectiles increase goal conversion and
                        clean-sheet breakdown chances!
                      </div>
                    )}
                    {shotSpeedAway > 105 && (
                      <div className="mt-1">
                        ⚡{" "}
                        <strong>
                          [{parsedData.metadata.awayTeam}] Shot Release velocity
                          clocked at {shotSpeedAway} km/h (EXTREMELY HIGH)
                        </strong>
                        . Severe strike rates require enhanced goalkeeper
                        response models.
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* Real-time Volatility Monitor Widget */}
            {(() => {
              const isHomeAttackVolatile = attackSpeedHome > 72;
              const isAwayAttackVolatile = attackSpeedAway > 65;
              const isHomeShotVolatile = shotSpeedHome > 92;
              const isAwayShotVolatile = shotSpeedAway > 88;
              const hasVolatilityAlert =
                isHomeAttackVolatile ||
                isAwayAttackVolatile ||
                isHomeShotVolatile ||
                isAwayShotVolatile;

              const dev1 = Math.max(0, (attackSpeedHome - 72) / 72);
              const dev2 = Math.max(0, (attackSpeedAway - 65) / 65);
              const dev3 = Math.max(0, (shotSpeedHome - 92) / 92);
              const dev4 = Math.max(0, (shotSpeedAway - 88) / 88);
              const avgDev = (dev1 + dev2 + dev3 + dev4) / 4;
              const computedVolatility = Math.min(100, Math.max(10, 30 + avgDev * 150));

              return (
                <div
                  className={`p-5 rounded-xl border transition-all duration-500 bg-slate-950/40 ${hasVolatilityAlert ? "border-amber-500/30 shadow-[0_0_20px_rgba(245,158,11,0.06)] bg-amber-500/[0.015]" : "border-slate-800"}`}
                >
                  <div className="flex items-center justify-between mb-4">
                    <div className="flex items-center gap-3">
                      <div className="relative flex items-center justify-center">
                        <div
                          className={`w-3.5 h-3.5 rounded-full ${hasVolatilityAlert ? "bg-amber-500" : "bg-emerald-500"}`}
                        />
                        {hasVolatilityAlert && (
                          <div className="absolute w-3.5 h-3.5 rounded-full bg-amber-500 animate-ping" />
                        )}
                      </div>
                      <div>
                        <h4 className="text-xs font-mono font-bold text-slate-100 uppercase tracking-widest flex items-center gap-2">
                          ⚔️ IN-PLAY VOLATILITY MONITOR
                        </h4>
                        <p className="text-[10px] text-slate-400 font-sans mt-0.5">
                          Real-time event frequency compared to established
                          Dixon-Coles historical baselines
                        </p>
                      </div>
                    </div>
                    <div className="text-right">
                      <span
                        className={`text-[9px] font-mono font-bold px-2.5 py-1 rounded-lg uppercase tracking-wider ${hasVolatilityAlert ? "bg-amber-500/10 text-amber-400 border border-amber-500/20" : "bg-emerald-500/10 text-emerald-400 border border-emerald-500/10"}`}
                      >
                        {hasVolatilityAlert
                          ? "⚠️ ELEVATED TRANSITION FORCE"
                          : "🟢 STABLE MATCH TEMPO"}
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-col lg:flex-row items-center gap-6 mt-2">
                    {/* Radial D3.js Gauge left side */}
                    <div className="w-full lg:w-[28%] flex flex-col items-center justify-center bg-slate-900/10 p-3 rounded-lg border border-slate-900 shadow-inner shrink-0">
                      <VolatilityGauge value={computedVolatility} />
                      <span className="text-[10px] font-bold text-slate-450 font-mono mt-1.5 uppercase tracking-wider">
                        Market Volatility INDEX
                      </span>
                    </div>

                    {/* Numeric Telemetries right side */}
                    <div className="w-full lg:w-[72%] grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3 text-xs font-mono">
                    {/* Home Attack */}
                    <div
                      className={`p-3 rounded-xl border transition-all duration-300 ${isHomeAttackVolatile ? "bg-amber-500/[0.03] border-amber-500/30" : "bg-slate-900/40 border-slate-800"}`}
                    >
                      <div className="flex justify-between items-center text-[9px] text-slate-400 uppercase font-bold mb-1 tracking-wider">
                        <span
                          className="truncate max-w-[80px]"
                          title={parsedData?.metadata?.homeTeam || "Home"}
                        >
                          {parsedData?.metadata?.homeTeam || "Home"} Attack
                        </span>
                        <span className="text-slate-500">Base: 72</span>
                      </div>
                      <div className="flex justify-between items-baseline pt-1">
                        <span className="text-slate-100 text-sm font-semibold">
                          {attackSpeedHome}{" "}
                          <span className="text-[9px] text-slate-400">
                            act/m
                          </span>
                        </span>
                        {isHomeAttackVolatile ? (
                          <span className="text-amber-400 text-[10px] font-extrabold animate-pulse">
                            +{(((attackSpeedHome - 72) / 72) * 100).toFixed(0)}%
                          </span>
                        ) : (
                          <span className="text-slate-500 text-[9px]">
                            -
                            {(
                              (Math.abs(attackSpeedHome - 72) / 72) *
                              100
                            ).toFixed(0)}
                            %
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Home Shot */}
                    <div
                      className={`p-3 rounded-xl border transition-all duration-300 ${isHomeShotVolatile ? "bg-amber-500/[0.03] border-amber-500/30" : "bg-slate-900/40 border-slate-800"}`}
                    >
                      <div className="flex justify-between items-center text-[9px] text-slate-400 uppercase font-bold mb-1 tracking-wider">
                        <span
                          className="truncate max-w-[80px]"
                          title={parsedData?.metadata?.homeTeam || "Home"}
                        >
                          {parsedData?.metadata?.homeTeam || "Home"} Shot
                        </span>
                        <span className="text-slate-500">Base: 92</span>
                      </div>
                      <div className="flex justify-between items-baseline pt-1">
                        <span className="text-slate-100 text-sm font-semibold">
                          {shotSpeedHome}{" "}
                          <span className="text-[9px] text-slate-400">
                            km/h
                          </span>
                        </span>
                        {isHomeShotVolatile ? (
                          <span className="text-amber-400 text-[10px] font-extrabold animate-pulse">
                            +{(((shotSpeedHome - 92) / 92) * 100).toFixed(0)}%
                          </span>
                        ) : (
                          <span className="text-slate-500 text-[9px]">
                            -
                            {(
                              (Math.abs(shotSpeedHome - 92) / 92) *
                              100
                            ).toFixed(0)}
                            %
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Away Attack */}
                    <div
                      className={`p-3 rounded-xl border transition-all duration-300 ${isAwayAttackVolatile ? "bg-amber-500/[0.03] border-amber-500/30" : "bg-slate-900/40 border-slate-800"}`}
                    >
                      <div className="flex justify-between items-center text-[9px] text-slate-400 uppercase font-bold mb-1 tracking-wider">
                        <span
                          className="truncate max-w-[80px]"
                          title={parsedData?.metadata?.awayTeam || "Away"}
                        >
                          {parsedData?.metadata?.awayTeam || "Away"} Attack
                        </span>
                        <span className="text-slate-500">Base: 65</span>
                      </div>
                      <div className="flex justify-between items-baseline pt-1">
                        <span className="text-slate-100 text-sm font-semibold">
                          {attackSpeedAway}{" "}
                          <span className="text-[9px] text-slate-400">
                            act/m
                          </span>
                        </span>
                        {isAwayAttackVolatile ? (
                          <span className="text-amber-400 text-[10px] font-extrabold animate-pulse">
                            +{(((attackSpeedAway - 65) / 65) * 100).toFixed(0)}%
                          </span>
                        ) : (
                          <span className="text-slate-500 text-[9px]">
                            -
                            {(
                              (Math.abs(attackSpeedAway - 65) / 65) *
                              100
                            ).toFixed(0)}
                            %
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Away Shot */}
                    <div
                      className={`p-3 rounded-xl border transition-all duration-300 ${isAwayShotVolatile ? "bg-amber-500/[0.03] border-amber-500/30" : "bg-slate-900/40 border-slate-800"}`}
                    >
                      <div className="flex justify-between items-center text-[9px] text-slate-400 uppercase font-bold mb-1 tracking-wider">
                        <span
                          className="truncate max-w-[80px]"
                          title={parsedData?.metadata?.awayTeam || "Away"}
                        >
                          {parsedData?.metadata?.awayTeam || "Away"} Shot
                        </span>
                        <span className="text-slate-500">Base: 88</span>
                      </div>
                      <div className="flex justify-between items-baseline pt-1">
                        <span className="text-slate-100 text-sm font-semibold">
                          {shotSpeedAway}{" "}
                          <span className="text-[9px] text-slate-400">
                            km/h
                          </span>
                        </span>
                        {isAwayShotVolatile ? (
                          <span className="text-amber-400 text-[10px] font-extrabold animate-pulse">
                            +{(((shotSpeedAway - 88) / 88) * 100).toFixed(0)}%
                          </span>
                        ) : (
                          <span className="text-slate-500 text-[9px]">
                            -
                            {(
                              (Math.abs(shotSpeedAway - 88) / 88) *
                              100
                            ).toFixed(0)}
                            %
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            );
          })()}

            {/* Double-Slider Controls Grid */}
            <div className="grid md:grid-cols-2 gap-6 bg-slate-900/40 p-4 rounded-xl border border-slate-800">
              {/* Home Metrics */}
              <div className="space-y-4">
                <div className="flex items-center gap-1.5 border-b border-slate-800 pb-1.5">
                  <div className="w-2 h-2 bg-emerald-500 rounded-full"></div>
                  <span className="text-[10px] font-bold text-slate-350 tracking-wider font-mono uppercase">
                    {parsedData.metadata.homeTeam} Metrics
                  </span>
                </div>

                {/* Attack Speed Slider */}
                <div className="space-y-1.5">
                  <div className="flex justify-between text-xs font-mono">
                    <span className="text-slate-400">
                      Attack Speed (actions/min)
                    </span>
                    <span
                      className={`font-bold ${attackSpeedHome > 85 ? "text-rose-400 animate-pulse font-extrabold" : "text-emerald-400"}`}
                    >
                      {attackSpeedHome}{" "}
                      {attackSpeedHome > 85 ? "[VERY HIGH ALERT]" : "[NORMAL]"}
                    </span>
                  </div>
                  <input
                    type="range"
                    min="30"
                    max="120"
                    value={attackSpeedHome}
                    onChange={(e) => {
                      const val = parseInt(e.target.value);
                      setAttackSpeedHome(val);
                      localStorage.setItem("activeSpeedAH", val.toString());
                      if (val > 85) {
                        playVelocityAlertSound();
                        logStep(
                          "warn",
                          `Tactical Alert: [${parsedData?.metadata?.homeTeam || "Home"}] Attack Speed escalated to VERY HIGH (${val} actions/min).`,
                        );
                        setHighVelocityToast({
                          id: "AS-Home",
                          team: parsedData?.metadata?.homeTeam || "Home",
                          metric: "Attack Speed",
                          value: val,
                          limit: 85,
                        });
                      }
                    }}
                    className="w-full accent-emerald-450 h-1.5 bg-slate-800 rounded-lg cursor-pointer"
                  />
                </div>

                {/* Shot Speed Slider */}
                <div className="space-y-1.5">
                  <div className="flex justify-between text-xs font-mono">
                    <span className="text-slate-400">
                      Shot Speed (Release Velocity km/h)
                    </span>
                    <span
                      className={`font-bold ${shotSpeedHome > 105 ? "text-rose-400 animate-pulse font-extrabold" : "text-emerald-400"}`}
                    >
                      {shotSpeedHome} km/h{" "}
                      {shotSpeedHome > 105 ? "[VERY HIGH ALERT]" : "[NORMAL]"}
                    </span>
                  </div>
                  <input
                    type="range"
                    min="50"
                    max="140"
                    value={shotSpeedHome}
                    onChange={(e) => {
                      const val = parseInt(e.target.value);
                      setShotSpeedHome(val);
                      localStorage.setItem("activeSpeedSH", val.toString());
                      if (val > 105) {
                        playVelocityAlertSound();
                        logStep(
                          "warn",
                          `Tactical Alert: [${parsedData?.metadata?.homeTeam || "Home"}] Shot Speed reached VERY HIGH projectile rate (${val} km/h).`,
                        );
                        setHighVelocityToast({
                          id: "SS-Home",
                          team: parsedData?.metadata?.homeTeam || "Home",
                          metric: "Shot Speed",
                          value: val,
                          limit: 105,
                        });
                      }
                    }}
                    className="w-full accent-emerald-450 h-1.5 bg-slate-800 rounded-lg cursor-pointer"
                  />
                </div>
              </div>

              {/* Away Metrics */}
              <div className="space-y-4">
                <div className="flex items-center gap-1.5 border-b border-slate-800 pb-1.5">
                  <div className="w-2 h-2 bg-indigo-500 rounded-full"></div>
                  <span className="text-[10px] font-bold text-slate-350 tracking-wider font-mono uppercase">
                    {parsedData?.metadata?.awayTeam || "Away"} Metrics
                  </span>
                </div>

                {/* Attack Speed Slider */}
                <div className="space-y-1.5">
                  <div className="flex justify-between text-xs font-mono">
                    <span className="text-slate-400">
                      Attack Speed (actions/min)
                    </span>
                    <span
                      className={`font-bold ${attackSpeedAway > 85 ? "text-rose-400 animate-pulse font-extrabold" : "text-emerald-400"}`}
                    >
                      {attackSpeedAway}{" "}
                      {attackSpeedAway > 85 ? "[VERY HIGH ALERT]" : "[NORMAL]"}
                    </span>
                  </div>
                  <input
                    type="range"
                    min="30"
                    max="120"
                    value={attackSpeedAway}
                    onChange={(e) => {
                      const val = parseInt(e.target.value);
                      setAttackSpeedAway(val);
                      localStorage.setItem("activeSpeedAA", val.toString());
                      if (val > 85) {
                        playVelocityAlertSound();
                        logStep(
                          "warn",
                          `Tactical Alert: [${parsedData?.metadata?.awayTeam || "Away"}] Attack Speed escalated to VERY HIGH (${val} actions/min).`,
                        );
                        setHighVelocityToast({
                          id: "AS-Away",
                          team: parsedData?.metadata?.awayTeam || "Away",
                          metric: "Attack Speed",
                          value: val,
                          limit: 85,
                        });
                      }
                    }}
                    className="w-full accent-emerald-450 h-1.5 bg-slate-800 rounded-lg cursor-pointer"
                  />
                </div>

                {/* Shot Speed Slider */}
                <div className="space-y-1.5">
                  <div className="flex justify-between text-xs font-mono">
                    <span className="text-slate-400">
                      Shot Speed (Release Velocity km/h)
                    </span>
                    <span
                      className={`font-bold ${shotSpeedAway > 105 ? "text-rose-400 animate-pulse font-extrabold" : "text-emerald-400"}`}
                    >
                      {shotSpeedAway} km/h{" "}
                      {shotSpeedAway > 105 ? "[VERY HIGH ALERT]" : "[NORMAL]"}
                    </span>
                  </div>
                  <input
                    type="range"
                    min="50"
                    max="140"
                    value={shotSpeedAway}
                    onChange={(e) => {
                      const val = parseInt(e.target.value);
                      setShotSpeedAway(val);
                      localStorage.setItem("activeSpeedSA", val.toString());
                      if (val > 105) {
                        playVelocityAlertSound();
                        logStep(
                          "warn",
                          `Tactical Alert: [${parsedData?.metadata?.awayTeam || "Away"}] Shot Speed reached VERY HIGH projectile rate (${val} km/h).`,
                        );
                        setHighVelocityToast({
                          id: "SS-Away",
                          team: parsedData?.metadata?.awayTeam || "Away",
                          metric: "Shot Speed",
                          value: val,
                          limit: 105,
                        });
                      }
                    }}
                    className="w-full accent-emerald-450 h-1.5 bg-slate-800 rounded-lg cursor-pointer"
                  />
                </div>
              </div>
            </div>
          </div>
        </>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Data Ingestion, News, Risks & Heatmap */}
        <div className="lg:col-span-4 flex flex-col gap-6">
          <div className="bg-slate-800/30 border border-slate-700/50 rounded-xl p-6 flex flex-col gap-4">
            <div className="flex items-center gap-2">
              <FileJson className="w-5 h-5 text-emerald-400" />
              <h2 className="text-lg font-medium text-slate-100 tracking-tight">
                Raw Data Ingestion
              </h2>
            </div>
            <p className="text-xs text-slate-400">
              Paste unstructured match data from FootyStats or SofaScore below.
            </p>

            <div className="relative min-h-[250px]">
              <textarea
                className="absolute inset-0 w-full h-full bg-slate-900 border border-slate-700 rounded-lg p-3 text-sm font-mono text-slate-300 focus:outline-none focus:ring-2 focus:ring-emerald-500/50 resize-none transition-all disabled:opacity-50"
                placeholder="EPL Matchweek 28 - Arsenal FC vs Chelsea FC..."
                value={rawData}
                onChange={(e) => setRawData(e.target.value)}
                disabled={loading}
              />
            </div>

            <button
              onClick={handleParse}
              disabled={loading || !rawData.trim()}
              className="bg-emerald-500 hover:bg-emerald-600 text-slate-950 font-medium py-2.5 px-6 rounded-lg flex items-center justify-center gap-2 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {loading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Play className="w-4 h-4 fill-current" />
              )}
              {loading ? "Executing AI Parsing..." : "Execute AI Parsing"}
            </button>
          </div>

          <MarketCorrelationHeatmap />
        </div>

        {/* Middle Column: AI Output, Predictions, and Volatility Heatmap */}
        <div className="flex flex-col gap-6 lg:col-span-8">
          <div className="bg-slate-800/30 border border-slate-700/50 rounded-xl p-6">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <Gauge className="w-5 h-5 text-blue-400" />
                <h2 className="text-lg font-medium tracking-tight">
                  Dixon-Coles Predictions
                </h2>
              </div>
              {newsModifiers && (
                <span className="flex items-center gap-1.5 px-2 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 font-mono text-[9px] uppercase font-semibold">
                  ● Narrative Adjusted
                </span>
              )}
            </div>

            {!probabilities ? (
              <div className="h-24 flex items-center justify-center text-slate-500 text-sm italic border border-dashed border-slate-700 rounded-lg">
                Run AI parser to generate expectations.
              </div>
            ) : (
              <div className="space-y-4">
                <div className="grid grid-cols-3 gap-4">
                  <div className="bg-slate-900 rounded-lg p-4 text-center border border-slate-700">
                    <div className="text-xs text-slate-400 font-semibold uppercase mb-1">
                      Home Win
                    </div>
                    <div className="text-xl font-mono text-emerald-400">
                      {(probabilities.homeWin * 100).toFixed(1)}%
                    </div>
                  </div>
                  <div className="bg-slate-900 rounded-lg p-4 text-center border border-slate-700">
                    <div className="text-xs text-slate-400 font-semibold uppercase mb-1">
                      Draw
                    </div>
                    <div className="text-xl font-mono text-slate-300">
                      {(probabilities.draw * 100).toFixed(1)}%
                    </div>
                  </div>
                  <div className="bg-slate-900 rounded-lg p-4 text-center border border-slate-700">
                    <div className="text-xs text-slate-400 font-semibold uppercase mb-1">
                      Away Win
                    </div>
                    <div className="text-xl font-mono text-rose-400">
                      {(probabilities.awayWin * 100).toFixed(1)}%
                    </div>
                  </div>
                </div>

                {newsModifiers && (
                  <div className="text-[11px] text-slate-400 bg-slate-900/85 border border-slate-700/40 rounded-lg p-3.5 leading-relaxed space-y-1.5 animate-in fade-in">
                    <div className="font-semibold text-slate-200 uppercase tracking-wider font-mono text-[9px] flex justify-between items-center">
                      <span>Model Adjustment Engine (λ, μ):</span>
                      <span className="text-[8px] text-emerald-400 bg-emerald-500/10 px-1.5 py-0.5 rounded font-mono uppercase">
                        Lead tactical NLP active
                      </span>
                    </div>
                    <div className="text-slate-300">
                      • Home xG expectation (λ):{" "}
                      <span className="text-slate-400 font-mono">
                        {(
                          parsedData?.statistics?.homeExpectedGoals || 0
                        ).toFixed(2)}
                      </span>{" "}
                      →{" "}
                      <span className="text-emerald-400 font-semibold font-mono">
                        {getHomeAdjXG().toFixed(2)}
                      </span>
                      <span className="text-slate-500 text-[9px] ml-1 block border-l border-slate-800 pl-2 mt-0.5">
                        (Morale:{" "}
                        {newsModifiers.home.sentimentScore > 0 ? "+" : ""}
                        {(newsModifiers.home.sentimentScore * 12).toFixed(0)}%,
                        Need to Win: +
                        {(newsModifiers.home.motivationFactor * 16).toFixed(0)}
                        %, Fatigue Tax Multiplier:{" "}
                        {Math.max(
                          0.92,
                          1.0 - (newsModifiers.home.fatigueTax || 0),
                        ).toFixed(2)}
                        x floored, Relaxation:{" "}
                        {(newsModifiers.home.motivationFactor || 0) < 0.35 ||
                        newsModifiers.home.tacticalPosture ===
                          "Management Strategies"
                          ? "0.86x (Active Under-bias)"
                          : "1.00x"}
                        )
                      </span>
                    </div>
                    <div className="text-slate-300">
                      • Away xG expectation (μ):{" "}
                      <span className="text-slate-400 font-mono">
                        {(
                          parsedData?.statistics?.awayExpectedGoals || 0
                        ).toFixed(2)}
                      </span>{" "}
                      →{" "}
                      <span className="text-emerald-400 font-semibold font-mono">
                        {getAwayAdjXG().toFixed(2)}
                      </span>
                      <span className="text-slate-500 text-[9px] ml-1 block border-l border-slate-800 pl-2 mt-0.5">
                        (Morale:{" "}
                        {newsModifiers.away.sentimentScore > 0 ? "+" : ""}
                        {(newsModifiers.away.sentimentScore * 12).toFixed(0)}%,
                        Need to Win: +
                        {(newsModifiers.away.motivationFactor * 16).toFixed(0)}
                        %, Fatigue Tax Multiplier:{" "}
                        {Math.max(
                          0.92,
                          1.0 - (newsModifiers.away.fatigueTax || 0),
                        ).toFixed(2)}
                        x floored, Relaxation:{" "}
                        {(newsModifiers.away.motivationFactor || 0) < 0.35 ||
                        newsModifiers.away.tacticalPosture ===
                          "Management Strategies"
                          ? "0.86x (Active Under-bias)"
                          : "1.00x"}
                        )
                      </span>
                    </div>
                    <div className="text-slate-400 text-[10px] border-t border-slate-800/80 pt-1.5 mt-1.5 flex justify-between flex-wrap gap-2">
                      <span>
                        Volatility Flat (σ²):{" "}
                        <span className="text-blue-400 font-mono font-medium">
                          {(
                            newsModifiers.home.sentimentVolatility * 100
                          ).toFixed(0)}
                          % /{" "}
                          {(
                            newsModifiers.away.sentimentVolatility * 100
                          ).toFixed(0)}
                          %
                        </span>
                      </span>
                      <span>
                        Posture:{" "}
                        <span className="text-purple-400 font-mono">
                          {newsModifiers.home.tacticalPosture ===
                          "High-Intensity Spikes"
                            ? "Spikes"
                            : "Management"}{" "}
                          /{" "}
                          {newsModifiers.away.tacticalPosture ===
                          "High-Intensity Spikes"
                            ? "Spikes"
                            : "Management"}
                        </span>
                      </span>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Market Sentiment Summary */}
          <div className="bg-slate-800/30 border border-slate-700/50 rounded-xl p-6">
            <div className="flex items-center gap-2 mb-4">
              <TrendingUp className="w-5 h-5 text-purple-400" />
              <h2 className="text-lg font-medium tracking-tight">
                AI Market Sentiment
              </h2>
            </div>
            {sentimentLoading ? (
              <div className="flex items-center justify-center h-40">
                <Loader2 className="w-5 h-5 text-slate-500 animate-spin" />
              </div>
            ) : sentiment ? (
              <div className="text-sm text-slate-300 leading-relaxed border-l-2 border-purple-500/50 pl-4 h-40 overflow-y-auto">
                {sentiment}
              </div>
            ) : (
              <div className="h-40 flex items-center justify-center text-slate-500 text-sm italic border border-dashed border-slate-700 rounded-lg">
                Awaiting data parsing...
              </div>
            )}
          </div>
        </div>

        {/* Right Column: Grounding & Risk */}
        <div className="lg:col-span-12 grid grid-cols-1 md:grid-cols-2 gap-6 items-stretch">
          {/* Team News Grounding */}
          <div className="bg-slate-800/30 border border-slate-700/50 rounded-xl p-6">
            <div className="flex items-center gap-2 mb-4">
              <Search className="w-5 h-5 text-orange-400" />
              <h2 className="text-lg font-medium tracking-tight">
                Real-Time Team News
              </h2>
            </div>
            <form onSubmit={handleFetchNews} className="flex gap-2 mb-4">
              <input
                type="text"
                placeholder="e.g. Arsenal injuries"
                className="flex-1 w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-orange-500"
                value={newsQuery}
                onChange={(e) => setNewsQuery(e.target.value)}
              />
              <button
                type="submit"
                disabled={newsLoading || !newsQuery}
                className="bg-slate-700 hover:bg-slate-600 text-white px-3 rounded-lg transition-colors disabled:opacity-50 shrink-0"
              >
                {newsLoading ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Search className="w-4 h-4" />
                )}
              </button>
            </form>
            <div className="text-xs text-slate-300 leading-relaxed h-[140px] overflow-y-auto scrollbar-thin scrollbar-thumb-slate-800 border-b border-slate-700/45 pb-3">
              {newsError && (
                <div className="bg-amber-500/10 border border-amber-500/20 text-amber-300 p-2 text-[10px] rounded mb-3 leading-relaxed font-mono">
                  {newsError}
                </div>
              )}
              {newsResult ? (
                <div className="whitespace-pre-line">{newsResult}</div>
              ) : !newsError ? (
                <span className="text-slate-500 italic">
                  Enter a query to search recent team news, injuries, or
                  suspensions via Google Search.
                </span>
              ) : null}
            </div>

            {/* Integrated side-by-side indicator panels for dynamic mathematical modifiers */}
            {newsModifiers && (
              <div className="mt-4 space-y-3">
                <div className="text-[10px] font-semibold text-orange-400 uppercase tracking-widest font-mono">
                  AI-Extracted NLP Lead Tactical Variables (μ, Need to Win)
                </div>
                <div className="grid grid-cols-2 gap-3 text-[10px]">
                  {/* Home Team Column */}
                  <div className="bg-slate-900/60 border border-slate-700/30 p-2.5 rounded-lg space-y-1.5 shadow-md">
                    <div
                      className="font-semibold text-emerald-400 truncate border-b border-slate-800 pb-1 mb-1"
                      title={newsModifiers.home.teamName}
                    >
                      {newsModifiers.home.teamName}
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-400">Morale (μ_i):</span>
                      <span
                        className={`font-mono font-medium ${newsModifiers.home.sentimentScore >= 0 ? "text-emerald-400" : "text-rose-400"}`}
                      >
                        {newsModifiers.home.sentimentScore >= 0 ? "+" : ""}
                        {newsModifiers.home.sentimentScore.toFixed(2)}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-400">Volatility (σ_i²):</span>
                      <span className="font-mono text-slate-300">
                        {(newsModifiers.home.sentimentVolatility * 100).toFixed(
                          0,
                        )}
                        %
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-400">Need to Win:</span>
                      <span className="font-mono text-amber-300 font-medium">
                        {(newsModifiers.home.motivationFactor * 100).toFixed(0)}
                        %
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-400">Posture:</span>
                      <span
                        className={`font-mono ${newsModifiers.home.tacticalPosture === "High-Intensity Spikes" ? "text-rose-300" : "text-blue-300"}`}
                        title={newsModifiers.home.tacticalPosture}
                      >
                        {newsModifiers.home.tacticalPosture ===
                        "High-Intensity Spikes"
                          ? "High Press"
                          : "Low Block"}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-400">Fatigue Tax:</span>
                      <span className="font-mono text-rose-400">
                        {(newsModifiers.home.fatigueTax * 100).toFixed(0)}%
                      </span>
                    </div>
                    <div className="flex justify-between border-b border-slate-800 pb-1 mb-1">
                      <span className="text-slate-400">Pedigree:</span>
                      <span className="font-mono text-blue-400">
                        {newsModifiers.home.pedigreeMultiplier.toFixed(2)}x
                      </span>
                    </div>
                    <div className="text-[9px] text-slate-400 leading-normal max-h-[50px] overflow-y-auto scrollbar-none">
                      <strong>Injuries:</strong>{" "}
                      <span className="text-slate-300 font-mono text-[8.5px] uppercase">
                        {newsModifiers.home.injuryCriticality || "none"}
                      </span>{" "}
                      - {newsModifiers.home.injuryImpact}
                    </div>
                  </div>

                  {/* Away Team Column */}
                  <div className="bg-slate-900/60 border border-slate-700/30 p-2.5 rounded-lg space-y-1.5 shadow-md">
                    <div
                      className="font-semibold text-rose-400 truncate border-b border-slate-800 pb-1 mb-1"
                      title={newsModifiers.away.teamName}
                    >
                      {newsModifiers.away.teamName}
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-400">Morale (μ_i):</span>
                      <span
                        className={`font-mono font-medium ${newsModifiers.away.sentimentScore >= 0 ? "text-emerald-400" : "text-rose-400"}`}
                      >
                        {newsModifiers.away.sentimentScore >= 0 ? "+" : ""}
                        {newsModifiers.away.sentimentScore.toFixed(2)}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-400">Volatility (σ_i²):</span>
                      <span className="font-mono text-slate-300">
                        {(newsModifiers.away.sentimentVolatility * 100).toFixed(
                          0,
                        )}
                        %
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-400">Need to Win:</span>
                      <span className="font-mono text-amber-300 font-medium">
                        {(newsModifiers.away.motivationFactor * 100).toFixed(0)}
                        %
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-400">Posture:</span>
                      <span
                        className={`font-mono ${newsModifiers.away.tacticalPosture === "High-Intensity Spikes" ? "text-rose-300" : "text-blue-300"}`}
                        title={newsModifiers.away.tacticalPosture}
                      >
                        {newsModifiers.away.tacticalPosture ===
                        "High-Intensity Spikes"
                          ? "High Press"
                          : "Low Block"}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-400">Fatigue Tax:</span>
                      <span className="font-mono text-rose-400">
                        {(newsModifiers.away.fatigueTax * 100).toFixed(0)}%
                      </span>
                    </div>
                    <div className="flex justify-between border-b border-slate-800 pb-1 mb-1">
                      <span className="text-slate-400">Pedigree:</span>
                      <span className="font-mono text-blue-400">
                        {newsModifiers.away.pedigreeMultiplier.toFixed(2)}x
                      </span>
                    </div>
                    <div className="text-[9px] text-slate-400 leading-normal max-h-[50px] overflow-y-auto scrollbar-none">
                      <strong>Injuries:</strong>{" "}
                      <span className="text-slate-300 font-mono text-[8.5px] uppercase">
                        {newsModifiers.away.injuryCriticality || "none"}
                      </span>{" "}
                      - {newsModifiers.away.injuryImpact}
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Risk Exposure Donut */}
          <div className="bg-slate-800/30 border border-slate-700/50 rounded-xl p-6 flex-1 flex flex-col">
            <div className="flex items-center gap-2 mb-2">
              <ShieldAlert className="w-5 h-5 text-blue-400" />
              <h2 className="text-lg font-medium tracking-tight">
                Risk Exposure
              </h2>
            </div>
            <div className="flex-1 flex justify-center items-center py-4">
              <RiskExposureChart data={riskData} />
            </div>
            <div className="grid grid-cols-2 gap-x-2 gap-y-3 text-xs">
              {riskData.map((d) => (
                <div key={d.market} className="flex items-center gap-2">
                  <div
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{ backgroundColor: d.color }}
                  ></div>
                  <span className="text-slate-400 truncate" title={d.market}>
                    {d.market}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Best Winnable & Profitable Bets Highlight Engine */}
      {probabilities && bestBets && (
        <div className="bg-gradient-to-br from-slate-900/90 to-slate-800/80 border border-slate-700/60 rounded-xl p-5 space-y-5 animate-in fade-in duration-500">
          <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
            <div>
              <div className="text-[10px] font-bold text-amber-500 uppercase tracking-widest font-mono mb-1 flex items-center gap-1.5 select-none">
                <Flame className="w-3.5 h-3.5 animate-pulse text-amber-500" />
                Tactical Edge Search Active
              </div>
              <h2 className="text-lg font-bold text-slate-100 tracking-tight">
                AI Best Winnable & Profitable Bets
              </h2>
              <p className="text-xs text-slate-400">
                Heuristically detected deviations comparing news-adjusted
                expectancies with bookmaker static coefficients. Click on any
                card below to jump to that market.
              </p>
            </div>

            {/* Overall Champion Badge */}
            {bestBets.overall && (
              <div className="relative bg-gradient-to-r from-amber-500/10 to-yellow-500/10 border border-amber-500/35 px-4.5 py-2.5 rounded-xl flex items-center gap-3 shadow-[0_0_15px_rgba(245,158,11,0.08)] shrink-0 select-none">
                <Award className="w-5 h-5 text-amber-400" />
                <div>
                  <span className="text-[9px] font-mono text-amber-500 uppercase font-bold tracking-wider block">
                    ⭐️ OVERALL VALUE CHAMPION
                  </span>
                  <span className="text-xs font-bold text-slate-100 font-mono block">
                    {bestBets.overall.name}
                  </span>
                  <span className="text-[10px] text-emerald-400 font-mono font-medium block">
                    Est. Edge:{" "}
                    <strong className="font-bold">
                      +{(bestBets.overall.edge * 100).toFixed(1)}%
                    </strong>
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* Market Best Bets Row */}
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3.5">
            {["1x2", "btts", "over_under", "asian_ou", "asian_handicap"].map(
              (marketKey) => {
                const bet = bestBets[marketKey];
                if (!bet) return null;

                const isOverall =
                  bestBets.overall &&
                  bestBets.overall.key === bet.key &&
                  bestBets.overall.type === bet.type;
                const labelMap: any = {
                  "1x2": "1X2 / Double Chance",
                  btts: "BTTS Market",
                  over_under: "Over / Under Goals",
                  asian_ou: "Asian Over/Under",
                  asian_handicap: "Asian Handicap",
                };

                return (
                  <div
                    key={marketKey}
                    onClick={() => setActiveMarketTab(bet.type)}
                    className={`cursor-pointer rounded-xl p-3 border hover:scale-[1.02] transform transition-all duration-300 flex flex-col justify-between select-none ${
                      isOverall
                        ? "bg-amber-500/5 border-amber-500/30 shadow-[0_0_12px_rgba(245,158,11,0.05)]"
                        : "bg-slate-900/60 border-slate-800 hover:border-slate-700/60"
                    }`}
                  >
                    <div className="space-y-1">
                      <div className="flex justify-between items-center text-[8px] font-bold font-mono text-slate-500 uppercase tracking-wider">
                        <span>{labelMap[marketKey]}</span>
                        {isOverall && (
                          <span className="text-amber-500 font-extrabold flex items-center gap-0.5">
                            ★ TOP
                          </span>
                        )}
                      </div>
                      <div
                        className="text-xs font-bold text-slate-200 line-clamp-1 truncate animate-pulse"
                        title={bet.name}
                      >
                        {bet.name}
                      </div>
                    </div>

                    <div className="mt-4 pt-2.5 border-t border-slate-800/85 flex items-center justify-between font-mono">
                      <div>
                        <span className="text-[9px] text-slate-500 block">
                          Prob
                        </span>
                        <span className="text-xs font-bold text-slate-300">
                          {(bet.prob * 100).toFixed(0)}%
                        </span>
                      </div>
                      <div className="text-right">
                        <span className="text-[9px] text-slate-500 block">
                          Est. Edge
                        </span>
                        <span
                          className={`text-xs font-semibold ${bet.edge >= 0 ? "text-emerald-400" : "text-slate-400"}`}
                        >
                          {bet.edge >= 0
                            ? `+${(bet.edge * 100).toFixed(1)}%`
                            : `${(bet.edge * 100).toFixed(1)}%`}
                        </span>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleExecuteQuickTrade(bet.name, bet.odds || 1.85);
                      }}
                      className="w-full mt-3 py-1 bg-amber-500 hover:bg-amber-400 active:scale-95 text-slate-950 font-mono text-[9px] font-bold uppercase rounded-lg tracking-wider transition-all shadow-md shrink-0 cursor-pointer text-center"
                    >
                      ⚡ Quick Wager
                    </button>
                  </div>
                );
              },
            )}
          </div>
        </div>
      )}

      {/* Advanced Multi-Market Predictions */}
      <div className="bg-slate-800/30 border border-slate-700/50 rounded-xl p-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-700/50 pb-4 mb-6">
          <div>
            <h2 className="text-xl font-semibold tracking-tight text-slate-100 flex items-center gap-2">
              <Award className="w-5 h-5 text-emerald-400" />
              Comprehensive Market Predictive Modelling
            </h2>
            <p className="text-xs text-slate-400 mt-1 mb-4">
              Dixon-Coles bivariate Poisson estimates mapped to core derivative
              betting markets.
            </p>

            {/* Integrated strategy prediction view toggle */}
            <div className="inline-flex bg-slate-950/80 p-0.5 rounded-lg border border-slate-800 shrink-0 select-none items-center p-1 gap-1">
              <span className="text-[9px] font-mono font-bold text-slate-500 uppercase tracking-widest px-2-hidden sm:inline">
                STRATEGY:
              </span>
              <button
                onClick={() => {
                  setPredictionViewMode("raw");
                  logStep(
                    "info",
                    "View Mode adjusted: bypassed AI sentiments to view raw historical baseline statistics.",
                  );
                }}
                className={`px-3 py-1 rounded text-[10px] font-mono font-bold uppercase tracking-wider transition-all duration-200 cursor-pointer ${
                  predictionViewMode === "raw"
                    ? "bg-amber-500/20 text-amber-300 border border-amber-500/25"
                    : "text-slate-500 hover:text-slate-350 border border-transparent"
                }`}
              >
                📊 Raw Statistical
              </button>
              <button
                onClick={() => {
                  setPredictionViewMode("sentiment");
                  logStep(
                    "info",
                    "View Mode adjusted: activated AI sentiments, recasting Dixon-Coles expected goals with real-time news multipliers.",
                  );
                }}
                className={`px-3 py-1 rounded text-[10px] font-mono font-bold uppercase tracking-wider transition-all duration-200 cursor-pointer ${
                  predictionViewMode === "sentiment"
                    ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/25"
                    : "text-slate-500 hover:text-slate-350 border border-transparent"
                }`}
              >
                🧠 Sentiment-Adjusted (AI News)
              </button>
            </div>
          </div>

          {/* Scrollable / Responsive Tab list */}
          <div className="flex flex-wrap gap-2">
            <button
              id="tab-btn-1x2"
              onClick={() => setActiveMarketTab("1x2")}
              className={`px-4 py-2 rounded-lg text-xs font-medium cursor-pointer transition-all ${
                activeMarketTab === "1x2"
                  ? "bg-emerald-500 text-slate-950 font-semibold shadow-lg shadow-emerald-500/10"
                  : "bg-slate-800 text-slate-400 hover:bg-slate-700/50 hover:text-slate-200"
              }`}
            >
              Home / Draw / Away (1X2)
            </button>
            <button
              id="tab-btn-btts"
              onClick={() => setActiveMarketTab("btts")}
              className={`px-4 py-2 rounded-lg text-xs font-medium cursor-pointer transition-all ${
                activeMarketTab === "btts"
                  ? "bg-emerald-500 text-slate-950 font-semibold shadow-lg shadow-emerald-500/10"
                  : "bg-slate-800 text-slate-400 hover:bg-slate-700/50 hover:text-slate-200"
              }`}
            >
              Both Teams to Score
            </button>
            <button
              id="tab-btn-cs"
              onClick={() => setActiveMarketTab("correct_score")}
              className={`px-4 py-2 rounded-lg text-xs font-medium cursor-pointer transition-all ${
                activeMarketTab === "correct_score"
                  ? "bg-emerald-500 text-slate-950 font-semibold shadow-lg shadow-emerald-500/10"
                  : "bg-slate-800 text-slate-400 hover:bg-slate-700/50 hover:text-slate-200"
              }`}
            >
              Correct Scores
            </button>
            <button
              id="tab-btn-ou"
              onClick={() => setActiveMarketTab("over_under")}
              className={`px-4 py-2 rounded-lg text-xs font-medium cursor-pointer transition-all ${
                activeMarketTab === "over_under"
                  ? "bg-emerald-500 text-slate-950 font-semibold shadow-lg shadow-emerald-500/10"
                  : "bg-slate-800 text-slate-400 hover:bg-slate-700/50 hover:text-slate-200"
              }`}
            >
              Over / Under (0.5 - 7.5)
            </button>
            <button
              id="tab-btn-asian-ou"
              onClick={() => setActiveMarketTab("asian_ou")}
              className={`px-4 py-2 rounded-lg text-xs font-medium cursor-pointer transition-all ${
                activeMarketTab === "asian_ou"
                  ? "bg-emerald-500 text-slate-950 font-semibold shadow-lg shadow-emerald-500/10"
                  : "bg-slate-800 text-slate-400 hover:bg-slate-700/50 hover:text-slate-200"
              }`}
            >
              Asian Over/Under (1 - 8)
            </button>
            <button
              id="tab-btn-handicap"
              onClick={() => setActiveMarketTab("asian_handicap")}
              className={`px-4 py-2 rounded-lg text-xs font-medium cursor-pointer transition-all ${
                activeMarketTab === "asian_handicap"
                  ? "bg-emerald-500 text-slate-950 font-semibold shadow-lg shadow-emerald-500/10"
                  : "bg-slate-800 text-slate-400 hover:bg-slate-700/50 hover:text-slate-200"
              }`}
            >
              Asian Handicap
            </button>
          </div>
        </div>

        {!probabilities ? (
          <div className="h-48 flex flex-col items-center justify-center text-slate-500 text-sm italic border border-dashed border-slate-700 rounded-xl bg-slate-900/20">
            <p>
              Paste raw matchup data and run the parser to unlock live market
              estimations.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {activeMarketTab === "1x2" && (
              <div className="space-y-6">
                {/* Main 3 columns */}
                <div className="grid md:grid-cols-3 gap-6">
                  {/* Home Win card */}
                  <div
                    className={`relative bg-slate-900/60 rounded-xl p-6 border transition-all duration-300 ${
                      bestBets?.["1x2"]?.key === "home"
                        ? "border-amber-500 ring-2 ring-amber-500/25 shadow-lg shadow-amber-500/10"
                        : "border-emerald-500/20 hover:border-emerald-500/40"
                    }`}
                  >
                    {bestBets?.["1x2"]?.key === "home" && (
                      <div className="absolute -top-2.5 -right-2.5 bg-gradient-to-r from-amber-500 to-yellow-500 text-slate-950 font-extrabold font-mono text-[8px] uppercase tracking-wider px-2.5 py-0.5 rounded-full shadow-md flex items-center gap-1 z-10 select-none">
                        <Star className="w-2.5 h-2.5 fill-current" /> BEST BET{" "}
                        {bestBets?.["1x2"]?.edge > 0
                          ? `+${(bestBets["1x2"].edge * 100).toFixed(0)}% EV`
                          : ""}
                      </div>
                    )}
                    <div className="flex justify-between items-center mb-4">
                      <span className="text-xs uppercase font-mono tracking-widest text-emerald-400 font-medium">
                        {parsedData?.metadata?.homeTeam || "Home"} Win
                      </span>
                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 font-mono font-bold">
                        1
                      </span>
                    </div>
                    <div className="text-4xl font-mono font-bold text-emerald-400">
                      {(probabilities.homeWin * 100).toFixed(1)}%
                    </div>
                    <div className="mt-4 pt-4 border-t border-slate-800/60 flex justify-between items-center text-xs font-mono">
                      <span className="text-slate-500">Fair Odds:</span>
                      <span className="text-slate-200 font-bold">
                        {probabilities.homeWin > 0
                          ? (1 / probabilities.homeWin).toFixed(2)
                          : "N/A"}
                      </span>
                    </div>
                    <div className="w-full bg-slate-800 h-1.5 rounded-full overflow-hidden mt-4">
                      <div
                        className="bg-emerald-500 h-full rounded-full transition-all duration-500"
                        style={{ width: `${probabilities.homeWin * 100}%` }}
                      ></div>
                    </div>
                  </div>

                  {/* Draw card */}
                  <div
                    className={`relative bg-slate-900/60 rounded-xl p-6 border transition-all duration-300 ${
                      bestBets?.["1x2"]?.key === "draw"
                        ? "border-amber-500 ring-2 ring-amber-500/25 shadow-lg shadow-amber-500/10"
                        : "border-slate-700/40 hover:border-slate-500/30"
                    }`}
                  >
                    {bestBets?.["1x2"]?.key === "draw" && (
                      <div className="absolute -top-2.5 -right-2.5 bg-gradient-to-r from-amber-500 to-yellow-500 text-slate-950 font-extrabold font-mono text-[8px] uppercase tracking-wider px-2.5 py-0.5 rounded-full shadow-md flex items-center gap-1 z-10 select-none">
                        <Star className="w-2.5 h-2.5 fill-current" /> BEST BET{" "}
                        {bestBets?.["1x2"]?.edge > 0
                          ? `+${(bestBets["1x2"].edge * 100).toFixed(0)}% EV`
                          : ""}
                      </div>
                    )}
                    <div className="flex justify-between items-center mb-4">
                      <span className="text-xs uppercase font-mono tracking-widest text-slate-400 font-medium">
                        Draw Prediction
                      </span>
                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-slate-800 text-slate-400 font-mono font-bold">
                        X
                      </span>
                    </div>
                    <div className="text-4xl font-mono font-bold text-slate-100">
                      {(probabilities.draw * 100).toFixed(1)}%
                    </div>
                    <div className="mt-4 pt-4 border-t border-slate-800/60 flex justify-between items-center text-xs font-mono">
                      <span className="text-slate-500">Fair Odds:</span>
                      <span className="text-slate-200 font-bold">
                        {probabilities.draw > 0
                          ? (1 / probabilities.draw).toFixed(2)
                          : "N/A"}
                      </span>
                    </div>
                    <div className="w-full bg-slate-800 h-1.5 rounded-full overflow-hidden mt-4">
                      <div
                        className="bg-slate-400 h-full rounded-full transition-all duration-500"
                        style={{ width: `${probabilities.draw * 100}%` }}
                      ></div>
                    </div>
                  </div>

                  {/* Away Win card */}
                  <div
                    className={`relative bg-slate-900/60 rounded-xl p-6 border transition-all duration-300 ${
                      bestBets?.["1x2"]?.key === "away"
                        ? "border-amber-500 ring-2 ring-amber-500/25 shadow-lg shadow-amber-500/10"
                        : "border-rose-500/20 hover:border-rose-500/40"
                    }`}
                  >
                    {bestBets?.["1x2"]?.key === "away" && (
                      <div className="absolute -top-2.5 -right-2.5 bg-gradient-to-r from-amber-500 to-yellow-500 text-slate-950 font-extrabold font-mono text-[8px] uppercase tracking-wider px-2.5 py-0.5 rounded-full shadow-md flex items-center gap-1 z-10 select-none">
                        <Star className="w-2.5 h-2.5 fill-current" /> BEST BET{" "}
                        {bestBets?.["1x2"]?.edge > 0
                          ? `+${(bestBets["1x2"].edge * 100).toFixed(0)}% EV`
                          : ""}
                      </div>
                    )}
                    <div className="flex justify-between items-center mb-4">
                      <span className="text-xs uppercase font-mono tracking-widest text-rose-400 font-medium">
                        {parsedData?.metadata?.awayTeam || "Away"} Win
                      </span>
                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-rose-500/10 text-rose-400 font-mono font-bold">
                        2
                      </span>
                    </div>
                    <div className="text-4xl font-mono font-bold text-rose-400">
                      {(probabilities.awayWin * 100).toFixed(1)}%
                    </div>
                    <div className="mt-4 pt-4 border-t border-slate-800/60 flex justify-between items-center text-xs font-mono">
                      <span className="text-slate-500">Fair Odds:</span>
                      <span className="text-slate-200 font-bold">
                        {probabilities.awayWin > 0
                          ? (1 / probabilities.awayWin).toFixed(2)
                          : "N/A"}
                      </span>
                    </div>
                    <div className="w-full bg-slate-800 h-1.5 rounded-full overflow-hidden mt-4">
                      <div
                        className="bg-rose-500 h-full rounded-full transition-all duration-500"
                        style={{ width: `${probabilities.awayWin * 100}%` }}
                      ></div>
                    </div>
                  </div>
                </div>

                {/* Double Chance Options */}
                <div className="bg-slate-900/40 rounded-xl p-6 border border-slate-700/40">
                  <h4 className="text-sm font-semibold uppercase tracking-wider text-slate-400 mb-4 flex items-center gap-2">
                    <Layers className="w-4 h-4 text-emerald-400" />
                    Double Chance Aggregated Probabilities
                  </h4>
                  <div className="grid md:grid-cols-3 gap-6">
                    {/* 1X */}
                    <div
                      className={`relative bg-slate-950/40 border rounded-lg p-4 transition-all hover:bg-slate-900/50 ${
                        bestBets?.["1x2"]?.key === "1X"
                          ? "border-amber-500 ring-1 ring-amber-500/20 shadow-lg shadow-amber-500/5 bg-amber-500/5"
                          : "border-slate-850"
                      }`}
                    >
                      {bestBets?.["1x2"]?.key === "1X" && (
                        <div className="absolute -top-2 -right-2 bg-gradient-to-r from-amber-500 to-yellow-500 text-slate-950 font-extrabold font-mono text-[7px] uppercase tracking-wider px-1.5 py-0.5 rounded shadow-sm flex items-center gap-0.5 z-10 animate-pulse">
                          <Star className="w-2 h-2 fill-current" /> BEST BET
                        </div>
                      )}
                      <div className="flex justify-between text-xs font-mono font-medium text-slate-300 mb-2">
                        <span>
                          {parsedData?.metadata?.homeTeam || "Home"} or Draw
                          (1X)
                        </span>
                        <span className="text-emerald-400 font-bold font-mono">
                          {(
                            (probabilities.homeWin + probabilities.draw) *
                            100
                          ).toFixed(1)}
                          %
                        </span>
                      </div>
                      <div className="w-full bg-slate-800 h-2 rounded-full overflow-hidden">
                        <div
                          className="bg-emerald-500 h-full rounded-full transition-all duration-500"
                          style={{
                            width: `${(probabilities.homeWin + probabilities.draw) * 100}%`,
                          }}
                        ></div>
                      </div>
                      <span className="text-[10px] text-slate-500 font-mono mt-1 block text-right">
                        Fair Odds:{" "}
                        {probabilities.homeWin + probabilities.draw > 0
                          ? (
                              1 /
                              (probabilities.homeWin + probabilities.draw)
                            ).toFixed(2)
                          : "N/A"}
                      </span>
                    </div>

                    {/* 12 */}
                    <div
                      className={`relative bg-slate-950/40 border rounded-lg p-4 transition-all hover:bg-slate-900/50 ${
                        bestBets?.["1x2"]?.key === "12"
                          ? "border-amber-500 ring-1 ring-amber-500/20 shadow-lg shadow-amber-500/5 bg-amber-500/5"
                          : "border-slate-850"
                      }`}
                    >
                      {bestBets?.["1x2"]?.key === "12" && (
                        <div className="absolute -top-2 -right-2 bg-gradient-to-r from-amber-500 to-yellow-500 text-slate-950 font-extrabold font-mono text-[7px] uppercase tracking-wider px-1.5 py-0.5 rounded shadow-sm flex items-center gap-0.5 z-10 animate-pulse">
                          <Star className="w-2 h-2 fill-current" /> BEST BET
                        </div>
                      )}
                      <div className="flex justify-between text-xs font-mono font-medium text-slate-300 mb-2">
                        <span>
                          {parsedData?.metadata?.homeTeam || "Home"} or{" "}
                          {parsedData?.metadata?.awayTeam || "Away"} (12)
                        </span>
                        <span className="text-blue-400 font-bold font-mono">
                          {(
                            (probabilities.homeWin + probabilities.awayWin) *
                            100
                          ).toFixed(1)}
                          %
                        </span>
                      </div>
                      <div className="w-full bg-slate-800 h-2 rounded-full overflow-hidden">
                        <div
                          className="bg-blue-500 h-full rounded-full transition-all duration-500"
                          style={{
                            width: `${(probabilities.homeWin + probabilities.awayWin) * 100}%`,
                          }}
                        ></div>
                      </div>
                      <span className="text-[10px] text-slate-500 font-mono mt-1 block text-right">
                        Fair Odds:{" "}
                        {probabilities.homeWin + probabilities.awayWin > 0
                          ? (
                              1 /
                              (probabilities.homeWin + probabilities.awayWin)
                            ).toFixed(2)
                          : "N/A"}
                      </span>
                    </div>

                    {/* X2 */}
                    <div
                      className={`relative bg-slate-950/40 border rounded-lg p-4 transition-all hover:bg-slate-900/50 ${
                        bestBets?.["1x2"]?.key === "X2"
                          ? "border-amber-500 ring-1 ring-amber-500/20 shadow-lg shadow-amber-500/5 bg-amber-500/5"
                          : "border-slate-850"
                      }`}
                    >
                      {bestBets?.["1x2"]?.key === "X2" && (
                        <div className="absolute -top-2 -right-2 bg-gradient-to-r from-amber-500 to-yellow-500 text-slate-950 font-extrabold font-mono text-[7px] uppercase tracking-wider px-1.5 py-0.5 rounded shadow-sm flex items-center gap-0.5 z-10 animate-pulse">
                          <Star className="w-2 h-2 fill-current" /> BEST BET
                        </div>
                      )}
                      <div className="flex justify-between text-xs font-mono font-medium text-slate-300 mb-2">
                        <span>
                          {parsedData?.metadata?.awayTeam || "Away"} or Draw
                          (X2)
                        </span>
                        <span
                          className="text-rose-450 font-bold font-mono"
                          style={{ color: "#fb7185" }}
                        >
                          {(
                            (probabilities.awayWin + probabilities.draw) *
                            100
                          ).toFixed(1)}
                          %
                        </span>
                      </div>
                      <div className="w-full bg-slate-800 h-2 rounded-full overflow-hidden">
                        <div
                          className="bg-rose-500 h-full rounded-full transition-all duration-500"
                          style={{
                            width: `${(probabilities.awayWin + probabilities.draw) * 100}%`,
                          }}
                        ></div>
                      </div>
                      <span className="text-[10px] text-slate-500 font-mono mt-1 block text-right">
                        Fair Odds:{" "}
                        {probabilities.awayWin + probabilities.draw > 0
                          ? (
                              1 /
                              (probabilities.awayWin + probabilities.draw)
                            ).toFixed(2)
                          : "N/A"}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {activeMarketTab === "btts" && (
              <div className="bg-slate-900/60 rounded-xl p-6 border border-slate-700/40 max-w-2xl mx-auto">
                <h4 className="text-sm font-semibold uppercase tracking-wider text-slate-400 mb-6 flex items-center gap-2">
                  <Layers className="w-4 h-4 text-emerald-400" />
                  Both Teams to Score (BTTS) Yes / No
                </h4>
                <div className="grid grid-cols-2 gap-4 mb-6">
                  <div
                    className={`relative border rounded-lg p-4 text-center transition-all ${
                      bestBets?.["btts"]?.key === "yes"
                        ? "border-amber-500 ring-2 ring-amber-500/20 bg-amber-500/5 shadow-md shadow-amber-500/10 font-bold"
                        : "border-emerald-500/20 bg-emerald-950/20"
                    }`}
                  >
                    {bestBets?.["btts"]?.key === "yes" && (
                      <div className="absolute -top-2.5 right-1/2 translate-x-1/2 bg-gradient-to-r from-amber-500 to-yellow-500 text-slate-950 font-extrabold font-mono text-[8px] uppercase tracking-wider px-2.5 py-0.5 rounded-full shadow-md flex items-center gap-1 z-10 select-none animate-pulse">
                        <Star className="w-2.5 h-2.5 fill-current" /> BEST BET
                      </div>
                    )}
                    <span className="text-[10px] uppercase font-mono tracking-widest text-emerald-400 font-medium">
                      YES
                    </span>
                    <div className="text-3xl font-mono font-bold text-emerald-400 mt-2">
                      {(probabilities.bothTeamsToScore.yes * 100).toFixed(1)}%
                    </div>
                    <span className="text-[10px] text-slate-500 font-mono mt-1 block font-normal">
                      Fair Odds:{" "}
                      {probabilities.bothTeamsToScore.yes > 0
                        ? (1 / probabilities.bothTeamsToScore.yes).toFixed(2)
                        : "N/A"}
                    </span>
                  </div>
                  <div
                    className={`relative border rounded-lg p-4 text-center transition-all ${
                      bestBets?.["btts"]?.key === "no"
                        ? "border-amber-500 ring-2 ring-amber-500/20 bg-amber-500/5 shadow-md shadow-amber-500/10 font-bold"
                        : "border-rose-500/20 bg-rose-955/20"
                    }`}
                  >
                    {bestBets?.["btts"]?.key === "no" && (
                      <div className="absolute -top-2.5 right-1/2 translate-x-1/2 bg-gradient-to-r from-amber-500 to-yellow-500 text-slate-950 font-extrabold font-mono text-[8px] uppercase tracking-wider px-2.5 py-0.5 rounded-full shadow-md flex items-center gap-1 z-10 select-none animate-pulse">
                        <Star className="w-2.5 h-2.5 fill-current" /> BEST BET
                      </div>
                    )}
                    <span className="text-[10px] uppercase font-mono tracking-widest text-rose-400 font-medium">
                      NO
                    </span>
                    <div className="text-3xl font-mono font-bold text-rose-400 mt-2">
                      {(probabilities.bothTeamsToScore.no * 100).toFixed(1)}%
                    </div>
                    <span className="text-[10px] text-slate-500 font-mono mt-1 block font-normal">
                      Fair Odds:{" "}
                      {probabilities.bothTeamsToScore.no > 0
                        ? (1 / probabilities.bothTeamsToScore.no).toFixed(2)
                        : "N/A"}
                    </span>
                  </div>
                </div>
                <div className="w-full bg-rose-500 h-4 rounded-full overflow-hidden flex">
                  <div
                    className="bg-emerald-500 h-full transition-all duration-500 border-r border-slate-900"
                    style={{
                      width: `${probabilities.bothTeamsToScore.yes * 100}%`,
                    }}
                  ></div>
                  <div
                    className="flex-1 transition-all duration-500"
                    style={{
                      width: `${probabilities.bothTeamsToScore.no * 100}%`,
                    }}
                  ></div>
                </div>
                <div className="flex justify-between text-[10px] text-slate-400 font-mono mt-2">
                  <span>
                    Yes ({(probabilities.bothTeamsToScore.yes * 100).toFixed(0)}
                    %)
                  </span>
                  <span>
                    No ({(probabilities.bothTeamsToScore.no * 100).toFixed(0)}%)
                  </span>
                </div>
              </div>
            )}

            {activeMarketTab === "correct_score" && (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
                {probabilities.correctScores.slice(0, 10).map((cs: any) => {
                  const isHome = cs.homeGoals > cs.awayGoals;
                  const isDraw = cs.homeGoals === cs.awayGoals;
                  const borderClass = isHome
                    ? "border-emerald-500/20 hover:border-emerald-500/50 bg-emerald-950/5"
                    : isDraw
                      ? "border-slate-700/40 hover:border-slate-500/50 bg-slate-800/10"
                      : "border-rose-500/20 hover:border-rose-500/50 bg-rose-950/5";
                  return (
                    <div
                      key={cs.score}
                      className={`border rounded-xl p-4 transition-all duration-300 flex flex-col justify-between ${borderClass}`}
                    >
                      <div className="flex justify-between items-center mb-2">
                        <span className="text-sm font-semibold font-mono text-slate-200">
                          {cs.score}
                        </span>
                        <span
                          className={`text-[10px] px-1.5 py-0.5 rounded-full font-mono ${
                            isHome
                              ? "bg-emerald-500/10 text-emerald-400"
                              : isDraw
                                ? "bg-slate-700 text-slate-300"
                                : "bg-rose-500/10 text-rose-400"
                          }`}
                        >
                          {isHome ? "H-Win" : isDraw ? "Draw" : "A-Win"}
                        </span>
                      </div>
                      <div className="mt-2">
                        <div className="text-xl font-mono font-bold text-slate-100">
                          {(cs.prob * 100).toFixed(2)}%
                        </div>
                        <span className="text-[10px] text-slate-500 font-mono mt-1 block">
                          Fair Odds:{" "}
                          {cs.prob > 0 ? (1 / cs.prob).toFixed(2) : "N/A"}
                        </span>
                      </div>
                      <div className="w-full bg-slate-800 h-1 rounded-full mt-3 overflow-hidden">
                        <div
                          className={`h-full rounded-full ${
                            isHome
                              ? "bg-emerald-500"
                              : isDraw
                                ? "bg-slate-400"
                                : "bg-rose-500"
                          }`}
                          style={{
                            width: `${Math.min(100, cs.prob * 100 * 5)}%`,
                          }}
                        ></div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {activeMarketTab === "over_under" && (
              <div className="bg-slate-900/40 border border-slate-700/30 rounded-xl overflow-hidden">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-800/80 border-b border-slate-700/50 text-xs text-slate-400 uppercase tracking-wider font-semibold">
                      <th className="p-4">Goal Line</th>
                      <th className="p-4">Under Probability</th>
                      <th className="p-4 text-center">
                        Over/Under Dynamic Spread
                      </th>
                      <th className="p-4 text-right">Over Probability</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800 text-sm font-mono text-slate-300">
                    {probabilities.overUnder.map((ou: any) => (
                      <tr
                        key={ou.line}
                        className="hover:bg-slate-800/40 transition-colors"
                      >
                        <td className="p-4 font-bold text-slate-200">
                          {ou.line.toFixed(1)}
                        </td>
                        <td
                          className={`p-4 transition-all duration-300 ${bestBets?.over_under?.key === "under_" + ou.line ? "bg-amber-500/10 border-l-2 border-amber-500 shadow-inner" : ""}`}
                        >
                          <div className="flex flex-col relative">
                            {bestBets?.over_under?.key ===
                              "under_" + ou.line && (
                              <span className="absolute -top-3.5 -left-1 text-[8px] text-amber-500 font-extrabold flex items-center gap-0.5 animate-pulse uppercase">
                                <Star className="w-2h-2 fill-current" /> Best
                                Under EV
                              </span>
                            )}
                            <span className="font-bold text-slate-300">
                              {(ou.under * 100).toFixed(1)}%
                            </span>
                            <span className="text-[10px] text-slate-500">
                              Fair Odds:{" "}
                              {ou.under > 0 ? (1 / ou.under).toFixed(2) : "N/A"}
                            </span>
                          </div>
                        </td>
                        <td className="p-4">
                          <div className="w-full bg-slate-800 h-3 rounded-full overflow-hidden flex">
                            <div
                              className="bg-slate-500 h-full border-r border-slate-900"
                              style={{ width: `${ou.under * 100}%` }}
                            ></div>
                            <div
                              className="bg-blue-500 h-full"
                              style={{ width: `${ou.over * 100}%` }}
                            ></div>
                          </div>
                        </td>
                        <td
                          className={`p-4 text-right transition-all duration-300 ${bestBets?.over_under?.key === "over_" + ou.line ? "bg-amber-500/10 border-r-2 border-amber-500 shadow-inner" : ""}`}
                        >
                          <div className="flex flex-col items-end relative">
                            {bestBets?.over_under?.key ===
                              "over_" + ou.line && (
                              <span className="absolute -top-3.5 -right-1 text-[8px] text-amber-500 font-extrabold flex items-center gap-0.5 animate-pulse uppercase">
                                Best Over EV{" "}
                                <Star className="w-2.5 h-2.5 fill-current" />
                              </span>
                            )}
                            <span className="font-bold text-blue-400">
                              {(ou.over * 100).toFixed(1)}%
                            </span>
                            <span className="text-[10px] text-slate-500">
                              Fair Odds:{" "}
                              {ou.over > 0 ? (1 / ou.over).toFixed(2) : "N/A"}
                            </span>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {activeMarketTab === "asian_ou" && (
              <div className="bg-slate-900/40 border border-slate-700/30 rounded-xl overflow-hidden max-h-[500px] overflow-y-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-800/80 border-b border-slate-700/50 text-[10px] text-slate-400 uppercase tracking-widest font-semibold">
                      <th className="p-4 sticky top-0 bg-slate-800">
                        Goal Line (Asian)
                      </th>
                      <th className="p-4 text-emerald-400 sticky top-0 bg-slate-800">
                        Over Win Full
                      </th>
                      <th className="p-4 text-emerald-500 sticky top-0 bg-slate-800">
                        Over Win Half
                      </th>
                      <th className="p-4 text-slate-400 sticky top-0 bg-slate-800">
                        Refund (Push)
                      </th>
                      <th className="p-4 text-rose-500 sticky top-0 bg-slate-800">
                        Under Win Half
                      </th>
                      <th className="p-4 text-rose-400 sticky top-0 bg-slate-800">
                        Under Win Full
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800 text-xs font-mono text-slate-300">
                    {probabilities.asianOverUnder.map((aou: any) => (
                      <tr
                        key={aou.line}
                        className="hover:bg-slate-800/40 transition-colors"
                      >
                        <td className="p-4 font-bold text-slate-200 border-r border-slate-800">
                          {aou.line.toFixed(2)}
                        </td>
                        <td
                          className={`p-4 text-emerald-400 transition-all duration-300 ${bestBets?.asian_ou?.key === "over_" + aou.line ? "bg-amber-500/10 font-bold border-y border-amber-500/30" : ""}`}
                        >
                          {(aou.overWinFull * 100).toFixed(1)}%
                        </td>
                        <td
                          className={`p-4 text-emerald-500 transition-all duration-300 ${bestBets?.asian_ou?.key === "over_" + aou.line ? "bg-amber-500/10 font-bold border-y border-amber-500/30" : ""}`}
                        >
                          {(aou.overWinHalf * 100).toFixed(1)}%
                        </td>
                        <td className="p-4 text-slate-400">
                          {(aou.push * 100).toFixed(1)}%
                        </td>
                        <td
                          className={`p-4 text-rose-500 transition-all duration-300 ${bestBets?.asian_ou?.key === "under_" + aou.line ? "bg-amber-500/10 font-bold border-y border-amber-500/30" : ""}`}
                        >
                          {(aou.underWinHalf * 100).toFixed(1)}%
                        </td>
                        <td
                          className={`p-4 text-rose-400 transition-all duration-300 ${bestBets?.asian_ou?.key === "under_" + aou.line ? "bg-amber-500/10 font-bold border-y border-amber-500/30" : ""}`}
                        >
                          {(aou.underWinFull * 100).toFixed(1)}%
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {activeMarketTab === "asian_handicap" && (
              <div className="bg-slate-900/40 border border-slate-700/30 rounded-xl overflow-hidden max-h-[500px] overflow-y-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-800/80 border-b border-slate-700/50 text-[10px] text-slate-400 uppercase tracking-widest font-semibold">
                      <th className="p-4 sticky top-0 bg-slate-800">
                        Handicap (Home-Perspective)
                      </th>
                      <th className="p-4 text-emerald-400 sticky top-0 bg-slate-800">
                        Home Win Full
                      </th>
                      <th className="p-4 text-emerald-500 sticky top-0 bg-slate-800">
                        Home Win Half
                      </th>
                      <th className="p-4 text-slate-400 sticky top-0 bg-slate-800">
                        Refund (Push)
                      </th>
                      <th className="p-4 text-rose-500 sticky top-0 bg-slate-105 sticky top-0 bg-slate-800">
                        Away Win Half
                      </th>
                      <th className="p-4 text-rose-400 sticky top-0 bg-slate-800">
                        Away Win Full
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800 text-xs font-mono text-slate-300">
                    {probabilities.asianHandicap.map((ah: any) => (
                      <tr
                        key={ah.line}
                        className="hover:bg-slate-800/40 transition-colors"
                      >
                        <td className="p-4 font-bold text-slate-200 border-r border-slate-800">
                          {ah.line > 0
                            ? `+${ah.line.toFixed(2)}`
                            : ah.line === 0
                              ? "0.00"
                              : ah.line.toFixed(2)}
                        </td>
                        <td
                          className={`p-4 text-emerald-400 transition-all duration-300 ${bestBets?.asian_handicap?.key === "home_" + ah.line ? "bg-amber-500/10 font-bold border-y border-amber-500/30" : ""}`}
                        >
                          {(ah.homeWinFull * 100).toFixed(1)}%
                        </td>
                        <td
                          className={`p-4 text-emerald-500 transition-all duration-300 ${bestBets?.asian_handicap?.key === "home_" + ah.line ? "bg-amber-500/10 font-bold border-y border-amber-500/30" : ""}`}
                        >
                          {(ah.homeWinHalf * 100).toFixed(1)}%
                        </td>
                        <td className="p-4 text-slate-400">
                          {(ah.push * 100).toFixed(1)}%
                        </td>
                        <td
                          className={`p-4 text-rose-500 transition-all duration-300 ${bestBets?.asian_handicap?.key === "away_" + ah.line ? "bg-amber-500/10 font-bold border-y border-amber-500/30" : ""}`}
                        >
                          {(ah.awayWinHalf * 100).toFixed(1)}%
                        </td>
                        <td
                          className={`p-4 text-rose-400 transition-all duration-300 ${bestBets?.asian_handicap?.key === "away_" + ah.line ? "bg-amber-500/10 font-bold border-y border-amber-500/30" : ""}`}
                        >
                          {(ah.awayWinFull * 100).toFixed(1)}%
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </div>

      {/* System Exploits & NLP Ingest Logging Station  */}
      <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-5 shadow-2xl relative overflow-hidden font-mono text-xs mt-6">
        <div className="absolute top-0 right-0 w-32 h-32 bg-slate-550/5 rounded-full blur-2xl"></div>
        <div className="flex justify-between items-center border-b border-slate-850 pb-3 mb-4 select-none">
          <div className="flex items-center gap-2">
            <div className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse"></div>
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
              AI Internal Diagnostics Core & API-Tracker Transceiver
            </span>

            {/* Floating High-Probability Prediction Opportunity Alert */}
            {tradeAlertToast && (
              <div
                className={`fixed ${highVelocityToast ? "bottom-[250px]" : "bottom-6"} right-6 z-50 max-w-sm bg-slate-900 border border-emerald-500/20 rounded-xl p-4 shadow-[0_0_35px_rgba(16,185,129,0.25)] animate-in slide-in-from-bottom duration-300 font-mono text-xs select-none`}
              >
                <div className="flex items-start gap-4">
                  <div className="bg-emerald-500/20 p-2.5 rounded-lg text-emerald-400 mt-0.5 animate-bounce">
                    <Crown className="w-5 h-5 shrink-0" />
                  </div>
                  <div className="flex-1">
                    <div className="flex justify-between items-center mb-1.5 border-b border-emerald-500/10 pb-1.5">
                      <span className="text-emerald-400 font-extrabold uppercase tracking-widest text-[8px]">
                        🏆 NEW GOLDEN EDGE FOUND
                      </span>
                      <button
                        type="button"
                        onClick={() => setTradeAlertToast(null)}
                        className="text-slate-500 hover:text-white font-sans text-sm font-bold cursor-pointer transition-colors leading-none"
                      >
                        ×
                      </button>
                    </div>
                    <h3 className="text-white font-bold text-xs">
                      {tradeAlertToast.name}
                    </h3>
                    <div className="grid grid-cols-3 gap-1.5 my-2.5 text-center text-[10px]">
                      <div className="bg-slate-950/60 p-1.5 rounded border border-slate-850">
                        <span className="text-slate-500 block text-[7px] uppercase font-bold">
                          Model Prob
                        </span>
                        <strong className="text-zinc-100">
                          {(tradeAlertToast.prob * 100).toFixed(1)}%
                        </strong>
                      </div>
                      <div className="bg-slate-950/60 p-1.5 rounded border border-slate-850">
                        <span className="text-slate-500 block text-[7px] uppercase font-bold">
                          Market Odds
                        </span>
                        <strong className="text-zinc-105">
                          @{tradeAlertToast.odds.toFixed(2)}
                        </strong>
                      </div>
                      <div className="bg-slate-950/60 p-1.5 rounded border border-slate-850">
                        <span className="text-slate-500 block text-[7px] uppercase font-bold text-emerald-400 font-semibold animate-pulse">
                          Active Edge
                        </span>
                        <strong className="text-emerald-400">
                          +{(tradeAlertToast.edge * 100).toFixed(1)}%
                        </strong>
                      </div>
                    </div>
                    <p className="text-slate-400 text-[9px] leading-relaxed">
                      A highly lucrative, positive-expected-value opportunity
                      has been identified inside the Bayesian Poisson matrices.
                      Action is requested to preserve portfolio margins.
                    </p>
                    <div className="mt-3 flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setTradeAlertToast(null)}
                        className="text-slate-500 hover:text-slate-350 text-[10px] uppercase font-bold py-1 px-3 rounded-md cursor-pointer transition-all border border-slate-850 bg-slate-950"
                      >
                        Dismiss
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard.writeText(
                            `Bet: ${tradeAlertToast.name} | Odds: @${tradeAlertToast.odds.toFixed(2)} | Edge: +${(tradeAlertToast.edge * 100).toFixed(1)}%`,
                          );
                          setTradeAlertToast(null);
                        }}
                        className="bg-emerald-500 hover:bg-emerald-600 text-slate-950 text-[10px] uppercase font-bold py-1 px-3 rounded-md cursor-pointer transition-all font-sans font-extrabold"
                      >
                        Copy Sizing
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Floating Critical Speed Alarm Portal (Urgent HUD Warning Overlay) */}
            {highVelocityToast && (
              <div className="fixed bottom-6 right-6 z-50 max-w-sm bg-slate-900 border border-slate-800 rounded-xl p-4 shadow-[0_0_30px_rgba(244,63,94,0.35)] animate-in slide-in-from-bottom duration-300 font-mono text-xs select-none">
                <div className="flex items-start gap-3">
                  <div className="bg-rose-500/20 p-2 rounded-lg text-rose-400 animate-pulse mt-0.5 animate-bounce">
                    <ShieldAlert className="w-5 h-5 shrink-0" />
                  </div>
                  <div className="flex-1">
                    <div className="flex justify-between items-center mb-1 border-b border-rose-955 pb-1">
                      <span className="text-rose-400 font-extrabold uppercase tracking-widest text-[8px] animate-pulse">
                        🔥 VELOCITY LIMIT BREACHED
                      </span>
                      <button
                        type="button"
                        onClick={() => setHighVelocityToast(null)}
                        className="text-slate-500 hover:text-white font-sans text-sm font-bold cursor-pointer transition-colors"
                      >
                        ×
                      </button>
                    </div>
                    <h3 className="text-white font-bold text-xs">
                      {highVelocityToast.team} Model Alert
                    </h3>
                    <p className="text-slate-400 text-[10px] leading-relaxed mt-1">
                      The {highVelocityToast.metric} has expanded to{" "}
                      <strong className="text-rose-400">
                        {highVelocityToast.value}
                      </strong>
                      , crossing the safety buffer limit of{" "}
                      {highVelocityToast.limit}! Mathematical model drifts are
                      currently active in calculation queues.
                    </p>
                    <div className="mt-3 flex justify-end">
                      <button
                        type="button"
                        onClick={() => setHighVelocityToast(null)}
                        className="bg-rose-500/10 hover:bg-rose-500/25 border border-rose-500/30 text-rose-300 text-[9px] uppercase font-bold py-1 px-3 rounded-md cursor-pointer transition-all"
                      >
                        Acknowledge Alert
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Float Wager Execution Success Portal */}
            {successToast && (
              <div className="fixed bottom-6 right-6 h-18 z-50 max-w-sm bg-slate-900/90 border border-emerald-500/30 backdrop-blur-md rounded-xl p-4 shadow-[0_0_25px_rgba(16,185,129,0.25)] animate-in slide-in-from-bottom duration-300 font-mono text-xs select-none">
                <div className="flex items-center gap-3">
                  <div className="bg-emerald-500/20 p-2 rounded-lg text-emerald-400 shrink-0">
                    <Crown className="w-5 h-5" />
                  </div>
                  <div>
                    <span className="text-white font-bold text-xs block">
                      ⚡ WAGER SUBMITTED TO LEDGER
                    </span>
                    <span className="text-emerald-400 text-[10px] block font-semibold mt-0.5">
                      Logged flat transaction matching {successToast}
                    </span>
                  </div>
                </div>
              </div>
            )}
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => {
                setSystemLogs([]);
                logStep("info", "Secure logs buffer purged.");
              }}
              className="text-[9px] text-slate-500 hover:text-slate-350 uppercase underline bg-transparent border-none cursor-pointer"
            >
              Purge Logs
            </button>
            <span className="text-[9px] text-slate-500 font-mono">
              PORT: 3000 // BAUD 115200
            </span>
          </div>
        </div>

        <div className="max-h-[140px] overflow-y-auto space-y-2 pr-2 custom-scrollbar">
          {systemLogs.length === 0 ? (
            <div className="text-slate-600 text-center py-6 text-xs italic">
              Diagnostic core idle. Paste fixture text above or trigger tactical
              search news to hook streams...
            </div>
          ) : (
            systemLogs.map((log) => {
              let levelColor = "text-slate-300";
              let levelBadge = "bg-slate-800 text-slate-400";
              if (log.level === "warn") {
                levelColor = "text-amber-300";
                levelBadge =
                  "bg-amber-950/40 text-amber-500 border border-amber-500/20";
              } else if (log.level === "error") {
                levelColor = "text-rose-400 font-bold";
                levelBadge =
                  "bg-rose-950/40 text-rose-500 border border-rose-500/20";
              }
              return (
                <div
                  key={log.id}
                  className="flex items-start gap-3 bg-slate-950/40 p-2 rounded-lg border border-slate-900 leading-relaxed text-[11px]"
                >
                  <span className="text-slate-550 font-medium shrink-0 select-none">
                    [{log.timestamp}]
                  </span>
                  <span
                    className={`px-1.5 py-0.5 rounded text-[8px] font-bold uppercase shrink-0 select-none tracking-widest ${levelBadge}`}
                  >
                    {log.level}
                  </span>
                  <div className="flex-1">
                    <span className={levelColor}>{log.message}</span>
                    {log.details && (
                      <span className="block text-[10px] text-slate-500 mt-1 font-sans">
                        {log.details}
                      </span>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
      
      {/* Floating Match Observer Notepad and Annotations system */}
      <QuickAnnotations 
        activeMatchName={parsedData?.metadata?.homeTeam ? `${parsedData.metadata.homeTeam} vs ${parsedData.metadata.awayTeam}` : undefined} 
      />
    </div>
  );
}
