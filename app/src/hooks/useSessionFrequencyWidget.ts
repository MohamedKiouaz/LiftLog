import { readStartedSessionVolumes } from '@liftlog/database/sessions';
import { useServices } from '@/components/app-shell/services-provider';
import { useAppSelector } from '@/store';
import { calculateAverageSessionsPerWeek } from '@/store/activity/session-frequency';
import { selectSessionsRevision } from '@/store/stored-sessions';
import { LocalDate } from '@js-joda/core';
import { useTranslate } from '@tolgee/react';
import { useEffect } from 'react';
import { Platform } from 'react-native';
import { updateSessionFrequencyWidget } from '~/modules/native-lib/src/LiftLogWidgetModule';

/** Keeps the Android home screen widget showing how often you train. */
export function useSessionFrequencyWidget() {
  const { db } = useServices();
  const revision = useAppSelector(selectSessionsRevision);
  const { t } = useTranslate();

  useEffect(() => {
    if (Platform.OS !== 'android') {
      return;
    }
    const handle = requestIdleCallback(() => {
      const { sessionCount, sessionsPerWeek } = calculateAverageSessionsPerWeek(
        readStartedSessionVolumes(db).map((x) => x.date),
        LocalDate.now(),
      );
      updateSessionFrequencyWidget({
        sessionsPerWeek,
        label: t('widget.session_frequency.label'),
        total: t(sessionCount === 1 ? 'widget.session_frequency.total.one' : 'widget.session_frequency.total.other', {
          count: sessionCount,
        }),
      });
    });
    return () => cancelIdleCallback(handle);
  }, [db, revision, t]);
}
