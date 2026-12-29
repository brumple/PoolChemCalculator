// Run with: npm test (Node 22.18+ runs the .ts sources directly)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateChlorineAddition,
  calculateAcidForPH,
  calculateSodaAshForPH,
  calculateBakingSodaForTA,
  calculateCalciumChloride,
  calculateStabilizer,
  calculateSalt,
  getRecommendedFC,
  getShockLevel,
  calculateRectangularVolume,
  calculateRoundVolume,
  calculateCSI,
} from '../utils/poolCalculations.ts';

const near = (actual, expected, tolerance, msg) =>
  assert.ok(Math.abs(actual - expected) <= tolerance, `${msg}: expected ${expected} ±${tolerance}, got ${actual}`);

test('chlorine: ~20.8 fl oz of 6% bleach raises 10k gal by 1 ppm', () => {
  near(calculateChlorineAddition(2, 3, 10000, 6).amount, 20.8, 0.5, 'bleach');
  assert.equal(calculateChlorineAddition(5, 3, 10000).amount, 0);
});

test('acid: 10k gal, pH 7.8 -> 7.5, TA 100 needs ~8-12 fl oz of 31.45%', () => {
  near(calculateAcidForPH(7.8, 7.5, 10000, 100, 0).amount, 8.2, 1, 'no CYA');
  near(calculateAcidForPH(7.8, 7.5, 10000, 100, 40).amount, 10.5, 1.5, 'CYA 40');
  // Low-fume acid needs roughly twice the volume
  const strong = calculateAcidForPH(7.8, 7.5, 10000, 100, 40, 31.45).amount;
  const weak = calculateAcidForPH(7.8, 7.5, 10000, 100, 40, 14.5).amount;
  near(weak / strong, 2.3, 0.3, 'strength ratio');
  assert.equal(calculateAcidForPH(7.4, 7.5, 10000, 100).amount, 0);
});

test('acid dose scales with volume and TA', () => {
  const base = calculateAcidForPH(7.8, 7.5, 10000, 80).amount;
  near(calculateAcidForPH(7.8, 7.5, 20000, 80).amount, base * 2, 0.2, 'volume');
  assert.ok(calculateAcidForPH(7.8, 7.5, 10000, 120).amount > base, 'higher TA needs more acid');
});

test('soda ash: 10k gal, pH 7.2 -> 7.5, TA 80 needs ~10-15 oz', () => {
  near(calculateSodaAshForPH(7.2, 7.5, 10000, 80).amount, 12.8, 2, 'soda ash');
});

test('TA inconsistent with CYA returns no dose', () => {
  assert.equal(calculateAcidForPH(7.8, 7.5, 10000, 10, 100).amount, 0);
});

test('baking soda, calcium chloride, stabilizer, salt per 10k gal', () => {
  near(calculateBakingSodaForTA(70, 80, 10000).amount, 1.4, 0.05, 'baking soda');
  near(calculateCalciumChloride(200, 210, 10000).amount, 1.2, 0.05, 'calcium chloride');
  near(calculateStabilizer(30, 40, 10000).amount, 0.8, 0.05, 'stabilizer');
  near(calculateSalt(0, 3200, 10000).amount, 272, 5, 'salt');
});

test('FC recommendations follow the FC/CYA relationship', () => {
  assert.deepEqual(getRecommendedFC(40), { min: 3, target: 4.5 });
  assert.deepEqual(getRecommendedFC(80), { min: 6, target: 9 });
  assert.ok(getRecommendedFC(0).min >= 1);
  assert.equal(getShockLevel(30), 12);
  assert.equal(getShockLevel(50), 20);
  assert.equal(getShockLevel(100), 40);
  assert.equal(getShockLevel(0), 10);
});

test('volumes', () => {
  assert.equal(calculateRectangularVolume(32, 16, 5), 19200);
  near(calculateRoundVolume(24, 4), 13572, 50, 'round');
});

test('CSI: typical balanced water is near 0', () => {
  near(calculateCSI(7.5, 80, 300, 50, 85), -0.05, 0.1, 'typical');
  assert.ok(calculateCSI(7.8, 120, 500, 30, 90) > 0.3, 'scaling water');
  assert.ok(calculateCSI(7.2, 50, 100, 30, 70) < -0.3, 'corrosive water');
  assert.ok(calculateCSI(7.5, 80, 300, 40, 80, 3500) < calculateCSI(7.5, 80, 300, 40, 80, 0), 'salt lowers CSI');
  assert.ok(Number.isNaN(calculateCSI(7.5, 10, 300, 100, 80)), 'TA below CYA contribution');
});

test('inconsistent TA/CYA returns an explicit error', () => {
  assert.ok(calculateAcidForPH(7.8, 7.5, 10000, 10, 100).error);
  assert.ok(calculateSodaAshForPH(7.2, 7.5, 10000, 10, 100).error);
  assert.equal(calculateAcidForPH(7.8, 7.5, 10000, 100, 40).error, undefined);
});
