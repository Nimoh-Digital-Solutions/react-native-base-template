import React from 'react';
import { View, Image, Text, StyleSheet } from 'react-native';
import { spacing } from '@/constants/theme';
import { useColors } from '@/hooks/useColors';
import { APP_NAME } from '@/constants/app';

const logoSource = require('../../../../assets/icon.png');

type AuthLogoProps = {
  size?: 'sm' | 'md' | 'lg';
  showName?: boolean;
};

const sizes = { sm: 48, md: 72, lg: 96 } as const;

export function AuthLogo({ size = 'md', showName = false }: AuthLogoProps) {
  const c = useColors();
  const dim = sizes[size];
  
  return (
    <View style={s.wrap}>
      <View style={[s.logoContainer, { width: dim, height: dim, borderRadius: 12 }]}>
        <Image
          source={logoSource}
          style={{ width: dim, height: dim, borderRadius: 12 }}
          resizeMode="contain"
          accessibilityLabel={`${APP_NAME} logo`}
        />
      </View>
      {showName && (
        <Text style={[s.appName, { color: c.text.primary }]}>{APP_NAME}</Text>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  wrap: { alignItems: 'center' },
  logoContainer: {
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
  },
  appName: {
    fontSize: 24,
    fontWeight: '800',
    letterSpacing: -0.5,
    marginTop: spacing.sm,
  },
});
