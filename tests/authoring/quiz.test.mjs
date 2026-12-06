/**
 * tests/authoring/quiz.test.mjs
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// API
import assert from 'node:assert/strict';
import test from 'node:test';
import { parseDocsAuthoredQuiz, parseDocsQuiz } from '@terra-symposium/docs';

/*//////////////////////////////////////////////////
TESTS
//////////////////////////////////////////////////*/

test('quiz response validation accepts both supported question types', () => {
  const quiz = parseDocsQuiz({
    title: 'Leaf quiz',
    questions: [
      { type: 'multipleChoice', prompt: 'Pick one', opts: ['A', 'B'], answer: 'B' },
      { type: 'keyword', prompt: 'Name it', answers: ['Router', 'A router'] },
    ],
  });
  assert.equal(quiz.questions.length, 2);
  assert.equal(quiz.questions[0].type, 'multipleChoice');
  assert.equal(quiz.questions[1].type, 'keyword');
});
test('quiz response validation rejects malformed question data', () => {
  assert.throws(
    () =>
      parseDocsQuiz({
        title: 'Invalid',
        questions: [{ type: 'multipleChoice', prompt: 'Pick one', opts: ['A', 'B'], answer: 'C' }],
      }),
    /correct answer selected from those options/,
  );
  assert.throws(
    () => parseDocsQuiz({ title: 'Empty', questions: [] }),
    /between one and twenty questions/,
  );
});

test('authored quiz validation normalizes the public document shape', () => {
  const quiz = parseDocsAuthoredQuiz({
    title: 'Leaf quiz',
    questions: [
      { title: 'Routing', prompt: 'What routes requests?', answer: 'A router', extra: true },
    ],
    extra: true,
  });
  assert.deepEqual(quiz, {
    title: 'Leaf quiz',
    questions: [{ title: 'Routing', prompt: 'What routes requests?', answer: 'A router' }],
  });
});

test('authored quiz validation rejects missing text and nested Docs containers', () => {
  assert.throws(() => parseDocsAuthoredQuiz(null), /must be a JSON object/);
  assert.throws(
    () => parseDocsAuthoredQuiz({ title: 'Empty', questions: [] }),
    /at least one question/,
  );
  assert.throws(
    () =>
      parseDocsAuthoredQuiz({
        title: 'Nested',
        questions: [{ title: 'Q', prompt: '::: callout\ntext\n:::', answer: 'A' }],
      }),
    /cannot contain callouts, tabs, or accordions/,
  );
});
