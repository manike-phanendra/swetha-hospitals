import 'dotenv/config';
import mongoose from 'mongoose';

const directUri = 'mongodb://127.0.0.1:27018/admin?directConnection=true';
await mongoose.connect(directUri);
const admin = mongoose.connection.db.admin();

try {
  const status = await admin.command({ replSetGetStatus: 1 });
  console.log('Replica set already initialized:', status.set);
} catch {
  const res = await admin.command({
    replSetInitiate: {
      _id: 'rs0',
      members: [{ _id: 0, host: '127.0.0.1:27018' }],
    },
  });
  console.log('Replica set rs0 initiated:', res.ok === 1 ? 'OK' : res);
}

await mongoose.disconnect();
