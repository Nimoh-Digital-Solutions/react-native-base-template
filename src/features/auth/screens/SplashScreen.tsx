import React from 'react';
import { View, Text, ActivityIndicator, StyleSheet } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useRestoreSession } from '../hooks/useRestoreSession';
import { spacing } from '@/constants/theme';
import { useColors } from '@/hooks/useColors';
import { APP_NAME } from '@/constants/app';

export function SplashScreen() {
  const c = useColors();
  const { t } = useTranslation();
  useRestoreSession();

  return (
    <View style={[s.container, { backgroundColor: c.neutral[50] }]}>
      <Text style={[s.appName, { color: c.text.primary }]} accessibilityRole="header">
        {APP_NAME}
      </Text>
      <Text style={[s.tagline, { color: c.text.secondary }]}>
        {t('splash.loading')}
      </Text>
      <ActivityIndicator size="large" color={c.brand.deep} style={s.spinner} />
    </View>
  );
}

const s = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.xl,
  },
  appName: {
    fontSize: 28,
    fontWeight: '800',
    letterSpacing: -0.5,
    marginBottom: spacing.sm,
  },
  tagline: {
    fontSize: 15,
    marginBottom: spacing.xl,
  },
  spinner: { marginTop: spacing.md },
});
