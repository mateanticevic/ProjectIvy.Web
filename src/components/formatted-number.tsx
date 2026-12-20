import React from 'react';

import * as formatHelper from 'utils/format-helper';

interface Props {
    number: number;
}

export const FormattedNumber = ({ number }: Props) => {
    const formatted = formatHelper.number(number);

    return (
        <span title={formatHelper.formatNumber(number)}>
            {`${formatted.number}${formatted.exponent}`}
        </span>
    );
};