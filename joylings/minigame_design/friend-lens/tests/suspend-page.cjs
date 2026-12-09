// Chromium may keep processing a visible page after a lifecycle freeze request.
// Wait for the engine to confirm that the game's main thread actually stopped.
module.exports = async function suspendPage(page) {
  const session = await page.context().newCDPSession(page);
  await session.send('Debugger.enable');
  let timeout;
  const paused = new Promise((resolve,reject) => {
    session.once('Debugger.paused', resolve);
    timeout = setTimeout(() => reject(new Error('無法暫停房主分頁的遊戲執行緒')), 15000);
  });
  try {
    await Promise.all([paused, session.send('Debugger.pause')]);
  } catch (error) {
    await session.detach();
    throw error;
  } finally {
    clearTimeout(timeout);
  }
  return async () => {
    try { await session.send('Debugger.resume'); }
    finally { await session.detach(); }
  };
};
