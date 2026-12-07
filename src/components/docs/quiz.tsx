/**
 * src/components/docs/quiz.tsx
 * Validates and renders authored quizzes in the Docs editor and reader.
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// API
import { createContext, useCallback, useContext, useState } from 'react';

// COMPONENTS
import {
  Button,
  Fieldset,
  Input,
  Legend,
  MappedFormFields,
  RadioGroup,
  RadioGroupCard,
} from '@terra-symposium/styling/ui';

// DATA
import { DOCS_LAYOUT_CLASSES } from '../../lib/docs/layout-classes.js';

// TYPES
import type { JSX, ReactNode } from 'react';
import type {
  QuizDocument,
  QuizQuestion,
  DocsPageQuiz,
  QuizBlockProps,
  QuizConfig,
  QuizQuestionType,
  GeneratedQuizDocument,
  GeneratedQuizQuestion,
} from '../../lib/types.js';

/*//////////////////////////////////////////////////
TYPES
//////////////////////////////////////////////////*/

/**
 * Current document, authored bank, and generation settings shared with quiz controls.
 */
type QuizCtxVal = {
  config: QuizConfig;
  title: string;
  markdown: string;
  authoredQuiz: DocsPageQuiz | null;
  registerAuthoredQuiz: (quiz: DocsPageQuiz) => void;
};


/*//////////////////////////////////////////////////
CONFIG
//////////////////////////////////////////////////*/

const TEXT_SM_TEXT_PRIMARY_10_CLASS = 'text-sm text-primary-10';
const FLEX_COL_GAP_1_CLASS = 'flex-col gap-1';
const QUIZ_CLASS = 'quiz my-6 rounded-xl border border-primary-6 bg-primary-2 p-5';

const QuizCtx = createContext<QuizCtxVal | null>(null);

/*//////////////////////////////////////////////////
HELPERS
//////////////////////////////////////////////////*/

/*//////////////////////////////////////////////////
COMPONENTS
//////////////////////////////////////////////////*/

/**
 * Provides the current page and its host-supplied quiz generator to nested blocks.
 *
 * @param children - Descendant content that can request the page's quiz context.
 * @param cfg - Host controls for toolbar visibility and server-backed generation.
 * @param title - Page title used in quiz labels and as a generation fallback.
 * @param md - Page source from which a host may generate questions.
 * @param authoredQuiz - Optional source-controlled bank loaded from the leaf's sibling JSON file.
 *
 * @returns The provider subtree with quiz context available to descendants.
 */
export function QuizProvider({
  children,
  config: cfg,
  title,
  markdown: md,
  authoredQuiz,
}: {
  config: QuizConfig;
  title: string;
  markdown: string;
  authoredQuiz?: QuizDocument;
  children: ReactNode;
}): JSX.Element {
  const [registered, setRegistered] = useState<{ markdown: string; quiz: DocsPageQuiz } | null>(
    null,
  );
  // hygiene-ignore single-use -- Keep quiz registration named as the boundary between authored data and the live registry.
  const registerAuthoredQuiz = useCallback(
    (quiz: DocsPageQuiz) => setRegistered({ markdown: md, quiz }),
    [md],
  );
  return (
    <QuizCtx.Provider
      value={{
        config: cfg,
        title,
        markdown: md,
        // prettier-ignore
        authoredQuiz: registered?.markdown === md ? registered.quiz : authoredQuiz ? { quiz: authoredQuiz } : null,
        registerAuthoredQuiz,
      }}
    >
      {children}
    </QuizCtx.Provider>
  );
}

/**
 * Returns the active page quiz context, or `null` outside a quiz provider.
 *
 * @returns The current page title, Markdown, and generation settings.
 */
export function useQuizContext(): QuizCtxVal | null {
  return useContext(QuizCtx);
}

/**
 * Validates and normalizes the untrusted response returned by a quiz endpoint.
 *
 * @param v - Endpoint response expected to contain a title and one to twenty questions.
 *
 * @returns A quiz document with supported question fields copied into the public shape.
 *
 * @throws When the response, question prompts, answer options, or accepted answers are invalid.
 */
export function parseGeneratedQuiz(v: unknown): GeneratedQuizDocument {
  if (!v || typeof v !== 'object') throw new Error('The quiz endpoint returned invalid quiz data.');
  const c = v as Record<string, unknown>;
  if (
    typeof c.title !== 'string' ||
    !c.title.trim() ||
    !Array.isArray(c.questions) ||
    c.questions.length === 0 ||
    c.questions.length > 20
  )
    throw new Error('The quiz endpoint must return a title and between one and twenty questions.');
  return {
    title: c.title,
    questions: c.questions.map((v): GeneratedQuizQuestion => {
      if (!v || typeof v !== 'object')
        throw new Error('The quiz endpoint returned an invalid question.');
      const q = v as Record<string, unknown>;
      if (typeof q.prompt !== 'string' || !q.prompt.trim())
        throw new Error('Each question needs a prompt.');
      if (q.type === 'multipleChoice') {
        if (
          !Array.isArray(q.opts) ||
          q.opts.length < 2 ||
          !q.opts.every((i) => typeof i === 'string' && i.trim()) ||
          new Set(q.opts).size !== q.opts.length ||
          typeof q.answer !== 'string' ||
          !q.opts.includes(q.answer)
        )
          throw new Error(
            'Multiple choice questions need options and a correct answer selected from those options.',
          );
        return {
          type: q.type,
          prompt: q.prompt,
          opts: q.opts as string[],
          answer: q.answer,
          ...(typeof q.explanation === 'string' ? { explanation: q.explanation } : {}),
          ...(typeof q.section === 'string' ? { section: q.section } : {}),
        };
      }
      if (q.type === 'keyword') {
        if (
          !Array.isArray(q.answers) ||
          q.answers.length === 0 ||
          !q.answers.every((i) => typeof i === 'string' && i.trim()) ||
          (q.keywords !== undefined &&
            (!Array.isArray(q.keywords) || !q.keywords.every((i) => typeof i === 'string')))
        )
          throw new Error('Keyword questions need at least one accepted answer.');
        return {
          type: q.type,
          prompt: q.prompt,
          answers: q.answers as string[],
          ...(Array.isArray(q.keywords) ? { keywords: q.keywords as string[] } : {}),
          ...(typeof q.explanation === 'string' ? { explanation: q.explanation } : {}),
          ...(typeof q.section === 'string' ? { section: q.section } : {}),
        };
      }
      throw new Error('The quiz endpoint returned an unsupported question type.');
    }),
  };
}

/**
 * Validates an authored quiz JSON document loaded from a leaf or supplied by a host.
 *
 * @param v - JSON value expected to contain a title and at least one prompt/answer pair.
 *
 * @return A validated authored quiz document.
 * @throws When the document or any question is missing required text.
 */
export function parseQuiz(v: unknown): QuizDocument {
  if (!v || typeof v !== 'object') throw new Error('The authored quiz data must be a JSON object.');
  const c = v as Record<string, unknown>;
  if (
    typeof c.title !== 'string' ||
    !c.title.trim() ||
    !Array.isArray(c.questions) ||
    c.questions.length === 0
  )
    throw new Error('Authored quiz data needs a title and at least one question.');
  return {
    title: c.title,
    questions: c.questions.map((item): QuizQuestion => {
      if (!item || typeof item !== 'object')
        throw new Error('Each authored quiz question must be a JSON object.');
      const q = item as Record<string, unknown>;
      if (
        typeof q.title !== 'string' ||
        !q.title.trim() ||
        typeof q.prompt !== 'string' ||
        !q.prompt.trim() ||
        typeof q.answer !== 'string' ||
        !q.answer.trim()
      )
        throw new Error('Each authored quiz question needs a title, prompt, and answer.');
      if ([q.prompt, q.answer].some(containsQuizNestedContainer))
        throw new Error('Quiz prompts and answers cannot contain callouts, tabs, or accordions.');
      return { title: q.title, prompt: q.prompt, answer: q.answer };
    }),
  };
}

/**
 * Detects Docs block wrappers that would override the quiz's own presentation.
 *
 * @param markdown - Authored prompt or answer Markdown.
 *
 * @return Whether the text contains a standalone Docs container delimiter.
 */
function containsQuizNestedContainer(markdown: string): boolean {
  return /^(?:\s*:{3,}(?:[\w-]+(?:\[[^\]\n]*\])?)?\s*|\s*\|\|\|(?:\[[^\]\n]*\])?\s*|\s*===(?:\[[^\]\n]*\])?\s*)$/m.test(
    markdown,
  );
}

/**
 * Checks an answer using exact option matching or case-insensitive accepted keywords.
 *
 * @param question - Validated question whose answer rules should be applied.
 * @param response - User-entered response to compare with those rules.
 *
 * @returns Whether the response satisfies the question's accepted-answer rules.
 */
function isCorrectAnswer(question: GeneratedQuizQuestion, response: string): boolean {
  const norm = response.trim().toLowerCase();
  if (!norm) return false;
  if (question.type === 'multipleChoice') return response.trim() === question.answer;
  return (
    question.answers.some((a) => norm === a.trim().toLowerCase()) ||
    Boolean(
      question.keywords?.length &&
      question.keywords.every((k) => norm.includes(k.trim().toLowerCase())),
    )
  );
}

/**
 * Renders quiz setup, host-backed generation, question review, and answer results.
 *
 * @param title - Page title shown in the quiz heading and generation request.
 * @param markdown - Page source supplied to the host's quiz-generation callback.
 * @param gen - Optional host callback that returns questions for validation and review.
 *
 * @returns The quiz UI for the current page and generation settings.
 */
export function QuizGenerator({
  title,
  markdown,
  generate: gen,
}: {
  title: string;
  markdown: string;
  generate?: QuizConfig['generate'];
}): JSX.Element {
  const [stage, setStage] = useState<'setup' | 'review' | 'quiz' | 'results'>('setup');
  const [count, setCount] = useState(5);
  const [types, setTypes] = useState<QuizQuestionType[]>(['multipleChoice']);
  const [quiz, setQuiz] = useState<GeneratedQuizDocument | null>(null);
  const [answers, setAnswers] = useState<string[]>([]);
  const [checkedAnswers, setCheckedAnswers] = useState<boolean[]>([]);
  const [index, setIndex] = useState(0);
  const [err, setErr] = useState('');
  const [loading, setLoading] = useState(false);
  /**
   * Replaces one generated question while preserving the rest of the quiz.
   *
   * @param idx - Position of the question to replace.
   * @param update - Function that returns the revised question data.
   */
  const updateQuestion = (
    idx: number,
    update: (question: GeneratedQuizQuestion) => GeneratedQuizQuestion,
  ) => {
    setQuiz((c) =>
      c
        ? {
            ...c,
            questions: c.questions.map((question, i) => (i === idx ? update(question) : question)),
          }
        : c,
    );
  };
  const question = quiz?.questions[index];
  return (
    <section className={QUIZ_CLASS} aria-label="Quiz generator">
      <h2 className="mb-2 text-xl font-semibold">{quiz?.title ?? `Quiz: ${title}`}</h2>
      {err && (
        <p
          role="alert"
          className="mb-3 rounded-md border border-destructive-7 p-3 text-sm text-destructive-11"
        >
          {err}
        </p>
      )}
      {stage === 'setup' && (
        <div className="space-y-4">
          <p className={TEXT_SM_TEXT_PRIMARY_10_CLASS}>
            Generate a quiz from this leaf. Your quiz is kept in this page session only.
          </p>
          <MappedFormFields
            className="max-w-xs"
            data={[
              {
                type: 'input',
                label: 'Number of questions',
                inputType: 'number',
                min: '1',
                max: '20',
                value: String(count),
                onInputChange: (e) =>
                  setCount(Math.max(1, Math.min(20, Number(e.target.value) || 1))),
              },
            ]}
          />
          <Fieldset className="text-sm">
            <Legend className="mb-2">Question types</Legend>
            <MappedFormFields
              data={(['multipleChoice', 'keyword'] as const).map((t) => ({
                type: 'checkbox' as const,
                label: t === 'multipleChoice' ? 'Multiple choice' : 'Keyword answer',
                orientation: 'horizontal' as const,
                checked: types.includes(t),
                onCheckedChange: () =>
                  setTypes((curr) =>
                    curr.includes(t) ? curr.filter((i) => i !== t) : [...curr, t],
                  ),
              }))}
            />
          </Fieldset>
          <Button
            disabled={loading}
            onClick={() =>
              void (async () => {
                setErr('');
                if (!gen) {
                  setErr('Quiz generation is not configured for this Docs host.');
                  return;
                }
                if (!types.length) {
                  setErr('Choose at least one question type.');
                  return;
                }
                setLoading(true);
                try {
                  const generated = parseGeneratedQuiz(
                    await gen({ title, markdown, count, types }),
                  );
                  if (generated.questions.length !== count)
                    throw new Error(
                      `The quiz endpoint returned ${generated.questions.length} questions; ${count} were requested.`,
                    );
                  if (generated.questions.some((question) => !types.includes(question.type)))
                    throw new Error(
                      'The quiz endpoint returned a question type that was not selected.',
                    );
                  setQuiz(generated);
                  setStage('review');
                } catch (cause) {
                  setErr(
                    cause instanceof Error
                      ? cause.message
                      : 'Quiz generation failed. Please try again.',
                  );
                } finally {
                  setLoading(false);
                }
              })()
            }
            variant="primary-saturated"
          >
            {loading ? 'Generating…' : 'Generate quiz'}
          </Button>
        </div>
      )}
      {stage === 'review' && quiz && (
        <div className="space-y-4">
          <p className={TEXT_SM_TEXT_PRIMARY_10_CLASS}>
            Review and edit the questions before starting.
          </p>
          {quiz.questions.map((v, i) => (
            <Fieldset key={i} className="space-y-2 rounded-lg border border-primary-6 p-4">
              <Legend className="px-1">
                Question {i + 1} · {v.type === 'multipleChoice' ? 'Multiple choice' : 'Keyword'}
              </Legend>
              <MappedFormFields
                fieldClassName={FLEX_COL_GAP_1_CLASS}
                data={[
                  {
                    type: 'input',
                    label: 'Prompt',
                    value: v.prompt,
                    onValueChange: (value) => updateQuestion(i, (q) => ({ ...q, prompt: value })),
                  },
                  ...(v.type === 'multipleChoice'
                    ? [
                        {
                          type: 'textarea' as const,
                          label: 'Options (one per line)',
                          value: v.opts.join('\n'),
                          onValueChange: (value: string) =>
                            updateQuestion(i, (q) =>
                              q.type === 'multipleChoice' ? { ...q, opts: value.split('\n') } : q,
                            ),
                        },
                        {
                          type: 'input' as const,
                          label: 'Correct answer',
                          value: v.answer,
                          onValueChange: (value: string) =>
                            updateQuestion(i, (q) =>
                              q.type === 'multipleChoice' ? { ...q, answer: value } : q,
                            ),
                        },
                      ]
                    : [
                        {
                          type: 'textarea' as const,
                          label: 'Accepted answers (one per line)',
                          value: v.answers.join('\n'),
                          onValueChange: (value: string) =>
                            updateQuestion(i, (q) =>
                              q.type === 'keyword' ? { ...q, answers: value.split('\n') } : q,
                            ),
                        },
                        {
                          type: 'textarea' as const,
                          label: 'Hint keywords (one per line)',
                          value: v.keywords?.join('\n') ?? '',
                          onValueChange: (value: string) =>
                            updateQuestion(i, (q) =>
                              q.type === 'keyword' ? { ...q, keywords: value.split('\n') } : q,
                            ),
                        },
                      ]),
                  {
                    type: 'input',
                    label: 'Explanation',
                    value: v.explanation ?? '',
                    onValueChange: (value) =>
                      updateQuestion(i, (q) => ({ ...q, explanation: value })),
                  },
                ]}
              />
            </Fieldset>
          ))}
          <div className={DOCS_LAYOUT_CLASSES.controlRow}>
            <Button onClick={() => setStage('setup')} variant="primary-outline">
              Back
            </Button>
            <Button
              onClick={() => {
                try {
                  parseGeneratedQuiz(quiz);
                  setErr('');
                  setAnswers([]);
                  setCheckedAnswers([]);
                  setIndex(0);
                  setStage('quiz');
                } catch (cause) {
                  setErr(
                    cause instanceof Error
                      ? cause.message
                      : 'Fix invalid quiz questions before starting.',
                  );
                }
              }}
              variant="primary-saturated"
            >
              Start quiz
            </Button>
          </div>
        </div>
      )}
      {stage === 'quiz' && question && (
        <div className="space-y-4">
          <p className={TEXT_SM_TEXT_PRIMARY_10_CLASS}>
            Question {index + 1} of {quiz?.questions.length}
          </p>
          <h3 className="text-lg font-medium">{question.prompt}</h3>
          {question.type === 'multipleChoice' ? (
            <Fieldset className="space-y-2">
              <Legend className="sr-only">Choose an answer</Legend>
              <RadioGroup
                aria-label="Choose an answer"
                name={`quiz-${index}`}
                value={answers[index] ?? ''}
                onValueChange={(o) => {
                  setAnswers((curr) => {
                    const n = [...curr];
                    n[index] = o;
                    return n;
                  });
                  setCheckedAnswers((curr) => {
                    const n = [...curr];
                    n[index] = false;
                    return n;
                  });
                }}
                className="space-y-2"
              >
                {question.opts.map((o, i) => (
                  <RadioGroupCard
                    key={`${i}-${o}`}
                    id={`quiz-${index}-${i}`}
                    value={o}
                    variant="primary"
                    size="sm"
                    className="flex-row items-center gap-2 space-y-0"
                  >
                    {o}
                  </RadioGroupCard>
                ))}
              </RadioGroup>
            </Fieldset>
          ) : (
            <div className="space-y-2">
              <MappedFormFields
                data={[
                  {
                    label: 'Your answer',
                    control: (
                      <Input
                        className="bg-background"
                        aria-label="Your answer"
                        value={answers[index] ?? ''}
                        onChange={(e) =>
                          setAnswers((curr) => {
                            const n = [...curr];
                            n[index] = e.target.value;
                            return n;
                          })
                        }
                        onChangeCapture={() =>
                          setCheckedAnswers((curr) => {
                            const n = [...curr];
                            n[index] = false;
                            return n;
                          })
                        }
                      />
                    ),
                  },
                ]}
              />
              {question.keywords?.length ? (
                <p className={TEXT_SM_TEXT_PRIMARY_10_CLASS}>
                  Hint: include {question.keywords.join(', ')}.
                </p>
              ) : null}
            </div>
          )}
          {checkedAnswers[index] && (
            <div
              role="status"
              aria-live="polite"
              className="rounded-md border border-primary-6 p-3"
            >
              <p className="font-medium">
                {isCorrectAnswer(question, answers[index] ?? '')
                  ? 'Correct.'
                  : `Not quite. Answer: ${question.type === 'multipleChoice' ? question.answer : question.answers.join(' / ')}`}
              </p>
              {question.explanation && <p className="mt-1 text-sm">{question.explanation}</p>}
            </div>
          )}
          <div className={DOCS_LAYOUT_CLASSES.controlRow}>
            <Button
              disabled={index === 0}
              onClick={() => setIndex((i) => i - 1)}
              variant="primary-outline"
            >
              Previous
            </Button>
            {!checkedAnswers[index] ? (
              <Button
                onClick={() =>
                  setCheckedAnswers((curr) => {
                    const n = [...curr];
                    n[index] = true;
                    return n;
                  })
                }
                variant="primary-saturated"
              >
                Check answer
              </Button>
            ) : index < (quiz?.questions.length ?? 0) - 1 ? (
              <Button onClick={() => setIndex((i) => i + 1)} variant="primary-saturated">
                Next
              </Button>
            ) : (
              <Button onClick={() => setStage('results')} variant="primary-saturated">
                Finish quiz
              </Button>
            )}
          </div>
        </div>
      )}
      {stage === 'results' && quiz && (
        <div className="space-y-4">
          <p className="text-lg font-medium">
            Score:{' '}
            {quiz.questions.reduce(
              (s, v, i) => s + Number(isCorrectAnswer(v, (answers[i] ?? '').trim())),
              0,
            )}{' '}
            / {quiz.questions.length}
          </p>
          {quiz.questions.map((v, i) => {
            return (
              <article key={i} className="rounded-lg border border-primary-6 p-4">
                <h3 className="font-medium">
                  {i + 1}. {v.prompt}
                </h3>
                <p className="text-sm">
                  {isCorrectAnswer(v, (answers[i] ?? '').trim())
                    ? 'Correct'
                    : `Answer: ${v.type === 'multipleChoice' ? v.answer : v.answers.join(' / ')}`}
                </p>
                {v.explanation && <p className="mt-1 text-sm text-primary-10">{v.explanation}</p>}
              </article>
            );
          })}
          <Button onClick={() => setStage('setup')} variant="primary-outline">
            Generate another quiz
          </Button>
        </div>
      )}
    </section>
  );
}

/**
 * Renders a JSON-authored question bank or the host-backed generator directive.
 *
 * @param data - Optional JSON payload for a pre-authored question bank.
 * @param renderMd - Optional Markdown renderer for question prompts and answers.
 *
 * @return An authored question navigator, configured quiz generator, or a host setup message.
 *
 * @docsId quiz
 * @docsUseWhen Readers should practise a concept after the page has explained it, using an authored or host-generated question bank.
 * @docsConstraint Put a quiz after its explanation; it tests understanding.
 * @docsConstraint `<Quiz />` needs a host generator; authored banks use sibling `quiz.json`.
 * @docsConstraint Keep each question and answer together; reveal answers on demand.
 * @docsDo Explain the concept before asking readers to practise it.
 * @docsDo Check generated questions and answers in the target host.
 * @docsDo Use multiple choice for recognition and keywords for recall.
 * @docsDont Do not promise saved results unless the host persists them.
 * @docsDont Do not use unexplained identifiers or ambiguous answer sets.
 * @docsTip Tell readers whether questions or results are saved.
 * @docsRenderKind quiz
 * @docsTip Multiple choice tests recognition; keywords test recall.
 * @docsEditorImage /_docs/assets/0-consumer/1-authoring/2-blocks/_insert-quiz.png | Docs Insert content menu with Quiz generator highlighted
 * @docsInsertionStep After the explanation, choose + Insert content → Quiz generator.
 * @docsInsertionStep In View mode, choose question count and types, then inspect the results.
 * @docsInsertionStep Tell readers whether the host saves results.
 * @docsSyntax
 * ```mdx
 * Save a question bank in `quiz.json` beside the leaf's `index.md`.
 * The host loads it into the page-level Quiz dialog.
 * ```
 * @docsRenderedExample
 * After explaining the concept, practise the key ideas with a generated or authored quiz.
 */
export function QuizBlock({ data, renderMd }: QuizBlockProps = {}): JSX.Element {
  if (data !== undefined) {
    try {
      return <Quiz quiz={parseQuiz(data)} {...(renderMd ? { renderMd } : {})} />;
    } catch (cause) {
      return (
        <p
          role="alert"
          className="rounded-md border border-destructive-7 p-3 text-sm text-destructive-11"
        >
          {cause instanceof Error ? cause.message : 'Authored quiz JSON is invalid.'}
        </p>
      );
    }
  }
  const ctx = useQuizContext();
  if (!ctx) return <p>Quiz generation is available when configured by this Docs host.</p>;
  return <QuizGenerator title={ctx.title} markdown={ctx.markdown} generate={ctx.config.generate} />;
}

/**
 * Presents an authored quiz with answer reveal and question navigation.
 *
 * @param quiz - Validated authored quiz document.
 * @param renderMd - Optional Markdown renderer for prompts and answers.
 *
 * @return Interactive quiz content.
 */
export function Quiz({
  quiz,
  renderMd,
}: {
  quiz: QuizDocument;
  renderMd?: (md: string) => ReactNode;
}): JSX.Element {
  // STATES
  const questions = quiz.questions;
  const [idx, setIdx] = useState(0);
  const [showAnswer, setShowAnswer] = useState(false);
  const q = questions[idx];
  const render = (src: string): ReactNode => (renderMd ? renderMd(src) : <pre>{src}</pre>);

  // QUIZ HELPERS
  const moveTo = (next: number): void => {
    setIdx(next);
    setShowAnswer(false);
  };

  // RENDER
  if (!q)
    return (
      <section className={QUIZ_CLASS} data-docs-quiz>
        <h3 className="mb-2 text-xl font-semibold">Question bank unavailable</h3>
        <p>This quiz has no readable question and worked-answer pairs.</p>
      </section>
    );
  return (
    <section className={QUIZ_CLASS} data-docs-quiz aria-label={quiz.title}>
      {/* progress */}
      <p className="text-sm mb-4" aria-live="polite">
        Question {idx + 1} of {questions.length}
      </p>
      {/* question */}
      <h3 className="mb-3 text-xl font-semibold">{q.title}</h3>
      {render(q.prompt)}
      {/* answer */}
      {showAnswer ? (
        <div className="mt-4" data-docs-quiz-answer>
          {render(q.answer)}
        </div>
      ) : (
        <Button variant="primary-outline" onClick={() => setShowAnswer(true)}>
          Show worked answer
        </Button>
      )}
      {/* controls */}
      <nav className="mt-5 flex items-center justify-between gap-3" aria-label="Quiz questions">
        <Button variant="primary-outline" disabled={idx === 0} onClick={() => moveTo(idx - 1)}>
          Previous
        </Button>
        <Button variant="primary-saturated" onClick={() => moveTo((idx + 1) % questions.length)}>
          {idx === questions.length - 1 ? 'Restart quiz' : 'Next question'}
        </Button>
      </nav>
    </section>
  );
}
