import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import type { ColorValue } from 'react-native';

export type AppIconName = SymbolViewProps['name'];

type AppIconProps = {
  name: AppIconName;
  size?: number;
  color: ColorValue;
};

export function AppIcon({ name, size = 24, color }: AppIconProps) {
  return (
    <SymbolView
      name={name}
      size={size}
      tintColor={color}
      accessible={false}
      importantForAccessibility="no"
    />
  );
}
