import test from 'node:test';
import assert from 'node:assert/strict';
import {STUDY_BOOKS} from '../public/study-books/catalog.mjs';
import {learnerBookIndexes} from '../lib/study-book-indexes.mjs';
import {normalizeBookKey} from '../lib/foundation-practice.mjs';
import {FOUNDATION_KEY} from '../content/foundation-answer-key.mjs';
import level1 from '../content/mindset-1-practice.json' with {type:'json'};
import level2 from '../content/mindset-2-practice.json' with {type:'json'};
import otherBooks from '../content/additional-book-practice.json' with {type:'json'};

const slot = (item, index) => item.slot || `i${index + 1}`;
const page = (book, number) => learnerBookIndexes.get(book).pages.get(Number(number));
const findExercise = (book, number, id) => page(book, number)?.exercises.find(exercise => exercise.id === id);
const normalized = values => values.map(normalizeBookKey);

function assertKeyFitsControl(control, answers, id) {
 assert.ok(control, `${id} is missing the control for a printed key`);
 if (control.check) assert.ok(answers.every(answer => ['0', '1'].includes(answer)), id);
 if (control.options) {
  const choices = normalized(control.optionLabels || control.options);
  assert.ok(normalized(answers).some(answer => choices.includes(answer)), `${id} has no selectable answer that matches its key`);
 }
}

test('all learner books use unique page, exercise and answer identities', () => {
 for (const book of STUDY_BOOKS.filter(book => !book.teacher)) {
  const {pages} = learnerBookIndexes.get(book.book);
  assert.equal(pages.size, book.pageCount, book.book);
  for (const [sourceNumber, entry] of pages) {
   const ids = entry.exercises.map(exercise => exercise.id);
   assert.equal(new Set(ids).size, ids.length, `${book.book}:${sourceNumber}`);
   for (const exercise of entry.exercises) {
    const identity = `${book.book}:${sourceNumber}:${exercise.id}`;
    const slots = exercise.items.map(slot);
    assert.ok(slots.every(id => /^i\d{1,3}$/.test(id)), identity);
    assert.equal(new Set(slots).size, slots.length, identity);
    for (const item of exercise.items) {
     if (item.optionLabels) assert.equal(item.optionLabels.length, item.options.length, identity);
    }
   }
  }
 }
});

test('printed keys and open feedback point to existing, compatible book controls', () => {
 const foundation = 'mindset-foundation';
 for (const [number, records] of Object.entries(FOUNDATION_KEY)) {
  for (const [exercise, entries] of Object.entries(records)) {
   const controls = findExercise(foundation, number, exercise)?.items;
   entries.split('|').forEach((value, index) => {
    if (value) assertKeyFitsControl(controls?.[index], value.split('~'), `${foundation}:${number}:${exercise}:${index + 1}`);
   });
  }
 }
 for (const [book, records] of Object.entries({...otherBooks, 'mindset-1':level1, 'mindset-2':level2})) {
  for (const [key, record] of Object.entries(records.exercises)) {
   const [number, exercise] = key.split(':');
   const controls = findExercise(book, number, exercise)?.items || [];
   for (const [id, answers] of Object.entries(record.keys || {})) {
    assertKeyFitsControl(controls.find((item, index) => slot(item, index) === id), answers, `${book}:${key}:${id}`);
   }
   for (const id of Object.keys(record.open || {})) {
    const control = controls.find((item, index) => slot(item, index) === id);
    assert.ok(control && !control.check && !control.options, `${book}:${key}:${id}`);
   }
  }
 }
});

test('source-matched controls retain numbered order across split and matching activities', () => {
 const labels = (book, number, exercise) => findExercise(book, number, exercise).items.map(item => item.label);
 assert.deepEqual(page('mindset-3', 10).exercises.map(exercise => exercise.id), ['e101', 'e102', 'e103']);
 assert.deepEqual(labels('mindset-1', 100, 'e105'), ['1', '2', '3', '4', '5', '6']);
 assert.deepEqual(labels('mindset-2', 60, 'e1'), ['1 · Positive', '1 · Negative', '1 · Neutral', '2 · Positive', '2 · Negative', '2 · Neutral']);
 assert.deepEqual(labels('collins-listening', 17, 'e2'), ['1', '2', '3', '4', '5']);
 assert.deepEqual(labels('collins-listening', 23, 'e1'), ['1', '2', '3', '4']);
 assert.deepEqual(labels('collins-listening', 23, 'e3'), ['5', '6', '7']);
 assert.equal(findExercise('mindset-foundation', 22, 'e104').items.length, 12);
});
