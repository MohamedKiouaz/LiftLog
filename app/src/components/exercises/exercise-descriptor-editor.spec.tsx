import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ExerciseDescriptorEditor } from '@/components/exercises/exercise-descriptor-editor';
import { setFilteredExerciseIds, updateExercise } from '@/store/stored-sessions';

const { dispatch, dismiss, state } = vi.hoisted(() => ({
  dispatch: vi.fn(),
  dismiss: vi.fn(),
  state: { saved: undefined as object | undefined },
}));
vi.mock('react-redux', () => ({ useDispatch: () => dispatch }));
vi.mock('expo-router', () => ({ Stack: { Screen: () => null }, useRouter: () => ({ dismiss }) }));
vi.mock('@tolgee/react', () => ({ useTranslate: () => ({ t: (key: string) => key }) }));
vi.mock('@/hooks/useAppTheme', () => ({ spacing: {} }));
vi.mock('react-native', () => ({ View: ({ children }: { children: ReactNode }) => <div>{children}</div> }));
vi.mock('@/store', () => ({
  useAppSelector: (select: (s: unknown) => unknown) => select({ storedSessions: { filteredExerciseIds: ['old'] } }),
  useAppSelectorWithArg: () => state.saved,
}));
vi.mock('@/components/layout/form-page', () => ({
  FormPage: ({ children }: { children: ReactNode }) => <div>{children}</div>,
}));
vi.mock('@/components/exercises/exercise-muscle-selector', () => ({ default: () => null }));
vi.mock('@/components/exercises/word-suggestions', () => ({ WordSuggestions: () => null }));
vi.mock('@/components/foundation/segmented-list', () => ({
  SegmentedGroup: ({ children }: { children: ReactNode }) => <div>{children}</div>,
}));
vi.mock('@/components/foundation/segmented-list-text-input', () => ({
  SegmentedListTextInput: (props: { testID: string; value: string; onChangeText: (s: string) => void }) => (
    <input
      data-testid={props.testID}
      value={props.value}
      onChange={(e) => props.onChangeText((e.target as unknown as { value: string }).value)}
    />
  ),
}));

beforeEach(() => {
  vi.clearAllMocks();
  state.saved = undefined;
});
afterEach(cleanup);

describe('ExerciseDescriptorEditor', () => {
  it('saves nothing when a new exercise is left untouched', () => {
    const view = render(<ExerciseDescriptorEditor exerciseId="new" isNew />);
    expect(screen.getByTestId('exercise-name-input')).toHaveProperty('value', 'exercise.new_default_name.label');
    view.unmount();
    expect(dispatch).not.toHaveBeenCalled();
    expect(dismiss).not.toHaveBeenCalled();
  });

  it('saves and lists a new exercise that was edited', () => {
    const view = render(<ExerciseDescriptorEditor exerciseId="new" isNew />);
    fireEvent.change(screen.getByTestId('exercise-name-input'), { target: { value: 'Squat' } });
    view.unmount();
    const exercise: unknown = expect.objectContaining({ name: 'Squat' });
    expect(dispatch).toHaveBeenCalledWith(
      expect.objectContaining({ type: updateExercise.type, payload: { id: 'new', exercise } }),
    );
    expect(dispatch).toHaveBeenCalledWith(setFilteredExerciseIds(['new', 'old']));
  });

  it('closes when an existing exercise is gone', () => {
    render(<ExerciseDescriptorEditor exerciseId="gone" />);
    expect(dismiss).toHaveBeenCalled();
  });
});
