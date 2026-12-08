import React from 'react';
import { StyleSheet, Text, TouchableOpacity } from 'react-native';
import { COLORS, RADIUS, SPACING, TOUCH_TARGET } from '../theme/tokens';

function StopChip({ stop, selected, roleLabel, onSelect }) {
  return (
    <TouchableOpacity
      style={[styles.stopBtn, selected && styles.stopSelected]}
      onPress={() => onSelect(stop.stopId)}
      activeOpacity={0.75}
      accessibilityRole="button"
      accessibilityLabel={`${roleLabel} ${stop.stopName}`}
      accessibilityState={{ selected }}
    >
      <Text
        style={selected ? styles.stopTextSelected : styles.stopText}
        numberOfLines={2}
      >
        {stop.stopName}
      </Text>
    </TouchableOpacity>
  );
}

export default React.memo(StopChip);

const styles = StyleSheet.create({
  stopBtn: {
    minHeight: TOUCH_TARGET.minHeight,
    width: '48.5%',
    justifyContent: 'center',
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surface,
  },
  stopSelected: {
    backgroundColor: COLORS.secondary,
    borderColor: COLORS.secondary,
  },
  stopText: {
    color: COLORS.textPrimary,
    fontSize: 14,
    fontWeight: '600',
    textAlign: 'center',
  },
  stopTextSelected: {
    color: COLORS.textInverse,
    fontSize: 14,
    fontWeight: '700',
    textAlign: 'center',
  },
});
