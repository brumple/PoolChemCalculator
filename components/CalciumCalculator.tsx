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
  calculateCalciumChloride,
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

export default function CalciumCalculator({ onBack }: Props) {
  const [volume, setVolume] = useState('');
  const [currentCH, setCurrentCH] = useState('');
  const [targetCH, setTargetCH] = useState('');
  const [poolType, setPoolType] = useState<'plaster' | 'vinyl' | 'fiberglass'>('plaster');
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
        // Map pool settings type to calcium calculator type
        if (settings.poolType === 'plaster' || settings.poolType === 'gunite') {
          setPoolType('plaster');
        } else if (settings.poolType === 'vinyl') {
          setPoolType('vinyl');
        } else if (settings.poolType === 'fiberglass') {
          setPoolType('fiberglass');
        }
      }

      // Load latest measurements
      const latestMeasurements = await getLatestMeasurements();
      setPrefill(latestMeasurements);
      if (latestMeasurements.ch !== undefined) {
        setCurrentCH(latestMeasurements.ch.toString());
      }

      // Load target values
      const targetValues = await getTargetValues();
      if (targetValues.ch !== undefined) {
        setTargetCH(targetValues.ch.toString());
      } else {
        setTargetCH('300'); // Default value
      }
    } catch (error) {
      console.error('Error loading initial data:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleTargetCHChange = async (value: string) => {
    setTargetCH(value);
    
    // Save target value automatically
    setResult(null);
    const numValue = parseNumber(value);
    if (numValue !== null && numValue > 0) {
      try {
        await saveTargetValue('ch', numValue);
      } catch (error) {
        console.error('Error saving target CH:', error);
      }
    }
  };

  const handleCalculate = () => {
    const vol = parseNumber(volume);
    const currentCHNum = parseNumber(currentCH);
    const targetCHNum = parseNumber(targetCH);

    if (vol === null) {
      Alert.alert('Pool Volume Needed', 'Set your pool volume in Pool Settings first.');
      return;
    }

    const error = firstRangeError([
      ['volume', vol],
      ['ch', currentCHNum],
      ['ch', targetCHNum],
    ]);
    if (error || currentCHNum === null || targetCHNum === null) {
      Alert.alert('Check Your Inputs', error ?? 'Please fill in all fields.');
      return;
    }

    if (currentCHNum > targetCHNum) {
      Alert.alert(
        'Lower Calcium Hardness',
        'To lower calcium hardness, you need to replace water:\n\n' +
        `Current CH: ${currentCHNum} ppm\n` +
        `Target CH: ${targetCHNum} ppm\n\n` +
        `Reduction needed: ${currentCHNum - targetCHNum} ppm\n\n` +
        'Calculate water replacement:\n' +
        `• Percent to replace = ${Math.round(((currentCHNum - targetCHNum) / currentCHNum) * 100)}%\n` +
        `• Water to replace ≈ ${Math.round(vol * (currentCHNum - targetCHNum) / currentCHNum)} gallons\n\n` +
        'Note: Assumes fresh water has 0 ppm CH. Adjust if your water supply has calcium.'
      );
      setResult({
        chemical: 'Water Replacement',
        amount: Math.round(vol * (currentCHNum - targetCHNum) / currentCHNum),
        unit: 'gallons',
        instructions: 'Drain and refill with fresh water to reduce calcium hardness.'
      });
      return;
    }

    const calculation = calculateCalciumChloride(currentCHNum, targetCHNum, vol);
    setResult(calculation);
  };

  const handleSaveToLog = async () => {
    if (!result) return;

    try {
      const currentCHNum = parseNumber(currentCH) ?? undefined;
      const targetCHNum = parseNumber(targetCH);

      const logEntry = createLogEntry(
        {
          ch: currentCHNum,
        },
        result.amount > 0 ? [{
          chemical: result.chemical,
          amount: result.amount,
          unit: result.unit,
          reason: `Adjust CH from ${currentCHNum} to ${targetCHNum} ppm`,
        }] : [],
        `Pool volume: ${volume} gallons, Pool type: ${poolType}`
      );

      await savePoolLog(logEntry);
      Alert.alert(
        'Saved to Log',
        'Calcium hardness adjustment has been saved to your pool log.',
        [{ text: 'OK' }]
      );
    } catch (error) {
      Alert.alert('Error', 'Failed to save to log. Please try again.');
      console.error('Save to log error:', error);
    }
  };

  const setRecommendedCH = (ch: number) => {
    handleTargetCHChange(ch.toString());
  };

  const getRecommendedRange = () => {
    switch (poolType) {
      case 'plaster':
        return '250-350 ppm (prevents plaster damage)';
      case 'vinyl':
        return '150-300 ppm (not critical for vinyl)';
      case 'fiberglass':
        return '200-400 ppm (prevents staining)';
    }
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
        <Text style={styles.title}>Calcium Calculator</Text>
        <Text style={styles.subtitle}>Adjust calcium hardness levels</Text>
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Pool Surface Type</Text>
        
        <View style={styles.prefillNotice}>
          <Text style={styles.prefillText}>
            🏊‍♂️ Pool type auto-filled from pool settings
          </Text>
        </View>

        <View style={styles.inputGroup}>
          <Text style={styles.label}>Pool Surface Type</Text>
          <View style={styles.buttonRow}>
            <TouchableOpacity 
              style={[styles.typeButton, poolType === 'plaster' && styles.typeButtonActive]} 
              onPress={() => setPoolType('plaster')}
            >
              <Text style={[styles.typeButtonText, poolType === 'plaster' && styles.typeButtonTextActive]}>
                Plaster
              </Text>
            </TouchableOpacity>
            <TouchableOpacity 
              style={[styles.typeButton, poolType === 'vinyl' && styles.typeButtonActive]} 
              onPress={() => setPoolType('vinyl')}
            >
              <Text style={[styles.typeButtonText, poolType === 'vinyl' && styles.typeButtonTextActive]}>
                Vinyl
              </Text>
            </TouchableOpacity>
            <TouchableOpacity 
              style={[styles.typeButton, poolType === 'fiberglass' && styles.typeButtonActive]} 
              onPress={() => setPoolType('fiberglass')}
            >
              <Text style={[styles.typeButtonText, poolType === 'fiberglass' && styles.typeButtonTextActive]}>
                Fiberglass
              </Text>
            </TouchableOpacity>
          </View>
          <Text style={styles.hint}>{getRecommendedRange()}</Text>
        </View>
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Calcium Hardness Levels</Text>
        
        {prefilled('ch', currentCH) && (
          <View style={styles.prefillNotice}>
            <Text style={styles.prefillText}>
              📊 Current CH auto-filled from your recent log
            </Text>
          </View>
        )}
        
        <View style={styles.inputGroup}>
          <Text style={styles.label}>Current Calcium Hardness (ppm)</Text>
          <TextInput
            style={styles.input}
            value={currentCH}
            onChangeText={edit(setCurrentCH)}
            keyboardType="numeric"
            placeholder="e.g., 150"
          />
        </View>

        {!!targetCH && (
          <View style={styles.prefillNotice}>
            <Text style={styles.prefillText}>
              🎯 Target auto-saved and will be remembered
            </Text>
          </View>
        )}

        <View style={styles.inputGroup}>
          <Text style={styles.label}>Target Calcium Hardness (ppm)</Text>
          <TextInput
            style={styles.input}
            value={targetCH}
            onChangeText={handleTargetCHChange}
            keyboardType="numeric"
            placeholder="300"
          />
          <View style={styles.buttonRow}>
            {poolType === 'plaster' && (
              <>
                <TouchableOpacity style={styles.smallButton} onPress={() => setRecommendedCH(250)}>
                  <Text style={styles.smallButtonText}>Min (250)</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.smallButton} onPress={() => setRecommendedCH(300)}>
                  <Text style={styles.smallButtonText}>Ideal (300)</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.smallButton} onPress={() => setRecommendedCH(350)}>
                  <Text style={styles.smallButtonText}>Max (350)</Text>
                </TouchableOpacity>
              </>
            )}
            {poolType === 'vinyl' && (
              <>
                <TouchableOpacity style={styles.smallButton} onPress={() => setRecommendedCH(150)}>
                  <Text style={styles.smallButtonText}>Min (150)</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.smallButton} onPress={() => setRecommendedCH(225)}>
                  <Text style={styles.smallButtonText}>Mid (225)</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.smallButton} onPress={() => setRecommendedCH(300)}>
                  <Text style={styles.smallButtonText}>Max (300)</Text>
                </TouchableOpacity>
              </>
            )}
            {poolType === 'fiberglass' && (
              <>
                <TouchableOpacity style={styles.smallButton} onPress={() => setRecommendedCH(200)}>
                  <Text style={styles.smallButtonText}>Min (200)</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.smallButton} onPress={() => setRecommendedCH(300)}>
                  <Text style={styles.smallButtonText}>Ideal (300)</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.smallButton} onPress={() => setRecommendedCH(400)}>
                  <Text style={styles.smallButtonText}>Max (400)</Text>
                </TouchableOpacity>
              </>
            )}
          </View>
        </View>
      </View>

      <TouchableOpacity style={styles.calculateButton} onPress={handleCalculate}>
        <Text style={styles.calculateButtonText}>Calculate Calcium Adjustment</Text>
      </TouchableOpacity>

      {!!result && (
        <View style={styles.resultCard}>
          <Text style={styles.resultTitle}>🧊 {result.chemical}</Text>
          <Text style={styles.resultAmount}>
            {result.amount} {result.unit}
          </Text>
          <Text style={styles.resultInstructions}>{result.instructions}</Text>
          
          {result.amount === 0 && (
            <View style={styles.warningBox}>
              <Text style={styles.warningText}>
                ✅ No calcium adjustment needed
              </Text>
            </View>
          )}

          <TouchableOpacity style={styles.saveLogButton} onPress={handleSaveToLog}>
            <Text style={styles.saveLogButtonText}>📋 Save to Pool Log</Text>
          </TouchableOpacity>
        </View>
      )}

      <View style={styles.infoCard}>
        <Text style={styles.infoTitle}>💡 Calcium Hardness Tips</Text>
        <Text style={styles.infoText}>
          • Low CH causes water to dissolve calcium from plaster{'\n'}
          • High CH can cause scaling and cloudy water{'\n'}
          • Dissolve calcium chloride in bucket before adding{'\n'}
          • Add slowly with pump running to avoid hot spots{'\n'}
          • Test after 24 hours for accurate readings{'\n'}
          • Vinyl pools are more tolerant of CH variations
        </Text>
      </View>

      <View style={styles.problemCard}>
        <Text style={styles.problemTitle}>⚠️ CH Problem Signs</Text>
        <View style={styles.problemSection}>
          <Text style={styles.problemSubtitle}>Low Calcium Hardness:</Text>
          <Text style={styles.problemText}>
            • Plaster etching or pitting{'\n'}
            • Metal corrosion{'\n'}
            • Foaming in spas{'\n'}
            • Water feels "soft"
          </Text>
        </View>
        <View style={styles.problemSection}>
          <Text style={styles.problemSubtitle}>High Calcium Hardness:</Text>
          <Text style={styles.problemText}>
            • White scale on surfaces{'\n'}
            • Cloudy water{'\n'}
            • Rough pool surfaces{'\n'}
            • Filter clogs frequently
          </Text>
        </View>
      </View>

      <View style={styles.rangeCard}>
        <Text style={styles.rangeTitle}>CH by Pool Surface Type</Text>
        <View style={styles.rangeItem}>
          <Text style={styles.rangeLabel}>Plaster/Gunite</Text>
          <Text style={styles.rangeDesc}>250-350 ppm</Text>
        </View>
        <View style={styles.rangeItem}>
          <Text style={styles.rangeLabel}>Vinyl Liner</Text>
          <Text style={styles.rangeDesc}>150-300 ppm</Text>
        </View>
        <View style={styles.rangeItem}>
          <Text style={styles.rangeLabel}>Fiberglass</Text>
          <Text style={styles.rangeDesc}>200-400 ppm</Text>
        </View>
        <View style={styles.rangeItem}>
          <Text style={styles.rangeLabel}>Natural Stone</Text>
          <Text style={styles.rangeDesc}>200-400 ppm</Text>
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
    color: '#9C27B0',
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
  typeButton: {
    borderWidth: 1,
    borderColor: '#9C27B0',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 6,
    flex: 1,
  },
  typeButtonActive: {
    backgroundColor: '#9C27B0',
  },
  typeButtonText: {
    color: '#9C27B0',
    fontSize: 14,
    fontWeight: '600',
    textAlign: 'center',
  },
  typeButtonTextActive: {
    color: '#fff',
  },
  smallButton: {
    backgroundColor: '#9C27B0',
    paddingHorizontal: 8,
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
    backgroundColor: '#9C27B0',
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
    borderLeftColor: '#9C27B0',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 3.84,
    elevation: 5,
  },
  resultTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#9C27B0',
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
    backgroundColor: '#f3e5f5',
    borderRadius: 12,
    borderLeftWidth: 4,
    borderLeftColor: '#9C27B0',
  },
  infoTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#7B1FA2',
    marginBottom: 10,
  },
  infoText: {
    fontSize: 14,
    color: '#7B1FA2',
    lineHeight: 20,
  },
  problemCard: {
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
  problemTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 15,
  },
  problemSection: {
    marginBottom: 15,
  },
  problemSubtitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#9C27B0',
    marginBottom: 5,
  },
  problemText: {
    fontSize: 14,
    color: '#666',
    lineHeight: 18,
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
  },
  rangeDesc: {
    fontSize: 14,
    color: '#9C27B0',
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