import React from 'react';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend
} from 'recharts';

interface ChartDataPoint {
  min: number;
  liveProb: number;
  histProb: number;
}

export function WinProbabilityChart({ data }: { data: ChartDataPoint[] }) {
  return (
    <div className="w-full h-64">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#334155" opacity={0.5} />
          <XAxis 
            dataKey="min" 
            stroke="#94a3b8" 
            fontSize={12} 
            tickFormatter={(val) => `${val}'`}
          />
          <YAxis 
            stroke="#94a3b8" 
            fontSize={12} 
            domain={[0, 100]}
            tickFormatter={(val) => `${val}%`}
          />
          <Tooltip 
            contentStyle={{ backgroundColor: '#1e293b', borderColor: '#334155', color: '#f1f5f9' }}
            itemStyle={{ fontSize: 12, fontWeight: 500 }}
            labelFormatter={(label) => `Minute: ${label}'`}
            formatter={(val: number) => [`${val.toFixed(1)}%`, '']}
          />
          <Legend wrapperStyle={{ fontSize: '12px', color: '#94a3b8' }} />
          <Line 
            name="Live Model Prob."
            type="monotone" 
            dataKey="liveProb" 
            stroke="#3b82f6" 
            strokeWidth={3} 
            dot={false}
            activeDot={{ r: 6 }} 
          />
          <Line 
            name="Historical Baseline"
            type="monotone" 
            dataKey="histProb" 
            stroke="#94a3b8" 
            strokeWidth={2} 
            strokeDasharray="5 5"
            dot={false} 
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
