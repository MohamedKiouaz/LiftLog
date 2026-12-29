import KeyboardArrowUpIcon from '@expo/material-symbols/keyboard_arrow_up.xml';
import KeyboardArrowDownIcon from '@expo/material-symbols/keyboard_arrow_down.xml';
import { NativeIcon } from '@/components/foundation/native-icon';
import { AppText } from '@/components/foundation/app-text';
import { SegmentedList, SegmentListFormElement } from '@/components/foundation/segmented-list';
import { muscleColor } from '@/components/muscles/muscle-colors';
import { ContributionRow } from '@/components/muscles/muscle-volume-list';
import { spacing, useAppTheme } from '@/hooks/useAppTheme';
import { translateExerciseMeta } from '@/utils/exercise-meta';
import { MuscleVolume } from '@/utils/muscle-volume';
import { useTranslate } from '@tolgee/react';
import { View } from 'react-native';

export function MuscleLevelList(props: {
  muscles: MuscleVolume[];
  intensities: Record<string, number>;
  selectedMuscle: string | undefined;
  onPressMuscle: (muscle: string) => void;
}) {
  return (
    <SegmentedList
      items={props.muscles}
      itemKey={(volume) => volume.muscle}
      renderItem={(volume) => (
        <MuscleLevelRow
          volume={volume}
          intensity={props.intensities[volume.muscle] ?? 0}
          selected={props.selectedMuscle === volume.muscle}
          onPress={() => props.onPressMuscle(volume.muscle)}
        />
      )}
    />
  );
}

function MuscleLevelRow(props: { volume: MuscleVolume; intensity: number; selected: boolean; onPress: () => void }) {
  const { t } = useTranslate();
  const { colors } = useAppTheme();
  const { volume, selected } = props;
  const trainedColor = volume.sets === 0 ? colors.onSurfaceVariant : colors.onSurface;
  const levelColor = muscleColor(props.intensity, colors);
  const textColor = selected ? colors.onSecondaryContainer : trainedColor;

  return (
    <SegmentListFormElement
      style={selected && { backgroundColor: colors.secondaryContainer }}
      leading={
        <View
          style={{
            width: spacing[3],
            height: spacing[3],
            borderRadius: spacing[1],
            borderWidth: 1,
            borderColor: levelColor ?? colors.outline,
            backgroundColor: levelColor,
          }}
        />
      }
      label={<AppText style={{ color: textColor }}>{translateExerciseMeta(t, 'muscle', volume.muscle)}</AppText>}
      right={
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing[2] }}>
          <AppText variant="labelLarge" style={{ color: textColor }}>
            {volume.sets.toLocaleString()}
          </AppText>
          <View style={{ width: 20 }}>
            {volume.contributions.length > 0 && (
              <NativeIcon
                icon={selected ? KeyboardArrowUpIcon : KeyboardArrowDownIcon}
                systemImage={selected ? 'chevron.up' : 'chevron.down'}
                size={20}
                color={colors.onSurfaceVariant}
              />
            )}
          </View>
        </View>
      }
      onPress={props.onPress}
      line2={
        selected && volume.contributions.length > 0 ? (
          <View style={{ gap: spacing[3], marginBlockStart: spacing[3], paddingInlineStart: spacing[5] }}>
            {volume.contributions.map((contribution) => (
              <ContributionRow key={contribution.exerciseName} contribution={contribution} />
            ))}
          </View>
        ) : undefined
      }
    />
  );
}
