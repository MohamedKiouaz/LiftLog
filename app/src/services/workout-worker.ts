import {
  AppConfiguration,
  CompleteSetCommand,
  Translations,
  WorkoutMessage,
} from '@liftlog/models/workout-worker-messages';
import WorkoutWorkerModule from '~/modules/workout-worker/src/WorkoutWorkerModule';
import { RootState } from '@/store';
import {
  autoFinishWorkout,
  selectActiveSessionId,
  sessionFinished,
  updateStoredSession,
} from '@/store/stored-sessions';
import { OffsetDateTime } from '@js-joda/core';
import { Dispatch } from '@reduxjs/toolkit';
import { TolgeeInstance, TranslationKey } from '@tolgee/react';
import { AppState } from 'react-native';

export class WorkoutWorker {
  private readonly listeners = new Map<WorkoutMessage['payload']['type'], ((e: WorkoutMessage['payload']) => void)[]>();

  constructor(
    private dispatch: Dispatch,
    private getState: () => RootState,
    private tolgee: TolgeeInstance,
  ) {
    WorkoutWorkerModule.addListener('on', (encodedEvent) => {
      const decoded = JSON.parse(encodedEvent.jsonString) as WorkoutMessage;
      const listeners = this.listeners.get(decoded.payload.type);
      listeners?.forEach((handler) => handler(decoded.payload));
    });

    this.on('FinishWorkoutCommand', () => this.handleFinishWorkout());
    this.on<CompleteSetCommand>('CompleteSetCommand', (command) => this.handleCompleteSet(command));
    this.on('WorkoutAutoFinishDueEvent', () => this.handleWorkoutAutoFinishDue());
  }

  broadcast(event: WorkoutMessage['payload']) {
    WorkoutWorkerModule.broadcast(
      JSON.stringify({
        payload: event,
        appConfiguration: this.getAppConfigurationMessage(),
        translations: this.getTranslationMessage(),
      } satisfies WorkoutMessage),
    );
  }

  private getAppConfigurationMessage(): AppConfiguration {
    return {
      notificationsEnabled: this.getState().settings.restNotifications,
    };
  }

  private handleFinishWorkout() {
    const activeSessionId = selectActiveSessionId(this.getState());
    if (activeSessionId) {
      this.dispatch(sessionFinished(activeSessionId));
    }
  }

  private handleCompleteSet({ exerciseIndex, setIndex }: CompleteSetCommand) {
    const sessionId = selectActiveSessionId(this.getState());
    if (sessionId) {
      const now = OffsetDateTime.now();
      this.dispatch(
        updateStoredSession({ sessionId, update: (s) => s.withSetCompleted(exerciseIndex, setIndex, now) }),
      );
    }
  }

  private handleWorkoutAutoFinishDue() {
    if (AppState.currentState !== 'active') {
      this.dispatch(autoFinishWorkout());
    }
  }

  private on<T extends WorkoutMessage['payload']>(type: T['type'], eventHandler: (e: T) => void) {
    const listener = this.listeners.get(type) ?? [];

    listener.push(eventHandler as (e: WorkoutMessage['payload']) => void);

    this.listeners.set(type, listener);
  }

  private getTranslationMessage(): Translations {
    return {
      workoutPersistentNotificationFinishWorkoutAction: this.tolgee.t(
        'workout_persistent_notification.finish_workout.action' satisfies TranslationKey,
      ),
      workoutPersistentNotificationCompleteSetAction: this.tolgee.t(
        'workout_persistent_notification.complete_set.action' satisfies TranslationKey,
      ),
      workoutPersistentNotificationInProgressMessage: this.tolgee.t(
        'workout_persistent_notification.in_progress.message' satisfies TranslationKey,
      ),
      workoutPersistentNotificationRestBreakMessage: this.tolgee.t(
        'workout_persistent_notification.rest_break.message' satisfies TranslationKey,
      ),
      workoutPersistentNotificationStartNowMessage: this.tolgee.t(
        'workout_persistent_notification.start_now.message' satisfies TranslationKey,
      ),
      workoutPersistentNotificationStartSoonMessage: this.tolgee.t(
        'workout_persistent_notification.start_soon.message' satisfies TranslationKey,
      ),
      workoutPersistentNotificationFinishedMessage: this.tolgee.t(
        'workout_persistent_notification.finished.message' satisfies TranslationKey,
      ),
      workoutPersistentNotificationCurrentExerciseMessage: this.tolgee.t(
        'workout_persistent_notification.current_exercise.message' satisfies TranslationKey,
      ),
      workoutPersistentNotificationMinRestOverMessage: this.tolgee.t(
        'workout_persistent_notification.min_rest_over.message' satisfies TranslationKey,
      ),
      workoutPersistentNotificationMaxRestOverMessage: this.tolgee.t(
        'workout_persistent_notification.max_rest_over.message' satisfies TranslationKey,
      ),
      workoutPersistentNotificationCardioTargetReachedMessage: this.tolgee.t(
        'workout_persistent_notification.cardio_target_reached.message' satisfies TranslationKey,
      ),
    };
  }
}
