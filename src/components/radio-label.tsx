import React, { useState } from 'react';
import _ from 'lodash';
import { DropdownButton, Dropdown } from 'react-bootstrap';

interface Option<T> {
    name: string;
    value: T;
}

interface Props<T> {
    options: Option<T>[];
    onSelect(value: T): void;
}

export const RadioLabel = <T extends string | number,>({ onSelect, options }: Props<T>) => {

    const [selected, setSelected] = useState(options[0]);

    const onClick = (selected: Option<T>) => {
        onSelect(selected.value);
        setSelected(selected);
    };

    const title = `Group by ${selected.name}`;

    return (
        <DropdownButton
            id={_.uniqueId('dropdown_button_')}
            title={title}
            size="sm"
        >
            {options.map(option =>
                <Dropdown.Item
                    key={option.value}
                    onClick={() => onClick(option)}
                >
                    {option.name}
                </Dropdown.Item>
            )}
        </DropdownButton>
    );
};
