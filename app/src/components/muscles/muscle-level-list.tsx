import { AppText } from '@/components/foundation/app-text';
import { NativeIcon } from '@/components/foundation/native-icon';
import { SegmentedList, SegmentListFormElement } from '@/components/foundation/segmented-list';
import { MuscleDot } from '@/components/muscles/muscle-dot';
import { spacing, useAppTheme } from '@/hooks/useAppTheme';
import { translateExerciseMeta } from '@/utils/exercise-meta';
import { MuscleVolume } from '@/utils/muscle-volume';
import ChevronRightIcon from '@expo/material-symbols/chevron_right.xml';
import { useTranslate } from '@tolgee/react';
import { View } from 'react-native';

export function MuscleLevelList(props: {
  muscles: MuscleVolume[];
  intensities: Record<string, number>;
  onPressMuscle: (muscle: string) => void;
}) {
  const { t } = useTranslate();
  const { colors } = useAppTheme();
  return (
    <SegmentedList
      items={props.muscles}
      itemKey={(volume) => volume.muscle}
      renderItem={({ muscle, sets }) => (
        <SegmentListFormElement
          testID="muscle-row"
          leading={<MuscleDot intensity={props.intensities[muscle] ?? 0} />}
          label={
            <AppText color={sets === 0 ? 'onSurfaceVariant' : 'onSurface'}>
              {translateExerciseMeta(t, 'muscle', muscle)}
            </AppText>
          }
          right={
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing[1] }}>
              <AppText variant="labelLarge" color={sets === 0 ? 'onSurfaceVariant' : 'onSurface'}>
                {sets.toLocaleString()}
              </AppText>
              <NativeIcon
                icon={ChevronRightIcon}
                systemImage="chevron.right"
                size={20}
                mirrored
                color={colors.onSurfaceVariant}
              />
            </View>
          }
          onPress={() => props.onPressMuscle(muscle)}
        />
      )}
    />
  );
}
