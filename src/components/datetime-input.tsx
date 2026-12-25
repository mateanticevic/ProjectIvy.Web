import moment from 'moment';
import React, { useEffect, useState } from 'react';
import Datetime from 'react-datetime';

interface InputProps {
    id?: string;
    className?: string;
    disabled?: boolean;
    'aria-label'?: string;
}

interface Props {
    dateFormat?: string;
    inputProps?: InputProps;
    locale?: string;
    timeFormat?: string | false;
    value?: string | null | Date | moment.Moment;
    onValidityChange?: (valid: boolean) => void;
    onChange: (value: string | null) => void;
}

const defaultDateFormat = 'YYYY-MM-DD';

const outputFormat = (dateFormat: string, timeFormat?: string | false) =>
    timeFormat ? `${dateFormat} ${timeFormat}` : dateFormat;

const committedValue = (value: Props['value'], format: string) => {
    if (value == null || value === '') {
        return '';
    }

    if (typeof value === 'string') {
        if (moment(value, format, true).isValid()) {
            return value;
        }

        const parsed = moment(value);
        return parsed.isValid() ? parsed.format(format) : value;
    }

    const parsed = moment(value);
    return parsed.isValid() ? parsed.format(format) : '';
};

const DatetimeInput = ({
    dateFormat = defaultDateFormat,
    inputProps,
    locale,
    onChange,
    onValidityChange,
    timeFormat = false,
    ...props
}: Props) => {
    const [internalValue, setInternalValue] = useState<string | null>(null);
    const value = 'value' in props ? props.value : internalValue;
    const format = outputFormat(dateFormat, timeFormat);
    const [draft, setDraft] = useState<string | null>(null);
    const committed = committedValue(value, format);

    useEffect(() => {
        setDraft(null);
    }, [committed]);

    const handleChange = (next: string | moment.Moment) => {
        const empty = next === '';
        const valid = empty || (moment.isMoment(next) && next.isValid());
        onValidityChange?.(!empty && valid);
        if (!valid) {
            setDraft(String(next));
            return;
        }

        const date = empty ? null : next.format(format);
        setDraft(null);
        setInternalValue(date);
        onChange(date);
    };

    return (
        <Datetime
            strictParsing
            dateFormat={dateFormat}
            timeFormat={timeFormat}
            locale={locale}
            onChange={handleChange}
            value={committed}
            inputProps={{
                ...inputProps,
                placeholder: format,
                value: draft ?? committed,
            }}
        />
    );
};

export default DatetimeInput;
