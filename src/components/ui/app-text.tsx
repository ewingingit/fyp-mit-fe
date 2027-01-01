import { forwardRef, type ComponentRef } from 'react';
import {
  Text as RNText,
  TextInput as RNTextInput,
  type TextInputProps,
  type TextProps,
} from 'react-native';

import { Fonts } from '@/constants/theme';

const appTextStyle = { fontFamily: Fonts.sans };

export const Text = forwardRef<ComponentRef<typeof RNText>, TextProps>(function Text(
  { style, ...rest },
  ref
) {
  return <RNText ref={ref} {...rest} style={[appTextStyle, style]} />;
});

export const TextInput = forwardRef<ComponentRef<typeof RNTextInput>, TextInputProps>(
  function TextInput({ style, ...rest }, ref) {
    return <RNTextInput ref={ref} {...rest} style={[appTextStyle, style]} />;
  }
);
