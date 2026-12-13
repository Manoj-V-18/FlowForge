const crypto = require('crypto');

function hashWebhookToken(rawToken) {
  return crypto.createHash('sha256').update(String(rawToken)).digest('hex');
}

function generateWebhookSecret() {
  const rawToken = `ff_wh_${crypto.randomBytes(24).toString('hex')}`;
  return {
    rawToken,
    tokenHash: hashWebhookToken(rawToken),
    last4: rawToken.slice(-4),
  };
}

function verifyWebhookToken(rawToken, storedHash) {
  if (!rawToken || !storedHash) {
    return false;
  }

  const incomingHash = hashWebhookToken(rawToken);
  const incomingBuf = Buffer.from(incomingHash, 'hex');
  const storedBuf = Buffer.from(String(storedHash), 'hex');

  if (incomingBuf.length !== storedBuf.length) {
    return false;
  }

  return crypto.timingSafeEqual(incomingBuf, storedBuf);
}

module.exports = {
  hashWebhookToken,
  generateWebhookSecret,
  verifyWebhookToken,
};
