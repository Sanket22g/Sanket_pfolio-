import { defineConfig, loadEnv } from 'vite';
import { handleNodeRequest } from './server/groqProxy.js';

function groqChatMiddlewarePlugin() {
  return {
    name: 'groq-chat-middleware',
    configureServer(server) {
      const env = loadEnv(server.config.mode, process.cwd(), '');
      server.middlewares.use('/api/chat', (req, res) => {
        handleNodeRequest(req, res, {
          apiKey: env.GROQ_API_KEY || process.env.GROQ_API_KEY,
          model: env.GROQ_MODEL || process.env.GROQ_MODEL || 'openai/gpt-oss-120b',
        });
      });
    },
    configurePreviewServer(server) {
      const env = loadEnv('production', process.cwd(), '');
      server.middlewares.use('/api/chat', (req, res) => {
        handleNodeRequest(req, res, {
          apiKey: env.GROQ_API_KEY || process.env.GROQ_API_KEY,
          model: env.GROQ_MODEL || process.env.GROQ_MODEL || 'openai/gpt-oss-120b',
        });
      });
    },
  };
}

export default defineConfig({
  plugins: [groqChatMiddlewarePlugin()],
  server: {
    host: '127.0.0.1',
    port: 4173,
  },
  build: {
    target: 'esnext',
    chunkSizeWarningLimit: 900,
  },
});
