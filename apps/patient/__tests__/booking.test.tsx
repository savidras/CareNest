import { type PropsWithChildren } from 'react';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { i18n, i18nReady, I18nextProvider } from '@carenest/i18n';
import { api, configureApi, createPatientMockApi } from '@carenest/api-client';
import HealthCheck from '@/app/book/health';
import Paying from '@/app/book/paying';
import { useBookingDraft } from '@/lib/booking';
import { useCart } from '@/lib/cart';

const mockPush = jest.fn();
const mockReplace = jest.fn();
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush, replace: mockReplace, back: jest.fn(), canGoBack: () => true }),
  useLocalSearchParams: () => ({}),
}));
jest.mock('expo-document-picker', () => ({ getDocumentAsync: jest.fn() }));
jest.mock('react-native-safe-area-context', () => jest.requireActual('react-native-safe-area-context/jest/mock').default);
jest.mock('@/lib/api-runtime', () => ({
  useSession: (select: (state: { session: object }) => unknown) => select({ session: {} }),
  saveSession: jest.fn(),
}));

let queryClient: QueryClient;
function Wrapper({ children }: PropsWithChildren) {
  return (
    <QueryClientProvider client={queryClient}>
      <I18nextProvider i18n={i18n}>{children}</I18nextProvider>
    </QueryClientProvider>
  );
}

let father: string;
beforeEach(async () => {
  await i18nReady;
  await i18n.changeLanguage('en');
  queryClient = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
  configureApi(createPatientMockApi({ delay: false }));
  await api.auth.sendOtp({ phone: '+919876543210' });
  await api.auth.verifyOtp({ phone: '+919876543210', code: '123456' });
  father = (await api.family.list()).find((patient) => patient.relation === 'father')!.id;
  useBookingDraft.getState().reset();
  useCart.getState().clear();
  const service = (await api.categories.get({ slug: 'home-nursing' })).subcategories[1]!.services[0]!;
  useCart.getState().add(service);
});
afterEach(() => queryClient.clear());

test('answering yes to a red-flag question stops the booking', async () => {
  useBookingDraft.getState().set({ patientId: father });
  await render(<HealthCheck />, { wrapper: Wrapper });
  expect(await screen.findByText('Does Rajesh have any of these right now?')).toBeOnTheScreen();
  expect(screen.getByTestId('book-health-continue')).toBeDisabled();
  await fireEvent.press(screen.getByTestId('red-flags-yes'));
  expect(mockPush).toHaveBeenCalledWith('/book/emergency');
});

test('continue needs a "no" and both confirmations', async () => {
  useBookingDraft.getState().set({ patientId: father });
  await render(<HealthCheck />, { wrapper: Wrapper });
  await fireEvent.press(await screen.findByTestId('red-flags-no'));
  await fireEvent.press(screen.getByTestId('confirm-allergies'));
  expect(screen.getByTestId('book-health-continue')).toBeDisabled();
  await fireEvent.press(screen.getByTestId('confirm-medicines'));
  await waitFor(() => expect(screen.getByTestId('book-health-continue')).toBeEnabled());
});

test('a successful simulated payment clears the cart and opens the confirmation', async () => {
  const me = await api.me.get();
  const [day] = (await api.slots.list({ addressId: me.defaultAddressId!, serviceIds: [useCart.getState().lines[0]!.serviceId] })).filter(
    (value) => !value.full,
  );
  const window = day!.windows.find((value) => value.available)!;
  const booking = await api.bookings.create({
    items: [{ serviceId: useCart.getState().lines[0]!.serviceId, quantity: 1, preferenceId: null }],
    patientId: father,
    addressId: me.defaultAddressId!,
    windowId: window.id,
    healthCheck: { redFlagsPresent: false, allergiesConfirmed: true, medicinesConfirmed: true },
    acceptedTerms: true,
    patientPermissionConfirmed: true,
  });
  useBookingDraft.setState({ bookingId: booking.id, method: 'upi' });
  await act(async () => {
    await render(<Paying />, { wrapper: Wrapper });
  });
  expect(screen.getByText('Waiting for your UPI app…')).toBeOnTheScreen();
  await waitFor(() =>
    expect(mockReplace).toHaveBeenCalledWith({ pathname: '/book/confirmed', params: { id: booking.id } }),
  );
  expect(useCart.getState().lines).toHaveLength(0);
  expect((await api.bookings.get({ id: booking.id })).status).toBe('unassigned');
});
