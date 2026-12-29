import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  Alert,
  Modal,
} from 'react-native';
import {
  getPoolLogs,
  savePoolLog,
  deletePoolLog,
  createLogEntry,
  LogEntry,
} from '../utils/storage';
import { isBlank, parseNumber, rangeError } from '../utils/parse';

interface Props {
  onBack: () => void;
}

export default function PoolLog({ onBack }: Props) {
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAddModal, setShowAddModal] = useState(false);

  useEffect(() => {
    loadLogs();
  }, []);

  const loadLogs = async () => {
    try {
      const logData = await getPoolLogs();
      setLogs(logData);
    } catch (error) {
      console.error('Error loading logs:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteLog = (logId: string) => {
    Alert.alert(
      'Delete Log Entry',
      'Are you sure you want to delete this log entry?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await deletePoolLog(logId);
              await loadLogs();
            } catch (error) {
              Alert.alert('Error', 'Failed to delete log entry');
            }
          },
        },
      ]
    );
  };

  const formatTimestamp = (timestamp: number) => {
    const date = new Date(timestamp);
    return date.toLocaleDateString() + ' ' + date.toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const renderMeasurement = (label: string, value: number | undefined, unit: string) => {
    if (value == null) return null; // older entries may contain null
    return (
      <View style={styles.measurementItem}>
        <Text style={styles.measurementLabel}>{label}:</Text>
        <Text style={styles.measurementValue}>{value} {unit}</Text>
      </View>
    );
  };

  const renderLogEntry = (log: LogEntry) => (
    <View key={log.id} style={styles.logCard}>
      <View style={styles.logHeader}>
        <Text style={styles.logDate}>{formatTimestamp(log.timestamp)}</Text>
        <TouchableOpacity
          onPress={() => handleDeleteLog(log.id)}
          style={styles.deleteButton}
        >
          <Text style={styles.deleteText}>×</Text>
        </TouchableOpacity>
      </View>

      {Object.keys(log.measurements).length > 0 && (
        <View style={styles.measurementsSection}>
          <Text style={styles.sectionTitle}>📊 Measurements</Text>
          <View style={styles.measurementsGrid}>
            {renderMeasurement('FC', log.measurements.fc, 'ppm')}
            {renderMeasurement('CC', log.measurements.cc, 'ppm')}
            {renderMeasurement('TC', log.measurements.tc, 'ppm')}
            {renderMeasurement('pH', log.measurements.ph, '')}
            {renderMeasurement('TA', log.measurements.ta, 'ppm')}
            {renderMeasurement('CH', log.measurements.ch, 'ppm')}
            {renderMeasurement('CYA', log.measurements.cya, 'ppm')}
            {renderMeasurement('Salt', log.measurements.salt, 'ppm')}
            {renderMeasurement('Temp', log.measurements.temperature, '°F')}
          </View>
        </View>
      )}

      {log.additions.length > 0 && (
        <View style={styles.additionsSection}>
          <Text style={styles.sectionTitle}>🧪 Chemical Additions</Text>
          {log.additions.map((addition, index) => (
            <View key={index} style={styles.additionItem}>
              <Text style={styles.additionChemical}>{addition.chemical}</Text>
              <Text style={styles.additionAmount}>
                {addition.amount} {addition.unit}
              </Text>
              <Text style={styles.additionReason}>{addition.reason}</Text>
            </View>
          ))}
        </View>
      )}

      {log.notes && (
        <View style={styles.notesSection}>
          <Text style={styles.sectionTitle}>📝 Notes</Text>
          <Text style={styles.notesText}>{log.notes}</Text>
        </View>
      )}
    </View>
  );

  if (loading) {
    return (
      <View style={[styles.container, styles.centered]}>
        <Text style={styles.loadingText}>Loading logs...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={onBack} style={styles.backButton}>
          <Text style={styles.backText}>← Back</Text>
        </TouchableOpacity>
        <Text style={styles.title}>Pool Log</Text>
        <Text style={styles.subtitle}>Track your pool maintenance history</Text>
      </View>

      <View style={styles.actionBar}>
        <TouchableOpacity
          style={styles.addButton}
          onPress={() => setShowAddModal(true)}
        >
          <Text style={styles.addButtonText}>+ Add Log Entry</Text>
        </TouchableOpacity>
      </View>

      <ScrollView style={styles.scrollContainer}>
        {logs.length === 0 ? (
          <View style={styles.emptyState}>
            <Text style={styles.emptyTitle}>📋 No Log Entries</Text>
            <Text style={styles.emptyText}>
              Start tracking your pool maintenance by adding your first log entry.
            </Text>
          </View>
        ) : (
          <View style={styles.logsContainer}>
            {logs.map(renderLogEntry)}
          </View>
        )}
      </ScrollView>

      <AddLogModal
        visible={showAddModal}
        onClose={() => setShowAddModal(false)}
        onSave={async (newLog) => {
          try {
            await savePoolLog(newLog);
            await loadLogs();
            setShowAddModal(false);
          } catch (error) {
            Alert.alert('Error', 'Failed to save log entry');
          }
        }}
      />
    </View>
  );
}

interface AddLogModalProps {
  visible: boolean;
  onClose: () => void;
  onSave: (log: LogEntry) => void;
}

function AddLogModal({ visible, onClose, onSave }: AddLogModalProps) {
  const [measurements, setMeasurements] = useState({
    fc: '',
    cc: '',
    ph: '',
    ta: '',
    ch: '',
    cya: '',
    salt: '',
    temperature: '',
  });
  const [notes, setNotes] = useState('');

  const handleSave = () => {
    const parsedMeasurements: LogEntry['measurements'] = {};

    for (const [key, value] of Object.entries(measurements)) {
      if (isBlank(value)) continue;
      const field = key as keyof typeof measurements;
      const numValue = parseNumber(value);
      const error = rangeError(field, numValue);
      if (error || numValue === null) {
        Alert.alert('Check Your Readings', error ?? `Invalid value: ${value}`);
        return;
      }
      parsedMeasurements[field] = numValue;
    }

    if (Object.keys(parsedMeasurements).length === 0 && !notes.trim()) {
      Alert.alert('Error', 'Please enter at least one measurement or note');
      return;
    }

    const newLog = createLogEntry(parsedMeasurements, [], notes.trim() || undefined);
    onSave(newLog);
    
    // Reset form
    setMeasurements({
      fc: '',
      cc: '',
      ph: '',
      ta: '',
      ch: '',
      cya: '',
      salt: '',
      temperature: '',
    });
    setNotes('');
  };

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <View style={styles.modalContainer}>
        <View style={styles.modalHeader}>
          <TouchableOpacity onPress={onClose} style={styles.cancelButton}>
            <Text style={styles.cancelText}>Cancel</Text>
          </TouchableOpacity>
          <Text style={styles.modalTitle}>Add Log Entry</Text>
          <TouchableOpacity onPress={handleSave} style={styles.saveModalButton}>
            <Text style={styles.saveModalText}>Save</Text>
          </TouchableOpacity>
        </View>

        <ScrollView style={styles.modalContent}>
          <View style={styles.modalCard}>
            <Text style={styles.modalCardTitle}>Water Test Results</Text>
            
            <View style={styles.inputRow}>
              <View style={styles.inputCol}>
                <Text style={styles.inputLabel}>FC (ppm)</Text>
                <TextInput
                  style={styles.modalInput}
                  value={measurements.fc}
                  onChangeText={(text) => setMeasurements(prev => ({ ...prev, fc: text }))}
                  keyboardType="numeric"
                  placeholder="0.0"
                />
              </View>
              <View style={styles.inputCol}>
                <Text style={styles.inputLabel}>CC (ppm)</Text>
                <TextInput
                  style={styles.modalInput}
                  value={measurements.cc}
                  onChangeText={(text) => setMeasurements(prev => ({ ...prev, cc: text }))}
                  keyboardType="numeric"
                  placeholder="0.0"
                />
              </View>
            </View>

            <View style={styles.inputRow}>
              <View style={styles.inputCol}>
                <Text style={styles.inputLabel}>pH</Text>
                <TextInput
                  style={styles.modalInput}
                  value={measurements.ph}
                  onChangeText={(text) => setMeasurements(prev => ({ ...prev, ph: text }))}
                  keyboardType="numeric"
                  placeholder="7.2"
                />
              </View>
              <View style={styles.inputCol}>
                <Text style={styles.inputLabel}>TA (ppm)</Text>
                <TextInput
                  style={styles.modalInput}
                  value={measurements.ta}
                  onChangeText={(text) => setMeasurements(prev => ({ ...prev, ta: text }))}
                  keyboardType="numeric"
                  placeholder="80"
                />
              </View>
            </View>

            <View style={styles.inputRow}>
              <View style={styles.inputCol}>
                <Text style={styles.inputLabel}>CH (ppm)</Text>
                <TextInput
                  style={styles.modalInput}
                  value={measurements.ch}
                  onChangeText={(text) => setMeasurements(prev => ({ ...prev, ch: text }))}
                  keyboardType="numeric"
                  placeholder="200"
                />
              </View>
              <View style={styles.inputCol}>
                <Text style={styles.inputLabel}>CYA (ppm)</Text>
                <TextInput
                  style={styles.modalInput}
                  value={measurements.cya}
                  onChangeText={(text) => setMeasurements(prev => ({ ...prev, cya: text }))}
                  keyboardType="numeric"
                  placeholder="50"
                />
              </View>
            </View>

            <View style={styles.inputRow}>
              <View style={styles.inputCol}>
                <Text style={styles.inputLabel}>Salt (ppm)</Text>
                <TextInput
                  style={styles.modalInput}
                  value={measurements.salt}
                  onChangeText={(text) => setMeasurements(prev => ({ ...prev, salt: text }))}
                  keyboardType="numeric"
                  placeholder="3200"
                />
              </View>
              <View style={styles.inputCol}>
                <Text style={styles.inputLabel}>Temp (°F)</Text>
                <TextInput
                  style={styles.modalInput}
                  value={measurements.temperature}
                  onChangeText={(text) => setMeasurements(prev => ({ ...prev, temperature: text }))}
                  keyboardType="numeric"
                  placeholder="82"
                />
              </View>
            </View>
          </View>

          <View style={styles.modalCard}>
            <Text style={styles.modalCardTitle}>Notes</Text>
            <TextInput
              style={styles.notesInput}
              value={notes}
              onChangeText={setNotes}
              multiline
              numberOfLines={4}
              placeholder="Optional notes about pool condition, weather, etc."
            />
          </View>
        </ScrollView>
      </View>
    </Modal>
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
  actionBar: {
    padding: 20,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
  },
  addButton: {
    backgroundColor: '#4CAF50',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
  addButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  scrollContainer: {
    flex: 1,
  },
  emptyState: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 40,
  },
  emptyTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#666',
    marginBottom: 10,
  },
  emptyText: {
    fontSize: 16,
    color: '#999',
    textAlign: 'center',
    lineHeight: 22,
  },
  logsContainer: {
    padding: 20,
  },
  logCard: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 20,
    marginBottom: 15,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 3.84,
    elevation: 5,
  },
  logHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 15,
  },
  logDate: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
  },
  deleteButton: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: '#ffebee',
    justifyContent: 'center',
    alignItems: 'center',
  },
  deleteText: {
    fontSize: 20,
    color: '#f44336',
    fontWeight: 'bold',
  },
  measurementsSection: {
    marginBottom: 15,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
    marginBottom: 10,
  },
  measurementsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  measurementItem: {
    backgroundColor: '#f8f9fa',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 6,
    minWidth: 80,
  },
  measurementLabel: {
    fontSize: 12,
    color: '#666',
    fontWeight: '500',
  },
  measurementValue: {
    fontSize: 14,
    color: '#333',
    fontWeight: '600',
  },
  additionsSection: {
    marginBottom: 15,
  },
  additionItem: {
    backgroundColor: '#f0f8f0',
    padding: 12,
    borderRadius: 8,
    marginBottom: 8,
  },
  additionChemical: {
    fontSize: 14,
    fontWeight: '600',
    color: '#2e7d32',
  },
  additionAmount: {
    fontSize: 12,
    color: '#388e3c',
    marginTop: 2,
  },
  additionReason: {
    fontSize: 12,
    color: '#666',
    marginTop: 2,
  },
  notesSection: {
    marginBottom: 5,
  },
  notesText: {
    fontSize: 14,
    color: '#666',
    lineHeight: 20,
    fontStyle: 'italic',
  },

  // Modal styles
  modalContainer: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 20,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
  },
  cancelButton: {
    minWidth: 60,
  },
  cancelText: {
    fontSize: 16,
    color: '#666',
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
  },
  saveModalButton: {
    minWidth: 60,
    alignItems: 'flex-end',
  },
  saveModalText: {
    fontSize: 16,
    color: '#4CAF50',
    fontWeight: '600',
  },
  modalContent: {
    flex: 1,
  },
  modalCard: {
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
  modalCardTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 15,
  },
  inputRow: {
    flexDirection: 'row',
    gap: 15,
    marginBottom: 15,
  },
  inputCol: {
    flex: 1,
  },
  inputLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#333',
    marginBottom: 5,
  },
  modalInput: {
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
    backgroundColor: '#fafafa',
  },
  notesInput: {
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
    backgroundColor: '#fafafa',
    height: 100,
    textAlignVertical: 'top',
  },
}); 