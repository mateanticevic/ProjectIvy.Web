import React from 'react';
import moment from 'moment';

import { Card, Spinner } from 'react-bootstrap';
import { RadioLabel, SimpleBarChart } from '.';
import { Unit } from '../consts/units';
import { GroupByTime } from '../consts/groupings';

type DistributionKey = string | number | { name?: string | null } | null;

export interface DistributionDatum {
    key?: DistributionKey;
    value?: number;
    year?: number;
    month?: number;
    data?: number;
}

const remap = (data?: DistributionDatum[] | null) => {
    if (!data) {
        return data;
    }

    if (data[0]?.month) {
        return data.map(i => {
            return {
                key: moment(`${i.year}-${i.month}-1`).format('YYYY MMM'),
                value: i.data,
            };
        });
    }

    if (data[0]?.year) {
        return data.map(i => {
            return {
                key: i.year,
                value: i.data,
            };
        });
    }

    return data;
};

const unitMapping = {
    [Unit.Volume]: 'L',
};

interface Props<Group extends number> {
    data?: DistributionDatum[] | null;
    dontRenderCard?: boolean;
    name: string;
    stacked?: boolean;
    unit?: string;
    unitType?: Unit;
    valueLabel?: string;
    countByOptions?: { name: string; value: Group }[];
    onClick?(): void;
    onGroupByChange?(group: Group): void;
}

const applyUnitFormatting = (data?: DistributionDatum[] | null, unitType?: Unit) => {
    if (!data) {
        return null;
    }
    if (unitType == Unit.Volume) {
        return data.map(x => {
            return {
                key: x.key,
                value: Math.round(Number(x.value) / 1000),
            };
        });
    }

    return data;
};

const DistributionCard = <Group extends number,>({ dontRenderCard, data, name, stacked, unit, unitType, valueLabel, countByOptions, onClick, onGroupByChange }: Props<Group>) => {

    const applyKeyFormatting: Partial<Record<number, (key: DistributionDatum['key']) => string>> = {
        [GroupByTime.ByDayOfWeek]: key => moment().day((key as number) + 1).format('dddd'),
        [GroupByTime.ByMonth]: key => moment().month(Number(key) - 1).format('MMMM'),
        [GroupByTime.ByMonthOfYear]: key => moment(typeof key === 'object' && key !== null ? key.name : key).format('MMM YYYY'),
    };

    const [groupByOption, setGroupByOption] = React.useState(countByOptions?.[0]?.value);

    const groupByChange = (groupBy: Group) => {
        setGroupByOption(groupBy);
        onGroupByChange?.(groupBy);
    };

    let df = stacked ? data : applyUnitFormatting(remap(data), unitType);
    const formatKey = groupByOption === undefined ? undefined : applyKeyFormatting[groupByOption];
    if (formatKey) {
        df = df?.map(x => {
            return {
                ...x,
                key: formatKey(x.key),
            };
        });
    }
    else {
        df = df?.map(x => {
            return {
                ...x,
                key: typeof x.key === 'object' && x.key !== null ? x.key.name ?? x.key : x.key,
            };
        });
    }

    const ChartComponent = () => data ? <SimpleBarChart
        data={df}
        name="key"
        stacked={stacked}
        unit={unitType ? unitMapping[unitType] : unit ?? ''}
        value="value"
        valueLabel={valueLabel}
        onClick={onClick}
    />
        :
        <Spinner
            as="span"
            animation="grow"
            size="sm"
            role="status"
            aria-hidden="true"
        />;

    if (dontRenderCard) {
        return (<ChartComponent />);
    }

    return (
        <Card>
            <Card.Header>{name}</Card.Header>
            <Card.Body>
                <ChartComponent />
            </Card.Body>
            <Card.Footer>
                {countByOptions &&
                    <RadioLabel
                        options={countByOptions}
                        onSelect={groupByChange}
                    />
                }
            </Card.Footer>
        </Card>
    );
};

export default React.memo(DistributionCard, (prevProps, nextProps) => {
    return JSON.stringify(prevProps.data) === JSON.stringify(nextProps.data);
}) as typeof DistributionCard;
