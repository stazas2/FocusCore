import { AppRoutes } from './routes/AppRoutes';
import { NotificationProvider } from './context/NotificationContext';
import { NotificationStack } from './components/NotificationStack';
import './App.css';

function App() {
  return (
    <NotificationProvider>
      <AppRoutes />
      <NotificationStack />
    </NotificationProvider>
  );
}

export default App;
