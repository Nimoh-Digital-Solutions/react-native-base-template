import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { Home, Settings } from 'lucide-react-native';
import type { MainTabParams } from './types';
import { useTranslation } from 'react-i18next';
import { useColors } from '@/hooks/useColors';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { useAuthStore } from '@/features/auth/stores/authStore';
import { SettingsScreen } from '@/features/settings/SettingsScreen';
import { spacing, typography } from '@/constants/theme';

function HomeScreen() {
  const c = useColors();
  const { t } = useTranslation();
  const user = useAuthStore((st) => st.user);

  return (
    <View style={[s.center, { backgroundColor: c.neutral[50] }]}>
      <View style={[s.avatarCircle, { backgroundColor: c.brand.deep }]}>
        <Text style={[s.avatarText, { color: c.text.inverse }]}>
          {(user?.first_name?.[0] ?? user?.email?.[0] ?? '?').toUpperCase()}
        </Text>
      </View>
      <Text style={[s.title, { color: c.text.primary }]}>
        {user?.first_name ? t('home.greeting', { name: user.first_name }) : t('home.welcome')}
      </Text>
      <Text style={[s.subtitle, { color: c.text.secondary }]}>
        {t('home.placeholder')}
      </Text>
    </View>
  );
}

const Tab = createBottomTabNavigator<MainTabParams>();

export function MainTabs() {
  const c = useColors();
  const { t } = useTranslation();

  return (
    <ErrorBoundary label="MainTabs">
      <Tab.Navigator
        screenOptions={{
          tabBarActiveTintColor: c.brand.deep,
          tabBarInactiveTintColor: c.text.placeholder,
          headerStyle: { backgroundColor: c.neutral[50] },
          headerTintColor: c.text.primary,
          headerShadowVisible: false,
        }}
      >
        <Tab.Screen
          name="Home"
          component={HomeScreen}
          options={{
            title: t('home.tab'),
            tabBarIcon: ({ color, size }) => <Home size={size} color={color} />,
          }}
        />
        <Tab.Screen
          name="Settings"
          component={SettingsScreen}
          options={{
            title: t('settings.tab'),
            tabBarIcon: ({ color, size }) => <Settings size={size} color={color} />,
          }}
        />
      </Tab.Navigator>
    </ErrorBoundary>
  );
}

const s = StyleSheet.create({
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: spacing.lg },
  avatarCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  avatarText: { fontSize: 26, fontWeight: '800' },
  title: { ...typography.title, fontSize: 24, marginBottom: spacing.sm },
  subtitle: { ...typography.subtitle, textAlign: 'center' },
});
