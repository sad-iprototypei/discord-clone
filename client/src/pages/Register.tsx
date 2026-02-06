import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuthStore } from '../stores/authStore';

export default function Register() {
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const { register, isLoading, error } = useAuthStore();
  const navigate = useNavigate();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await register(username, email, password);
      navigate('/');
    } catch {
      // Error handled in store
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-discord-darkest">
      <div className="bg-discord-dark p-8 rounded-lg shadow-lg w-full max-w-md">
        <h1 className="text-2xl font-bold text-center mb-2">Create an account</h1>
        
        {error && (
          <div className="bg-red-500/20 border border-red-500 text-red-400 p-3 rounded mb-4 text-sm">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-discord-gray uppercase mb-2">
              Username
            </label>
            <input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="w-full bg-discord-darkest border border-discord-darker rounded px-3 py-2 text-white focus:outline-none focus:border-discord-primary"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-discord-gray uppercase mb-2">
              Email
            </label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full bg-discord-darkest border border-discord-darker rounded px-3 py-2 text-white focus:outline-none focus:border-discord-primary"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-discord-gray uppercase mb-2">
              Password
            </label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full bg-discord-darkest border border-discord-darker rounded px-3 py-2 text-white focus:outline-none focus:border-discord-primary"
              required
              minLength={8}
            />
          </div>

          <button
            type="submit"
            disabled={isLoading}
            className="w-full bg-discord-primary hover:bg-discord-primary/90 text-white font-medium py-2.5 rounded transition-colors disabled:opacity-50"
          >
            {isLoading ? 'Creating account...' : 'Continue'}
          </button>
        </form>

        <p className="mt-4 text-sm text-discord-gray">
          Already have an account?{' '}
          <Link to="/login" className="text-discord-primary hover:underline">
            Login
          </Link>
        </p>
      </div>
    </div>
  );
}