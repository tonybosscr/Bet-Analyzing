import { InPlayMatrixEvent } from "../types";

// Standard Kelly Criterion formulation
// f = quarter * ((b * p - q) / b)
export function calculateQuarterKelly(decimalOdds: number, winProbability: number): number {
  const b = decimalOdds - 1.0;
  const p = winProbability;
  const q = 1.0 - p;
  if (b <= 0) return 0;
  const fullKelly = (b * p - q) / b;
  return Math.max(0, fullKelly * 0.25);
}

// Bivariate Poisson Probability Calculation (simplified heuristic for UI generation)
export function calculatePoissonProbability(lambda: number, k: number): number {
  return (Math.exp(-lambda) * Math.pow(lambda, k)) / factorial(k);
}

function factorial(n: number): number {
  if (n === 0 || n === 1) return 1;
  let result = 1;
  for (let i = 2; i <= n; i++) result *= i;
  return result;
}

export interface TeamModifiers {
  teamName: string;
  sentimentScore: number;       // μ_i: -1.0 to 1.0 reflecting morale
  sentimentVolatility: number;  // σ_i^2 representing narrative uncertainty
  injuryImpact: string;
  injuryCriticality: "defensive anchors" | "primary playmakers" | "none";
  tacticalShifts: string;
  tacticalPosture: "Management Strategies" | "High-Intensity Spikes";
  motivationLevel: string;
  motivationFactor: number;     // Need to Win: 0.0 to 1.0
  fatigueTax: number;           // Fatigue tax: value representing excessive match load
  pedigreeMultiplier: number;   // Value between 0.90 to 1.15
}

export interface AdvancedModifiers {
  home: TeamModifiers;
  away: TeamModifiers;
}

export function calculateDixonColesProbabilities(homeXG: number, awayXG: number, modifiers?: AdvancedModifiers) {
  let adjHomeXG = homeXG;
  let adjAwayXG = awayXG;

  // Apply tactical modifiers to goal expectancies (λ, μ)
  if (modifiers) {
    // 1. Fatigue Tax: reduces expectancy toward a 0.92 floor
    const homeFatigueMultiplier = Math.max(0.92, 1.0 - (modifiers.home.fatigueTax || 0));
    const awayFatigueMultiplier = Math.max(0.92, 1.0 - (modifiers.away.fatigueTax || 0));

    // 2. The Relaxation Effect: mid-table with nothing to play for / conservative postures reduce score rate
    let homeRelaxation = 1.0;
    if ((modifiers.home.motivationFactor !== undefined && modifiers.home.motivationFactor < 0.35) || 
        modifiers.home.tacticalPosture === "Management Strategies") {
      homeRelaxation = 0.86; // Reduces goal rate to shift probabilities towards Under 2.5 Goals
    }

    let awayRelaxation = 1.0;
    if ((modifiers.away.motivationFactor !== undefined && modifiers.away.motivationFactor < 0.35) || 
        modifiers.away.tacticalPosture === "Management Strategies") {
      awayRelaxation = 0.86;
    }

    // 3. Injury Criticality: Position Balance Index adjustments
    let homeInjuryAttackingModifier = 1.0;
    let homeInjuryDefensiveModifier = 1.0; // lowers defensive stability, thereby boosting opponent's goals
    if (modifiers.home.injuryCriticality === "primary playmakers") {
      homeInjuryAttackingModifier = 0.88;
    } else if (modifiers.home.injuryCriticality === "defensive anchors") {
      homeInjuryDefensiveModifier = 1.12; 
    }

    let awayInjuryAttackingModifier = 1.0;
    let awayInjuryDefensiveModifier = 1.0; // lowers defensive stability, thereby boosting opponent's goals
    if (modifiers.away.injuryCriticality === "primary playmakers") {
      awayInjuryAttackingModifier = 0.88;
    } else if (modifiers.away.injuryCriticality === "defensive anchors") {
      awayInjuryDefensiveModifier = 1.12;
    }

    // 4. Adjust Goal Expectancy (λ, μ) incorporating:
    //    - Fatigue Tax (floored at 0.92)
    //    - Pedigree Multiplier
    //    - Attacking Strength positive adjustment based on Motivation Factor ("Need to Win" vector)
    //    - Sentiment Score (Morale component)
    //    - Relaxation effect
    //    - Injury Criticality (Position Balance indexing)
    adjHomeXG = homeXG * 
                homeFatigueMultiplier * 
                (modifiers.home.pedigreeMultiplier || 1.0) * 
                (1.0 + ((modifiers.home.motivationFactor || 0) * 0.16)) * 
                (1.0 + (modifiers.home.sentimentScore || 0) * 0.12) *
                homeRelaxation *
                homeInjuryAttackingModifier *
                awayInjuryDefensiveModifier;

    adjAwayXG = awayXG * 
                awayFatigueMultiplier * 
                (modifiers.away.pedigreeMultiplier || 1.0) * 
                (1.0 + ((modifiers.away.motivationFactor || 0) * 0.16)) * 
                (1.0 + (modifiers.away.sentimentScore || 0) * 0.12) *
                awayRelaxation *
                awayInjuryAttackingModifier *
                homeInjuryDefensiveModifier;

    // Guard expectancies to stay within normal bounds (minimal floor of 0.1)
    adjHomeXG = Math.max(0.1, adjHomeXG);
    adjAwayXG = Math.max(0.1, adjAwayXG);
  }

  // Simplistic approximation of independent independent discrete distribution + rho adjustment.
  const rho = 0.12;
  const maxGoals = 10;
  const matrix: number[][] = [];
  
  let homeWinProb = 0;
  let drawProb = 0;
  let awayWinProb = 0;

  // Initialize matrix and calculate joint probabilities
  let sumTotal = 0;
  for (let h = 0; h <= maxGoals; h++) {
    matrix[h] = [];
    for (let a = 0; a <= maxGoals; a++) {
      let prob = calculatePoissonProbability(adjHomeXG, h) * calculatePoissonProbability(adjAwayXG, a);
      
      // Dixon-Coles Rho Adjustment for low scores
      if (h === 0 && a === 0) prob *= (1 - adjHomeXG * adjAwayXG * rho);
      else if (h === 0 && a === 1) prob *= (1 + adjHomeXG * rho);
      else if (h === 1 && a === 0) prob *= (1 + adjAwayXG * rho);
      else if (h === 1 && a === 1) prob *= (1 - rho);
      
      prob = Math.max(0, prob);
      matrix[h][a] = prob;
      sumTotal += prob;
    }
  }

  // Normalize the matrix so sum of all cells is exactly 1.0
  if (sumTotal > 0) {
    for (let h = 0; h <= maxGoals; h++) {
      for (let a = 0; a <= maxGoals; a++) {
        matrix[h][a] /= sumTotal;
      }
    }
  }

  // Volatility Indicators: Use Sentiment Volatility (σ_i^2) to flatten probability distributions
  if (modifiers) {
    const rawVolatility = (modifiers.home.sentimentVolatility + modifiers.away.sentimentVolatility) / 2;
    const volatilityCapped = Math.min(0.40, Math.max(0, rawVolatility)); // Flatten up to 40% towards flat uniform distribution
    
    if (volatilityCapped > 0) {
      const uniformProb = 1.0 / ((maxGoals + 1) * (maxGoals + 1));
      for (let h = 0; h <= maxGoals; h++) {
        for (let a = 0; a <= maxGoals; a++) {
          matrix[h][a] = matrix[h][a] * (1.0 - volatilityCapped) + uniformProb * volatilityCapped;
        }
      }
    }
  }

  // Calculate 1X2 Probabilities
  for (let h = 0; h <= maxGoals; h++) {
    for (let a = 0; a <= maxGoals; a++) {
      const prob = matrix[h][a];
      if (h > a) homeWinProb += prob;
      else if (h === a) drawProb += prob;
      else awayWinProb += prob;
    }
  }

  // Calculate Both Teams to Score (BTTS) Yes/No
  let bttsYes = 0;
  for (let h = 1; h <= maxGoals; h++) {
    for (let a = 1; a <= maxGoals; a++) {
      bttsYes += matrix[h][a];
    }
  }
  const bttsNo = 1.0 - bttsYes;

  // Calculate Correct Scores list (top probable scorelines)
  const correctScores: { score: string; prob: number; homeGoals: number; awayGoals: number }[] = [];
  for (let h = 0; h <= 5; h++) {
    for (let a = 0; a <= 5; a++) {
      correctScores.push({
        score: `${h}-${a}`,
        prob: matrix[h][a],
        homeGoals: h,
        awayGoals: a
      });
    }
  }
  correctScores.sort((a, b) => b.prob - a.prob);

  // Calculate Over/Under 0.5 to 7.5 Goals
  const overUnderLines = [0.5, 1.5, 2.5, 3.5, 4.5, 5.5, 6.5, 7.5];
  const overUnder = overUnderLines.map(line => {
    let under = 0;
    for (let h = 0; h <= maxGoals; h++) {
      for (let a = 0; a <= maxGoals; a++) {
        if (h + a < line) {
          under += matrix[h][a];
        }
      }
    }
    return {
      line,
      under,
      over: 1.0 - under
    };
  });

  // Calculate Asian Over/Under 1.0 to 8.0 Goals (steps of 0.25)
  const asianOverUnderLines: number[] = [];
  for (let l = 1.0; l <= 8.0; l += 0.25) {
    asianOverUnderLines.push(l);
  }
  const asianOverUnder = asianOverUnderLines.map(line => {
    let overWinFull = 0;
    let overWinHalf = 0;
    let push = 0;
    let underWinHalf = 0;
    let underWinFull = 0;

    for (let h = 0; h <= maxGoals; h++) {
      for (let a = 0; a <= maxGoals; a++) {
        const sumGoals = h + a;
        const netS = sumGoals - line;

        if (netS > 0.25) {
          overWinFull += matrix[h][a];
        } else if (netS === 0.25) {
          overWinHalf += matrix[h][a];
        } else if (netS === 0.0) {
          push += matrix[h][a];
        } else if (netS === -0.25) {
          underWinHalf += matrix[h][a];
        } else if (netS < -0.25) {
          underWinFull += matrix[h][a];
        }
      }
    }

    return {
      line,
      overWinFull,
      overWinHalf,
      push,
      underWinHalf,
      underWinFull
    };
  });

  // Calculate Asian Handicap from Home perspective
  // standard lines: -2.0 to +2.0 steps of 0.25
  const asianHandicapLines: number[] = [];
  for (let l = -2.0; l <= 2.0; l += 0.25) {
    asianHandicapLines.push(l);
  }
  const asianHandicap = asianHandicapLines.map(line => {
    let homeWinFull = 0;
    let homeWinHalf = 0;
    let push = 0;
    let awayWinHalf = 0;
    let awayWinFull = 0;

    for (let h = 0; h <= maxGoals; h++) {
      for (let a = 0; a <= maxGoals; a++) {
        const diff = h - a;
        const netH = diff + line;

        if (netH > 0.25) {
          homeWinFull += matrix[h][a];
        } else if (netH === 0.25) {
          homeWinHalf += matrix[h][a];
        } else if (netH === 0.0) {
          push += matrix[h][a];
        } else if (netH === -0.25) {
          awayWinHalf += matrix[h][a];
        } else if (netH < -0.25) {
          awayWinFull += matrix[h][a];
        }
      }
    }

    return {
      line,
      homeWinFull,
      homeWinHalf,
      push,
      awayWinHalf,
      awayWinFull
    };
  });

  return {
    homeWin: homeWinProb,
    draw: drawProb,
    awayWin: awayWinProb,
    bothTeamsToScore: { yes: bttsYes, no: bttsNo },
    correctScores,
    overUnder,
    asianOverUnder,
    asianHandicap
  };
}

// Time-Decayed Expected Goals (lambda_t, mu_t)
export function getDecayedXG(baseXG: number, currentMinute: number): number {
  if (currentMinute >= 90) return 0;
  return baseXG * Math.pow((90 - currentMinute) / 90, 0.84);
}

// In-Play Matrix Adjustments
export function adjustXGBasedOnEvents(
  baseLambda: number, 
  baseMu: number, 
  events: InPlayMatrixEvent,
  modifiers?: AdvancedModifiers,
  currentMinute: number = 10
): { adjustedLambda: number, adjustedMu: number } {
  let lambda = baseLambda;
  let mu = baseMu;

  // Sensitivity factors default weights
  let shotsOnTargetWeight = 0.045;
  let tacklesWeight = 0.005; // ball recoveries
  let foulsWeight = 0.008;

  if (modifiers) {
    const isHomeSpikes = modifiers.home.tacticalPosture === "High-Intensity Spikes";
    const isAwaySpikes = modifiers.away.tacticalPosture === "High-Intensity Spikes";

    // Expected tempo weighting: if Gemini predicts a "high-intensity press" (High-Intensity Spikes),
    // increase the sensitivity of the model to Shots on Target and Turnovers Forced (tackles) in the first 20 minutes.
    if (currentMinute <= 20 && (isHomeSpikes || isAwaySpikes)) {
      shotsOnTargetWeight *= 1.5;
      tacklesWeight *= 1.5;
      foulsWeight *= 1.5;
    }
  }

  lambda *= (1.0 + 0.015 * events.shotsTotal);
  lambda *= (1.0 + shotsOnTargetWeight * events.shotsOnTarget);
  lambda *= (1.0 + 0.008 * events.shotsOffTarget);
  lambda *= (1.0 + 0.012 * events.freeKicks);
  
  mu *= (1.0 - tacklesWeight * events.tackles);
  mu *= (1.0 + foulsWeight * events.fouls); // Re-assigning fouls impact to opponent's expectancy
  
  lambda *= (1.0 + 0.025 * events.corners);
  lambda *= (1.0 - 0.012 * events.offsides);
  lambda *= (1.0 + 0.002 * events.throwIns);
  lambda *= (1.0 - 0.004 * events.goalKicks);
  
  lambda *= Math.exp(0.006 * (events.possession - 50));
  
  // Severe Tactical Penalty
  if (events.redCards > 0) {
     lambda *= 0.70;
     mu *= 1.45;  
  }

  return { adjustedLambda: lambda, adjustedMu: mu };
}
