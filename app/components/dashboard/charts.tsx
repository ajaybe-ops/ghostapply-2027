'use client';

import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

export interface WeekPoint {
  week: string;
  applications: number;
  interviews: number;
}

export function ActivityChart({ data }: { data: WeekPoint[] }) {
  return (
    <div className="h-[340px] w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 8, right: 8, left: -6, bottom: 0 }}>
          <defs>
            <linearGradient id="apps" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#65a30d" stopOpacity={0.28} />
              <stop offset="95%" stopColor="#65a30d" stopOpacity={0} />
            </linearGradient>
            <linearGradient id="interviews" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#0d9488" stopOpacity={0.22} />
              <stop offset="95%" stopColor="#0d9488" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid
            strokeDasharray="2 6"
            stroke="currentColor"
            className="text-border"
            vertical={false}
          />
          <XAxis
            dataKey="week"
            tickLine={false}
            axisLine={false}
            tick={{ fontSize: 10, fill: 'currentColor' }}
            className="text-muted-foreground"
            dy={8}
          />
          <YAxis
            tickLine={false}
            axisLine={false}
            allowDecimals={false}
            tick={{ fontSize: 10, fill: 'currentColor' }}
            className="text-muted-foreground"
            width={32}
          />
          <Tooltip
            contentStyle={{
              borderRadius: 12,
              border: '1px solid hsl(45 11% 87%)',
              fontSize: 12,
              boxShadow: '0 12px 32px -20px rgb(16 20 16 / 0.3)',
            }}
            labelStyle={{ fontWeight: 600 }}
          />
          <Area
            type="monotone"
            dataKey="applications"
            stroke="#65a30d"
            strokeWidth={2}
            fill="url(#apps)"
            name="Applications"
          />
          <Area
            type="monotone"
            dataKey="interviews"
            stroke="#0d9488"
            strokeWidth={2}
            fill="url(#interviews)"
            name="Interviews"
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
