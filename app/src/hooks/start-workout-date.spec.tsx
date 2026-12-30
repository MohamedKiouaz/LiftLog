import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, renderHook } from '@testing-library/react';
import { LocalDate, OffsetDateTime, ZoneOffset } from '@js-joda/core';
import { drizzle } from 'drizzle-orm/expo-sqlite';
import { openDatabaseAsync } from 'expo-sqlite';
import type { ReactNode } from 'react';
import Index from '@/app/(tabs)/(session)/index';
import { useStartWorkoutWithConfirmation } from '@/hooks/useStartWorkoutWithConfirmation';
import { DatabaseMigrationService } from '@/services/database-migration-service';
import { SessionService } from '@/services/session-service';
import { SessionBlueprint } from '@liftlog/models/blueprint-models';
import { RemoteData } from '@liftlog/models/remote';
import { Session } from '@liftlog/models/session-models';
import { makeSession, makeWeightedBlueprint } from '@liftlog/models/session-models/__test__/helpers';
import type { RootState } from '@/store';

const mocks = vi.hoisted(() => ({
  state: {} as Record<string, unknown>,
  dispatch: vi.fn(),
  activeSession: undefined as unknown,
}));

vi.mock('@/store', () => ({
  useAppSelector: (selector: (s: unknown) => unknown) => selector(mocks.state),
  useAppSelectorWhenFocused: (selector: (s: unknown) => unknown) => selector(mocks.state),
}));
vi.mock('react-redux', () => ({ useDispatch: () => mocks.dispatch }));
vi.mock('@/store/stored-sessions', () => ({
  selectActiveSession: () => mocks.activeSession,
  putStoredSession: (payload: unknown) => ({ type: 'putStoredSession', payload }),
  setActiveSessionId: (payload: unknown) => ({ type: 'setActiveSessionId', payload }),
  deleteStoredSession: (payload: unknown) => ({ type: 'deleteStoredSession', payload }),
}));
vi.mock('@/store/device-sync', () => ({ rejoinWorkout: vi.fn(), selectSessionIdToRejoin: () => undefined }));
vi.mock('@/store/feed', () => ({ encryptAndShare: vi.fn(), publishUnpublishedSessions: vi.fn() }));
vi.mock('@/store/program', () => ({
  fetchUpcomingSessions: vi.fn(),
  selectActiveProgram: () => ({ name: 'Plan', sessions: [] }),
}));
vi.mock('@/store/settings', () => ({ executeRemoteBackup: vi.fn() }));

vi.mock('expo-router', () => ({
  Stack: { Screen: () => null },
  useFocusEffect: vi.fn(),
  useRouter: () => ({ push: vi.fn() }),
}));
vi.mock('@tolgee/react', () => ({ useTranslate: () => ({ t: (key: string) => key }) }));
vi.mock('react-native', () => ({ View: ({ children }: { children: ReactNode }) => <div>{children}</div> }));
vi.mock('@/hooks/useConfirm', () => ({ useConfirm: () => vi.fn() }));
vi.mock('@/hooks/useFormatDate', () => ({ useFormatDate: () => () => '' }));
vi.mock('@/hooks/useSession', () => ({ useSession: () => undefined }));
vi.mock('@/hooks/useStreakStats', () => ({ useStreakStats: () => undefined }));
vi.mock('@/hooks/useAppTheme', () => ({ spacing: {}, useAppTheme: () => ({ colors: {} }) }));

vi.mock('@/components/foundation/card-grid', () => ({
  CardGrid: ({ items, renderItemActions }: { items: Session[]; renderItemActions: (s: Session) => ReactNode }) =>
    items.map((item) => <div key={item.id}>{renderItemActions(item)}</div>),
}));
vi.mock('@/components/foundation/native-button', () => ({
  NativeButton: ({ testID, onPress }: { testID?: string; onPress: () => void }) => (
    <button data-testid={testID} onClick={onPress} />
  ),
}));
vi.mock('@/components/foundation/titled-section', () => ({
  TitledSection: ({ children }: { children: ReactNode }) => children,
}));
vi.mock('@/components/foundation/remote', () => ({
  Remote: ({ value, success }: { value: RemoteData<unknown>; success: (v: unknown) => ReactNode }) =>
    value.map(success).unwrapOr(null),
}));
vi.mock('@/components/layout/full-height-scroll-view', () => ({
  default: ({ children }: { children: ReactNode }) => children,
}));
vi.mock('@/components/foundation/native-icon', () => ({ NativeIcon: () => null }));
vi.mock('@/components/foundation/native-icon-button', () => ({ NativeIconButton: () => null }));
vi.mock('@/components/foundation/page-actions', () => ({ PageActions: () => null }));
vi.mock('@/components/foundation/split-card-control', () => ({ default: () => null }));
vi.mock('@/components/foundation/app-text', () => ({ AppText: () => null }));
vi.mock('@/components/plans/plan-menu', () => ({ default: () => null, usePlanNavigation: () => ({}) }));
vi.mock('@/components/session-summary/session-summary', () => ({ default: () => null }));
vi.mock('@/components/session-summary/session-summary-title', () => ({ default: () => null }));
vi.mock('@/components/onboarding/whats-new-banner', () => ({ WhatsNewBanner: () => null }));
vi.mock('@/components/history/streak-toolbar-item', () => ({ useStreakToolbarItem: () => undefined }));

const preparedOn = LocalDate.of(2026, 10, 28);
const startedOn = LocalDate.of(2026, 10, 29);

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(2026, 9, 28, 20, 0));
  mocks.activeSession = undefined;
  mocks.dispatch.mockClear();
  mocks.state = {
    program: { upcomingSessions: RemoteData.success([]), activePlanId: 'plan' },
    settings: { welcomeWizardCompleted: true },
  };
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

async function prepareUpcomingSession() {
  const db = drizzle(await openDatabaseAsync(':memory:'));
  await new DatabaseMigrationService(db, { info: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn() } as never, {
    importOldData: async () => {},
  }).migrate();
  const service = new SessionService(db, () => ({ settings: { useImperialUnits: false } }) as unknown as RootState);
  const plan = [new SessionBlueprint('Push', [makeWeightedBlueprint()], '')];
  const { value } = (await service.getUpcomingSessions(plan).next()) as { value: Session };
  return value;
}

function startedSessions() {
  return mocks.dispatch.mock.calls
    .map((call) => call[0] as { type: string; payload: Session })
    .filter((action) => action?.type === 'putStoredSession')
    .map((action) => action.payload);
}

function unstartedSession() {
  return makeSession([makeWeightedBlueprint()]).with({ date: preparedOn });
}

describe('the date of a workout when it is started', () => {
  it('is today for an upcoming workout prepared yesterday', async () => {
    const prepared = await prepareUpcomingSession();
    expect(prepared.date).toEqual(preparedOn);
    mocks.state.program = { upcomingSessions: RemoteData.success([prepared]), activePlanId: 'plan' };

    vi.setSystemTime(new Date(2026, 9, 29, 7, 19));
    const screen = render(<Index />);
    fireEvent.click(screen.getByTestId('start-resume-workout-button'));

    expect(startedSessions().map((x) => [x.id, x.date])).toEqual([[prepared.id, startedOn]]);
  });

  it('is today for a new workout such as a shared one', () => {
    vi.setSystemTime(new Date(2026, 9, 29, 7, 19));
    const { result } = renderHook(() => useStartWorkoutWithConfirmation());

    result.current.startNew(unstartedSession());

    expect(startedSessions().map((x) => x.date)).toEqual([startedOn]);
  });

  it('is kept for a new workout that already has logged sets', () => {
    const logged = unstartedSession().withCycledExerciseReps(0, 0, makeTime(2026, 10, 28));
    vi.setSystemTime(new Date(2026, 9, 29, 0, 30));
    const { result } = renderHook(() => useStartWorkoutWithConfirmation());

    result.current.startNew(logged);

    expect(startedSessions().map((x) => x.date)).toEqual([preparedOn]);
  });

  it('is kept when resuming a workout from history', () => {
    vi.setSystemTime(new Date(2026, 9, 29, 7, 19));
    const { result } = renderHook(() => useStartWorkoutWithConfirmation());

    result.current.start(unstartedSession());

    expect(startedSessions().map((x) => x.date)).toEqual([preparedOn]);
  });

  it('is kept when returning to the workout in progress after midnight', () => {
    const inProgress = unstartedSession().withCycledExerciseReps(0, 0, makeTime(2026, 10, 28));
    mocks.activeSession = inProgress;
    vi.setSystemTime(new Date(2026, 9, 29, 0, 30));
    const screen = render(<Index />);

    fireEvent.click(screen.getByTestId('resume-workout-button'));

    expect(startedSessions()).toEqual([]);
  });
});

function makeTime(year: number, month: number, day: number) {
  return OffsetDateTime.of(year, month, day, 23, 50, 0, 0, ZoneOffset.UTC);
}
