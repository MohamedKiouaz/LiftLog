import { muscleColor } from '@/components/muscles/muscle-colors';
import {
  muscleMapBack,
  muscleMapBackOrigin,
  muscleMapFigureHeight,
  muscleMapFigureWidth,
  muscleMapFront,
  muscleMapFrontOrigin,
  MuscleMapRegion,
} from '@/components/muscles/muscle-map-paths';
import { useAppTheme } from '@/hooks/useAppTheme';
import { toKeySegment } from '@/utils/exercise-meta';
import { StyleProp, View, ViewStyle } from 'react-native';
import Svg, { G, Path } from 'react-native-svg';

const figureGap = 40;
const width = muscleMapFigureWidth * 2 + figureGap;
const unselectedOpacity = 0.4;
const selectedStrokeWidth = 6;
/** An invisible outline widens the press area, so that a press in the gap between two muscles still lands. */
const pressableStrokeWidth = 24;

interface MuscleMapProps {
  intensities: Partial<Record<string, number>>;
  selectedMuscle?: string | undefined;
  /** Receives the muscle's key segment, such as `lower_back`. */
  onPressMuscle?: (muscleKey: string) => void;
  style?: StyleProp<ViewStyle>;
}

export function MuscleMap(props: MuscleMapProps) {
  const intensities = new Map(
    Object.entries(props.intensities).map(([muscle, intensity]) => [toKeySegment(muscle), intensity ?? 0]),
  );
  const figureProps = {
    intensities,
    selectedKey: props.selectedMuscle === undefined ? undefined : toKeySegment(props.selectedMuscle),
    onPressMuscle: props.onPressMuscle,
  };

  return (
    <View style={[{ width: '100%', aspectRatio: width / muscleMapFigureHeight }, props.style]}>
      <Svg viewBox={`0 0 ${width} ${muscleMapFigureHeight}`} width="100%" height="100%">
        <G transform={`translate(${-muscleMapFrontOrigin.x}, ${-muscleMapFrontOrigin.y})`}>
          <Figure regions={muscleMapFront} {...figureProps} />
        </G>
        <G
          transform={`translate(${muscleMapFigureWidth + figureGap - muscleMapBackOrigin.x}, ${-muscleMapBackOrigin.y})`}
        >
          <Figure regions={muscleMapBack} {...figureProps} />
        </G>
      </Svg>
    </View>
  );
}

function Figure(props: {
  regions: MuscleMapRegion[];
  intensities: Map<string, number>;
  selectedKey: string | undefined;
  onPressMuscle: ((muscleKey: string) => void) | undefined;
}) {
  const { colors } = useAppTheme();
  return props.regions.map(({ muscle, tone, paths }, index) => {
    const selected = muscle !== null && muscle === props.selectedKey;
    const dimmed = props.selectedKey !== undefined && tone === 'muscle' && !selected;
    const untrainedColor = tone === 'muscle' ? colors.surfaceContainerHighest : colors.outlineVariant;
    const color = muscle ? muscleColor(props.intensities.get(muscle) ?? 0, colors) : undefined;
    const { onPressMuscle } = props;
    return (
      <G
        key={index}
        opacity={dimmed ? unselectedOpacity : 1}
        {...(muscle && onPressMuscle && { onPress: () => onPressMuscle(muscle) })}
      >
        {paths.map((d) => (
          <Path
            key={d}
            d={d}
            fill={color ?? untrainedColor}
            {...(muscle && onPressMuscle && { stroke: 'transparent', strokeWidth: pressableStrokeWidth })}
            {...(selected && { stroke: colors.onSurface, strokeWidth: selectedStrokeWidth, strokeLinejoin: 'round' })}
          />
        ))}
      </G>
    );
  });
}
