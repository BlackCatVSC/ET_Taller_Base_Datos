// Crea el cliente de MongoDB con la configuración de backend/.env.
// Lo usan mongo-bitacora.js y scripts/sembrar-bitacora.js.
import { setServers } from 'node:dns';
import { MongoClient } from 'mongodb';
import { MONGO } from '../../env.js';

export function crearClienteMongo() {
  // "mongodb+srv://" necesita una consulta DNS SRV. Si MONGODB_DNS está definido, esa consulta se hace
  // con esos servidores (solo afecta a dns.resolve*, no a la resolución normal de nombres del sistema).
  if (MONGO.dns.length) setServers(MONGO.dns);
  return new MongoClient(MONGO.uri, { serverSelectionTimeoutMS: 8000 });
}
