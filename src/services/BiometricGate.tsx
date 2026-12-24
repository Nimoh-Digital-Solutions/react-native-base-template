import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, View, Text, Pressable, StyleSheet } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Fingerprint } from 'lucide-react-native';
import { tokenStorage } from '@/lib/storage';
import { useBiometric } from '@/hooks/useBiometric';
import { useAuthStore } from '@/features/auth/stores/authStore';
import { useLogout } from '@/features/auth/hooks/useLogout';
import { typography, spacing, radius, shadows } from '@/constants/theme';
import { useColors } from '@/hooks/useColors';

/** How long the app can be in the background before it locks again. */
const LOCK_AFTER_MS = 5 * 60_000;

function hasLockedSession(): boolean {
  return tokenStorage.getBiometricEnabled() && Boolean(tokenStorage.getRefresh());
}

/**
 * Asks for a fingerprint, face or device code when the app starts, and when it comes
 * back after five minutes, if the user turned that on. Nothing of the app is shown, and
 * no request is made, before that. If the phone can no longer check, the app stays
 * locked and the user can sign out.
 */
export function BiometricGate({ children }: { children: React.ReactNode }) {
  const { t } = useTranslation();
  const c = useColors();
  const { authenticate } = useBiometric();
  const logout = useLogout();
  const setHydrated = useAuthStore((s) => s.setHydrated);
  const [locked, setLocked] = useState(hasLockedSession);
  const backgroundSince = useRef<number | null>(null);
  const prompting = useRef(false);

  const unlock = useCallback(async () => {
    if (prompting.current) return;
    prompting.current = true;
    const ok = await authenticate(t('settings.biometric'));
    prompting.current = false;
    // On Android the system's window puts the app in the background
    backgroundSince.current = null;
    if (ok) setLocked(false);
  }, [authenticate, t]);

  useEffect(() => {
    if (locked) void unlock();
  }, [locked, unlock]);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (prompting.current) return;
      if (state === 'background') {
        backgroundSince.current = Date.now();
      } else if (state === 'active' && backgroundSince.current !== null) {
        const away = Date.now() - backgroundSince.current;
        backgroundSince.current = null;
        // Negative when somebody changed the clock
        if ((away < 0 || away >= LOCK_AFTER_MS) && hasLockedSession()) setLocked(true);
      }
    });
    return () => sub.remove();
  }, []);

  const handleLogout = () => {
    logout.mutate(undefined, {
      onSettled: () => {
        // There is no session left to restore
        setHydrated();
        setLocked(false);
      },
    });
  };

  if (!locked) return <>{children}</>;

  return (
    <View style={[s.overlay, { backgroundColor: c.neutral[50] }]}>
      <View style={[s.iconWrap, { backgroundColor: c.brand.deep + '10' }]}>
        <Fingerprint size={48} color={c.brand.deep} />
      </View>
      <Text style={[s.title, { color: c.text.primary }]}>{t('settings.biometric')}</Text>
      <Text style={[s.subtitle, { color: c.text.secondary }]}>{t('settings.biometricSubtitle')}</Text>
      <Pressable
        onPress={unlock}
        style={({ pressed }) => [
          s.retryBtn,
          { backgroundColor: c.brand.deep },
          pressed && { opacity: 0.9 },
        ]}
        accessibilityRole="button"
      >
        <Text style={[s.retryText, { color: c.text.inverse }]}>{t('common.tryAgain')}</Text>
      </Pressable>
      <Pressable
        onPress={handleLogout}
        disabled={logout.isPending}
        style={s.logoutLink}
        accessibilityRole="button"
      >
        <Text style={[s.logoutText, { color: c.status.error }]}>{t('auth.logout.confirm')}</Text>
      </Pressable>
    </View>
  );
}

const s = StyleSheet.create({
  overlay: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: spacing.xl },
  iconWrap: {
    width: 96,
    height: 96,
    borderRadius: 48,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: spacing.lg,
  },
  title: { ...typography.title, fontSize: 22, marginBottom: spacing.xs },
  subtitle: { ...typography.subtitle, textAlign: 'center', marginBottom: spacing.xl },
  retryBtn: {
    borderRadius: radius.lg,
    paddingVertical: 16,
    paddingHorizontal: spacing['2xl'],
    ...shadows.button,
  },
  retryText: { ...typography.button },
  logoutLink: { marginTop: spacing.lg, padding: spacing.sm },
  logoutText: { ...typography.link },
});
