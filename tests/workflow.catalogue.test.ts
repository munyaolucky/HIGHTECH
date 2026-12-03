import test from 'node:test';
import assert from 'node:assert/strict';
import { BUILT_IN_WORKFLOW_TEMPLATES, BUILT_IN_WORKFLOW_TEMPLATE_COUNT } from '../server/modules/workflows/workflow.catalogue.ts';
import { validateDefinition } from '../server/modules/workflows/workflow.validation.ts';

test('ships 250 distinct institutional workflow templates', () => {
  assert.equal(BUILT_IN_WORKFLOW_TEMPLATE_COUNT, 250);
  assert.equal(new Set(BUILT_IN_WORKFLOW_TEMPLATES.map((item) => item.code)).size, 250);
});

test('all built-in templates pass definition validation', () => {
  for (const template of BUILT_IN_WORKFLOW_TEMPLATES) assert.doesNotThrow(() => validateDefinition(template), template.code);
});
