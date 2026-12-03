const crypto = require('crypto');

function getHmacSecret() {
  return process.env.TICKET_HMAC_SECRET || 'dev_ticket_hmac_secret';
}

/**
 * Create a deterministic HMAC-SHA256 signature for a digital ticket (FR-03, NFR-03).
 */
function signTicketPayload({ ticketUuid, tripId, fromStopId, toStopId, fareAmount, issuedAt }) {
  const canonical = `${ticketUuid}|${tripId}|${fromStopId}|${toStopId}|${fareAmount}|${new Date(issuedAt).toISOString()}`;
  return crypto.createHmac('sha256', getHmacSecret()).update(canonical).digest('hex');
}

/**
 * Verify a ticket's HMAC-SHA256 signature in constant time (FR-04, NFR-03).
 */
function verifyTicketSignature(ticket) {
  if (!ticket || !ticket.qrSignature) return false;
  const expected = signTicketPayload(ticket);
  const actualBuf = Buffer.from(String(ticket.qrSignature), 'utf8');
  const expectedBuf = Buffer.from(expected, 'utf8');
  if (actualBuf.length !== expectedBuf.length) return false;
  return crypto.timingSafeEqual(actualBuf, expectedBuf);
}

module.exports = { signTicketPayload, verifyTicketSignature };
