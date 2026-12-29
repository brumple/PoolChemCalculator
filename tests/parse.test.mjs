import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseNumber, parseOptional, rangeError, firstRangeError } from '../utils/parse.ts';

test('plain numbers, including 0', () => {
  assert.equal(parseNumber('0'), 0);
  assert.equal(parseNumber('7.5'), 7.5);
  assert.equal(parseNumber(' 80 '), 80);
  assert.equal(parseNumber('.5'), 0.5);
  assert.equal(parseNumber('7.'), 7);
});

test('thousands separators are not read as decimals', () => {
  assert.equal(parseNumber('3,400'), 3400);
  assert.equal(parseNumber('10,000'), 10000);
  assert.equal(parseNumber('1,234,567'), 1234567);
  assert.equal(parseNumber('1,234.5'), 1234.5);
});

test('comma decimals', () => {
  assert.equal(parseNumber('7,5'), 7.5);
  assert.equal(parseNumber('31,45'), 31.45);
  assert.equal(parseNumber('0,5'), 0.5);
});

test('blank and invalid input give null', () => {
  assert.equal(parseNumber(''), null);
  assert.equal(parseNumber('   '), null);
  assert.equal(parseNumber('40ppm'), null);
  assert.equal(parseNumber('abc'), null);
  assert.equal(parseNumber('7.5.1'), null);
  assert.equal(parseNumber('1,2,3'), null);
  assert.equal(parseNumber('3,40'), 3.4); // not a thousands group: decimal comma
});

test('optional inputs: blank uses fallback, invalid is an error', () => {
  assert.equal(parseOptional('', 0), 0);
  assert.equal(parseOptional('40', 0), 40);
  assert.equal(parseOptional('40ppm', 0), null);
});

test('range checks', () => {
  assert.equal(rangeError('ta', 100), null);
  assert.equal(rangeError('fc', 0), null);
  assert.match(rangeError('ta', 10040), /Total alkalinity must be between/);
  assert.match(rangeError('ph', 75), /pH must be between 6–9/);
  assert.match(rangeError('cya', null), /CYA: enter a number/);
  assert.match(rangeError('volume', 10), /Pool volume must be between 50–2,000,000 gallons/);
  assert.equal(firstRangeError([['ph', 7.5], ['ta', 80]]), null);
  assert.match(firstRangeError([['ph', 7.5], ['salt', -1]]), /Salt/);
});
