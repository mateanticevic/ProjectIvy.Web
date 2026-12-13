import React from 'react';
import FontAwesome from 'react-fontawesome';
import WidgetCard, { WidgetCardProps } from './widget-card';

const Widget = (props: Omit<WidgetCardProps, 'value'> & { value?: number }) => {

    return (
        <div style={{ margin: 0, height: 85 }}>
            {props.value &&
            <WidgetCard unit={props.unit} title={props.title} value={props.value} />
            }
            {props.value === undefined &&
            <FontAwesome name="circle-o-notch" size="2x" spin={true} />
            }
        </div>
    );
};

export default Widget;
