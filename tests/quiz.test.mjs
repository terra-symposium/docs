/**
 * tests/quiz.test.mjs
 * Checks quiz validation, generation, and value conversion.
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// API
import assert from 'node:assert/strict';
import test from 'node:test';
import { parseGeneratedQuiz } from '../dist/lib/components/docs/quiz.js';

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
    () =>
      parseGeneratedQuiz({
        title: 'Invalid',
        questions: [{ type: 'multipleChoice', prompt: 'Pick one', opts: ['A', 'B'], answer: 'C' }],
      }),
    /correct answer selected from those options/,
  );
  assert.throws(
    () => parseGeneratedQuiz({ title: 'Empty', questions: [] }),
    /between one and twenty questions/,
  );
});
