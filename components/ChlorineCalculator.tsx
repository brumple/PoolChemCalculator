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
  calculateChlorineAddition,
  getRecommendedFC,
  getShockLevel,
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
import { parseNumber, firstRangeError } from '../utils/parse';

interface Props {
  onBack: () => void;
}

export default function ChlorineCalculator({ onBack }: Props) {
  const [volume, setVolume] = useState('');
  const [currentFC, setCurrentFC] = useState('');
  const [targetFC, setTargetFC] = useState('');
  const [cya, setCya] = useState('');
  const [bleachStrength, setBleachStrength] = useState('6');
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
      if (latestMeasurements.fc !== undefined) {
        setCurrentFC(latestMeasurements.fc.toString());
      }
      if (latestMeasurements.cya !== undefined) {
        setCya(latestMeasurements.cya.toString());
      }

      // Load target values
      const targetValues = await getTargetValues();
      if (targetValues.fc !== undefined) {
        setTargetFC(targetValues.fc.toString());
      }
    } catch (error) {
      console.error('Error loading initial data:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleTargetFCChange = async (value: string) => {
    setTargetFC(value);
    
    // Save target value automatically
    setResult(null);
    const numValue = parseNumber(value);
    if (numValue !== null && numValue > 0) {
      try {
        await saveTargetValue('fc', numValue);
      } catch (error) {
        console.error('Error saving target FC:', error);
      }
    }
  };

  const handleCalculate = () => {
    const vol = parseNumber(volume);
    const currentFCNum = parseNumber(currentFC);
    const targetFCNum = parseNumber(targetFC);
    const bleachStrengthNum = parseNumber(bleachStrength);

    if (vol === null) {
      Alert.alert('Pool Volume Needed', 'Set your pool volume in Pool Settings first.');
      return;
    }

    const error = firstRangeError([
      ['volume', vol],
      ['fc', currentFCNum],
      ['fc', targetFCNum],
      ['bleach', bleachStrengthNum],
    ]);
    if (error || currentFCNum === null || targetFCNum === null || bleachStrengthNum === null) {
      Alert.alert('Check Your Inputs', error ?? 'Please fill in all fields.');
      return;
    }

    const calculation = calculateChlorineAddition(
      currentFCNum,
      targetFCNum,
      vol,
      bleachStrengthNum
    );
    setResult(calculation);
  };

  const handleSaveToLog = async () => {
    if (!result) return;

    try {
      const currentFCNum = parseNumber(currentFC) ?? undefined;
      const targetFCNum = parseNumber(targetFC);
      const cyaNum = parseNumber(cya) ?? undefined;

      const logEntry = createLogEntry(
        {
          fc: currentFCNum,
          cya: cyaNum,
        },
        result.amount > 0 ? [{
          chemical: result.chemical,
          amount: result.amount,
          unit: result.unit,
          reason: `Raise FC from ${currentFCNum} to ${targetFCNum} ppm`,
        }] : [],
        `Pool volume: ${volume} gallons, Bleach strength: ${bleachStrength}%`
      );

      await savePoolLog(logEntry);
      Alert.alert(
        'Saved to Log',
        'Chemical addition has been saved to your pool log.',
        [{ text: 'OK' }]
      );
    } catch (error) {
      Alert.alert('Error', 'Failed to save to log. Please try again.');
      console.error('Save to log error:', error);
    }
  };

  const getCyaInput = (): number | null => {
    const cyaNum = parseNumber(cya);
    const error = firstRangeError([['cya', cyaNum]]);
    if (error || cyaNum === null) {
      Alert.alert('Check Your Inputs', error ?? 'Please enter a CYA level.');
      return null;
    }
    return cyaNum;
  };

  const handleGetRecommendedFC = () => {
    const cyaNum = getCyaInput();
    if (cyaNum === null) return;

    const recommended = getRecommendedFC(cyaNum);
    handleTargetFCChange(recommended.target.toString());
    Alert.alert(
      'Recommended FC',
      `For CYA ${cyaNum} ppm:\nMinimum: ${recommended.min} ppm\nTarget: ${recommended.target} ppm\nShock: ${getShockLevel(cyaNum)} ppm\n\nSetting target FC to ${recommended.target} ppm.`
    );
  };

  const handleGetShockLevel = () => {
    const cyaNum = getCyaInput();
    if (cyaNum === null) return;

    const shock = getShockLevel(cyaNum);
    handleTargetFCChange(shock.toString());
    Alert.alert(
      'Shock Level',
      `For CYA ${cyaNum} ppm:\nShock level: ${shock} ppm\n\nHold FC at this level until the overnight CC test is 0.5 ppm or less and the water is clear.`
    );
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
        <Text style={styles.title}>Chlorine Calculator</Text>
        <Text style={styles.subtitle}>Calculate liquid chlorine additions</Text>
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>CYA Level for FC Recommendations</Text>
        
        {prefilled('cya', cya) && (
          <View style={styles.prefillNotice}>
            <Text style={styles.prefillText}>
              📊 CYA auto-filled from your recent log
            </Text>
          </View>
        )}
        
        <View style={styles.inputGroup}>
          <Text style={styles.label}>Current CYA Level (ppm)</Text>
          <TextInput
            style={styles.input}
            value={cya}
            onChangeText={edit(setCya)}
            keyboardType="numeric"
            placeholder="e.g., 50"
          />
          <View style={styles.buttonRow}>
            <TouchableOpacity style={styles.smallButton} onPress={handleGetRecommendedFC}>
              <Text style={styles.smallButtonText}>Get Recommended FC</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.smallButton} onPress={handleGetShockLevel}>
              <Text style={styles.smallButtonText}>Get Shock Level</Text>
            </TouchableOpacity>
          </View>
          <Text style={styles.hint}>CYA determines ideal FC range. Higher CYA = higher FC needed.</Text>
        </View>
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Chlorine Levels</Text>
        
        {prefilled('fc', currentFC) && (
          <View style={styles.prefillNotice}>
            <Text style={styles.prefillText}>
              📊 Values auto-filled from your recent log
            </Text>
          </View>
        )}
        
        <View style={styles.inputGroup}>
          <Text style={styles.label}>Current FC (ppm)</Text>
          <TextInput
            style={styles.input}
            value={currentFC}
            onChangeText={edit(setCurrentFC)}
            keyboardType="numeric"
            placeholder="e.g., 2.0"
          />
        </View>

        {!!targetFC && (
          <View style={styles.prefillNotice}>
            <Text style={styles.prefillText}>
              🎯 Target auto-saved and will be remembered
            </Text>
          </View>
        )}

        <View style={styles.inputGroup}>
          <Text style={styles.label}>Target FC (ppm)</Text>
          <TextInput
            style={styles.input}
            value={targetFC}
            onChangeText={handleTargetFCChange}
            keyboardType="numeric"
            placeholder="e.g., 5.0"
          />
        </View>

        <View style={styles.inputGroup}>
          <Text style={styles.label}>Bleach Strength (%)</Text>
          <TextInput
            style={styles.input}
            value={bleachStrength}
            onChangeText={edit(setBleachStrength)}
            keyboardType="numeric"
            placeholder="6"
          />
          <Text style={styles.hint}>Common strengths: 6%, 8.25%, 10%, 12.5%</Text>
        </View>
      </View>

      <TouchableOpacity style={styles.calculateButton} onPress={handleCalculate}>
        <Text style={styles.calculateButtonText}>Calculate Chlorine Addition</Text>
      </TouchableOpacity>

      {!!result && (
        <View style={styles.resultCard}>
          <Text style={styles.resultTitle}>💧 {result.chemical}</Text>
          <Text style={styles.resultAmount}>
            {result.amount} {result.unit}
          </Text>
          <Text style={styles.resultInstructions}>{result.instructions}</Text>
          
          {result.amount === 0 && (
            <View style={styles.warningBox}>
              <Text style={styles.warningText}>
                ✅ No chlorine addition needed
              </Text>
            </View>
          )}

          <TouchableOpacity style={styles.saveLogButton} onPress={handleSaveToLog}>
            <Text style={styles.saveLogButtonText}>📋 Save to Pool Log</Text>
          </TouchableOpacity>
        </View>
      )}

      <View style={styles.infoCard}>
        <Text style={styles.infoTitle}>💡 Chlorine Tips</Text>
        <Text style={styles.infoText}>
          • Add chlorine in the evening to minimize UV degradation{'\n'}
          • Use unscented household bleach (6%) or pool liquid chlorine{'\n'}
          • Higher CYA requires higher FC levels{'\n'}
          • Test FC daily during pool season{'\n'}
          • Never mix different types of chlorine
        </Text>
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
    color: '#4CAF50',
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
  buttonRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 8,
  },
  smallButton: {
    backgroundColor: '#4CAF50',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 6,
    flex: 1,
  },
  smallButtonText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '600',
    textAlign: 'center',
  },
  calculateButton: {
    margin: 20,
    backgroundColor: '#4CAF50',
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
    borderLeftColor: '#4CAF50',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 3.84,
    elevation: 5,
  },
  resultTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#4CAF50',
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
}); 