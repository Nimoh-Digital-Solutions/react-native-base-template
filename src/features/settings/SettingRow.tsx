import React from 'react';
import { StyleSheet, Switch, Text, View } from 'react-native';
import { radius, spacing, typography } from '@/constants/theme';
import { useColors } from '@/hooks/useColors';

type SettingRowProps = {
  label: string;
  value: boolean;
  disabled?: boolean;
  onChange: (value: boolean) => void;
};

export function SettingRow({ label, value, disabled, onChange }: SettingRowProps) {
  const c = useColors();
  return (
    <View style={[s.row, { backgroundColor: c.surface.white }]}>
      <Text style={[s.label, { color: c.text.primary }]}>{label}</Text>
      <Switch
        value={value}
        onValueChange={onChange}
        disabled={disabled}
        accessibilityLabel={label}
        trackColor={{ true: c.brand.purple }}
      />
    </View>
  );
}

const s = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: spacing.md,
    borderRadius: radius.lg,
    marginBottom: spacing.sm,
  },
  label: { ...typography.body, flexShrink: 1, marginRight: spacing.md },
});
