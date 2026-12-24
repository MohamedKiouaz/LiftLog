import { ExerciseSearchForRequest, ExerciseSearchForSession } from '@/components/exercises/exercise-search';
import { useLocalSearchParams } from 'expo-router';

export default function ExerciseSearchPage() {
  const { requestId, exerciseName, sessionId, replaceIndex } = useLocalSearchParams<{
    requestId?: string;
    exerciseName?: string;
    sessionId?: string;
    replaceIndex?: string;
  }>();
  return sessionId ? (
    <ExerciseSearchForSession
      sessionId={sessionId}
      replaceIndex={replaceIndex === undefined ? undefined : Number(replaceIndex)}
    />
  ) : (
    <ExerciseSearchForRequest requestId={requestId ?? ''} exerciseName={exerciseName ?? ''} />
  );
}
