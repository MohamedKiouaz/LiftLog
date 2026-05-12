import { NativeModule, requireOptionalNativeModule } from 'expo';

type SessionFrequencyWidgetSnapshot = {
  sessionsPerWeek: number;
  label: string;
  total: string;
};

declare class LiftLogWidgetModule extends NativeModule {
  updateSessionFrequency(snapshot: SessionFrequencyWidgetSnapshot): void;
}

export function updateSessionFrequencyWidget(snapshot: SessionFrequencyWidgetSnapshot) {
  requireOptionalNativeModule<LiftLogWidgetModule>('LiftLogWidget')?.updateSessionFrequency(snapshot);
}
