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
  calculateSalt,
  ChemicalAddition,
} from '../utils/poolCalculations';
import { getPoolSettings, getLatestMeasurements, volumeInGallons } from '../utils/storage';
import { parseNumber, firstRangeError } from '../utils/parse';

interface Props {
  onBack: () => void;
}

export default function SaltCalculator({ onBack }: Props) {
  const [volume, setVolume] = useState('');
  const [currentSalt, setCurrentSalt] = useState('');
  const [targetSalt, setTargetSalt] = useState('3200');
  const [generatorModel, setGeneratorModel] = useState('');
  const [result, setResult] = useState<ChemicalAddition | null>(null);

  useEffect(() => {
    let cancelled = false;
    // Prefill only fields the user hasn't typed into while storage was loading
    const fillIfEmpty = (setter: React.Dispatch<React.SetStateAction<string>>, value: number) =>
      setter(previous => (previous === '' ? value.toString() : previous));

    (async () => {
      const settings = await getPoolSettings();
      if (cancelled) return;
      if (settings) {
        fillIfEmpty(setVolume, Math.round(volumeInGallons(settings)));
      }
      const latest = await getLatestMeasurements();
      if (cancelled) return;
      if (latest.salt !== undefined) {
        fillIfEmpty(setCurrentSalt, latest.salt);
      }
    })().catch((error) => console.error('Error loading initial data:', error));

    return () => {
      cancelled = true;
    };
  }, []);

  // Any input change clears the result
  const edit = (setter: (value: string) => void) => (value: string) => {
    setter(value);
    setResult(null);
  };

  const handleCalculate = () => {
    const vol = parseNumber(volume);
    const currentSaltNum = parseNumber(currentSalt);
    const targetSaltNum = parseNumber(targetSalt);

    const error = firstRangeError([
      ['volume', vol],
      ['salt', currentSaltNum],
      ['salt', targetSaltNum],
    ]);
    if (error || vol === null || currentSaltNum === null || targetSaltNum === null) {
      Alert.alert('Check Your Inputs', error ?? 'Please fill in all fields.');
      return;
    }

    if (currentSaltNum > targetSaltNum) {
      const dilutionNeeded = ((currentSaltNum - targetSaltNum) / currentSaltNum) * vol;
      Alert.alert(
        'Lower Salt Level',
        'To lower salt levels, you need to replace water:\n\n' +
        `Current Salt: ${currentSaltNum} ppm\n` +
        `Target Salt: ${targetSaltNum} ppm\n\n` +
        `Water to replace: ≈ ${Math.round(dilutionNeeded)} gallons\n\n` +
        'Drain and refill with fresh water to reduce salt concentration.'
      );
      setResult({
        chemical: 'Water Replacement',
        amount: Math.round(dilutionNeeded),
        unit: 'gallons',
        instructions: 'Drain and refill with fresh water to reduce salt concentration.'
      });
      return;
    }

    const calculation = calculateSalt(currentSaltNum, targetSaltNum, vol);
    setResult(calculation);
  };

  const setRecommendedSalt = (salt: number) => {
    setTargetSalt(salt.toString());
    setResult(null);
  };

  const getGeneratorInfo = () => {
    const model = generatorModel.toLowerCase();
    if (model.includes('pentair') || model.includes('intellichlor')) {
      return 'Pentair IntelliChlor: 2700-3400 ppm (3200 ppm optimal)';
    } else if (model.includes('hayward') || model.includes('aquarite')) {
      return 'Hayward AquaRite: 2700-3400 ppm (3200 ppm optimal)';
    } else if (model.includes('jandy') || model.includes('aquapure')) {
      return 'Jandy AquaPure: 2500-4000 ppm (3000 ppm optimal)';
    } else if (model.includes('autopilot')) {
      return 'AutoPilot: 2500-4500 ppm (3500 ppm optimal)';
    }
    return 'Check your generator manual for specific salt requirements';
  };

  return (
    <ScrollView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={onBack} style={styles.backButton}>
          <Text style={styles.backText}>← Back</Text>
        </TouchableOpacity>
        <Text style={styles.title}>Salt Calculator</Text>
        <Text style={styles.subtitle}>For salt water chlorine generators</Text>
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Pool Information</Text>
        
        <View style={styles.inputGroup}>
          <Text style={styles.label}>Pool Volume (gallons)</Text>
          <TextInput
            style={styles.input}
            value={volume}
            onChangeText={edit(setVolume)}
            keyboardType="numeric"
            placeholder="e.g., 20000"
          />
        </View>

        <View style={styles.inputGroup}>
          <Text style={styles.label}>Salt Generator Model (optional)</Text>
          <TextInput
            style={styles.input}
            value={generatorModel}
            onChangeText={setGeneratorModel}
            placeholder="e.g., Pentair IntelliChlor IC40"
          />
          <Text style={styles.hint}>{getGeneratorInfo()}</Text>
        </View>
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Salt Levels</Text>
        
        <View style={styles.inputGroup}>
          <Text style={styles.label}>Current Salt Level (ppm)</Text>
          <TextInput
            style={styles.input}
            value={currentSalt}
            onChangeText={edit(setCurrentSalt)}
            keyboardType="numeric"
            placeholder="e.g., 2800"
          />
        </View>

        <View style={styles.inputGroup}>
          <Text style={styles.label}>Target Salt Level (ppm)</Text>
          <TextInput
            style={styles.input}
            value={targetSalt}
            onChangeText={edit(setTargetSalt)}
            keyboardType="numeric"
            placeholder="3200"
          />
          <View style={styles.buttonRow}>
            <TouchableOpacity style={styles.smallButton} onPress={() => setRecommendedSalt(3000)}>
              <Text style={styles.smallButtonText}>Jandy (3000)</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.smallButton} onPress={() => setRecommendedSalt(3200)}>
              <Text style={styles.smallButtonText}>Pentair (3200)</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.smallButton} onPress={() => setRecommendedSalt(3500)}>
              <Text style={styles.smallButtonText}>AutoPilot (3500)</Text>
            </TouchableOpacity>
          </View>
          <Text style={styles.hint}>Most generators: 2700-3400 ppm range</Text>
        </View>
      </View>

      <TouchableOpacity style={styles.calculateButton} onPress={handleCalculate}>
        <Text style={styles.calculateButtonText}>Calculate Salt Addition</Text>
      </TouchableOpacity>

      {result && (
        <View style={styles.resultCard}>
          <Text style={styles.resultTitle}>🧂 {result.chemical}</Text>
          <Text style={styles.resultAmount}>
            {result.amount} {result.unit}
          </Text>
          <Text style={styles.resultInstructions}>{result.instructions}</Text>
          
          {result.amount === 0 && result.chemical !== 'Water Replacement' && (
            <View style={styles.warningBox}>
              <Text style={styles.warningText}>
                ✅ No salt adjustment needed
              </Text>
            </View>
          )}
        </View>
      )}

      <View style={styles.infoCard}>
        <Text style={styles.infoTitle}>💡 Salt Generator Tips</Text>
        <Text style={styles.infoText}>
          • Use 99.4%+ pure solar salt or pool salt{'\n'}
          • Avoid water softener salt with additives{'\n'}
          • Add salt gradually with pump running{'\n'}
          • Salt takes 24 hours to fully dissolve{'\n'}
          • Don't run generator until salt is dissolved{'\n'}
          • Check salt level monthly during season
        </Text>
      </View>

      <View style={styles.warningCard}>
        <Text style={styles.warningTitle}>⚠️ Important Salt Guidelines</Text>
        <View style={styles.warningSection}>
          <Text style={styles.warningSubtitle}>Too Low Salt (under 2500 ppm):</Text>
          <Text style={styles.warningText}>
            • Generator won't produce chlorine{'\n'}
            • "Low salt" error messages{'\n'}
            • Cell damage from dry operation
          </Text>
        </View>
        <View style={styles.warningSection}>
          <Text style={styles.warningSubtitle}>Too High Salt (over 4000 ppm):</Text>
          <Text style={styles.warningText}>
            • Accelerated cell wear{'\n'}
            • Corrosion of metal fixtures{'\n'}
            • Scale formation on surfaces{'\n'}
            • Generator may shut down
          </Text>
        </View>
      </View>

      <View style={styles.brandCard}>
        <Text style={styles.brandTitle}>📋 Popular Generator Salt Ranges</Text>
        <View style={styles.brandItem}>
          <Text style={styles.brandLabel}>Pentair IntelliChlor</Text>
          <Text style={styles.brandRange}>2700-3400 ppm</Text>
        </View>
        <View style={styles.brandItem}>
          <Text style={styles.brandLabel}>Hayward AquaRite</Text>
          <Text style={styles.brandRange}>2700-3400 ppm</Text>
        </View>
        <View style={styles.brandItem}>
          <Text style={styles.brandLabel}>Jandy AquaPure</Text>
          <Text style={styles.brandRange}>2500-4000 ppm</Text>
        </View>
        <View style={styles.brandItem}>
          <Text style={styles.brandLabel}>AutoPilot Digital</Text>
          <Text style={styles.brandRange}>2500-4500 ppm</Text>
        </View>
        <View style={styles.brandItem}>
          <Text style={styles.brandLabel}>Circupool</Text>
          <Text style={styles.brandRange}>2500-4000 ppm</Text>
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
    color: '#607D8B',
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
    gap: 6,
    marginTop: 8,
  },
  smallButton: {
    backgroundColor: '#607D8B',
    paddingHorizontal: 8,
    paddingVertical: 6,
    borderRadius: 6,
    flex: 1,
  },
  smallButtonText: {
    color: '#fff',
    fontSize: 10,
    fontWeight: '600',
    textAlign: 'center',
  },
  calculateButton: {
    margin: 20,
    backgroundColor: '#607D8B',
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
    borderLeftColor: '#607D8B',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 3.84,
    elevation: 5,
  },
  resultTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#607D8B',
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
    backgroundColor: '#eceff1',
    borderRadius: 12,
    borderLeftWidth: 4,
    borderLeftColor: '#607D8B',
  },
  infoTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#455A64',
    marginBottom: 10,
  },
  infoText: {
    fontSize: 14,
    color: '#455A64',
    lineHeight: 20,
  },
  warningCard: {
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
  warningTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 15,
  },
  warningSection: {
    marginBottom: 15,
  },
  warningSubtitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#607D8B',
    marginBottom: 5,
  },
  brandCard: {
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
  brandTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 15,
  },
  brandItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 10,
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  brandLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#333',
  },
  brandRange: {
    fontSize: 14,
    color: '#607D8B',
    fontWeight: '600',
  },
}); 