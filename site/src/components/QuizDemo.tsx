/**
 * site/src/components/QuizDemo.tsx
 * Demonstrates quiz generation and interaction using the public Docs workspace.
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// API
import { quizDemoLeaf, quizDemoResponse } from './quiz-demo-fixture.js';

// COMPONENTS
import { DocsSiteIsland } from './DocsSiteIsland.js';

/*//////////////////////////////////////////////////
CONFIG
//////////////////////////////////////////////////*/

const markdown = quizDemoLeaf.markdown;

/*//////////////////////////////////////////////////
HELPERS
//////////////////////////////////////////////////*/

/*//////////////////////////////////////////////////
COMPONENTS
//////////////////////////////////////////////////*/

/**
 * A package-safe interactive demo for the host-configurable leaf quiz flow.
 *
 * @return The published Docs workspace showing the deterministic, host-configured interactive quiz demo.
 */
// @terra-test-source docs.site.quiz-demo.component
export function QuizDemo() {
  return (
    <DocsSiteIsland
      title="Docs quiz demo"
      description="The published Docs workspace with sample leaf quiz generation."
      hue={145}
      trees={[
        {
          id: 'course',
          title: 'Course',
          branches: [
            {
              id: 'lessons',
              title: 'Lessons',
              leaves: [
                {
                  id: quizDemoLeaf.id,
                  title: quizDemoLeaf.title,
                  href: '/quiz-demo/',
                  description: 'The routing leaf shared with the quiz browser tests.',
                },
              ],
            },
          ],
        },
      ]}
      currentPath="/quiz-demo/"
      rootPath="/quiz-demo/"
      staticContent
      markdown={markdown}
      renderContent={<p className="leading-7">{markdown.split('\n\n', 1)[0] ?? markdown}</p>}
      quiz={{
        toolbar: true,
        // @terra-test-source docs.site.quiz-demo.generate
        generate: (v) =>
          Promise.resolve({
            title: `${quizDemoResponse.title} · sample`,
            questions: Array.from(
              { length: v.count },
              // @terra-test-source docs.site.quiz-demo.questions
              (_, i) => ({
                ...(quizDemoResponse.questions.find(
                  // @terra-test-source docs.site.quiz-demo.question-type
                  (candidate) => candidate.type === v.types[i % v.types.length],
                ) ?? quizDemoResponse.questions[0]),
              }),
            ),
          }),
      }}
      searchBase="/"
    />
  );
}
