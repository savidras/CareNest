import { type PropsWithChildren } from 'react';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { i18n, i18nReady, I18nextProvider } from '@carenest/i18n';
import { configureApi, createPatientMockApi } from '@carenest/api-client';
import CategoryScreen from '@/app/category/[slug]';
import { useCart } from '@/lib/cart';

let mockSlug = 'home-nursing';
const mockPush = jest.fn();
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush, back: jest.fn(), canGoBack: () => true, replace: jest.fn() }),
  useLocalSearchParams: () => ({ slug: mockSlug }),
}));
jest.mock('react-native-safe-area-context', () => jest.requireActual('react-native-safe-area-context/jest/mock').default);
jest.mock('@/lib/api-runtime', () => ({
  useSession: (select: (state: { session: null }) => unknown) => select({ session: null }),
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

beforeEach(async () => {
  await i18nReady;
  await i18n.changeLanguage('en');
  queryClient = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
  configureApi(createPatientMockApi({ delay: false }));
  useCart.getState().clear();
  mockSlug = 'home-nursing';
});
afterEach(() => queryClient.clear());

test('adding a service with preferences asks for one, then shows the cart bar', async () => {
  await render(<CategoryScreen />, { wrapper: Wrapper });
  await act(async () => {
    await fireEvent.press(await screen.findByTestId('add-svc_nurse_1h'));
  });
  await act(async () => {
    await fireEvent.press(await screen.findByTestId('preference-female'));
  });
  await waitFor(() => expect(screen.getByTestId('cart-bar')).toBeOnTheScreen());
  const [line] = useCart.getState().lines;
  expect(line).toMatchObject({ serviceId: 'svc_nurse_1h', preferenceId: 'female', quantity: 1 });
  expect(screen.getByTestId('cart-bar')).toHaveTextContent(/1 item · ₹699/);
});

test('a service from another category asks before replacing the cart', async () => {
  useCart.setState({
    categorySlug: 'home-nursing',
    lines: [
      {
        serviceId: 'svc_vitals',
        quantity: 1,
        preferenceId: null,
        preferenceLabel: null,
        name: 'Complete vitals assessment',
        imageKey: 'clipboard',
        unitPaise: 39900,
        priceUnit: 'per_visit',
        allowsQuantity: false,
      },
    ],
  });
  mockSlug = 'doctor-at-home';
  await render(<CategoryScreen />, { wrapper: Wrapper });
  const add = await screen.findAllByText('Add');
  await act(async () => {
    await fireEvent.press(add[0]!);
  });
  expect(await screen.findByText('Start a new cart?')).toBeOnTheScreen();
  await fireEvent.press(screen.getByText('Keep my cart'));
  expect(useCart.getState().lines.map((line) => line.serviceId)).toEqual(['svc_vitals']);
});
