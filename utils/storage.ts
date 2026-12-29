import AsyncStorage from '@react-native-async-storage/async-storage';

export interface PoolSettings {
  poolType: 'vinyl' | 'fiberglass' | 'plaster' | 'gunite';
  volume: number;
  units: 'gallons' | 'liters';
}

export interface TargetValues {
  fc?: number;
  ph?: number;
  ta?: number;
  ch?: number;
  cya?: number;
  salt?: number;
}

export interface LogEntry {
  id: string;
  date: string;
  timestamp: number;
  measurements: {
    fc?: number;
    cc?: number;
    tc?: number;
    ph?: number;
    ta?: number;
    ch?: number;
    cya?: number;
    salt?: number;
    temperature?: number;
  };
  additions: {
    chemical: string;
    amount: number;
    unit: string;
    reason: string;
  }[];
  notes?: string;
}

const LITERS_PER_GALLON = 3.78541;

// Pool volume in US gallons (all calculations use gallons).
export function volumeInGallons(settings: PoolSettings): number {
  return settings.units === 'liters' ? settings.volume / LITERS_PER_GALLON : settings.volume;
}

const isValidNumber = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value);

const POOL_SETTINGS_KEY = 'pool_settings';
const POOL_LOGS_KEY = 'pool_logs';
const TARGET_VALUES_KEY = 'target_values';

// Pool Settings Management
export async function getPoolSettings(): Promise<PoolSettings | null> {
  try {
    const settings = await AsyncStorage.getItem(POOL_SETTINGS_KEY);
    return settings ? JSON.parse(settings) : null;
  } catch (error) {
    console.error('Error loading pool settings:', error);
    return null;
  }
}

export async function savePoolSettings(settings: PoolSettings): Promise<void> {
  try {
    await AsyncStorage.setItem(POOL_SETTINGS_KEY, JSON.stringify(settings));
  } catch (error) {
    console.error('Error saving pool settings:', error);
    throw error;
  }
}

// Pool Logs Management
export async function getPoolLogs(): Promise<LogEntry[]> {
  try {
    const logs = await AsyncStorage.getItem(POOL_LOGS_KEY);
    const parsedLogs = logs ? JSON.parse(logs) : [];
    // Sort by timestamp, most recent first
    return parsedLogs.sort((a: LogEntry, b: LogEntry) => b.timestamp - a.timestamp);
  } catch (error) {
    console.error('Error loading pool logs:', error);
    return [];
  }
}

export async function savePoolLog(logEntry: LogEntry): Promise<void> {
  try {
    const existingLogs = await getPoolLogs();
    const updatedLogs = [logEntry, ...existingLogs];
    await AsyncStorage.setItem(POOL_LOGS_KEY, JSON.stringify(updatedLogs));
  } catch (error) {
    console.error('Error saving pool log:', error);
    throw error;
  }
}

export async function deletePoolLog(logId: string): Promise<void> {
  try {
    const existingLogs = await getPoolLogs();
    const updatedLogs = existingLogs.filter(log => log.id !== logId);
    await AsyncStorage.setItem(POOL_LOGS_KEY, JSON.stringify(updatedLogs));
  } catch (error) {
    console.error('Error deleting pool log:', error);
    throw error;
  }
}

const DAY_MS = 24 * 60 * 60 * 1000;

// Get the most recent value of each measurement, for prefilling. Readings
// older than maxAgeDays are ignored: pool chemistry changes quickly, and a
// stale pH or TA reading would give a wrong dose.
export async function getLatestMeasurements(maxAgeDays: number = 7): Promise<LogEntry['measurements']> {
  try {
    const cutoff = Date.now() - maxAgeDays * DAY_MS;
    const logs = (await getPoolLogs()).filter(log => log.timestamp >= cutoff); // newest first
    const latest: LogEntry['measurements'] = {};
    for (const log of logs) {
      for (const [key, value] of Object.entries(log.measurements ?? {})) {
        const field = key as keyof LogEntry['measurements'];
        if (latest[field] === undefined && isValidNumber(value)) {
          latest[field] = value;
        }
      }
    }
    return latest;
  } catch (error) {
    console.error('Error getting latest measurements:', error);
    return {};
  }
}

// Create a new log entry
export function createLogEntry(
  measurements: LogEntry['measurements'] = {},
  additions: LogEntry['additions'] = [],
  notes?: string
): LogEntry {
  const now = new Date();
  // Drop empty/invalid readings (NaN would be stored as null)
  const validMeasurements = Object.fromEntries(
    Object.entries(measurements).filter(([, value]) => isValidNumber(value))
  ) as LogEntry['measurements'];
  return {
    id: `log_${now.getTime()}_${Math.random().toString(36).slice(2, 11)}`,
    date: now.toLocaleDateString(),
    timestamp: now.getTime(),
    measurements: validMeasurements,
    additions,
    notes,
  };
}

// Target Values Management
export async function getTargetValues(): Promise<TargetValues> {
  try {
    const targets = await AsyncStorage.getItem(TARGET_VALUES_KEY);
    return targets ? JSON.parse(targets) : {};
  } catch (error) {
    console.error('Error loading target values:', error);
    return {};
  }
}

export async function saveTargetValue(key: keyof TargetValues, value: number): Promise<void> {
  try {
    const existingTargets = await getTargetValues();
    const updatedTargets = { ...existingTargets, [key]: value };
    await AsyncStorage.setItem(TARGET_VALUES_KEY, JSON.stringify(updatedTargets));
  } catch (error) {
    console.error('Error saving target value:', error);
    throw error;
  }
}

export async function saveTargetValues(targets: TargetValues): Promise<void> {
  try {
    const existingTargets = await getTargetValues();
    const updatedTargets = { ...existingTargets, ...targets };
    await AsyncStorage.setItem(TARGET_VALUES_KEY, JSON.stringify(updatedTargets));
  } catch (error) {
    console.error('Error saving target values:', error);
    throw error;
  }
} 