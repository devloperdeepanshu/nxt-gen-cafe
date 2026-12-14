const clients = new Set();

function addClient(res) {
  clients.add(res);
  res.on('close', () => {
    clients.delete(res);
  });
}

function broadcast(event, payload = {}) {
  const data = `event: ${event}\ndata: ${JSON.stringify({ ...payload, timestamp: new Date().toISOString() })}\n\n`;
  for (const res of clients) {
    try {
      res.write(data);
    } catch (_err) {
      clients.delete(res);
    }
  }
}

module.exports = { addClient, broadcast };
