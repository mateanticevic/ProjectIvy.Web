import { formatNumber } from 'utils/format-helper';
import React from 'react';
import { Pie, PieChart, PieLabelRenderProps, ResponsiveContainer } from 'recharts';

interface DataPoint {
    name: string;
    value: number;
}

interface Props {
    data: DataPoint[];
}

export const SumByServingChart = ({ data }: Props) => {
    const RADIAN = Math.PI / 180;

    /* eslint-disable react/prop-types -- Recharts types this chart label callback. */
    const renderCustomizedLabel = (props: PieLabelRenderProps) => {
        const { cx, cy, midAngle, innerRadius, outerRadius, payload } = props;

        if (!payload || midAngle === undefined) {
            return null;
        }

        const radius = innerRadius + (outerRadius - innerRadius) * 0.5;
        const x = cx + radius * Math.cos(-midAngle * RADIAN);
        const y = cy + radius * Math.sin(-midAngle * RADIAN);
        const name = payload.name ?? 'Unknown';
        const value = Number(payload.value ?? 0);

        return (
            <text x={x} y={y} fill="black" textAnchor={x > cx ? 'start' : 'end'} dominantBaseline="central">
                {`${name} ${formatNumber(Math.ceil(value / 1000))}L`}
            </text>
        );
    };
    /* eslint-enable react/prop-types */

    return (
        <ResponsiveContainer height={300}>
            <PieChart>
                <Pie
                    isAnimationActive={false}
                    data={data}
                    cx={120}
                    cy={90}
                    outerRadius={70}
                    fill='var(--bs-primary)'
                    label={renderCustomizedLabel}
                    labelLine={false}
                />
            </PieChart>
        </ResponsiveContainer>
    );
};
