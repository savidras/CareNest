import { type PropsWithChildren } from 'react';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { i18n, i18nReady, I18nextProvider } from '@carenest/i18n';
import { api, configureApi, createPatientMockApi } from '@carenest/api-client';
import SplashRoute from '@/app/index';
import LoginScreen from '@/app/sign-in';
import BasicInfoScreen from '@/app/create-account';
import { TermsSheet } from '@/components/terms-sheet';
import { useOnboarding } from '@/lib/onboarding';

const mockPush = jest.fn();
const mockReplace = jest.fn();
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush, replace: mockReplace, back: jest.fn(), canGoBack: () => true }),
}));
jest.mock('react-native-safe-area-context', () => jest.requireActual('react-native-safe-area-context/jest/mock').default);
jest.mock('@/lib/api-runtime', () => {
  const state: { session: object | null } = { session: null };
  const useSession = Object.assign((select: (value: typeof state) => unknown) => select(state), { getState: () => state });
  return { useSession, saveSession: jest.fn(), isReal: () => false, demoMode: true };
});
const session = jest.requireMock('@/lib/api-runtime').useSession.getState() as { session: object | null };

let queryClient: QueryClient;
function Wrapper({ children }: PropsWithChildren) {
  return (
    <QueryClientProvider client={queryClient}>
      <I18nextProvider i18n={i18n}>{children}</I18nextProvider>
    </QueryClientProvider>
  );
}

beforeEach(async () => {
  await i18nReady;
  await i18n.changeLanguage('en');
  queryClient = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
  configureApi(createPatientMockApi({ delay: false }));
  session.session = null;
  mockPush.mockClear();
  mockReplace.mockClear();
  useOnboarding.setState({ phone: '', whatsapp: true, account: null, isNewUser: false, welcome: false });
});
afterEach(() => queryClient.clear());

test.each([
  [null, '/sign-in'],
  [{}, '/home'],
])('the splash moves on by itself (session %p goes to %s)', async (signedIn, route) => {
  jest.useFakeTimers();
  try {
    session.session = signedIn;
    await render(<SplashRoute />, { wrapper: Wrapper });
    expect(screen.getByText('Healthcare that comes home')).toBeOnTheScreen();
    expect(mockReplace).not.toHaveBeenCalled();
    await act(async () => {
      jest.advanceTimersByTime(2000);
    });
    expect(mockReplace).toHaveBeenCalledWith(route);
  } finally {
    jest.useRealTimers();
  }
});

test('login needs a full number, keeps the WhatsApp choice and sends the code', async () => {
  await render(<LoginScreen />, { wrapper: Wrapper });
  expect(screen.getByText('Log in or Sign up')).toBeOnTheScreen();
  expect(screen.queryByText(/Explore services first|I have an account/)).toBeNull();
  expect(screen.getByTestId('sign-in-submit')).toBeDisabled();
  await fireEvent.press(screen.getByTestId('sign-in-whatsapp'));
  expect(useOnboarding.getState().whatsapp).toBe(false);
  await fireEvent.changeText(screen.getByTestId('sign-in-phone'), '91234 56780');
  await fireEvent.press(screen.getByTestId('sign-in-submit'));
  await waitFor(() => expect(mockPush).toHaveBeenCalledWith({ pathname: '/verify', params: { resendIn: expect.any(String) } }));
  expect(useOnboarding.getState().phone).toBe('9123456780');
});

test('basic info keeps a draft and "Both" books as family', async () => {
  await render(<BasicInfoScreen />, { wrapper: Wrapper });
  expect(screen.getByTestId('create-account-submit')).toBeDisabled();
  await fireEvent.changeText(screen.getByTestId('basic-first-name'), 'Sachin');
  await fireEvent.press(screen.getByTestId('basic-for-both'));
  await fireEvent.press(screen.getByTestId('create-account-submit'));
  expect(useOnboarding.getState().account).toEqual({ fullName: 'Sachin', email: undefined, bookingFor: 'family' });
  expect(mockReplace).toHaveBeenCalledWith('/home');
});

test('agreeing to the terms creates the account with the consents', async () => {
  await api.auth.sendOtp({ phone: '+919123456780' });
  await api.auth.verifyOtp({ phone: '+919123456780', code: '123456' });
  session.session = {};
  useOnboarding.setState({ whatsapp: false, account: { fullName: 'Sachin K', bookingFor: 'self' } });
  await render(<TermsSheet />, { wrapper: Wrapper });
  expect(screen.getByText('Before you book your first visit')).toBeOnTheScreen();
  await fireEvent.press(screen.getByTestId('terms-agree'));
  await waitFor(() => expect(useOnboarding.getState().account).toBeNull());
  expect((await api.me.get()).fullName).toBe('Sachin K');
  expect(mockReplace).not.toHaveBeenCalled();
});
