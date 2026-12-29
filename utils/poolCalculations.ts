export interface PoolData {
  volume: number; // gallons
  currentFC: number; // Free Chlorine ppm
  targetFC: number; // Target Free Chlorine ppm
  currentPH: number; // pH level
  targetPH: number; // Target pH level
  currentTA: number; // Total Alkalinity ppm
  targetTA: number; // Target Total Alkalinity ppm
  currentCH: number; // Calcium Hardness ppm
  targetCH: number; // Target Calcium Hardness ppm
  currentCYA: number; // Cyanuric Acid ppm
  targetCYA: number; // Target Cyanuric Acid ppm
  currentSalt: number; // Salt ppm
  targetSalt: number; // Target Salt ppm
  temperature: number; // Water temperature in F
}

export interface ChemicalAddition {
  chemical: string;
  amount: number;
  unit: string;
  instructions: string;
  error?: string; // set when the inputs are inconsistent; amount is then meaningless
}

// Helper function to format dry chemical amounts in both oz and lbs
function formatDryChemicalAmount(amount: number, unit: string): string {
  if (unit === 'lbs') {
    const ounces = amount * 16;
    if (amount >= 1) {
      return `${Math.round(ounces * 10) / 10} oz (${Math.round(amount * 10) / 10} lbs)`;
    } else {
      return `${Math.round(ounces * 10) / 10} oz`;
    }
  } else if (unit === 'oz') {
    const pounds = amount / 16;
    if (amount >= 16) {
      return `${Math.round(amount * 10) / 10} oz (${Math.round(pounds * 10) / 10} lbs)`;
    } else {
      return `${Math.round(amount * 10) / 10} oz`;
    }
  }
  return `${Math.round(amount * 10) / 10} ${unit}`;
}

// Helper function to format liquid chemical amounts with gallon conversion for large amounts
function formatLiquidChemicalAmount(amount: number, unit: string): string {
  if (unit === 'fl oz' && amount >= 128) {
    const gallons = amount / 128;
    return `${Math.round(amount * 10) / 10} fl oz (${Math.round(gallons * 10) / 10} gallons)`;
  }
  return `${Math.round(amount * 10) / 10} ${unit}`;
}

// Calculate liquid chlorine (bleach) needed to raise FC
export function calculateChlorineAddition(
  currentFC: number,
  targetFC: number,
  volume: number,
  bleachStrength: number = 6 // 6% sodium hypochlorite
): ChemicalAddition {
  const fcIncrease = targetFC - currentFC;
  if (fcIncrease <= 0) {
    return {
      chemical: 'Liquid Chlorine',
      amount: 0,
      unit: 'fl oz',
      instructions: 'No chlorine addition needed. Current FC is at or above target.'
    };
  }

  // Formula: oz = (FC increase × volume in gallons) ÷ (bleach strength × 80)
  const amount = (fcIncrease * volume) / (bleachStrength * 80);
  
  const roundedAmount = Math.round(amount * 10) / 10;
  const formattedAmount = formatLiquidChemicalAmount(roundedAmount, 'fl oz');
  
  return {
    chemical: 'Liquid Chlorine',
    amount: roundedAmount,
    unit: 'fl oz',
    instructions: `Add ${formattedAmount} of ${bleachStrength}% liquid chlorine. Add in evening for best results.`
  };
}

// ---------------------------------------------------------------------------
// Carbonate chemistry model used for pH adjustments.
//
// Adding a strong acid or a base changes total alkalinity while the total
// dissolved inorganic carbon stays (short-term) constant. We model the
// carbonate, cyanurate and borate buffers, compute the alkalinity the water
// would have at the target pH, and the difference is the dose. CO2 outgassing
// after the addition is ignored, so this is the amount needed right now.
// Constants are conditional values for typical pool ionic strength at ~25°C.
// ---------------------------------------------------------------------------
const PK1_CARBONATE = 6.3;
const PK2_CARBONATE = 10.3;
const PK_CYANURATE = 6.83;
const PK_BORATE = 9.11;
const MG_PER_MEQ_CACO3 = 50.04; // ppm "as CaCO3" per meq/L
const CYA_MOLAR_MASS = 129.07; // g/mol
const BORON_MOLAR_MASS = 10.81; // g/mol (borate measured as ppm boron)
const SODA_ASH_MOLAR_MASS = 105.99; // g/mol Na2CO3
const HCL_MOLAR_MASS = 36.46; // g/mol
export const LITERS_PER_GALLON = 3.78541;
const FL_OZ_PER_LITER = 33.814;
const GRAMS_PER_OZ = 28.3495;

// Equivalents of carbonate alkalinity per mole of dissolved inorganic carbon.
function carbonateAlkalinityFactor(pH: number): number {
  const a = Math.pow(10, pH - PK1_CARBONATE);
  const b = Math.pow(10, 2 * pH - PK1_CARBONATE - PK2_CARBONATE);
  return (a + 2 * b) / (1 + a + b);
}

// Alkalinity (meq/L) contributed by cyanurate and borate at a given pH.
function nonCarbonateAlkalinity(pH: number, cya: number, borate: number): number {
  const cyanurate = (cya / CYA_MOLAR_MASS) / (1 + Math.pow(10, PK_CYANURATE - pH));
  const borateAlk = (borate / BORON_MOLAR_MASS) / (1 + Math.pow(10, PK_BORATE - pH));
  return cyanurate + borateAlk;
}

interface BufferState {
  totalAlkalinity: number; // meq/L
  totalCarbonate: number; // mmol/L
}

function bufferState(pH: number, ta: number, cya: number, borate: number): BufferState | null {
  const totalAlkalinity = ta / MG_PER_MEQ_CACO3;
  const carbonateAlk = totalAlkalinity - nonCarbonateAlkalinity(pH, cya, borate);
  if (carbonateAlk <= 0) return null; // TA reading inconsistent with CYA/borate
  return { totalAlkalinity, totalCarbonate: carbonateAlk / carbonateAlkalinityFactor(pH) };
}

// Alkalinity (meq/L) the water would have at targetPH with the same total carbonate.
function alkalinityAt(pH: number, state: BufferState, cya: number, borate: number): number {
  return state.totalCarbonate * carbonateAlkalinityFactor(pH) + nonCarbonateAlkalinity(pH, cya, borate);
}

// Muriatic acid molarity from its strength (% HCl by weight).
// Density approximation: 31.45% ≈ 1.16 g/mL, 14.5% ≈ 1.07 g/mL.
function muriaticAcidMolarity(strengthPercent: number): number {
  const density = 1 + 0.005 * strengthPercent; // g/mL
  return (strengthPercent / 100) * density * 1000 / HCL_MOLAR_MASS; // mol/L
}

// Calculate muriatic acid needed to lower pH
export function calculateAcidForPH(
  currentPH: number,
  targetPH: number,
  volume: number,
  currentTA: number,
  cya: number = 0,
  acidStrength: number = 31.45, // % HCl (20° Baumé)
  borate: number = 0
): ChemicalAddition {
  const phDecrease = currentPH - targetPH;
  if (phDecrease <= 0) {
    return {
      chemical: 'Muriatic Acid',
      amount: 0,
      unit: 'fl oz',
      instructions: 'No acid needed. Current pH is at or below target.'
    };
  }

  const state = bufferState(currentPH, currentTA, cya, borate);
  if (!state) {
    return {
      chemical: 'Muriatic Acid',
      amount: 0,
      unit: 'fl oz',
      instructions: '',
      error: 'TA is too low for the entered CYA/borate level. Re-test TA and CYA before adding acid.'
    };
  }

  const acidMeqPerLiter = state.totalAlkalinity - alkalinityAt(targetPH, state, cya, borate);
  const liters = volume * LITERS_PER_GALLON;
  const acidLiters = (acidMeqPerLiter / 1000) * liters / muriaticAcidMolarity(acidStrength);
  const amount = acidLiters * FL_OZ_PER_LITER;
  const taDrop = acidMeqPerLiter * MG_PER_MEQ_CACO3;

  const roundedAmount = Math.round(amount * 10) / 10;
  const formattedAmount = formatLiquidChemicalAmount(roundedAmount, 'fl oz');

  return {
    chemical: 'Muriatic Acid',
    amount: roundedAmount,
    unit: 'fl oz',
    instructions: `Add ${formattedAmount} of ${acidStrength}% muriatic acid slowly to deep end with pump running. This will also lower TA by about ${Math.round(taDrop)} ppm. Retest pH after 30 minutes of circulation.`
  };
}

// Calculate soda ash needed to raise pH
export function calculateSodaAshForPH(
  currentPH: number,
  targetPH: number,
  volume: number,
  currentTA: number,
  cya: number = 0,
  borate: number = 0
): ChemicalAddition {
  const phIncrease = targetPH - currentPH;
  if (phIncrease <= 0) {
    return {
      chemical: 'Soda Ash',
      amount: 0,
      unit: 'oz',
      instructions: 'No soda ash needed. Current pH is at or above target.'
    };
  }

  const state = bufferState(currentPH, currentTA, cya, borate);
  if (!state) {
    return {
      chemical: 'Soda Ash',
      amount: 0,
      unit: 'oz',
      instructions: '',
      error: 'TA is too low for the entered CYA/borate level. Raise TA with baking soda first, then retest pH.'
    };
  }

  // Each mmol of Na2CO3 adds 1 mmol carbonate and 2 meq alkalinity:
  // (C + n)·f(target) + nonCarb(target) = TA + 2n
  const f = carbonateAlkalinityFactor(targetPH);
  const sodaAshMmolPerLiter =
    (state.totalCarbonate * f + nonCarbonateAlkalinity(targetPH, cya, borate) - state.totalAlkalinity) / (2 - f);
  const liters = volume * LITERS_PER_GALLON;
  const grams = (sodaAshMmolPerLiter / 1000) * liters * SODA_ASH_MOLAR_MASS;
  const amount = grams / GRAMS_PER_OZ;
  const taRise = 2 * sodaAshMmolPerLiter * MG_PER_MEQ_CACO3;

  const roundedAmount = Math.round(amount * 10) / 10;
  const formattedAmount = formatDryChemicalAmount(roundedAmount, 'oz');

  return {
    chemical: 'Soda Ash',
    amount: roundedAmount,
    unit: 'oz',
    instructions: `Add ${formattedAmount} of soda ash. Dissolve in bucket of water first, then add to pool. This will also raise TA by about ${Math.round(taRise)} ppm.`
  };
}

// Calculate baking soda needed to raise Total Alkalinity
export function calculateBakingSodaForTA(
  currentTA: number,
  targetTA: number,
  volume: number
): ChemicalAddition {
  const taIncrease = targetTA - currentTA;
  if (taIncrease <= 0) {
    return {
      chemical: 'Baking Soda',
      amount: 0,
      unit: 'lbs',
      instructions: 'No baking soda needed. Current TA is at or above target.'
    };
  }

  // Formula: 1.4 lbs per 10,000 gallons raises TA by 10 ppm
  const amount = (taIncrease * volume) / (10 * 10000) * 1.4;
  
  const roundedAmount = Math.round(amount * 10) / 10;
  const formattedAmount = formatDryChemicalAmount(roundedAmount, 'lbs');
  
  return {
    chemical: 'Baking Soda',
    amount: roundedAmount,
    unit: 'lbs',
    instructions: `Add ${formattedAmount} of baking soda. Add gradually over several hours with pump running.`
  };
}

// Calculate calcium chloride needed to raise CH
export function calculateCalciumChloride(
  currentCH: number,
  targetCH: number,
  volume: number
): ChemicalAddition {
  const chIncrease = targetCH - currentCH;
  if (chIncrease <= 0) {
    return {
      chemical: 'Calcium Chloride',
      amount: 0,
      unit: 'lbs',
      instructions: 'No calcium chloride needed. Current CH is at or above target.'
    };
  }

  // Formula: 1.2 lbs per 10,000 gallons raises CH by 10 ppm
  const amount = (chIncrease * volume) / (10 * 10000) * 1.2;
  
  const roundedAmount = Math.round(amount * 10) / 10;
  const formattedAmount = formatDryChemicalAmount(roundedAmount, 'lbs');
  
  return {
    chemical: 'Calcium Chloride',
    amount: roundedAmount,
    unit: 'lbs',
    instructions: `Add ${formattedAmount} of calcium chloride. Dissolve in bucket first, then add to pool.`
  };
}

// Calculate stabilizer needed to raise CYA
export function calculateStabilizer(
  currentCYA: number,
  targetCYA: number,
  volume: number
): ChemicalAddition {
  const cyaIncrease = targetCYA - currentCYA;
  if (cyaIncrease <= 0) {
    return {
      chemical: 'Stabilizer',
      amount: 0,
      unit: 'lbs',
      instructions: 'No stabilizer needed. Current CYA is at or above target.'
    };
  }

  // Formula: 13.35 oz (0.834 lbs) per 10,000 gallons raises CYA by 10 ppm
  const amount = (cyaIncrease * volume) / (10 * 10000) * 0.8345;
  
  const roundedAmount = Math.round(amount * 10) / 10;
  const formattedAmount = formatDryChemicalAmount(roundedAmount, 'lbs');
  
  return {
    chemical: 'Stabilizer (Cyanuric Acid)',
    amount: roundedAmount,
    unit: 'lbs',
    instructions: `Add ${formattedAmount} of stabilizer. Add to skimmer or dissolve in sock near return. Takes 1 week to fully dissolve.`
  };
}

// Calculate salt needed for SWG
export function calculateSalt(
  currentSalt: number,
  targetSalt: number,
  volume: number
): ChemicalAddition {
  const saltIncrease = targetSalt - currentSalt;
  if (saltIncrease <= 0) {
    return {
      chemical: 'Salt',
      amount: 0,
      unit: 'lbs',
      instructions: 'No salt needed. Current salt level is at or above target.'
    };
  }

  // Formula: 8.5 lbs per 1000 gallons raises salt by 1000 ppm
  const amount = (saltIncrease * volume) / 1000 * 8.5 / 1000;
  
  const roundedAmount = Math.round(amount);
  const formattedAmount = formatDryChemicalAmount(roundedAmount, 'lbs');
  
  return {
    chemical: 'Pool Salt',
    amount: roundedAmount,
    unit: 'lbs',
    instructions: `Add ${formattedAmount} of pool salt. Use 99.4% pure solar salt. Add gradually with pump running.`
  };
}

const roundToHalf = (value: number) => Math.round(value * 2) / 2;

// Recommended FC levels based on CYA (TroubleFreePool FC/CYA relationship):
// minimum ≈ 7.5% of CYA, target ≈ 11.5% of CYA.
export function getRecommendedFC(cya: number): { min: number; target: number } {
  return {
    min: Math.max(1, roundToHalf(cya * 0.075)),
    target: Math.max(2, roundToHalf(cya * 0.115)),
  };
}

// Shock (SLAM) level based on CYA: ≈ 40% of CYA, at least 10 ppm.
export function getShockLevel(cya: number): number {
  return Math.max(10, roundToHalf(cya * 0.4));
}

// Calculate pool volume for rectangular pool
export function calculateRectangularVolume(
  length: number,
  width: number,
  avgDepth: number
): number {
  return length * width * avgDepth * 7.5; // 7.5 gallons per cubic foot
}

// Calculate pool volume for round pool
export function calculateRoundVolume(
  diameter: number,
  avgDepth: number
): number {
  const radius = diameter / 2;
  return Math.PI * radius * radius * avgDepth * 7.5;
}

// Calculate pool volume for oval pool
export function calculateOvalVolume(
  length: number,
  width: number,
  avgDepth: number
): number {
  return length * width * avgDepth * 5.9; // Oval factor
}

// Calculate CSI (Calcite Saturation Index), using the formula from
// TroubleFreePool / PoolMath. Temperature in °F, salt in ppm NaCl,
// borate in ppm boron. CH, TA in ppm as CaCO3.
export function calculateCSI(
  pH: number,
  ta: number,
  ch: number,
  cya: number,
  temperature: number,
  salt: number = 0,
  borate: number = 0
): number {
  if (ch <= 0) return NaN;

  // Carbonate alkalinity: remove cyanurate and borate contributions from TA
  const carbAlk =
    ta -
    0.38772 * cya / (1 + Math.pow(10, PK_CYANURATE - pH)) -
    4.63 * borate / (1 + Math.pow(10, PK_BORATE - pH));
  if (carbAlk <= 0) return NaN;

  // Ionic strength. A salt reading includes chloride from calcium chloride.
  const extraNaCl = Math.max(0, salt - 1.1678 * ch);
  const ionicStrength = (1.5 * ch + ta) / 50045 + extraNaCl / 58440;
  const sqrtI = Math.sqrt(ionicStrength);

  const tempKelvin = (temperature - 32) * 5 / 9 + 273.15;

  const csi =
    pH -
    6.9395 +
    Math.log10(ch) +
    Math.log10(carbAlk) -
    2.56 * sqrtI / (1 + 1.65 * sqrtI) -
    1412.5 / tempKelvin;

  return Math.round(csi * 100) / 100;
}

// Get CSI interpretation
export function interpretCSI(csi: number): string {
  if (csi < -0.3) return 'Corrosive - water may damage plaster/equipment';
  if (csi < 0) return 'Slightly corrosive - acceptable range';
  if (csi < 0.3) return 'Balanced - ideal range';
  if (csi < 0.5) return 'Slightly scaling - monitor closely';
  return 'Scaling - calcium deposits likely';
} 