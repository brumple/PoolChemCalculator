import React, { useEffect, useState } from 'react';
import { StatusBar } from 'expo-status-bar';
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  TouchableOpacity,
  BackHandler,
} from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import ChlorineCalculator from './components/ChlorineCalculator';
import PHCalculator from './components/PHCalculator';
import AlkalinityCalculator from './components/AlkalinityCalculator';
import CalciumCalculator from './components/CalciumCalculator';
import SaltCalculator from './components/SaltCalculator';
import VolumeCalculator from './components/VolumeCalculator';
import CSICalculator from './components/CSICalculator';
import PoolSettings from './components/PoolSettings';
import PoolLog from './components/PoolLog';

type CalculatorType = 
  | 'home'
  | 'chlorine'
  | 'ph'
  | 'alkalinity'
  | 'calcium'
  | 'salt'
  | 'volume'
  | 'csi'
  | 'settings'
  | 'log';

const calculators = [
  {
    id: 'chlorine' as CalculatorType,
    title: 'Chlorine Calculator',
    subtitle: 'Calculate chlorine additions',
    icon: '🧪',
    color: '#4CAF50',
  },
  {
    id: 'ph' as CalculatorType,
    title: 'pH Calculator',
    subtitle: 'Adjust pH levels',
    icon: '⚖️',
    color: '#2196F3',
  },
  {
    id: 'alkalinity' as CalculatorType,
    title: 'Alkalinity Calculator',
    subtitle: 'Total alkalinity adjustments',
    icon: '🔬',
    color: '#FF9800',
  },
  {
    id: 'calcium' as CalculatorType,
    title: 'Calcium Calculator',
    subtitle: 'Calcium hardness levels',
    icon: '🧊',
    color: '#9C27B0',
  },
  {
    id: 'salt' as CalculatorType,
    title: 'Salt Calculator',
    subtitle: 'For salt water generators',
    icon: '🧂',
    color: '#607D8B',
  },
  {
    id: 'volume' as CalculatorType,
    title: 'Pool Volume',
    subtitle: 'Calculate pool volume',
    icon: '📏',
    color: '#795548',
  },
  {
    id: 'csi' as CalculatorType,
    title: 'CSI Calculator',
    subtitle: 'Saturation index',
    icon: '📊',
    color: '#E91E63',
  },
  {
    id: 'settings' as CalculatorType,
    title: 'Pool Settings',
    subtitle: 'Configure pool information',
    icon: '⚙️',
    color: '#FF5722',
  },
  {
    id: 'log' as CalculatorType,
    title: 'Pool Log',
    subtitle: 'Track maintenance history',
    icon: '📋',
    color: '#009688',
  },
];

export default function App() {
  const [currentCalculator, setCurrentCalculator] = useState<CalculatorType>('home');

  // Android back button returns to the home screen instead of closing the app
  useEffect(() => {
    if (currentCalculator === 'home') return;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      setCurrentCalculator('home');
      return true;
    });
    return () => subscription.remove();
  }, [currentCalculator]);

  const renderCalculator = () => {
    switch (currentCalculator) {
      case 'chlorine':
        return <ChlorineCalculator onBack={() => setCurrentCalculator('home')} />;
      case 'ph':
        return <PHCalculator onBack={() => setCurrentCalculator('home')} />;
      case 'alkalinity':
        return <AlkalinityCalculator onBack={() => setCurrentCalculator('home')} />;
      case 'calcium':
        return <CalciumCalculator onBack={() => setCurrentCalculator('home')} />;
      case 'salt':
        return <SaltCalculator onBack={() => setCurrentCalculator('home')} />;
      case 'volume':
        return <VolumeCalculator onBack={() => setCurrentCalculator('home')} />;
      case 'csi':
        return <CSICalculator onBack={() => setCurrentCalculator('home')} />;
      case 'settings':
        return <PoolSettings onBack={() => setCurrentCalculator('home')} />;
      case 'log':
        return <PoolLog onBack={() => setCurrentCalculator('home')} />;
      default:
        return renderHome();
    }
  };

  const renderHome = () => (
    <ScrollView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Pool Calculator</Text>
        <Text style={styles.subtitle}>Professional pool chemistry calculations</Text>
      </View>

      <View style={styles.infoCard}>
        <Text style={styles.infoTitle}>💡 Quick Tips</Text>
        <Text style={styles.infoText}>
          • Test your pool water regularly{'\n'}
          • Add chemicals in the evening{'\n'}
          • Always add acid to water, never water to acid{'\n'}
          • Keep your CYA between 30-50 ppm for best results
        </Text>
      </View>

      <View style={styles.calculatorGrid}>
        {calculators.map((calc) => (
          <TouchableOpacity
            key={calc.id}
            style={[styles.calculatorCard, { borderLeftColor: calc.color }]}
            onPress={() => setCurrentCalculator(calc.id)}
          >
            <View style={styles.calculatorIcon}>
              <Text style={styles.iconText}>{calc.icon}</Text>
            </View>
            <View style={styles.calculatorInfo}>
              <Text style={styles.calculatorTitle}>{calc.title}</Text>
              <Text style={styles.calculatorSubtitle}>{calc.subtitle}</Text>
            </View>
            <Text style={[styles.arrow, { color: calc.color }]}>→</Text>
          </TouchableOpacity>
        ))}
      </View>

      <View style={styles.footer}>
        <Text style={styles.footerText}>
          Based on TroubleFreePool calculations{'\n'}
          Always follow chemical manufacturer instructions
        </Text>
      </View>
    </ScrollView>
  );

  return (
    <SafeAreaProvider>
      <SafeAreaView style={styles.safeArea}>
        {renderCalculator()}
        <StatusBar style="dark" />
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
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
  title: {
    fontSize: 32,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 5,
  },
  subtitle: {
    fontSize: 16,
    color: '#666',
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
  calculatorGrid: {
    padding: 20,
    paddingTop: 0,
  },
  calculatorCard: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 20,
    marginBottom: 15,
    flexDirection: 'row',
    alignItems: 'center',
    borderLeftWidth: 4,
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.1,
    shadowRadius: 3.84,
    elevation: 5,
  },
  calculatorIcon: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: '#f8f9fa',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 15,
  },
  iconText: {
    fontSize: 24,
  },
  calculatorInfo: {
    flex: 1,
  },
  calculatorTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 2,
  },
  calculatorSubtitle: {
    fontSize: 14,
    color: '#666',
  },
  arrow: {
    fontSize: 20,
    fontWeight: 'bold',
  },
  footer: {
    padding: 20,
    paddingTop: 0,
  },
  footerText: {
    fontSize: 12,
    color: '#999',
    textAlign: 'center',
    lineHeight: 16,
  },
});
