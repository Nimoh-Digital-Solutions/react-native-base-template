import { resolveApiUrl } from '@/lib/apiUrl';

it('uses this computer while developing', () => {
  expect(resolveApiUrl(undefined, true)).toBe('http://localhost:8000/api/v1');
  expect(resolveApiUrl('http://192.168.1.5:8000/api/v1/', true)).toBe('http://192.168.1.5:8000/api/v1');
});

it('needs an https address in a release', () => {
  expect(resolveApiUrl('https://api.example.com/api/v1', false)).toBe('https://api.example.com/api/v1');
  expect(() => resolveApiUrl(undefined, false)).toThrow('EXPO_PUBLIC_API_URL');
  expect(() => resolveApiUrl('http://api.example.com/api/v1', false)).toThrow('https');
});
