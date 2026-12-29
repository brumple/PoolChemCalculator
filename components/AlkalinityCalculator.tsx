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
  calculateBakingSodaForTA,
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

export default function AlkalinityCalculator({ onBack }: Props) {
  const [volume, setVolume] = useState('');
  const [currentTA, setCurrentTA] = useState('');
  const [targetTA, setTargetTA] = useState('');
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
      if (latestMeasurements.ta !== undefined) {
        setCurrentTA(latestMeasurements.ta.toString());
      }

      // Load target values
      const targetValues = await getTargetValues();
      if (targetValues.ta !== undefined) {
        setTargetTA(targetValues.ta.toString());
      } else {
        setTargetTA('80'); // Default value
      }
    } catch (error) {
      console.error('Error loading initial data:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleTargetTAChange = async (value: string) => {
    setTargetTA(value);
    
    // Save target value automatically
    setResult(null);
    const numValue = parseNumber(value);
    if (numValue !== null && numValue > 0) {
      try {
        await saveTargetValue('ta', numValue);
      } catch (error) {
        console.error('Error saving target TA:', error);
      }
    }
  };

  const handleCalculate = () => {
    const vol = parseNumber(volume);
    const currentTANum = parseNumber(currentTA);
    const targetTANum = parseNumber(targetTA);

    if (vol === null) {
      Alert.alert('Pool Volume Needed', 'Set your pool volume in Pool Settings first.');
      return;
    }

    const error = firstRangeError([
      ['volume', vol],
      ['ta', currentTANum],
      ['ta', targetTANum],
    ]);
    if (error || currentTANum === null || targetTANum === null) {
      Alert.alert('Check Your Inputs', error ?? 'Please fill in all fields.');
      return;
    }

    if (currentTANum > targetTANum) {
      Alert.alert(
        'Lower Alkalinity',
        'To lower total alkalinity:\n\n1. Lower pH to 7.0-7.2 with muriatic acid\n2. Aerate water (run spa jets, fountain, or aim returns upward)\n3. Let pH rise naturally to 7.4-7.6\n4. Repeat process until desired TA is reached\n\nThis process gradually lowers TA without affecting pH long-term.'
      );
      setResult({
        chemical: 'Aeration Process',
        amount: 0,
        unit: '',
        instructions: 'Use acid + aeration method to lower TA. See instructions above.'
      });
      return;
    }

    const calculation = calculateBakingSodaForTA(currentTANum, targetTANum, vol);
    setResult(calculation);
  };

  const handleSaveToLog = async () => {
    if (!result) return;

    try {
      const currentTANum = parseNumber(currentTA) ?? undefined;
      const targetTANum = parseNumber(targetTA);

      const logEntry = createLogEntry(
        {
          ta: currentTANum,
        },
        result.amount > 0 ? [{
          chemical: result.chemical,
          amount: result.amount,
          unit: result.unit,
          reason: `Raise TA from ${currentTANum} to ${targetTANum} ppm`,
        }] : [],
        `Pool volume: ${volume} gallons`
      );

      await savePoolLog(logEntry);
      Alert.alert(
        'Saved to Log',
        'Alkalinity adjustment has been saved to your pool log.',
        [{ text: 'OK' }]
      );
    } catch (error) {
      Alert.alert('Error', 'Failed to save to log. Please try again.');
      console.error('Save to log error:', error);
    }
  };

  const setRecommendedTA = (ta: number) => {
    handleTargetTAChange(ta.toString());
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
        <Text style={styles.title}>Alkalinity Calculator</Text>
        <Text style={styles.subtitle}>Adjust total alkalinity levels</Text>
      </View>



      <View style={styles.card}>
        <Text style={styles.cardTitle}>Alkalinity Levels</Text>
        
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
            placeholder="e.g., 60"
          />
        </View>

        {!!targetTA && (
          <View style={styles.prefillNotice}>
            <Text style={styles.prefillText}>
              🎯 Target auto-saved and will be remembered
            </Text>
          </View>
        )}

        <View style={styles.inputGroup}>
          <Text style={styles.label}>Target Total Alkalinity (ppm)</Text>
          <TextInput
            style={styles.input}
            value={targetTA}
            onChangeText={handleTargetTAChange}
            keyboardType="numeric"
            placeholder="80"
          />
          <View style={styles.buttonRow}>
            <TouchableOpacity style={styles.smallButton} onPress={() => setRecommendedTA(80)}>
              <Text style={styles.smallButtonText}>Normal (80)</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.smallButton} onPress={() => setRecommendedTA(100)}>
              <Text style={styles.smallButtonText}>High CYA (100)</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.smallButton} onPress={() => setRecommendedTA(70)}>
              <Text style={styles.smallButtonText}>SWG (70)</Text>
            </TouchableOpacity>
          </View>
          <Text style={styles.hint}>Recommended: 70-120 ppm depending on pool type</Text>
        </View>
      </View>

      <TouchableOpacity style={styles.calculateButton} onPress={handleCalculate}>
        <Text style={styles.calculateButtonText}>Calculate Alkalinity Adjustment</Text>
      </TouchableOpacity>

      {!!result && (
        <View style={styles.resultCard}>
          <Text style={styles.resultTitle}>🔬 {result.chemical}</Text>
          {result.amount > 0 ? (
            <Text style={styles.resultAmount}>
              {result.amount} {result.unit}
            </Text>
          ) : null}
          <Text style={styles.resultInstructions}>{result.instructions}</Text>
          
          {result.amount === 0 && result.chemical !== 'Aeration Process' && (
            <View style={styles.warningBox}>
              <Text style={styles.warningText}>
                ✅ No alkalinity adjustment needed
              </Text>
            </View>
          )}

          <TouchableOpacity style={styles.saveLogButton} onPress={handleSaveToLog}>
            <Text style={styles.saveLogButtonText}>📋 Save to Pool Log</Text>
          </TouchableOpacity>
        </View>
      )}

      <View style={styles.infoCard}>
        <Text style={styles.infoTitle}>💡 Alkalinity Tips</Text>
        <Text style={styles.infoText}>
          • TA buffers pH changes - higher TA = more stable pH{'\n'}
          • Add baking soda gradually over several hours{'\n'}
          • Test pH after adding - it may increase slightly{'\n'}
          • For SWG pools, keep TA on lower side (60-80){'\n'}
          • For trichlor/dichlor users, keep higher (100-120){'\n'}
          • Low TA causes pH to swing wildly
        </Text>
      </View>

      <View style={styles.rangeCard}>
        <Text style={styles.rangeTitle}>TA Recommendations by Pool Type</Text>
        <View style={styles.rangeItem}>
          <Text style={styles.rangeLabel}>Salt Water Generator</Text>
          <Text style={styles.rangeDesc}>60-80 ppm</Text>
        </View>
        <View style={styles.rangeItem}>
          <Text style={styles.rangeLabel}>Liquid Chlorine/Bleach</Text>
          <Text style={styles.rangeDesc}>70-90 ppm</Text>
        </View>
        <View style={styles.rangeItem}>
          <Text style={styles.rangeLabel}>Trichlor/Dichlor Tablets</Text>
          <Text style={styles.rangeDesc}>100-120 ppm</Text>
        </View>
        <View style={styles.rangeItem}>
          <Text style={styles.rangeLabel}>With Aeration Features</Text>
          <Text style={styles.rangeDesc}>60-80 ppm</Text>
        </View>
        <View style={styles.rangeItem}>
          <Text style={styles.rangeLabel}>Vinyl Liner Pools</Text>
          <Text style={styles.rangeDesc}>80-120 ppm (more tolerant)</Text>
        </View>
      </View>

      <View style={styles.processCard}>
        <Text style={styles.processTitle}>🔄 Lowering TA Process</Text>
        <Text style={styles.processText}>
          1. Add muriatic acid to lower pH to 7.0-7.2{'\n'}
          2. Turn on aeration features (spa jets, fountains){'\n'}
          3. Or aim return jets upward to break surface{'\n'}
          4. Let pH naturally rise to 7.4-7.6{'\n'}
          5. Repeat cycle until desired TA is reached{'\n'}
          6. This process takes time but effectively lowers TA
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
    color: '#FF9800',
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
    gap: 8,
    marginTop: 8,
  },
  smallButton: {
    backgroundColor: '#FF9800',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 6,
    flex: 1,
  },
  smallButtonText: {
    color: '#fff',
    fontSize: 11,
    fontWeight: '600',
    textAlign: 'center',
  },
  calculateButton: {
    margin: 20,
    backgroundColor: '#FF9800',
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
    borderLeftColor: '#FF9800',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 3.84,
    elevation: 5,
  },
  resultTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#FF9800',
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
    backgroundColor: '#fff3e0',
    borderRadius: 12,
    borderLeftWidth: 4,
    borderLeftColor: '#FF9800',
  },
  infoTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#F57C00',
    marginBottom: 10,
  },
  infoText: {
    fontSize: 14,
    color: '#F57C00',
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
    marginBottom: 10,
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  rangeLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#333',
    flex: 1,
  },
  rangeDesc: {
    fontSize: 14,
    color: '#FF9800',
    fontWeight: '600',
  },
  processCard: {
    margin: 20,
    padding: 20,
    backgroundColor: '#f3e5f5',
    borderRadius: 12,
    borderLeftWidth: 4,
    borderLeftColor: '#9C27B0',
  },
  processTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#7B1FA2',
    marginBottom: 10,
  },
  processText: {
    fontSize: 14,
    color: '#7B1FA2',
    lineHeight: 20,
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