const { findProblems } = jest.requireActual<{ findProblems: (profile: object) => string[] }>(
  '../../scripts/check-env.js',
);

const profile = (url?: string) => ({ env: { EXPO_PUBLIC_API_URL: url } });

it('accepts a real address', () => {
  expect(findProblems(profile('https://api.example.com/api/v1'))).toEqual([]);
});

it.each([
  [undefined, 'missing'],
  ['http://localhost:8000/api/v1', 'https://'],
  ['https://api.my-app.example/api/v1', 'placeholder'],
])('stops a release with the address %s', (url, problem) => {
  expect(findProblems(profile(url)).join()).toMatch(problem);
});

it('allows this computer for development builds', () => {
  expect(findProblems({ developmentClient: true, ...profile('http://localhost:8000/api/v1') })).toEqual([]);
});

it.each([
  ['[]', true],
  [JSON.stringify(['a', 'b'].map((c) => `${c.repeat(43)}=`)), true],
  [JSON.stringify([`${'a'.repeat(43)}=`]), false],
  ['["one","two"]', false],
  ['nonsense', false],
])('checks the certificate pins %s', (pins, ok) => {
  const env = { EXPO_PUBLIC_API_URL: 'https://api.example.com/api/v1', EXPO_PUBLIC_SSL_PINS: pins };
  expect(findProblems({ env })).toHaveLength(ok ? 0 : 1);
});
