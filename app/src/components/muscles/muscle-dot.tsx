import { muscleColor } from '@/components/muscles/muscle-colors';
import { spacing, useAppTheme } from '@/hooks/useAppTheme';
import { View } from 'react-native';

export function MuscleDot({ intensity }: { intensity: number }) {
  const { colors } = useAppTheme();
  const color = muscleColor(intensity, colors);
  return (
    <View
      style={{
        width: spacing[3],
        height: spacing[3],
        borderRadius: spacing[1],
        borderWidth: 1,
        borderColor: color ?? colors.outline,
        backgroundColor: color,
      }}
    />
  );
}
