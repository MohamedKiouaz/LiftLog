import { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MuscleMap } from './muscle-map';

vi.mock('react-native', () => ({ View: ({ children }: { children: ReactNode }) => <div>{children}</div> }));
vi.mock('react-native-svg', () => ({
  default: ({ children }: { children: ReactNode }) => <svg>{children}</svg>,
  G: ({ children, onPress, opacity }: { children: ReactNode; onPress?: () => void; opacity?: number }) => (
    <g onClick={onPress} opacity={opacity}>
      {children}
    </g>
  ),
  Path: ({ d, fill, stroke }: { d: string; fill: string; stroke?: string }) => (
    <path d={d} data-testid={fill} aria-label={stroke} />
  ),
}));
vi.mock('@/hooks/useAppTheme', () => ({
  useAppTheme: () => ({ colors: new Proxy({}, { get: (_, name) => name }) }),
}));

const builtInMuscles = [
  'abdominals',
  'abductors',
  'adductors',
  'biceps',
  'calves',
  'chest',
  'forearms',
  'glutes',
  'hamstrings',
  'lats',
  'lower back',
  'middle back',
  'neck',
  'quadriceps',
  'shoulders',
  'traps',
  'triceps',
];

const fills = (color: string) => screen.queryAllByTestId(color);

afterEach(cleanup);

describe('MuscleMap', () => {
  it.each(builtInMuscles)('draws %s', (muscle) => {
    render(<MuscleMap intensities={{ [muscle]: 1 }} />);
    expect(fills('activityLevel4').length).toBeGreaterThan(0);
  });

  it('shades a muscle by how much it is trained', () => {
    render(<MuscleMap intensities={{ chest: 0.1, biceps: 0.5, glutes: 1, neck: 0 }} />);
    expect(fills('activityLevel2')).toHaveLength(2);
    expect(fills('activityLevel3')).toHaveLength(2);
    expect(fills('activityLevel4')).toHaveLength(2);
  });

  it('reports the pressed muscle', () => {
    const onPressMuscle = vi.fn();
    render(<MuscleMap intensities={{ 'lower back': 1 }} onPressMuscle={onPressMuscle} />);
    fireEvent.click(fills('activityLevel4')[0]!);
    expect(onPressMuscle).toHaveBeenCalledExactlyOnceWith('lower_back');
  });

  it('outlines only the selected muscle', () => {
    render(<MuscleMap intensities={{ 'middle back': 1, lats: 1 }} selectedMuscle="middle back" />);
    expect(screen.getAllByLabelText('onSurface')).toHaveLength(4);
  });
});
