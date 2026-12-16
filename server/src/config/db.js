import mongoose from 'mongoose';

export async function connectDb(uri) {
  mongoose.set('strictQuery', true);
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 10000 });
  const host = mongoose.connection.host;
  console.log(`MongoDB connected (${host})`);
}

export async function disconnectDb() {
  await mongoose.disconnect();
}
