import { Routes, Route } from 'react-router-dom';
import Dashboard from './components/Dashboard';
import PrompterView from './components/PrompterView';

function App() {
  return (
    <Routes>
      <Route path="/" element={<Dashboard />} />
      <Route path="/prompter" element={<PrompterView />} />
    </Routes>
  );
}

export default App;
