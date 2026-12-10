// Nomzod rasmi va PDF'i alohida kolleksiyada (models/CandidateBlob, 2026-12-10): Candidate ilgaklari ko'chiradi,
// services/blobs o'qiydi (eski yozuvlarga ham), move — eski yozuvlarni bosqichma-bosqich ko'chiradi
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');

let mem, Candidate, CandidateBlob, blobs;
const A = 'agBL';
const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';
const PDF = Buffer.from('%PDF-1.4 test').toString('base64');

before(async () => {
  const { MongoMemoryServer } = require('mongodb-memory-server');
  mem = await MongoMemoryServer.create();
  await mongoose.connect(mem.getUri());
  Candidate = require('../src/models/Candidate'); CandidateBlob = require('../src/models/CandidateBlob');
  await Candidate.syncIndexes(); await CandidateBlob.syncIndexes();
  blobs = require('../src/services/blobs');
});
after(async () => { await mongoose.disconnect(); if (mem) await mem.stop(); });

test('save: rasm va PDF blob\'ga ko\'chadi, Candidate\'da bo\'sh; o\'qish blob\'dan', async () => {
  await Candidate.create({ id: 'c1', restaurantId: A, fullName: 'Aziza', photo: PNG, hasPhoto: true, fileData: PDF, fileType: 'application/pdf' });
  const raw = await Candidate.collection.findOne({ id: 'c1' });
  assert.equal(raw.photo, ''); assert.equal(raw.fileData, '');
  const b = await CandidateBlob.findOne({ restaurantId: A, candidateId: 'c1' }).lean();
  assert.equal(b.photo, PNG); assert.equal(b.fileData, PDF);
  assert.equal(await blobs.photo(A, 'c1'), PNG);
  assert.equal(await blobs.file(A, 'c1'), PDF);
  assert.equal(await blobs.hasFile(A, 'c1'), true);
  const ph = blobs.decodePhoto(await blobs.photo(A, 'c1'));
  assert.equal(ph.type, 'image/png'); assert.ok(ph.buf.length > 10);
});

test('updateOne / findOneAndUpdate: yangi rasm blob\'ga; bo\'sh qiymat blob\'da ham o\'chiradi; boshqa maydonlar yoziladi', async () => {
  await Candidate.create({ id: 'c2', restaurantId: A, fullName: 'Bek' });
  await Candidate.updateOne({ restaurantId: A, id: 'c2' }, { $set: { photo: PNG, hasPhoto: true, age: 22 } });
  let raw = await Candidate.collection.findOne({ id: 'c2' });
  assert.equal(raw.photo, ''); assert.equal(raw.age, 22); assert.equal(raw.hasPhoto, true);
  assert.equal(await blobs.photo(A, 'c2'), PNG);
  await Candidate.findOneAndUpdate({ restaurantId: A, id: 'c2' }, { $set: { photo: '', hasPhoto: false } });
  assert.equal(await blobs.photo(A, 'c2'), '');
  raw = await Candidate.collection.findOne({ id: 'c2' });
  assert.equal(raw.hasPhoto, false);
});

test('eski (ko\'chirilmagan) yozuv: o\'qish Candidate\'dan; move apply:false sanaydi, apply:true ko\'chiradi; o\'qish o\'zgarmaydi', async () => {
  // ilgaksiz — eski yozuvni taqlid qilamiz
  await Candidate.collection.insertOne({ id: 'old1', restaurantId: A, fullName: 'Eski', photo: PNG, fileData: PDF, hasPhoto: true });
  await Candidate.collection.insertOne({ id: 'old2', restaurantId: A, fullName: 'Eski2', photo: PNG, fileData: '' , hasPhoto: true });
  assert.equal(await blobs.photo(A, 'old1'), PNG, 'blob yo\'q — eski joydan');
  assert.equal(await blobs.hasFile(A, 'old1'), true);
  const dry = await blobs.move({ apply: false });
  assert.equal(dry.apply, false); assert.equal(dry.left, 2);
  assert.equal((await Candidate.collection.findOne({ id: 'old1' })).photo, PNG, 'apply:false hech narsa o\'zgartirmaydi');
  const r1 = await blobs.move({ apply: true, gapMs: 0 });
  assert.equal(r1.running, true, 'fonda boshlandi');
  const r1b = await blobs.move({ apply: true, gapMs: 0 });
  assert.equal(r1b.startedAt.getTime(), r1.startedAt.getTime(), 'ikkinchi bosish — yangi ish boshlamaydi');
  for (let i = 0; i < 100 && !blobs.jobDone(); i++) await new Promise(r => setTimeout(r, 20));
  assert.equal(blobs.JOB.moved, 2); assert.equal(blobs.JOB.failed, 0);
  for (const id of ['old1', 'old2']) {
    const raw = await Candidate.collection.findOne({ id });
    assert.equal(raw.photo, ''); assert.equal(raw.fileData, '');
    assert.equal(await blobs.photo(A, id), PNG);
  }
  assert.equal(await blobs.file(A, 'old1'), PDF);
  assert.equal((await blobs.move({ apply: false })).left, 0);
});

test('nomzod o\'chirilsa — fayllari ham o\'chadi (boshqalariga tegmaydi)', async () => {
  await Candidate.create({ id: 'd1', restaurantId: A, fullName: 'X', photo: PNG });
  await Candidate.create({ id: 'd2', restaurantId: A, fullName: 'Y', photo: PNG });
  await Candidate.deleteOne({ restaurantId: A, id: 'd1' });
  assert.equal(await CandidateBlob.exists({ candidateId: 'd1' }), null);
  assert.ok(await CandidateBlob.exists({ candidateId: 'd2' }));
  await Candidate.deleteMany({ restaurantId: A, id: { $in: ['d2'] } });
  assert.equal(await CandidateBlob.exists({ candidateId: 'd2' }), null);
});
