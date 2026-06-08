export interface MatchData {
  metadata: {
    homeTeam: string;
    awayTeam: string;
    leagueName?: string;
    matchRound?: number | string;
    fixture_id?: string;
    matchDisplayName?: string;
  };
  statistics: {
    homeExpectedGoals: number;
    awayExpectedGoals: number;
    matchesTotalxG?: number;
    homeFormScored: number[];
    homeFormConceded: number[];
    awayFormScored: number[];
    awayFormConceded: number[];
  };
  marketOdds: {
    oddsHome: number;
    oddsDraw: number;
    oddsAway: number;
    oddsOver25: number;
    oddsUnder25: number;
  };
}

export interface Transaction {
  id: string;
  bookmaker: string;
  market: string;
  targetOdds: number;
  stake: number;
  dateTime: string;
  result?: 'won' | 'lost' | 'void' | 'pending';
  netProfit?: number;
}

export interface LedgersBankroll {
  balance: number;
}

export interface InPlayMatrixEvent {
  shotsTotal: number;
  shotsOnTarget: number;
  shotsOffTarget: number;
  freeKicks: number;
  tackles: number;
  fouls: number;
  corners: number;
  offsides: number;
  substitutions: number;
  throwIns: number;
  goalKicks: number;
  possession: number; // Percentage
  injuries: number;
  yellowCards: number;
  redCards: number;
}

export interface BookmakerRecord {
  id: string;
  identity: string;
  realWorld: string;
  minStake: number;
}
