import type { WidgetSnapshot } from '@/store/widgets/widget-snapshot';
import { NativeModule, requireOptionalNativeModule } from 'expo';

type SessionFrequencyWidgetSnapshot = {
  sessionsPerWeek: number;
  label: string;
  total: string;
};

declare class LiftLogWidgetModule extends NativeModule {
  updateSessionFrequency(snapshot: SessionFrequencyWidgetSnapshot): void;
  updateWidgets(snapshotJson: string): void;
  refreshWidgetAt(provider: string, timeMs: number | null): void;
}

const getModule = () => requireOptionalNativeModule<LiftLogWidgetModule>('LiftLogWidget');

export function updateSessionFrequencyWidget(snapshot: SessionFrequencyWidgetSnapshot) {
  getModule()?.updateSessionFrequency(snapshot);
}

export function updateWidgets(snapshot: WidgetSnapshot) {
  getModule()?.updateWidgets(JSON.stringify(snapshot));
}

/** Redraws a widget once at a time to come. Null or a past time cancels it. */
export function refreshWidgetAt(provider: string, timeMs: number | null) {
  getModule()?.refreshWidgetAt(provider, timeMs);
}
