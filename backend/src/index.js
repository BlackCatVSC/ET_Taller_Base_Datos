import { PORT, USE_MOCK } from './env.js';
import { app } from './app.js';

app.listen(PORT, () => {
  console.log(`API SIGMA-Aqua en http://localhost:${PORT} (${USE_MOCK ? 'datos simulados' : 'Oracle'})`);
});
