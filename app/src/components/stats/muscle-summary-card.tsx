import { AppText } from '@/components/foundation/app-text';
import { Card } from '@/components/foundation/card';
import { NativeIcon } from '@/components/foundation/native-icon';
import { TitledSection } from '@/components/foundation/titled-section';
import { MuscleDot } from '@/components/muscles/muscle-dot';
import { MuscleMap } from '@/components/muscles/muscle-map';
import { spacing, useAppTheme } from '@/hooks/useAppTheme';
import { useAppSelector } from '@/store';
import { selectExercises, selectMuscles } from '@/store/stored-sessions';
import { translateExerciseMeta } from '@/utils/exercise-meta';
import { analyseMuscleVolume, ExerciseSets, muscleIntensities } from '@/utils/muscle-volume';
import ChevronRightIcon from '@expo/material-symbols/chevron_right.xml';
import { indexDescriptorsByName } from '@liftlog/models/exercise-descriptor-index';
import { useTranslate } from '@tolgee/react';
import { useRouter } from 'expo-router';
import { View } from 'react-native';

const shownMuscles = 4;

export function MuscleSummaryCard({ exercises }: { exercises: ExerciseSets[] }) {
  const { t } = useTranslate();
  const { colors } = useAppTheme();
  const { push } = useRouter();
  const index = indexDescriptorsByName(useAppSelector(selectExercises));
  const analysis = analyseMuscleVolume(exercises, index, useAppSelector(selectMuscles));
  const intensities = muscleIntensities(analysis);

  if (!exercises.length) {
    return null;
  }

  return (
    <TitledSection title={t('plan.muscle_analysis.title')}>
      <Card testID="stats-muscles" onPress={() => push('/stats/muscles')}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing[4], padding: spacing[4] }}>
          <MuscleMap intensities={intensities} style={{ width: 170 }} />
          <View style={{ flex: 1, gap: spacing[2] }}>
            {analysis.muscles
              .filter((x) => x.sets > 0)
              .slice(0, shownMuscles)
              .map(({ muscle }) => (
                <View key={muscle} style={{ flexDirection: 'row', alignItems: 'center', gap: spacing[2] }}>
                  <MuscleDot intensity={intensities[muscle] ?? 0} />
                  <AppText variant="bodyMedium" style={{ flex: 1 }}>
                    {translateExerciseMeta(t, 'muscle', muscle)}
                  </AppText>
                </View>
              ))}
          </View>
          <NativeIcon
            icon={ChevronRightIcon}
            systemImage="chevron.right"
            size={20}
            mirrored
            color={colors.onSurfaceVariant}
          />
        </View>
      </Card>
    </TitledSection>
  );
}
