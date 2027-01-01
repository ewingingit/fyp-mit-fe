import { useState } from 'react';
import { StyleSheet, View, type TextInputProps } from 'react-native';

import { Text, TextInput } from '@/components/ui/app-text';
import { useTheme } from '@/hooks/use-theme';

type AuthFieldProps = TextInputProps & {
  label: string;
  hint?: string;
};

export function AuthField({ label, hint, style, onFocus, onBlur, ...inputProps }: AuthFieldProps) {
  const theme = useTheme();
  const [focused, setFocused] = useState(false);

  return (
    <View style={{ gap: 6 }}>
      <Text style={{ color: theme.text, fontSize: 14, fontWeight: '700' }}>{label}</Text>
      <TextInput
        {...inputProps}
        placeholderTextColor={theme.muted}
        selectionColor={theme.primary}
        onFocus={(event) => {
          setFocused(true);
          onFocus?.(event);
        }}
        onBlur={(event) => {
          setFocused(false);
          onBlur?.(event);
        }}
        style={[
          styles.input,
          {
            backgroundColor: theme.background,
            borderColor: focused ? theme.primary : theme.border,
            color: theme.text,
          },
          style,
        ]}
      />
      {hint ? (
        <Text style={{ color: theme.textSecondary, fontSize: 12, lineHeight: 18 }}>{hint}</Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  input: {
    minHeight: 52,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 14,
    borderWidth: 1.5,
    fontSize: 16,
  },
});
