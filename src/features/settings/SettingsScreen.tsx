import React, { useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { LogOut, User } from 'lucide-react-native';
import { radius, shadows, spacing, typography } from '@/constants/theme';
import { useLogout } from '@/features/auth/hooks/useLogout';
import { useAuthStore } from '@/features/auth/stores/authStore';
import { useBiometric } from '@/hooks/useBiometric';
import { useColors } from '@/hooks/useColors';
import { tokenStorage } from '@/lib/storage';
import { getUserDisplayName } from '@/lib/userDisplayName';
import { SettingRow } from './SettingRow';

export function SettingsScreen() {
  const c = useColors();
  const { t } = useTranslation();
  const user = useAuthStore((st) => st.user);
  const { mutate: logoutMutate, isPending } = useLogout();
  const { isBiometricAvailable, authenticate } = useBiometric();
  const [biometricOn, setBiometricOn] = useState(tokenStorage.getBiometricEnabled);

  const toggleBiometric = async (on: boolean) => {
    // Also when turning it off, or anybody who holds the phone could
    if (!(await authenticate(t('settings.biometricToggle')))) return;
    tokenStorage.setBiometricEnabled(on);
    setBiometricOn(on);
  };

  const handleLogout = () => {
    Alert.alert(t('auth.logout.confirm'), t('auth.logout.question'), [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('auth.logout.confirm'), style: 'destructive', onPress: () => logoutMutate() },
    ]);
  };

  return (
    <View style={[s.settingsContainer, { backgroundColor: c.neutral[50] }]}>
      <View style={[s.profileCard, { backgroundColor: c.surface.white }, shadows.card]}>
        <View style={[s.profileAvatar, { backgroundColor: c.brand.deep }]}>
          <User size={24} color="#fff" />
        </View>
        <View style={s.profileInfo}>
          <Text style={[s.profileName, { color: c.text.primary }]}>
            {getUserDisplayName(user)}
          </Text>
          <Text style={[s.profileEmail, { color: c.text.secondary }]}>
            {user?.email ?? ''}
          </Text>
        </View>
      </View>

      {(isBiometricAvailable || biometricOn) && (
        <SettingRow
          label={t('settings.biometricToggle')}
          value={biometricOn}
          onChange={toggleBiometric}
        />
      )}

      <View style={s.settingsSection}>
        <Pressable
          style={[s.logoutBtn, { borderColor: c.status.error }]}
          onPress={handleLogout}
          disabled={isPending}
          accessibilityRole="button"
        >
          <LogOut size={20} color={c.status.error} />
          <Text style={[s.logoutText, { color: c.status.error }]}>
            {isPending ? t('auth.logout.pending') : t('auth.logout.confirm')}
          </Text>
        </Pressable>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  settingsContainer: { flex: 1, padding: spacing.md },
  profileCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: spacing.md,
    borderRadius: radius.lg,
    marginBottom: spacing.lg,
  },
  profileAvatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: spacing.md,
  },
  profileInfo: { flex: 1 },
  profileName: { ...typography.button, fontSize: 16, marginBottom: 2 },
  profileEmail: { ...typography.small },
  settingsSection: { marginTop: 'auto', paddingBottom: spacing.xl },
  logoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    height: 48,
    borderRadius: radius.lg,
    borderWidth: 1.5,
  },
  logoutText: { ...typography.button },
});
