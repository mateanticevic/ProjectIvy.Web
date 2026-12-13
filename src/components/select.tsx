import React from 'react';
import FormControl from 'react-bootstrap/FormControl';

interface Option {
    id?: string | null;
    name?: string | null;
    disabled?: boolean;
}

interface Props {
    defaultOptionId?: string;
    defaultOptionValue?: string;
    hideDefaultOption?: boolean;
    options: (Option | string)[];
    defaultSelected?: string | null;
    selected?: string | string[] | null;
    onBlur?: () => void;
    onChange: (id: string) => void;
}

const Select = ({ defaultSelected, options, defaultOptionId, defaultOptionValue, selected, hideDefaultOption, onBlur, onChange }: Props) => {

    defaultOptionId = defaultOptionId ?? undefined;
    defaultOptionValue = defaultOptionValue ? defaultOptionValue : 'Any';

    const optionItems = options.map(item => {
        const option = typeof item === 'string' ? { id: item, name: item } : item;
        return <option key={option.id} value={option.id ?? undefined} disabled={!!option.disabled}>{option.name}</option>;
    });

    return (
        <FormControl
            as="select"
            defaultValue={defaultSelected ?? undefined}
            placeholder="select"
            value={selected ?? undefined}
            onBlur={onBlur}
            onChange={(e) => onChange((e.target as HTMLInputElement).value)}
        >
            {!hideDefaultOption &&
                <option value={defaultOptionId}>{defaultOptionValue}</option>
            }
            {optionItems}
        </FormControl>
    );
};

export default Select;
