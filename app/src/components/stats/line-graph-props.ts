import { AppThemeColors } from '@/hooks/useAppTheme';
import { BarChartPropsType, CurveType, LineChartPropsType } from 'react-native-gifted-charts';

const sharedChartProps = (colors: AppThemeColors, width: number) =>
  ({
    xAxisColor: 'transparent',
    yAxisColor: 'transparent',
    xAxisIndicesColor: colors.onSurface,
    yAxisIndicesColor: colors.onSurface,
    hideYAxisText: false,
    rulesColor: colors.outlineVariant,
    rulesLength: width - 30,
    rulesType: 'solid',
    hideRules: false,
    scrollToEnd: true,
    width: width - 30,
    referenceLine1Config: {
      width: width - 30,
      color: colors.tertiary,
      labelTextStyle: { color: colors.onSurface },
    },
    xAxisLabelTextStyle: {
      color: colors.onSurface,
    },
    yAxisTextStyle: {
      color: colors.onSurface,
    },
  }) satisfies BarChartPropsType & LineChartPropsType;

export const lineGraphProps = (colors: AppThemeColors, width: number, numberOfPoints: number): LineChartPropsType => {
  const calculatedSpacing = numberOfPoints > 1 ? width / (numberOfPoints - 1) - 50 / numberOfPoints : 1;
  const spacing = Math.max(calculatedSpacing, 50);
  return {
    ...sharedChartProps(colors, width),
    focusEnabled: true,
    textColor: colors.onSurface,
    thickness: 3,
    curved: true,
    curveType: CurveType.CUBIC,
    curvature: 0.1,
    extrapolateMissingValues: false,
    spacing,
  };
};

export const verticalBarChartProps = (colors: AppThemeColors, width: number): BarChartPropsType => ({
  ...sharedChartProps(colors, width),
  barBorderRadius: 2,
  frontColor: colors.primary + 'CC',
});
