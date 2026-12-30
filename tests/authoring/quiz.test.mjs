/**
 * tests/authoring/quiz.test.mjs
 * Tests quiz parsing, validation, and canonical structured question content.
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// API
import assert from 'node:assert/strict';
import test from 'node:test';
import { parseGeneratedQuiz, parseQuiz } from '@terra-symposium/docs';

/*//////////////////////////////////////////////////
TESTS
//////////////////////////////////////////////////*/

test('quiz response validation accepts both supported question types', () => {
  const quiz = parseGeneratedQuiz({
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
    () => parseGeneratedQuiz({ title: 'Invalid', questions: [{ type: 'multipleChoice', prompt: 'Pick one', opts: ['A', 'B'], answer: 'C' }] }),
    /correct answer selected from those options/,
  );
  assert.throws(() => parseGeneratedQuiz({ title: 'Empty', questions: [] }), /between one and twenty questions/);
});

test('authored quiz validation normalizes the public document shape', () => {
  assert.deepEqual(
    parseQuiz({
      title: 'Leaf quiz',
      questions: [{ title: 'Routing', prompt: 'What routes requests?', answer: 'A router', extra: true }],
      extra: true,
    }),
    {
      title: 'Leaf quiz',
      questions: [{ title: 'Routing', prompt: 'What routes requests?', answer: 'A router' }],
    },
  );
});

test('authored quiz validation rejects missing text and nested Docs containers', () => {
  assert.throws(() => parseQuiz(null), /must be a JSON object/);
  assert.throws(() => parseQuiz({ title: 'Empty', questions: [] }), /at least one question/);
  assert.throws(
    () =>
      parseQuiz({
        title: 'Nested',
        questions: [{ title: 'Q', prompt: '::: callout\ntext\n:::', answer: 'A' }],
      }),
    /cannot contain callouts, tabs, or accordions/,
  );
});
