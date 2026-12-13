import test from 'node:test';
import assert from 'node:assert/strict';
import {freshState} from '../public/core.mjs';
import {signupPanels} from '../public/flow.mjs';
import {welcome} from '../public/entry-ui.mjs';
import {signupStep} from '../public/signup.mjs';

test('entry offers both account actions before requesting any details', () => {
  const page = welcome();
  assert.match(page, /data-screen="login"/);
  assert.match(page, /data-screen="signup"/);
  assert.doesNotMatch(page, /<input|<form/);
});

test('registration keeps all goals unselected and has a view for each applicable step', () => {
  const draft = {profile:{...freshState().profile, service:''}, credentials:{}};
  const goals = signupStep('goal', draft).html;
  assert.equal(goals.match(/name="service"/g).length, 3);
  assert.doesNotMatch(goals, /checked/);
  for (const service of ['language','migration','both']) {
    draft.profile.service = service;
    const steps = signupPanels(draft.profile).map(panel => signupStep(panel, draft).html).join('');
    assert.equal(steps.includes('name="resume"'), service !== 'language');
    assert.equal(steps.includes('name="exam"'), service !== 'migration');
  }
});

test('returning to a registration step escapes draft values and never serializes passwords into HTML', () => {
  const attack = '"><img src=x onerror=alert(1)>';
  const draft = {
    profile:{...freshState().profile, name:attack, cv:attack, research:attack},
    credentials:{username:attack, password:'do-not-serialize'},
    resume:{name:attack},
  };
  for (const step of ['identity','credentials','resume','background']) {
    const {html} = signupStep(step, draft);
    assert.doesNotMatch(html, /<img|do-not-serialize/);
    assert.match(html, /&lt;img/);
  }
});
