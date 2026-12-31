import { AdaptiveWidgetProps } from '@/widgets/adaptive-widget-props';
import { Box, Column, Image, Row, Text } from '@expo/ui/jetpack-compose';
import {
  background,
  clickable,
  cornerRadius,
  fillMaxSize,
  openURL,
  padding,
  size,
} from '@expo/ui/jetpack-compose/modifiers';
import { createWidget, WidgetEnvironment } from 'expo-widgets';
import { refreshWidgetAt } from '~/modules/native-lib/src/LiftLogWidgetModule';

// The widget runs outside the app, so it can only use its arguments and Expo UI.
function AdaptiveWidget(props: AdaptiveWidgetProps, environment: WidgetEnvironment) {
  'widget';
  const isDark = environment.colorScheme === 'dark';
  const text = isDark ? '#E3E3DC' : '#1A1C18';
  const mutedText = isDark ? '#C6C7BE' : '#5D6158';
  const showsRecap = props.pages.length > 0 && (props.recapUntilMs === null || Date.now() < props.recapUntilMs);

  if (showsRecap) {
    const index = props.page % props.pages.length;
    const page = props.pages[index]!;
    return (
      <Box
        modifiers={[
          fillMaxSize(),
          background(isDark ? '#1A1C18' : '#FCFDF6'),
          cornerRadius(24),
          clickable(() => ({ page: index + 1 })),
        ]}
      >
        <Box contentAlignment="topEnd" modifiers={[fillMaxSize(), padding(16, 12, 16, 0)]}>
          <Text color={mutedText} style={{ fontSize: 8 }}>
            {props.pages.map((_, i) => (i === index ? '●' : '○')).join('')}
          </Text>
        </Box>
        <Column verticalAlignment="center" modifiers={[fillMaxSize(), padding(16, 10, 16, 10)]}>
          <Text color={isDark ? '#78DC67' : '#046F03'} maxLines={1} style={{ fontSize: 10, fontWeight: '500' }}>
            {page.title}
          </Text>
          <Text color={text} maxLines={1} style={{ fontSize: page.headline.length > 15 ? 16 : 18, fontWeight: 'bold' }}>
            {page.headline}
          </Text>
          <Text color={mutedText} maxLines={1} style={{ fontSize: 12 }}>
            {page.detail}
          </Text>
        </Column>
      </Box>
    );
  }

  if (!props.next) {
    return (
      <Box
        contentAlignment="center"
        modifiers={[fillMaxSize(), background(isDark ? '#1A1C18' : '#FCFDF6'), cornerRadius(24), openURL('liftlog://')]}
      >
        <Text color={mutedText} style={{ fontSize: 13 }}>
          {props.empty}
        </Text>
      </Box>
    );
  }

  return (
    <Box
      contentAlignment="centerEnd"
      modifiers={[
        fillMaxSize(),
        background(props.next.color),
        cornerRadius(24),
        openURL('liftlog://start-next-workout'),
      ]}
    >
      <Column verticalAlignment="center" modifiers={[fillMaxSize(), padding(16, 0, 60, 0)]}>
        <Text color="#E0FFFFFF" maxLines={1} style={{ fontSize: 10, fontWeight: '500' }}>
          {props.next.eyebrow}
        </Text>
        <Text color="#FFFFFF" maxLines={1} style={{ fontSize: 22, fontWeight: 'bold' }}>
          {props.next.name}
        </Text>
      </Column>
      <Row modifiers={[padding(0, 0, 12, 0)]}>
        <Box contentAlignment="center" modifiers={[size(48, 48), background('#FFFFFF'), cornerRadius(24)]}>
          <Image
            source={{ uri: 'widget_adaptive_play' }}
            tint="#1A1C18"
            contentDescription={props.next.action}
            modifiers={[size(24, 24)]}
          />
        </Box>
      </Row>
    </Box>
  );
}

const widget = createWidget<AdaptiveWidgetProps>('Adaptive', AdaptiveWidget, {
  pages: [],
  page: 0,
  recapUntilMs: null,
  next: null,
  empty: 'No workouts yet',
});

export function updateAdaptiveWidget(props: AdaptiveWidgetProps) {
  widget.updateSnapshot(props);
  // Android can drop the refresh every half hour when the app is updated. See docs/TechDebt.md.
  refreshWidgetAt('AdaptiveProvider', props.recapUntilMs);
}
