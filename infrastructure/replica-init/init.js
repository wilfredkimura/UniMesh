const status = db.adminCommand({ replSetGetStatus: 1 });

if (status.ok === 1) {
  print('Replica set is already initialized');
} else if (status.codeName === 'NotYetInitialized') {
  const result = rs.initiate({
    _id: 'unimesh',
    members: [
      { _id: 0, host: 'mongo-a:27017' },
      { _id: 1, host: 'mongo-b:27017' },
      { _id: 2, host: 'mongo-c:27017' },
    ],
  });
  if (result.ok !== 1) throw new Error(`Replica set initialization failed: ${result.errmsg}`);
  print('Replica set initialized');
} else {
  throw new Error(`Cannot inspect replica set: ${status.errmsg}`);
}
