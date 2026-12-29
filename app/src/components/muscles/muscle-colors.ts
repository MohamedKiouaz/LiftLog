import { AppThemeColors } from '@/hooks/useAppTheme';

/** Starts at the ramp's second level: the first is too close to an untrained muscle to tell them apart. */
export function muscleColor(intensity: number, colors: AppThemeColors): string | undefined {
  if (intensity <= 0) {
    return undefined;
  }
  if (intensity <= 1 / 3) {
    return colors.activityLevel2;
  }
  return intensity <= 2 / 3 ? colors.activityLevel3 : colors.activityLevel4;
}
