import moment from 'moment';
import React from 'react';
import { FormLabel, FormGroup } from 'react-bootstrap';

import DatetimeInput from './datetime-input';

interface Props {
    label?: string;
    value?: string | null | Date | moment.Moment;
    onChange: (date: string | null) => void;
}

const DateFormElement = ({ label, onChange, value }: Props) => {
    return (
        <FormGroup>
            {label &&
                <FormLabel>
                    {label}
                </FormLabel>
            }
            <DatetimeInput value={value} onChange={onChange} />
        </FormGroup>
    );
};

export default DateFormElement;
