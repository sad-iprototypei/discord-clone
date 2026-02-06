import dotenv from 'dotenv';

dotenv.config({ path: '.env.test' });

// Mock Redis
jest.mock('./src/redis', () => ({
  redis: {
    get: jest.fn(),
    setex: jest.fn(),
    del: jest.fn(),
    keys: jest.fn(),
    sadd: jest.fn(),
    srem: jest.fn(),
    smembers: jest.fn(),
    ping: jest.fn().mockResolvedValue('PONG'),
  },
  createRedisClient: jest.fn().mockReturnValue({
    ping: jest.fn().mockResolvedValue('PONG'),
    quit: jest.fn(),
  }),
  updatePresence: jest.fn(),
}));

// Mock database
jest.mock('./src/db', () => ({
  query: jest.fn(),
  withTransaction: jest.fn((callback) => callback({
    query: jest.fn(),
  })),
  pool: {
    query: jest.fn(),
    connect: jest.fn(),
    end: jest.fn(),
  },
  createClient: jest.fn().mockReturnValue({
    connect: jest.fn().mockResolvedValue(undefined),
    end: jest.fn().mockResolvedValue(undefined),
  }),
}));