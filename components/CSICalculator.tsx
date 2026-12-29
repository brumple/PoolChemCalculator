import React, { useState } from 'react';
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
  calculateCSI,
  interpretCSI,
} from '../utils/poolCalculations';
import { parseNumber, parseOptional, firstRangeError } from '../utils/parse';

interface Props {
  onBack: () => void;
}

export default function CSICalculator({ onBack }: Props) {
  const [pH, setPH] = useState('');
  const [ta, setTA] = useState('');
  const [ch, setCH] = useState('');
  const [cya, setCYA] = useState('');
  const [temperature, setTemperature] = useState('');
  const [salt, setSalt] = useState('0');
  const [borate, setBorate] = useState('0');
  const [result, setResult] = useState<number | null>(null);
  const [interpretation, setInterpretation] = useState<string>('');

  // Any input change clears the result
  const edit = (setter: (value: string) => void) => (value: string) => {
    setter(value);
    setResult(null);
  };

  const handleCalculate = () => {
    const pHNum = parseNumber(pH);
    const taNum = parseNumber(ta);
    const chNum = parseNumber(ch);
    const cyaNum = parseOptional(cya, 0);
    const tempNum = parseNumber(temperature);
    const saltNum = parseOptional(salt, 0);
    const borateNum = parseOptional(borate, 0);

    const error = firstRangeError([
      ['ph', pHNum],
      ['ta', taNum],
      ['ch', chNum],
      ['cya', cyaNum],
      ['temperature', tempNum],
      ['salt', saltNum],
      ['borate', borateNum],
    ]);
    if (error || pHNum === null || taNum === null || chNum === null || cyaNum === null ||
        tempNum === null || saltNum === null || borateNum === null) {
      Alert.alert('Check Your Inputs', error ?? 'Please fill in all required fields.');
      return;
    }

    if (taNum <= 0 || chNum <= 0) {
      Alert.alert('Check Your Inputs', 'TA and calcium hardness must be above 0 to calculate CSI.');
      return;
    }

    const csi = calculateCSI(pHNum, taNum, chNum, cyaNum, tempNum, saltNum, borateNum);
    if (Number.isNaN(csi)) {
      Alert.alert('Error', 'TA is too low for the entered CYA/borate level. Re-test TA and CYA.');
      return;
    }
    const interp = interpretCSI(csi);
    
    setResult(csi);
    setInterpretation(interp);
  };

  const getCSIColor = (csi: number): string => {
    if (csi < -0.3) return '#f44336'; // Red - corrosive
    if (csi < 0) return '#ff9800'; // Orange - slightly corrosive
    if (csi < 0.3) return '#4caf50'; // Green - balanced
    if (csi < 0.5) return '#ff9800'; // Orange - slightly scaling
    return '#f44336'; // Red - scaling
  };

  const setTypicalValues = () => {
    setResult(null);
    setPH('7.5');
    setTA('80');
    setCH('300');
    setCYA('50');
    setTemperature('85');
    setSalt('0');
    setBorate('0');
  };

  return (
    <ScrollView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={onBack} style={styles.backButton}>
          <Text style={styles.backText}>← Back</Text>
        </TouchableOpacity>
        <Text style={styles.title}>CSI Calculator</Text>
        <Text style={styles.subtitle}>Calcite Saturation Index</Text>
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Water Chemistry</Text>
        
        <TouchableOpacity style={styles.presetButton} onPress={setTypicalValues}>
          <Text style={styles.presetButtonText}>Load Typical Values</Text>
        </TouchableOpacity>

        <View style={styles.inputGroup}>
          <Text style={styles.label}>pH *</Text>
          <TextInput
            style={styles.input}
            value={pH}
            onChangeText={edit(setPH)}
            keyboardType="numeric"
            placeholder="e.g., 7.5"
          />
        </View>

        <View style={styles.inputGroup}>
          <Text style={styles.label}>Total Alkalinity (ppm) *</Text>
          <TextInput
            style={styles.input}
            value={ta}
            onChangeText={edit(setTA)}
            keyboardType="numeric"
            placeholder="e.g., 80"
          />
        </View>

        <View style={styles.inputGroup}>
          <Text style={styles.label}>Calcium Hardness (ppm) *</Text>
          <TextInput
            style={styles.input}
            value={ch}
            onChangeText={edit(setCH)}
            keyboardType="numeric"
            placeholder="e.g., 300"
          />
        </View>

        <View style={styles.inputGroup}>
          <Text style={styles.label}>Cyanuric Acid (ppm)</Text>
          <TextInput
            style={styles.input}
            value={cya}
            onChangeText={edit(setCYA)}
            keyboardType="numeric"
            placeholder="e.g., 50"
          />
        </View>

        <View style={styles.inputGroup}>
          <Text style={styles.label}>Water Temperature (°F) *</Text>
          <TextInput
            style={styles.input}
            value={temperature}
            onChangeText={edit(setTemperature)}
            keyboardType="numeric"
            placeholder="e.g., 85"
          />
        </View>
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Optional Parameters</Text>
        
        <View style={styles.inputGroup}>
          <Text style={styles.label}>Salt (ppm)</Text>
          <TextInput
            style={styles.input}
            value={salt}
            onChangeText={edit(setSalt)}
            keyboardType="numeric"
            placeholder="0 (for non-salt pools)"
          />
          <Text style={styles.hint}>For salt water pools, typically 3000-3500 ppm</Text>
        </View>

        <View style={styles.inputGroup}>
          <Text style={styles.label}>Borate (ppm boron)</Text>
          <TextInput
            style={styles.input}
            value={borate}
            onChangeText={edit(setBorate)}
            keyboardType="numeric"
            placeholder="0 (if not using borates)"
          />
          <Text style={styles.hint}>If using borates, typically 30-50 ppm</Text>
        </View>
      </View>

      <TouchableOpacity style={styles.calculateButton} onPress={handleCalculate}>
        <Text style={styles.calculateButtonText}>Calculate CSI</Text>
      </TouchableOpacity>

      {result !== null && (
        <View style={styles.resultCard}>
          <Text style={styles.resultTitle}>📊 Calcite Saturation Index</Text>
          <Text style={[styles.resultAmount, { color: getCSIColor(result) }]}>
            {result}
          </Text>
          <Text style={[styles.resultInterpretation, { color: getCSIColor(result) }]}>
            {interpretation}
          </Text>
          
          <View style={styles.scaleBox}>
            <Text style={styles.scaleTitle}>CSI Scale Reference:</Text>
            <View style={styles.scaleItem}>
              <View style={[styles.scaleIndicator, { backgroundColor: '#f44336' }]} />
              <Text style={styles.scaleText}>{'< -0.3: Corrosive'}</Text>
            </View>
            <View style={styles.scaleItem}>
              <View style={[styles.scaleIndicator, { backgroundColor: '#ff9800' }]} />
              <Text style={styles.scaleText}>-0.3 to 0: Slightly corrosive</Text>
            </View>
            <View style={styles.scaleItem}>
              <View style={[styles.scaleIndicator, { backgroundColor: '#4caf50' }]} />
              <Text style={styles.scaleText}>0 to 0.3: Balanced (ideal)</Text>
            </View>
            <View style={styles.scaleItem}>
              <View style={[styles.scaleIndicator, { backgroundColor: '#ff9800' }]} />
              <Text style={styles.scaleText}>0.3 to 0.5: Slightly scaling</Text>
            </View>
            <View style={styles.scaleItem}>
              <View style={[styles.scaleIndicator, { backgroundColor: '#f44336' }]} />
              <Text style={styles.scaleText}>{'>0.5: Scaling'}</Text>
            </View>
          </View>
        </View>
      )}

      <View style={styles.infoCard}>
        <Text style={styles.infoTitle}>💡 About CSI</Text>
        <Text style={styles.infoText}>
          The Calcite Saturation Index predicts whether your pool water will:{'\n\n'}
          • Dissolve calcium from plaster (corrosive){'\n'}
          • Deposit calcium scale on surfaces (scaling){'\n'}
          • Remain balanced and stable{'\n\n'}
          CSI is most sensitive to pH changes. Small pH adjustments can significantly impact the index.
        </Text>
      </View>

      <View style={styles.actionCard}>
        <Text style={styles.actionTitle}>🔧 CSI Adjustment Guide</Text>
        
        <View style={styles.actionSection}>
          <Text style={styles.actionSubtitle}>If CSI is too negative (corrosive):</Text>
          <Text style={styles.actionText}>
            • Raise pH slightly{'\n'}
            • Increase calcium hardness{'\n'}
            • Increase total alkalinity{'\n'}
            • Lower temperature (if possible)
          </Text>
        </View>

        <View style={styles.actionSection}>
          <Text style={styles.actionSubtitle}>If CSI is too positive (scaling):</Text>
          <Text style={styles.actionText}>
            • Lower pH slightly{'\n'}
            • Reduce calcium hardness (partial drain/refill){'\n'}
            • Reduce total alkalinity{'\n'}
            • Lower water temperature
          </Text>
        </View>

        <View style={styles.actionSection}>
          <Text style={styles.actionSubtitle}>Priority adjustments:</Text>
          <Text style={styles.actionText}>
            1. pH (most impact on CSI){'\n'}
            2. Total Alkalinity{'\n'}
            3. Calcium Hardness{'\n'}
            4. Temperature (if controllable)
          </Text>
        </View>
      </View>

      <View style={styles.warningCard}>
        <Text style={styles.warningTitle}>⚠️ Important Notes</Text>
        <Text style={styles.warningText}>
          • CSI is most relevant for plaster pools{'\n'}
          • Vinyl pools are more tolerant of CSI variations{'\n'}
          • Fiberglass pools have different considerations{'\n'}
          • Test water chemistry before calculating CSI{'\n'}
          • CSI is a prediction tool, not an absolute rule{'\n'}
          • Consider pool surface type when interpreting results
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
    color: '#E91E63',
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
  presetButton: {
    backgroundColor: '#E91E63',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 6,
    alignSelf: 'flex-start',
    marginBottom: 15,
  },
  presetButtonText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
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
  calculateButton: {
    margin: 20,
    backgroundColor: '#E91E63',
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
    borderLeftColor: '#E91E63',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 3.84,
    elevation: 5,
  },
  resultTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#E91E63',
    marginBottom: 10,
  },
  resultAmount: {
    fontSize: 32,
    fontWeight: 'bold',
    marginBottom: 10,
  },
  resultInterpretation: {
    fontSize: 18,
    fontWeight: '600',
    marginBottom: 20,
  },
  scaleBox: {
    padding: 15,
    backgroundColor: '#f5f5f5',
    borderRadius: 8,
  },
  scaleTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 10,
  },
  scaleItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 6,
  },
  scaleIndicator: {
    width: 12,
    height: 12,
    borderRadius: 6,
    marginRight: 10,
  },
  scaleText: {
    fontSize: 14,
    color: '#666',
  },
  infoCard: {
    margin: 20,
    padding: 20,
    backgroundColor: '#fce4ec',
    borderRadius: 12,
    borderLeftWidth: 4,
    borderLeftColor: '#E91E63',
  },
  infoTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#C2185B',
    marginBottom: 10,
  },
  infoText: {
    fontSize: 14,
    color: '#C2185B',
    lineHeight: 20,
  },
  actionCard: {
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
  actionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 15,
  },
  actionSection: {
    marginBottom: 15,
  },
  actionSubtitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#E91E63',
    marginBottom: 5,
  },
  actionText: {
    fontSize: 14,
    color: '#666',
    lineHeight: 18,
  },
  warningCard: {
    margin: 20,
    padding: 20,
    backgroundColor: '#fff3e0',
    borderRadius: 12,
    borderLeftWidth: 4,
    borderLeftColor: '#ff9800',
  },
  warningTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#F57C00',
    marginBottom: 10,
  },
  warningText: {
    fontSize: 14,
    color: '#F57C00',
    lineHeight: 20,
  },
}); 