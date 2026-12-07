// ── Nomzod botda javob yozsa — mijoz chatiga (chat.routeCandidateReply, 2026-12-07) ──
const { test, before, after, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');

let rs, M = {}, chat, SENT = [];
const A = 'agCR';

before(async () => {
  const { MongoMemoryReplSet } = require('mongodb-memory-server');
  rs = await MongoMemoryReplSet.create({ replSet: { count: 1, storageEngine: 'wiredTiger' } });
  await mongoose.connect(rs.getUri());
  for (const n of ['Client', 'Candidate', 'ChatThread', 'ChatMessage']) M[n] = require('../src/models/' + n);
  await Promise.all(Object.values(M).map(m => m.syncIndexes()));
  const tg = require('../src/services/telegram');
  tg.sendMessage = async (tok, chatId, text, opts) => { SENT.push({ chatId, text, opts }); return { message_id: 1 }; };
  tg.platformToken = () => 'x';
  chat = require('../src/services/chat');
});
after(async () => { await mongoose.disconnect(); if (rs) await rs.stop(); });

beforeEach(async () => {
  SENT = [];
  await Promise.all(Object.values(M).map(m => m.deleteMany({})));
  await M.Client.create({ id: 'cl1', agencyId: A, name: 'Tarnov Restaurant', status: 'active', tgChatId: 'c100' });
  await M.Candidate.create({ id: 'k1', restaurantId: A, fullName: 'Sevinch', tgChatId: 'k200', tgState: 'linked', lang: 'uz' });
  await M.ChatThread.create({ id: 't1', agencyId: A, clientId: 'cl1', candidateId: 'k1', kind: 'cc' });
});

test('mijoz yozdi -> nomzodga "«Tarnov Restaurant» sizga yozdi … shu yerga yozing"; nomzod botda javob berdi -> mijoz chatida', async () => {
  await chat.post({ agencyId: A, threadId: 't1', from: 'client', text: 'Grafik to\'g\'ri keladimi?', appBase: 'https://th.example' });
  const push = SENT.find(s => s.chatId === 'k200');
  assert.match(push.text, /«Tarnov Restaurant» sizga yozdi/);
  assert.match(push.text, /shu yerga yozing/);
  assert.match(push.opts.reply_markup.inline_keyboard[0][0].web_app.url, /profil\.html#chat=cl1$/);
  SENT = [];
  const r = await chat.routeCandidateReply({ agencyId: A, candidateId: 'k1', text: 'hop tushunarli', appBase: 'https://th.example' });
  assert.equal(r.threadId, 't1');
  assert.equal(r.clientName, 'Tarnov Restaurant');
  const last = await M.ChatMessage.findOne({ threadId: 't1' }).sort({ createdAt: -1 }).lean();
  assert.equal(last.from, 'candidate');
  assert.equal(last.text, 'hop tushunarli');
  const th = await M.ChatThread.findOne({ id: 't1' }).lean();
  assert.equal(th.unreadClient, 1);
  assert.ok(SENT.some(s => s.chatId === 'c100'), 'mijozga bildirishnoma');
  // Ketma-ket ikkinchi javob ham o'sha suhbatga
  assert.ok(await chat.routeCandidateReply({ agencyId: A, candidateId: 'k1', text: 'soat nechida?' }));
});

test('mijoz 3 kundan beri yozmagan yoki umuman yozmagan — yo\'naltirilmaydi (eski yo\'l)', async () => {
  assert.equal(await chat.routeCandidateReply({ agencyId: A, candidateId: 'k1', text: 'salom' }), null);
  const old = new Date(Date.now() - 4 * 864e5);
  await M.ChatMessage.create({ id: 'm0', agencyId: A, threadId: 't1', from: 'client', text: 'eski', createdAt: old });
  await M.ChatThread.updateOne({ id: 't1' }, { $set: { lastMsgAt: old, lastMsgFrom: 'client' } });
  assert.equal(await chat.routeCandidateReply({ agencyId: A, candidateId: 'k1', text: 'salom' }), null);
});
