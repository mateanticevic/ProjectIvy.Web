import { formatNumber } from 'utils/format-helper';
import moment from 'moment';
import React from 'react';
import { ScatterChart, Scatter, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';

export const SimpleScatterChart = ({ data, unit }: { data: { timestamp: number; odometer?: number | null }[]; unit?: string }) =>
    <ResponsiveContainer width='95%' height={400} >
        <ScatterChart>
            <XAxis
                dataKey='timestamp'
                domain={['auto', 'auto']}
                name='Time'
                tickFormatter={unixTime => moment(unixTime).format('YYYY MMM')}
                type='number'
            />
            <YAxis tickFormatter={formatNumber}
                dataKey='odometer'
                name='Value'
                unit={unit ?? ''}
            />

            <Scatter
                data={data}
                fill="var(--bs-primary)"
                line={{ stroke: 'var(--bs-primary)', strokeWidth: 5 }}
                lineJointType='monotoneX'
                lineType="joint"
                name='Values'
            />
            <Tooltip formatter={(value, name) => name === 'Time' ? moment(Number(value)).format('YYYY-MM-DD') : formatNumber(Number(value))} />

        </ScatterChart>
    </ResponsiveContainer>;
