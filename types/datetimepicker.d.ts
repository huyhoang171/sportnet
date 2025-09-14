declare module '@react-native-community/datetimepicker' {
  import * as React from 'react';
    import { ViewProps } from 'react-native';

  export type AndroidMode = 'calendar' | 'spinner' | 'default';
  export type Display = AndroidMode | 'clock' | 'inline';
  export type EventType = 'set' | 'dismissed' | 'neutralButtonPressed';

  export interface DateTimePickerEvent {
    type: EventType;
    nativeEvent: { timestamp: number };
  }

  export interface DateTimePickerProps extends ViewProps {
    value: Date;
    mode?: 'date' | 'time' | 'datetime';
    display?: Display;
    is24Hour?: boolean;
    onChange?: (event: DateTimePickerEvent, date?: Date) => void;
    minimumDate?: Date;
    maximumDate?: Date;
    neutralButtonLabel?: string;
  }

  const DateTimePicker: React.FC<DateTimePickerProps>;
  export default DateTimePicker;
}
