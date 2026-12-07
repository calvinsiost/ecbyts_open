// AGPL-3.0-only - Clean-room implementation for ecbyts-zero.
// Stable public identity of the previously distributed first lesson of the Ecbyts AI training.
export const FIRST_AI_LESSON = Object.freeze({
  trainingId: 'course-919a793f-1c19-493c-b87d-53bb4206ba4c-local-user-2026-10-26T15-13-41-184Z',
  number: '1',
  path: '/courses/ia/aula-1',
  newsSlug: 'treinamento-ia-aula-1-peso-fisico',
  videoId: 'v5VDxND6XKA',
});
export const FIRST_AI_VIDEO_EMBED = 'https://www.youtube-nocookie.com/embed/' + FIRST_AI_LESSON.videoId;

export function matchesPublicAiLessonLink(params: URLSearchParams): boolean {
  const selectors = {
    tools: 'training',
    training: FIRST_AI_LESSON.trainingId,
    lesson: FIRST_AI_LESSON.number,
  };
  return Object.entries(selectors).every(([key, expected]) => {
    const values = params.getAll(key);
    return values.length === 1 && values[0] === expected;
  });
}
