import EmptyInfo from '@/components/foundation/empty-info';
import { MuscleVolumeExplorer } from '@/components/muscles/muscle-volume-explorer';
import { spacing } from '@/hooks/useAppTheme';
import { useHeaderInset } from '@/hooks/useHeaderInset';
import { useAppSelectorWithArg } from '@/store';
import { selectProgram } from '@/store/program';
import { plannedExerciseSets } from '@/utils/muscle-volume';
import { useTranslate } from '@tolgee/react';
import { Href, Stack } from 'expo-router';
import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { AppText } from '@/components/foundation/app-text';
import { Chip } from '@/components/foundation/chip';

export function getMuscleAnalysisHref(programId: string): Href {
  return `/muscle-analysis?programId=${encodeURIComponent(programId)}`;
}

export function MuscleAnalysis(props: { programId: string }) {
  const { t } = useTranslate();
  const headerInset = useHeaderInset();
  const program = useAppSelectorWithArg(selectProgram, props.programId);
  const [sessionIndex, setSessionIndex] = useState<number>();

  const sessions =
    sessionIndex === undefined ? program.sessions : program.sessions.slice(sessionIndex, sessionIndex + 1);
  const planned = plannedExerciseSets(sessions);

  return (
    <View style={{ flex: 1, gap: spacing[4], paddingTop: headerInset + spacing.pageVerticalMargin }}>
      <Stack.Screen options={{ title: t('plan.muscle_analysis.title') }} />
      {program.sessions.length > 1 && (
        <View>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ gap: spacing[2], paddingHorizontal: spacing.pageHorizontalMargin }}
          >
            <Chip mode="outlined" selected={sessionIndex === undefined} onPress={() => setSessionIndex(undefined)}>
              {t('plan.muscle_analysis.whole_plan.label')}
            </Chip>
            {program.sessions.map((session, index) => (
              <Chip
                mode="outlined"
                key={index}
                selected={sessionIndex === index}
                onPress={() => setSessionIndex(index)}
              >
                {session.name}
              </Chip>
            ))}
          </ScrollView>
        </View>
      )}
      {planned.length ? (
        <MuscleVolumeExplorer exercises={planned} setsLabel={t('plan.muscle_analysis.sets_per_cycle.label')} />
      ) : (
        <EmptyInfo style={{ marginTop: spacing[8] }}>
          <AppText>{t('plan.muscle_analysis.empty.body')}</AppText>
        </EmptyInfo>
      )}
    </View>
  );
}
