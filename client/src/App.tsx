import { Routes, Route, Navigate } from 'react-router-dom';
import { useEffect } from 'react';
import { useAuthStore } from './stores/authStore';
import { useSocketStore } from './stores/socketStore';
import Login from './pages/Login';
import Register from './pages/Register';
import Layout from './components/Layout';
import Channel from './pages/Channel';
import Guild from './pages/Guild';
import Friends from './pages/Friends';

function App() {
  const { user, token, init } = useAuthStore();
  const { connect, disconnect } = useSocketStore();

  useEffect(() => {
    init();
  }, [init]);

  useEffect(() => {
    if (token) {
      connect(token);
    } else {
      disconnect();
    }
    return () => disconnect();
  }, [token, connect, disconnect]);

  if (!user) {
    return (
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="*" element={<Navigate to="/login" />} />
      </Routes>
    );
  }

  return (
    <Routes>
      <Route path="/" element={<Layout />}>
        <Route index element={<Navigate to="/channels/@me" />} />
        <Route path="channels/@me" element={<Friends />} />
        <Route path="channels/@me/:channelId" element={<Channel />} />
        <Route path="channels/:guildId" element={<Guild />} />
        <Route path="channels/:guildId/:channelId" element={<Channel />} />
      </Route>
      <Route path="*" element={<Navigate to="/" />} />
    </Routes>
  );
}

export default App;