import { connect } from 'mongoose';
import { logger } from './logger';

async function database() {
  try {
    /*
     * MongoDB defaults:
     * keepAlive: true
     * keepAliveInitialDelay: 120000
     * socketTimeoutMS: 30000
     */
    await connect(String(process.env.MONGODB_URI), {
      keepAlive: true,
      keepAliveInitialDelay: 300000,
      socketTimeoutMS: 60000
    });

    logger.info('Verbonden met database.');
  } catch (error) {
    logger.error('Er is een fout opgetreden bij het verbinden met de database.', error);
  }
}

database();