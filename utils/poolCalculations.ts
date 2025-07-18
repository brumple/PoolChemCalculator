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

// Calculate muriatic acid needed to lower pH
export function calculateAcidForPH(
  currentPH: number,
  targetPH: number,
  volume: number,
  currentTA: number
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

  // Simplified formula: oz = (pH decrease × volume × TA factor)
  // Higher TA requires more acid
  const taFactor = Math.max(0.5, currentTA / 150);
  const amount = phDecrease * volume * taFactor * 0.13;
  
  const roundedAmount = Math.round(amount * 10) / 10;
  const formattedAmount = formatLiquidChemicalAmount(roundedAmount, 'fl oz');
  
  return {
    chemical: 'Muriatic Acid',
    amount: roundedAmount,
    unit: 'fl oz',
    instructions: `Add ${formattedAmount} of muriatic acid slowly to deep end with pump running. Test pH in 4 hours.`
  };
}

// Calculate soda ash needed to raise pH
export function calculateSodaAshForPH(
  currentPH: number,
  targetPH: number,
  volume: number,
  currentTA: number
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

  // Formula: 8 oz per 10,000 gallons raises pH by 0.2
  // Adjust for TA: higher TA requires more soda ash
  const baseDose = (phIncrease / 0.2) * (volume / 10000) * 8;
  const taAdjustment = currentTA < 80 ? 1.0 : (currentTA < 120 ? 1.2 : 1.4);
  const amount = baseDose * taAdjustment;
  
  const roundedAmount = Math.round(amount * 10) / 10;
  const formattedAmount = formatDryChemicalAmount(roundedAmount, 'oz');
  
  return {
    chemical: 'Soda Ash',
    amount: roundedAmount,
    unit: 'oz',
    instructions: `Add ${formattedAmount} of soda ash. Dissolve in bucket of water first, then add to pool.`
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

  // Formula: 1.5 lbs per 10,000 gallons raises TA by 10 ppm
  const amount = (taIncrease * volume) / (10 * 10000) * 1.5;
  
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

  // Formula: 1 lb per 10,000 gallons raises CYA by 10 ppm
  const amount = (cyaIncrease * volume) / (10 * 10000);
  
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

// Get recommended FC level based on CYA
export function getRecommendedFC(cya: number): { min: number; max: number } {
  if (cya <= 30) return { min: 2, max: 4 };
  if (cya <= 50) return { min: 4, max: 6 };
  if (cya <= 70) return { min: 6, max: 8 };
  if (cya <= 80) return { min: 7, max: 9 };
  return { min: 8, max: 10 }; // Very high CYA
}

// Calculate shock level based on CYA
export function getShockLevel(cya: number): number {
  // Shock level is typically 2-3x the minimum FC level
  const recommended = getRecommendedFC(cya);
  return recommended.min * 2.5;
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

// Calculate CSI (Calcite Saturation Index)
export function calculateCSI(
  pH: number,
  ta: number,
  ch: number,
  cya: number,
  temperature: number,
  salt: number = 0,
  borate: number = 0
): number {
  // Simplified CSI calculation
  const tempFactor = (temperature - 32) / 18 + 32; // Convert F to scaling factor
  const adjustedTA = ta - (cya * 0.5); // Adjust TA for CYA
  
  const csi = pH + 
    Math.log10(adjustedTA) + 
    Math.log10(ch) - 
    Math.log10(tempFactor) - 
    12.1;
  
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