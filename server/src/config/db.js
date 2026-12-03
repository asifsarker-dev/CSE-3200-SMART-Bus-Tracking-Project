const mongoose = require('mongoose');

/**
 * Connect to MongoDB using MONGODB_URI.
 * @param {string} [uri]
 */
async function connectDB(uri = process.env.MONGODB_URI) {
  if (!uri) {
    throw new Error('MONGODB_URI is not set');
  }
  await mongoose.connect(uri);
  return mongoose.connection;
}

module.exports = { connectDB };
