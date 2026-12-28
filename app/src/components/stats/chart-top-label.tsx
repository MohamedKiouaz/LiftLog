import { AppText } from '@/components/foundation/app-text';

export function ChartTopLabel({ text }: { text: string }) {
  return <AppText style={{ width: 200, textAlign: 'center', pointerEvents: 'none' }}>{text}</AppText>;
}
