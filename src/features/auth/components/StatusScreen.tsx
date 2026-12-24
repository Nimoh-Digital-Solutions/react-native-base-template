import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { AlertTriangle, CheckCircle2 } from 'lucide-react-native';
import { spacing, typography } from '@/constants/theme';
import { useColors } from '@/hooks/useColors';
import { AuthScreenWrapper } from './AuthScreenWrapper';

type StatusScreenProps = {
  kind: 'success' | 'error';
  title: string;
  message: string;
  /** Buttons */
  children: React.ReactNode;
};

/** A result of something, such as opening a link in an email. */
export function StatusScreen({ kind, title, message, children }: StatusScreenProps) {
  const c = useColors();
  const isError = kind === 'error';
  return (
    <AuthScreenWrapper scrollable={false}>
      <View style={s.content}>
        <View
          style={[s.iconCircle, { backgroundColor: isError ? c.status.warningBg : c.status.successBg }]}
        >
          {isError ? (
            <AlertTriangle size={32} color={c.status.errorDark} />
          ) : (
            <CheckCircle2 size={36} color={c.status.successDark} />
          )}
        </View>
        <Text style={[s.title, { color: c.text.primary }]} accessibilityRole="header">
          {title}
        </Text>
        <Text style={[s.message, { color: c.text.secondary }]}>{message}</Text>
        {children}
      </View>
    </AuthScreenWrapper>
  );
}

const s = StyleSheet.create({
  content: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: spacing.lg },
  iconCircle: {
    width: 72,
    height: 72,
    borderRadius: 36,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: spacing.lg,
  },
  title: { ...typography.title, fontSize: 22, textAlign: 'center', marginBottom: spacing.sm },
  message: {
    ...typography.body,
    textAlign: 'center',
    marginBottom: spacing.xl,
    paddingHorizontal: spacing.md,
  },
});
