import { buildVocabulary, completeWord, suggestWords } from '@/components/exercises/suggest-words';
import { Chip } from '@/components/foundation/chip';
import { spacing } from '@/hooks/useAppTheme';
import { useSessionsQuery } from '@/hooks/useSessionsQuery';
import { useAppSelector } from '@/store';
import { selectExercises } from '@/store/stored-sessions';
import { readExerciseUsage } from '@liftlog/database/sessions';
import { StyleProp, View, ViewStyle } from 'react-native';

export function WordSuggestions(props: {
  text: string;
  onChangeText: (text: string) => void;
  style?: StyleProp<ViewStyle>;
}) {
  const exercises = useAppSelector(selectExercises);
  const usage = useSessionsQuery(readExerciseUsage, 'exercise-usage');
  const vocabulary = buildVocabulary(
    Object.values(exercises).map((x) => x.name),
    Object.values(usage ?? {}),
  );
  return (
    <View style={[{ flexDirection: 'row', gap: spacing[2], height: 32, overflow: 'hidden' }, props.style]}>
      {suggestWords(props.text, vocabulary).map((word) => (
        <Chip key={word} onPress={() => props.onChangeText(completeWord(props.text, word))} testID="word-suggestion">
          {word}
        </Chip>
      ))}
    </View>
  );
}
