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
import { getPoolSettings, savePoolSettings, PoolSettings, volumeInGallons } from '../utils/storage';
import { parseNumber, rangeError } from '../utils/parse';

interface Props {
  onBack: () => void;
}

export default function PoolSettingsComponent({ onBack }: Props) {
  const [poolType, setPoolType] = useState<PoolSettings['poolType']>('vinyl');
  const [volume, setVolume] = useState('');
  const [units, setUnits] = useState<PoolSettings['units']>('gallons');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadSettings();
  }, []);

  const loadSettings = async () => {
    try {
      const settings = await getPoolSettings();
      if (settings) {
        setPoolType(settings.poolType);
        setVolume(settings.volume.toString());
        setUnits(settings.units);
      }
    } catch (error) {
      console.error('Error loading settings:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    const volumeNum = parseNumber(volume);
    // Range limits are in gallons; convert liters before checking
    const gallons = volumeNum === null ? null : volumeInGallons({ poolType, volume: volumeNum, units });
    const error = rangeError('volume', gallons);
    if (error || volumeNum === null) {
      Alert.alert('Check Pool Volume', error ?? 'Please enter your pool volume.');
      return;
    }

    try {
      const settings: PoolSettings = {
        poolType,
        volume: volumeNum,
        units,
      };
      
      await savePoolSettings(settings);
      Alert.alert(
        'Settings Saved',
        'Pool settings have been saved successfully!',
        [{ text: 'OK', onPress: onBack }]
      );
    } catch (error) {
      Alert.alert('Error', 'Failed to save settings. Please try again.');
      console.error('Save error:', error);
    }
  };

  const poolTypeOptions = [
    { value: 'vinyl', label: 'Vinyl Liner', description: 'Flexible liner pools' },
    { value: 'fiberglass', label: 'Fiberglass', description: 'Pre-formed shells' },
    { value: 'plaster', label: 'Plaster', description: 'Traditional concrete' },
    { value: 'gunite', label: 'Gunite/Shotcrete', description: 'Sprayed concrete' },
  ] as const;

  const unitOptions = [
    { value: 'gallons', label: 'Gallons (US)', description: 'Standard US measurement' },
    { value: 'liters', label: 'Liters', description: 'Metric measurement' },
  ] as const;

  if (loading) {
    return (
      <View style={[styles.container, styles.centered]}>
        <Text style={styles.loadingText}>Loading settings...</Text>
      </View>
    );
  }

  return (
    <ScrollView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={onBack} style={styles.backButton}>
          <Text style={styles.backText}>← Back</Text>
        </TouchableOpacity>
        <Text style={styles.title}>Pool Settings</Text>
        <Text style={styles.subtitle}>Configure your pool information</Text>
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Pool Type</Text>
        <Text style={styles.cardDescription}>
          Select your pool surface type for accurate chemical calculations
        </Text>
        
        {poolTypeOptions.map((option) => (
          <TouchableOpacity
            key={option.value}
            style={[
              styles.optionButton,
              poolType === option.value && styles.selectedOption,
            ]}
            onPress={() => setPoolType(option.value)}
          >
            <View style={styles.optionContent}>
              <Text style={[
                styles.optionTitle,
                poolType === option.value && styles.selectedText,
              ]}>
                {option.label}
              </Text>
              <Text style={[
                styles.optionDescription,
                poolType === option.value && styles.selectedDescription,
              ]}>
                {option.description}
              </Text>
            </View>
            {poolType === option.value && (
              <Text style={styles.checkmark}>✓</Text>
            )}
          </TouchableOpacity>
        ))}
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Pool Volume</Text>
        <Text style={styles.cardDescription}>
          Enter your total pool volume including spa if connected
        </Text>
        
        <View style={styles.inputRow}>
          <TextInput
            style={[styles.input, styles.volumeInput]}
            value={volume}
            onChangeText={setVolume}
            keyboardType="numeric"
            placeholder="e.g., 28000"
          />
          <View style={styles.unitSelector}>
            {unitOptions.map((option) => (
              <TouchableOpacity
                key={option.value}
                style={[
                  styles.unitButton,
                  units === option.value && styles.selectedUnit,
                ]}
                onPress={() => setUnits(option.value)}
              >
                <Text style={[
                  styles.unitText,
                  units === option.value && styles.selectedUnitText,
                ]}>
                  {option.value}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>
        
        <Text style={styles.hint}>
          💡 Use the Volume Calculator if you need to calculate your pool volume
        </Text>
      </View>

      <TouchableOpacity style={styles.saveButton} onPress={handleSave}>
        <Text style={styles.saveButtonText}>Save Settings</Text>
      </TouchableOpacity>

      <View style={styles.infoCard}>
        <Text style={styles.infoTitle}>📋 Why Settings Matter</Text>
        <Text style={styles.infoText}>
          • Pool type affects chemical requirements{'\n'}
          • Accurate volume ensures proper dosing{'\n'}
          • Settings are used across all calculators{'\n'}
          • Data is stored securely on your device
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
  centered: {
    justifyContent: 'center',
    alignItems: 'center',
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
  loadingText: {
    fontSize: 18,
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
    marginBottom: 8,
  },
  cardDescription: {
    fontSize: 14,
    color: '#666',
    marginBottom: 15,
    lineHeight: 20,
  },
  optionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 15,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#ddd',
    marginBottom: 10,
    backgroundColor: '#fafafa',
  },
  selectedOption: {
    backgroundColor: '#e8f5e8',
    borderColor: '#4CAF50',
  },
  optionContent: {
    flex: 1,
  },
  optionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
    marginBottom: 2,
  },
  optionDescription: {
    fontSize: 12,
    color: '#666',
  },
  selectedText: {
    color: '#2e7d32',
  },
  selectedDescription: {
    color: '#388e3c',
  },
  checkmark: {
    fontSize: 18,
    color: '#4CAF50',
    fontWeight: 'bold',
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  input: {
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
    backgroundColor: '#fafafa',
  },
  volumeInput: {
    flex: 1,
  },
  unitSelector: {
    flexDirection: 'row',
    borderRadius: 8,
    backgroundColor: '#f0f0f0',
    padding: 2,
  },
  unitButton: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 6,
  },
  selectedUnit: {
    backgroundColor: '#4CAF50',
  },
  unitText: {
    fontSize: 14,
    color: '#666',
    fontWeight: '600',
  },
  selectedUnitText: {
    color: '#fff',
  },
  hint: {
    fontSize: 12,
    color: '#666',
    marginTop: 8,
  },
  saveButton: {
    margin: 20,
    backgroundColor: '#4CAF50',
    padding: 16,
    borderRadius: 12,
    alignItems: 'center',
  },
  saveButtonText: {
    color: '#fff',
    fontSize: 18,
    fontWeight: 'bold',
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
}); 