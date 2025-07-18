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

// Get latest measurements for prefilling
export async function getLatestMeasurements(): Promise<LogEntry['measurements']> {
  try {
    const logs = await getPoolLogs();
    if (logs.length === 0) return {};
    
    // Get the most recent log with measurements
    const latestLog = logs.find(log => Object.keys(log.measurements).length > 0);
    return latestLog?.measurements || {};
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
  return {
    id: `log_${now.getTime()}_${Math.random().toString(36).substr(2, 9)}`,
    date: now.toLocaleDateString(),
    timestamp: now.getTime(),
    measurements,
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