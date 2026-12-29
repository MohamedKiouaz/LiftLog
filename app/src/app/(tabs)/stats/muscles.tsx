import { AppText } from '@/components/foundation/app-text';
import EmptyInfo from '@/components/foundation/empty-info';
import { Remote } from '@/components/foundation/remote';
import { MuscleVolumeExplorer } from '@/components/muscles/muscle-volume-explorer';
import { TimePeriodSelector } from '@/components/stats/time-period-selector';
import { spacing } from '@/hooks/useAppTheme';
import { useHeaderInset } from '@/hooks/useHeaderInset';
import { useAppSelector } from '@/store';
import { fetchOverallStats, selectOverallView, setOverallViewTime } from '@/store/stats';
import { useTranslate } from '@tolgee/react';
import { Stack, useFocusEffect } from 'expo-router';
import { View } from 'react-native';
import { useDispatch } from 'react-redux';

export default function StatsMusclesPage() {
  const { t } = useTranslate();
  const dispatch = useDispatch();
  const headerInset = useHeaderInset();
  const timePeriod = useAppSelector((x) => x.stats.overallViewTime);
  const stats = useAppSelector(selectOverallView);
  useFocusEffect(() => {
    dispatch(fetchOverallStats());
  });

  return (
    <View style={{ flex: 1, paddingTop: headerInset }}>
      <Stack.Screen options={{ title: t('plan.muscle_analysis.title') }} />
      <View style={{ flexDirection: 'row', justifyContent: 'flex-end', paddingRight: spacing[2] }}>
        <TimePeriodSelector timePeriod={timePeriod} setTimePeriod={(value) => dispatch(setOverallViewTime(value))} />
      </View>
      <Remote
        value={stats}
        success={({ exerciseSets }) =>
          exerciseSets.length ? (
            <MuscleVolumeExplorer exercises={exerciseSets} setsLabel={t('workout.post_workout.muscle_sets.label')} />
          ) : (
            <EmptyInfo style={{ marginTop: spacing[8] }}>
              <AppText>{t('stats.no_data.message')}</AppText>
            </EmptyInfo>
          )
        }
      />
    </View>
  );
}
