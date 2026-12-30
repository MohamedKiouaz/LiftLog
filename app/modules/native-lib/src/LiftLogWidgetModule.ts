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
}

const getModule = () => requireOptionalNativeModule<LiftLogWidgetModule>('LiftLogWidget');

export function updateSessionFrequencyWidget(snapshot: SessionFrequencyWidgetSnapshot) {
  getModule()?.updateSessionFrequency(snapshot);
}

export function updateWidgets(snapshot: WidgetSnapshot) {
  getModule()?.updateWidgets(JSON.stringify(snapshot));
}
