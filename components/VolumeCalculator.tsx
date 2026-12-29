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
  calculateRectangularVolume,
  calculateRoundVolume,
  calculateOvalVolume,
} from '../utils/poolCalculations';
import { parseNumber } from '../utils/parse';

interface Props {
  onBack: () => void;
}

export default function VolumeCalculator({ onBack }: Props) {
  const [poolShape, setPoolShape] = useState<'rectangular' | 'round' | 'oval'>('rectangular');
  const [length, setLength] = useState('');
  const [width, setWidth] = useState('');
  const [diameter, setDiameter] = useState('');
  const [shallowEnd, setShallowEnd] = useState('');
  const [deepEnd, setDeepEnd] = useState('');
  const [result, setResult] = useState<number | null>(null);

  const handleCalculate = () => {
    const shallowEndNum = parseNumber(shallowEnd);
    const deepEndNum = parseNumber(deepEnd);

    if (!shallowEndNum || !deepEndNum) {
      Alert.alert('Error', 'Please enter shallow and deep end depths');
      return;
    }

    if (shallowEndNum <= 0 || deepEndNum <= 0) {
      Alert.alert('Error', 'Please enter positive depth values');
      return;
    }

    const avgDepth = (shallowEndNum + deepEndNum) / 2;
    let volume = 0;

    switch (poolShape) {
      case 'rectangular':
        const lengthNum = parseNumber(length);
        const widthNum = parseNumber(width);
        if (!lengthNum || !widthNum) {
          Alert.alert('Error', 'Please enter length and width');
          return;
        }
        if (lengthNum <= 0 || widthNum <= 0) {
          Alert.alert('Error', 'Please enter positive length and width values');
          return;
        }
        volume = calculateRectangularVolume(lengthNum, widthNum, avgDepth);
        break;

      case 'round':
        const diameterNum = parseNumber(diameter);
        if (!diameterNum) {
          Alert.alert('Error', 'Please enter diameter');
          return;
        }
        if (diameterNum <= 0) {
          Alert.alert('Error', 'Please enter positive diameter value');
          return;
        }
        volume = calculateRoundVolume(diameterNum, avgDepth);
        break;

      case 'oval':
        const lengthNumOval = parseNumber(length);
        const widthNumOval = parseNumber(width);
        if (!lengthNumOval || !widthNumOval) {
          Alert.alert('Error', 'Please enter length and width');
          return;
        }
        if (lengthNumOval <= 0 || widthNumOval <= 0) {
          Alert.alert('Error', 'Please enter positive length and width values');
          return;
        }
        volume = calculateOvalVolume(lengthNumOval, widthNumOval, avgDepth);
        break;
    }

    setResult(Math.round(volume));
  };

  const renderShapeInputs = () => {
    switch (poolShape) {
      case 'rectangular':
        return (
          <>
            <View style={styles.inputGroup}>
              <Text style={styles.label}>Length (feet)</Text>
              <TextInput
                style={styles.input}
                value={length}
                onChangeText={setLength}
                keyboardType="numeric"
                placeholder="e.g., 32"
              />
            </View>
            <View style={styles.inputGroup}>
              <Text style={styles.label}>Width (feet)</Text>
              <TextInput
                style={styles.input}
                value={width}
                onChangeText={setWidth}
                keyboardType="numeric"
                placeholder="e.g., 16"
              />
            </View>
          </>
        );

      case 'round':
        return (
          <View style={styles.inputGroup}>
            <Text style={styles.label}>Diameter (feet)</Text>
            <TextInput
              style={styles.input}
              value={diameter}
              onChangeText={setDiameter}
              keyboardType="numeric"
              placeholder="e.g., 24"
            />
          </View>
        );

      case 'oval':
        return (
          <>
            <View style={styles.inputGroup}>
              <Text style={styles.label}>Length (feet)</Text>
              <TextInput
                style={styles.input}
                value={length}
                onChangeText={setLength}
                keyboardType="numeric"
                placeholder="e.g., 32"
              />
            </View>
            <View style={styles.inputGroup}>
              <Text style={styles.label}>Width (feet)</Text>
              <TextInput
                style={styles.input}
                value={width}
                onChangeText={setWidth}
                keyboardType="numeric"
                placeholder="e.g., 16"
              />
            </View>
          </>
        );
    }
  };

  return (
    <ScrollView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={onBack} style={styles.backButton}>
          <Text style={styles.backText}>← Back</Text>
        </TouchableOpacity>
        <Text style={styles.title}>Pool Volume Calculator</Text>
        <Text style={styles.subtitle}>Calculate your pool's volume in gallons</Text>
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Pool Shape</Text>
        
        <View style={styles.shapeSelector}>
          <TouchableOpacity 
            style={[styles.shapeButton, poolShape === 'rectangular' && styles.shapeButtonActive]} 
            onPress={() => setPoolShape('rectangular')}
          >
            <Text style={styles.shapeIcon}>⬜</Text>
            <Text style={[styles.shapeText, poolShape === 'rectangular' && styles.shapeTextActive]}>
              Rectangular
            </Text>
          </TouchableOpacity>
          
          <TouchableOpacity 
            style={[styles.shapeButton, poolShape === 'round' && styles.shapeButtonActive]} 
            onPress={() => setPoolShape('round')}
          >
            <Text style={styles.shapeIcon}>⭕</Text>
            <Text style={[styles.shapeText, poolShape === 'round' && styles.shapeTextActive]}>
              Round
            </Text>
          </TouchableOpacity>
          
          <TouchableOpacity 
            style={[styles.shapeButton, poolShape === 'oval' && styles.shapeButtonActive]} 
            onPress={() => setPoolShape('oval')}
          >
            <Text style={styles.shapeIcon}>⏺️</Text>
            <Text style={[styles.shapeText, poolShape === 'oval' && styles.shapeTextActive]}>
              Oval
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Pool Dimensions</Text>
        
        {renderShapeInputs()}

        <View style={styles.depthSection}>
          <Text style={styles.sectionTitle}>Pool Depth</Text>
          <View style={styles.depthRow}>
            <View style={styles.depthInput}>
              <Text style={styles.label}>Shallow End (feet)</Text>
              <TextInput
                style={styles.input}
                value={shallowEnd}
                onChangeText={setShallowEnd}
                keyboardType="numeric"
                placeholder="e.g., 3.5"
              />
            </View>
            <View style={styles.depthInput}>
              <Text style={styles.label}>Deep End (feet)</Text>
              <TextInput
                style={styles.input}
                value={deepEnd}
                onChangeText={setDeepEnd}
                keyboardType="numeric"
                placeholder="e.g., 8.5"
              />
            </View>
          </View>
          <Text style={styles.hint}>
            Average depth will be calculated: {
              shallowEnd && deepEnd 
                ? `(${shallowEnd} + ${deepEnd}) ÷ 2 = ${(((parseNumber(shallowEnd) ?? 0) + (parseNumber(deepEnd) ?? 0)) / 2).toFixed(1)} feet`
                : '(shallow + deep) ÷ 2'
            }
          </Text>
        </View>
      </View>

      <TouchableOpacity style={styles.calculateButton} onPress={handleCalculate}>
        <Text style={styles.calculateButtonText}>Calculate Volume</Text>
      </TouchableOpacity>

      {result && (
        <View style={styles.resultCard}>
          <Text style={styles.resultTitle}>📏 Pool Volume</Text>
          <Text style={styles.resultAmount}>
            {result.toLocaleString()} gallons
          </Text>
          <Text style={styles.resultSubtext}>
            {(result / 1000).toFixed(1)}K gallons
          </Text>
          
          <View style={styles.conversionBox}>
            <Text style={styles.conversionTitle}>Volume Conversions:</Text>
            <Text style={styles.conversionText}>
              • {Math.round(result * 3.78541)} liters{'\n'}
              • {Math.round(result / 7.48)} cubic feet{'\n'}
              • {(result / 1000).toFixed(1)} thousand gallons
            </Text>
          </View>
        </View>
      )}

      <View style={styles.infoCard}>
        <Text style={styles.infoTitle}>💡 Volume Tips</Text>
        <Text style={styles.infoText}>
          • Most pool chemicals are dosed per 10,000 gallons{'\n'}
          • Accurate volume is crucial for proper chemical dosing{'\n'}
          • For irregularly shaped pools, break into sections{'\n'}
          • Consider spa volume separately if heated differently{'\n'}
          • Water level affects volume - measure at normal level
        </Text>
      </View>

      <View style={styles.formulaCard}>
        <Text style={styles.formulaTitle}>📐 Volume Formulas</Text>
        <View style={styles.formulaSection}>
          <Text style={styles.formulaSubtitle}>Rectangular:</Text>
          <Text style={styles.formulaText}>Length × Width × Avg Depth × 7.5</Text>
        </View>
        <View style={styles.formulaSection}>
          <Text style={styles.formulaSubtitle}>Round:</Text>
          <Text style={styles.formulaText}>π × (Diameter ÷ 2)² × Avg Depth × 7.5</Text>
        </View>
        <View style={styles.formulaSection}>
          <Text style={styles.formulaSubtitle}>Oval:</Text>
          <Text style={styles.formulaText}>Length × Width × Avg Depth × 5.9</Text>
        </View>
        <Text style={styles.formulaNote}>
          7.5 = gallons per cubic foot{'\n'}
          5.9 = oval pool factor
        </Text>
      </View>

      <View style={styles.exampleCard}>
        <Text style={styles.exampleTitle}>📊 Common Pool Sizes</Text>
        <View style={styles.exampleItem}>
          <Text style={styles.exampleLabel}>16' x 32' Rectangle (3-8 ft)</Text>
          <Text style={styles.exampleValue}>21,000 gal</Text>
        </View>
        <View style={styles.exampleItem}>
          <Text style={styles.exampleLabel}>18' x 36' Rectangle (3-8 ft)</Text>
          <Text style={styles.exampleValue}>26,600 gal</Text>
        </View>
        <View style={styles.exampleItem}>
          <Text style={styles.exampleLabel}>20' x 40' Rectangle (3-8 ft)</Text>
          <Text style={styles.exampleValue}>33,000 gal</Text>
        </View>
        <View style={styles.exampleItem}>
          <Text style={styles.exampleLabel}>24' Round Above Ground (4 ft)</Text>
          <Text style={styles.exampleValue}>13,600 gal</Text>
        </View>
        <View style={styles.exampleItem}>
          <Text style={styles.exampleLabel}>27' Round Above Ground (4 ft)</Text>
          <Text style={styles.exampleValue}>17,200 gal</Text>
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
    color: '#795548',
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
  shapeSelector: {
    flexDirection: 'row',
    gap: 10,
  },
  shapeButton: {
    flex: 1,
    borderWidth: 2,
    borderColor: '#795548',
    borderRadius: 8,
    padding: 15,
    alignItems: 'center',
  },
  shapeButtonActive: {
    backgroundColor: '#795548',
  },
  shapeIcon: {
    fontSize: 24,
    marginBottom: 5,
  },
  shapeText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#795548',
  },
  shapeTextActive: {
    color: '#fff',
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
  depthSection: {
    marginTop: 10,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 15,
  },
  depthRow: {
    flexDirection: 'row',
    gap: 15,
  },
  depthInput: {
    flex: 1,
  },
  hint: {
    fontSize: 12,
    color: '#666',
    marginTop: 8,
    fontStyle: 'italic',
  },
  calculateButton: {
    margin: 20,
    backgroundColor: '#795548',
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
    borderLeftColor: '#795548',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 3.84,
    elevation: 5,
  },
  resultTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#795548',
    marginBottom: 10,
  },
  resultAmount: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 5,
  },
  resultSubtext: {
    fontSize: 16,
    color: '#666',
    marginBottom: 15,
  },
  conversionBox: {
    padding: 15,
    backgroundColor: '#f5f5f5',
    borderRadius: 8,
  },
  conversionTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 8,
  },
  conversionText: {
    fontSize: 14,
    color: '#666',
    lineHeight: 20,
  },
  infoCard: {
    margin: 20,
    padding: 20,
    backgroundColor: '#efebe9',
    borderRadius: 12,
    borderLeftWidth: 4,
    borderLeftColor: '#795548',
  },
  infoTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#5D4037',
    marginBottom: 10,
  },
  infoText: {
    fontSize: 14,
    color: '#5D4037',
    lineHeight: 20,
  },
  formulaCard: {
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
  formulaTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 15,
  },
  formulaSection: {
    marginBottom: 10,
  },
  formulaSubtitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#795548',
    marginBottom: 2,
  },
  formulaText: {
    fontSize: 14,
    color: '#666',
    fontFamily: 'monospace',
  },
  formulaNote: {
    fontSize: 12,
    color: '#999',
    marginTop: 10,
    fontStyle: 'italic',
  },
  exampleCard: {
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
  exampleTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 15,
  },
  exampleItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 10,
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  exampleLabel: {
    fontSize: 14,
    color: '#333',
    flex: 1,
  },
  exampleValue: {
    fontSize: 14,
    color: '#795548',
    fontWeight: '600',
  },
}); 