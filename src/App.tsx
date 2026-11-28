import { AppProviders } from '@/src/app/AppProviders';
import { AppRouter } from '@/src/app/AppRouter';

export default function App() {
  return (
    <AppProviders>
      <AppRouter />
    </AppProviders>
  );
}
