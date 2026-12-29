import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  Alert,
} from 'react-native';
import {
  calculateAcidForPH,
  calculateSodaAshForPH,
  ChemicalAddition,
} from '../utils/poolCalculations';
import {
  getPoolSettings,
  getLatestMeasurements,
  getTargetValues,
  saveTargetValue,
  savePoolLog,
  createLogEntry,
  volumeInGallons,
  LogEntry,
} from '../utils/storage';
import { parseNumber, parseOptional, firstRangeError } from '../utils/parse';

interface Props {
  onBack: () => void;
}

export default function PHCalculator({ onBack }: Props) {
  const [volume, setVolume] = useState('');
  const [currentPH, setCurrentPH] = useState('');
  const [targetPH, setTargetPH] = useState('');
  const [currentTA, setCurrentTA] = useState('');
  const [cya, setCya] = useState('');
  const [acidStrength, setAcidStrength] = useState('31.45');
  const [result, setResult] = useState<ChemicalAddition | null>(null);
  const [loading, setLoading] = useState(true);

  // Readings prefilled from the log; the notice shows only while a field still holds one
  const [prefill, setPrefill] = useState<LogEntry['measurements']>({});
  const prefilled = (key: keyof LogEntry['measurements'], value: string) =>
    prefill[key] !== undefined && value === String(prefill[key]);

  // Any input change clears the result, so a saved log entry always matches its inputs
  const edit = (setter: (value: string) => void) => (value: string) => {
    setter(value);
    setResult(null);
  };

  useEffect(() => {
    loadInitialData();
  }, []);

  const loadInitialData = async () => {
    try {
      // Load pool settings
      const settings = await getPoolSettings();
      if (settings) {
        setVolume(Math.round(volumeInGallons(settings)).toString());
      }

      // Load latest measurements
      const latestMeasurements = await getLatestMeasurements();
      setPrefill(latestMeasurements);
      if (latestMeasurements.ph !== undefined) {
        setCurrentPH(latestMeasurements.ph.toString());
      }
      if (latestMeasurements.ta !== undefined) {
        setCurrentTA(latestMeasurements.ta.toString());
      }
      if (latestMeasurements.cya !== undefined) {
        setCya(latestMeasurements.cya.toString());
      }

      // Load target values
      const targetValues = await getTargetValues();
      if (targetValues.ph !== undefined) {
        setTargetPH(targetValues.ph.toString());
      } else {
        setTargetPH('7.5'); // Default value
      }
    } catch (error) {
      console.error('Error loading initial data:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleTargetPHChange = async (value: string) => {
    setTargetPH(value);
    
    // Save target value automatically
    setResult(null);
    const numValue = parseNumber(value);
    if (numValue !== null && numValue > 0) {
      try {
        await saveTargetValue('ph', numValue);
      } catch (error) {
        console.error('Error saving target pH:', error);
      }
    }
  };

  const handleCalculate = () => {
    const vol = parseNumber(volume);
    const currentPHNum = parseNumber(currentPH);
    const targetPHNum = parseNumber(targetPH);
    const currentTANum = parseNumber(currentTA);
    const cyaNum = parseOptional(cya, 0);
    const acidStrengthNum = parseNumber(acidStrength);

    if (vol === null) {
      Alert.alert('Pool Volume Needed', 'Set your pool volume in Pool Settings first.');
      return;
    }

    const error = firstRangeError([
      ['volume', vol],
      ['ph', currentPHNum],
      ['ph', targetPHNum],
      ['ta', currentTANum],
      ['cya', cyaNum],
      ['acid', acidStrengthNum],
    ]);
    if (error || currentPHNum === null || targetPHNum === null || currentTANum === null || cyaNum === null || acidStrengthNum === null) {
      Alert.alert('Check Your Inputs', error ?? 'Please fill in all fields.');
      return;
    }

    let calculation: ChemicalAddition;
    
    if (currentPHNum > targetPHNum) {
      // Need to lower pH with acid
      calculation = calculateAcidForPH(currentPHNum, targetPHNum, vol, currentTANum, cyaNum, acidStrengthNum);
    } else {
      // Need to raise pH with soda ash
      calculation = calculateSodaAshForPH(currentPHNum, targetPHNum, vol, currentTANum, cyaNum);
    }

    if (calculation.error) {
      Alert.alert('Check Your Readings', calculation.error);
      setResult(null);
      return;
    }
    setResult(calculation);
  };

  const handleSaveToLog = async () => {
    if (!result) return;

    try {
      const currentPHNum = parseNumber(currentPH) ?? undefined;
      const targetPHNum = parseNumber(targetPH);
      const currentTANum = parseNumber(currentTA) ?? undefined;
      const cyaNum = parseNumber(cya) ?? undefined;

      const logEntry = createLogEntry(
        {
          ph: currentPHNum,
          ta: currentTANum,
          cya: cyaNum,
        },
        result.amount > 0 ? [{
          chemical: result.chemical,
          amount: result.amount,
          unit: result.unit,
          reason: `Adjust pH from ${currentPHNum} to ${targetPHNum}`,
        }] : [],
        `Pool volume: ${volume} gallons, TA: ${currentTANum} ppm`
      );

      await savePoolLog(logEntry);
      Alert.alert(
        'Saved to Log',
        'pH adjustment has been saved to your pool log.',
        [{ text: 'OK' }]
      );
    } catch (error) {
      Alert.alert('Error', 'Failed to save to log. Please try again.');
      console.error('Save to log error:', error);
    }
  };

  const setIdealPH = () => {
    handleTargetPHChange('7.5');
  };

  if (loading) {
    return (
      <View style={[styles.container, { justifyContent: 'center', alignItems: 'center' }]}>
        <Text style={{ fontSize: 18, color: '#666' }}>Loading pool data...</Text>
      </View>
    );
  }

  return (
    <ScrollView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={onBack} style={styles.backButton}>
          <Text style={styles.backText}>← Back</Text>
        </TouchableOpacity>
        <Text style={styles.title}>pH Calculator</Text>
        <Text style={styles.subtitle}>Adjust your pool's pH level</Text>
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Current pH Level</Text>
        
        {prefilled('ph', currentPH) && (
          <View style={styles.prefillNotice}>
            <Text style={styles.prefillText}>
              📊 Current pH auto-filled from your recent log
            </Text>
          </View>
        )}
        
        <View style={styles.inputGroup}>
          <Text style={styles.label}>Current pH</Text>
          <TextInput
            style={styles.input}
            value={currentPH}
            onChangeText={edit(setCurrentPH)}
            keyboardType="numeric"
            placeholder="e.g., 7.8"
          />
        </View>
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Total Alkalinity for pH Calculation</Text>
        
        {prefilled('ta', currentTA) && (
          <View style={styles.prefillNotice}>
            <Text style={styles.prefillText}>
              📊 Current TA auto-filled from your recent log
            </Text>
          </View>
        )}

        <View style={styles.inputGroup}>
          <Text style={styles.label}>Current Total Alkalinity (ppm)</Text>
          <TextInput
            style={styles.input}
            value={currentTA}
            onChangeText={edit(setCurrentTA)}
            keyboardType="numeric"
            placeholder="e.g., 100"
          />
          <Text style={styles.hint}>Higher TA requires more chemicals to adjust pH</Text>
        </View>

        <View style={styles.inputGroup}>
          <Text style={styles.label}>Current CYA (ppm)</Text>
          <TextInput
            style={styles.input}
            value={cya}
            onChangeText={edit(setCya)}
            keyboardType="numeric"
            placeholder="e.g., 40 (leave blank if 0)"
          />
          <Text style={styles.hint}>CYA adds buffering, so more acid is needed</Text>
        </View>

        <View style={styles.inputGroup}>
          <Text style={styles.label}>Muriatic Acid Strength (%)</Text>
          <TextInput
            style={styles.input}
            value={acidStrength}
            onChangeText={edit(setAcidStrength)}
            keyboardType="numeric"
            placeholder="31.45"
          />
          <Text style={styles.hint}>Common strengths: 31.45% (standard), 14.5% (low-fume)</Text>
        </View>
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Target pH Level</Text>

        {!!targetPH && (
          <View style={styles.prefillNotice}>
            <Text style={styles.prefillText}>
              🎯 Target auto-saved and will be remembered
            </Text>
          </View>
        )}

        <View style={styles.inputGroup}>
          <Text style={styles.label}>Target pH</Text>
          <TextInput
            style={styles.input}
            value={targetPH}
            onChangeText={handleTargetPHChange}
            keyboardType="numeric"
            placeholder="7.5"
          />
          <TouchableOpacity style={styles.smallButton} onPress={setIdealPH}>
            <Text style={styles.smallButtonText}>Set to Ideal (7.5)</Text>
          </TouchableOpacity>
          <Text style={styles.hint}>Ideal range: 7.4 - 7.6</Text>
        </View>
      </View>

      <TouchableOpacity style={styles.calculateButton} onPress={handleCalculate}>
        <Text style={styles.calculateButtonText}>Calculate pH Adjustment</Text>
      </TouchableOpacity>

      {!!result && (
        <View style={styles.resultCard}>
          <Text style={styles.resultTitle}>⚖️ {result.chemical}</Text>
          <Text style={styles.resultAmount}>
            {result.amount} {result.unit}
          </Text>
          <Text style={styles.resultInstructions}>{result.instructions}</Text>
          
          {result.amount === 0 && (
            <View style={styles.warningBox}>
              <Text style={styles.warningText}>
                ✅ No pH adjustment needed
              </Text>
            </View>
          )}

          <TouchableOpacity style={styles.saveLogButton} onPress={handleSaveToLog}>
            <Text style={styles.saveLogButtonText}>📋 Save to Pool Log</Text>
          </TouchableOpacity>
        </View>
      )}

      <View style={styles.infoCard}>
        <Text style={styles.infoTitle}>💡 pH Tips</Text>
        <Text style={styles.infoText}>
          • Test pH daily, especially in hot weather{'\n'}
          • Add acid slowly to deep end with pump running{'\n'}
          • Never add water to acid - always acid to water{'\n'}
          • Retest after 30 minutes of circulation before adding more{'\n'}
          • High pH reduces chlorine effectiveness{'\n'}
          • Low pH can damage equipment and irritate skin
        </Text>
      </View>

      <View style={styles.rangeCard}>
        <Text style={styles.rangeTitle}>pH Reference Scale</Text>
        <View style={styles.rangeItem}>
          <Text style={styles.rangeLabel}>6.8 - 7.2</Text>
          <Text style={styles.rangeDesc}>Low - may cause eye irritation</Text>
        </View>
        <View style={styles.rangeItem}>
          <Text style={styles.rangeLabel}>7.2 - 7.6</Text>
          <Text style={styles.rangeDesc}>Good - comfortable swimming</Text>
        </View>
        <View style={styles.rangeItem}>
          <Text style={styles.rangeLabel}>7.4 - 7.6</Text>
          <Text style={styles.rangeDesc}>Ideal - optimal comfort and efficiency</Text>
        </View>
        <View style={styles.rangeItem}>
          <Text style={styles.rangeLabel}>7.6 - 8.0</Text>
          <Text style={styles.rangeDesc}>High - reduced chlorine effectiveness</Text>
        </View>
        <View style={styles.rangeItem}>
          <Text style={styles.rangeLabel}>8.0+</Text>
          <Text style={styles.rangeDesc}>Too high - scaling and cloudy water</Text>
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  header: {
    padding: 20,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
  },
  backButton: {
    marginBottom: 10,
  },
  backText: {
    fontSize: 16,
    color: '#2196F3',
    fontWeight: '600',
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 5,
  },
  subtitle: {
    fontSize: 16,
    color: '#666',
  },
  card: {
    margin: 20,
    marginBottom: 10,
    padding: 20,
    backgroundColor: '#fff',
    borderRadius: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 3.84,
    elevation: 5,
  },
  cardTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 15,
  },
  inputGroup: {
    marginBottom: 15,
  },
  label: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
    marginBottom: 8,
  },
  input: {
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
    backgroundColor: '#fafafa',
  },
  hint: {
    fontSize: 12,
    color: '#666',
    marginTop: 4,
  },
  smallButton: {
    backgroundColor: '#2196F3',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 6,
    marginTop: 8,
    alignSelf: 'flex-start',
  },
  smallButtonText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '600',
  },
  calculateButton: {
    margin: 20,
    backgroundColor: '#2196F3',
    padding: 16,
    borderRadius: 12,
    alignItems: 'center',
  },
  calculateButtonText: {
    color: '#fff',
    fontSize: 18,
    fontWeight: 'bold',
  },
  resultCard: {
    margin: 20,
    padding: 20,
    backgroundColor: '#fff',
    borderRadius: 12,
    borderLeftWidth: 4,
    borderLeftColor: '#2196F3',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 3.84,
    elevation: 5,
  },
  resultTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#2196F3',
    marginBottom: 10,
  },
  resultAmount: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 10,
  },
  resultInstructions: {
    fontSize: 16,
    color: '#555',
    lineHeight: 22,
  },
  warningBox: {
    marginTop: 15,
    padding: 12,
    backgroundColor: '#e8f5e8',
    borderRadius: 8,
  },
  warningText: {
    fontSize: 14,
    color: '#2e7d32',
    fontWeight: '600',
  },
  infoCard: {
    margin: 20,
    padding: 20,
    backgroundColor: '#e3f2fd',
    borderRadius: 12,
    borderLeftWidth: 4,
    borderLeftColor: '#2196F3',
  },
  infoTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#1976D2',
    marginBottom: 10,
  },
  infoText: {
    fontSize: 14,
    color: '#1976D2',
    lineHeight: 20,
  },
  rangeCard: {
    margin: 20,
    padding: 20,
    backgroundColor: '#fff',
    borderRadius: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 3.84,
    elevation: 5,
  },
  rangeTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 15,
  },
  rangeItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 8,
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  rangeLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#2196F3',
  },
  rangeDesc: {
    fontSize: 14,
    color: '#666',
    flex: 1,
    textAlign: 'right',
    marginLeft: 10,
  },
  prefillNotice: {
    backgroundColor: '#e8f5e8',
    padding: 8,
    borderRadius: 6,
    marginBottom: 10,
  },
  prefillText: {
    fontSize: 12,
    color: '#2e7d32',
    fontWeight: '500',
    textAlign: 'center',
  },
  saveLogButton: {
    marginTop: 15,
    backgroundColor: '#009688',
    padding: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
  saveLogButtonText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
}); 