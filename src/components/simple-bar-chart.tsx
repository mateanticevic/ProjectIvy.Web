import React from 'react';
import { Bar, BarChart, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';

import * as formatHelper from 'utils/format-helper';

interface Props {
    data?: object[] | null;
    name: string;
    stacked?: boolean;
    unit?: string;
    value: string;
    valueLabel?: string;
    onClick?(): void;
}

const tickFormatter = (value: number) => {
    const formattedNumber = formatHelper.number(value);
    return `${formattedNumber.number}${formattedNumber.exponent}`;
};

const colors = [
    '#0d6efa',
    '#9f5eeb',
    '#de49ce',
    '#ff3ba9',
    '#ff4681',
    '#ff635a',
    '#ff8634',
    '#ffa600',
];

const SimpleBarChart = ({ data, name, stacked, unit, value, valueLabel, onClick }: Props) => {
    const legendFormatter = (legendValue: string) => (
        <span style={legendValue === (valueLabel ?? value) ? { color: 'var(--bs-body-color)' } : undefined}>{legendValue}</span>
    );

    return (
        <ResponsiveContainer height={250}>
            <BarChart
                data={data ?? undefined}
                onClick={onClick}
            >
                <XAxis dataKey={name} />
                <YAxis tickFormatter={tickFormatter} />
                <Tooltip formatter={value => typeof value === 'number' ? formatHelper.formatNumber(value) : value} labelStyle={{ color: '#000' }} />
                <Legend formatter={legendFormatter} />
                {stacked && [...new Set(data?.flatMap(row => Object.keys(row)))].filter(x => x !== 'key').map((x, i) =>
                    <Bar
                        key={x}
                        type="monotone"
                        dataKey={x}
                        fill={colors[i % 8]}
                        stackId="a"
                        unit={unit}
                    />
                )}
                {!stacked &&
                <Bar type="monotone" dataKey={value} name={valueLabel} fill="var(--bs-primary)" unit={unit} />
                }
            </BarChart>
        </ResponsiveContainer>
    );
};

export default SimpleBarChart;
