/**
 * tests/workspace/theme.test.mjs
 * Checks generated theme hue scales and neutral palette defaults.
 */

/*//////////////////////////////////////////////////
IMPORTS
//////////////////////////////////////////////////*/

// API
import assert from 'node:assert/strict';
import test from 'node:test';
import { colors, invert } from '@terra-symposium/styling';
import { docsHueStyle } from '../../dist/lib/lib/docs/hue-style.js';

/*//////////////////////////////////////////////////
TESTS
//////////////////////////////////////////////////*/

// @terra-test-id docs.workspace.theme.accent
test('Docs hue theme emits all accent scales and complementary secondary colors', () => {
  const hue = 145;
  const theme = docsHueStyle(hue);
  const [primary] = colors(hue);
  const [secondary] = colors(invert(hue));

  assert.equal(theme['--hue'], String(hue));
  for (let step = 1; step <= 12; step += 1) {
    assert.equal(theme[`--primaryLight${step}`], primary.light[step - 1]);
    assert.equal(theme[`--primaryDark${step}`], primary.dark[step - 1]);
    assert.equal(theme[`--secondaryLight${step}`], secondary.light[step - 1]);
    assert.equal(theme[`--secondaryDark${step}`], secondary.dark[step - 1]);
  }
});

// @terra-test-id docs.workspace.theme.neutral
test('Docs neutral theme uses neutral gray for primary, secondary, and gray scales', () => {
  const theme = docsHueStyle(null);
  const [gray] = colors(null);

  assert.equal(theme['--hue'], '0');
  for (let step = 1; step <= 12; step += 1) {
    assert.equal(theme[`--primaryLight${step}`], gray.light[step - 1]);
    assert.equal(theme[`--primaryDark${step}`], gray.dark[step - 1]);
    assert.equal(theme[`--secondaryLight${step}`], gray.light[step - 1]);
    assert.equal(theme[`--secondaryDark${step}`], gray.dark[step - 1]);
    assert.equal(theme[`--grayLight${step}`], gray.light[step - 1]);
    assert.equal(theme[`--grayDark${step}`], gray.dark[step - 1]);
  }
});
