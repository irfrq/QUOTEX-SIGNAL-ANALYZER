import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';

(window as unknown as {__QUOTEX_APP_READY__?: boolean}).__QUOTEX_APP_READY__ = true;
createRoot(document.getElementById('root')!).render(<App />);
