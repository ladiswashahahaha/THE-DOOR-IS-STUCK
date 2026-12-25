// The connection between friends: a room with a short code. No game in here, only messages.
// The free PeerJS matchmaker introduces the browsers to each other; after that they talk directly.
// It sees the room code and everyone's internet address, but nothing of the game. From OOPSIE DAISIES.
const LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789', LONG = 5; // nothing that looks like something else
const PREFIX = 'the-door-is-stuck-';
// To find a way to each other the browsers ask one of these what their own address looks like from outside.
// They pass nothing on: there is no relay, so two networks that block each other stay apart. (The relays PeerJS names itself are gone.)
const ADDRESS = [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }];
const TRIES = 3, PATIENCE = 9; // times to try reaching the host, and seconds for each
const SILENCE = 12, PING = 1; // seconds without a word before someone counts as gone; seconds between signs of life
const FULL_PIPE = 200000;     // bytes still waiting to go out: skip a snapshot rather than pile up more
export const SEATS = 10; // five against five

export const tidyCode = (text) => String(text).toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, LONG);
const HOW = { reliable: true, serialization: 'raw' };
const randomCode = () => Array.from(crypto.getRandomValues(new Uint32Array(LONG)), (n) => LETTERS[n % LETTERS.length]).join('');
const TROUBLE = {
  'peer-unavailable': 'No room with that code. Check it with your friend.',
  'browser-incompatible': "This browser can't connect to friends. Try Chrome, Edge or Firefox.",
  network: "Can't reach the matchmaker. Check your internet connection and try again.",
  'server-error': 'The matchmaker is having trouble. Try again in a minute.',
  webrtc: "Your computers can't reach each other. Refresh the game on both, turn off any VPN and don't use a guest Wi-Fi. If it still fails, put one computer on a phone hotspot.",
};

let loading = null;
/** The library is only fetched when someone wants to play together. */
function library() {
  return (loading ??= new Promise((done, fail) => {
    const s = document.createElement('script');
    s.src = 'vendor/peerjs.min.js?v=1.5.5';
    s.onload = () => done(window.Peer);
    s.onerror = () => { loading = null; s.remove(); fail(new Error('network')); };
    document.head.append(s);
  }));
}
/** For testing without the internet: ?meet=9000 uses a matchmaker on this computer. */
function meetingPoint() {
  const port = Number(new URLSearchParams(location.search).get('meet'));
  return port && ['localhost', '127.0.0.1'].includes(location.hostname) ? { host: location.hostname, port, path: '/', secure: false, config: { iceServers: [] } } : { config: { iceServers: ADDRESS } };
}

export class Room {
  /**
   * on: { open(code), trying(again), join(id), message(id, message), leave(id), fail(text) }
   * The host is number 0 and everyone who joins gets the first free number after that.
   */
  constructor(on) { this.on = on; this.links = new Map(); this.closed = false; this.hosting = false; this.code = ''; this.tries = 0; }

  async host() { this.hosting = true; await this.start(0); }
  async join(code) { this.code = tidyCode(code); await this.start(0); }
  async start(tries) {
    let Peer;
    try { Peer = await library(); } catch { this.fail('network'); return; }
    if (this.closed) return;
    if (this.hosting) this.code = randomCode();
    const peer = this.peer = this.hosting ? new Peer(PREFIX + this.code, meetingPoint()) : new Peer(meetingPoint());
    peer.on('open', () => {
      if (this.closed || this.opened) return;
      this.opened = true;
      if (this.hosting) this.on.open(this.code); else this.knock();
    });
    peer.on('connection', (c) => {
      if (!this.hosting) { if (this.tries > 1 && c.peer === PREFIX + this.code && !this.links.get(0)?.open) { this.drop(0); this.meet(c, 0); } else c.close(); return; }
      for (const link of [...this.links.values()]) if (link.c.peer === c.peer && !link.open) this.drop(link.id); // their last try
      if (c.metadata?.callBack) { c.close(); c = peer.connect(c.peer, HOW); }
      const id = Array.from({ length: SEATS - 1 }, (_, n) => n + 1).find((n) => !this.links.has(n));
      if (id) this.meet(c, id); else c.on('open', () => { c.send(JSON.stringify({ k: 'no', why: 'That room is full.' })); setTimeout(() => c.close(), 500); });
    });
    // Losing the matchmaker doesn't matter to those already in, but newcomers need it.
    peer.on('disconnected', () => { if (this.hosting && !this.closed && this.opened) setTimeout(() => { if (!this.closed && !peer.destroyed && peer.disconnected) peer.reconnect(); }, 3000); });
    peer.on('error', (e) => {
      if (this.closed) return;
      if (e.type === 'unavailable-id' && this.hosting && !this.opened && tries < 4) { peer.destroy(); this.start(tries + 1); return; }
      if (this.hosting && this.opened) return; // one friend's trouble isn't everyone's
      if (!this.hosting && this.links.get(0)?.open) return;
      if (e.type === 'webrtc') this.knock(); else this.fail(e.type in TROUBLE ? e.type : 'network');
    });
    this.timer ??= setInterval(() => this.listen(), PING * 1000);
    this.deadline ??= performance.now() + 20000;
  }
  /** A guest tries to reach the host. The second time the host does the calling: some pairs of browsers only find each other that way round. */
  knock() {
    if (this.closed) return;
    this.drop(0);
    if (this.tries >= TRIES) { this.fail('webrtc'); return; }
    if (++this.tries > 1) this.on.trying?.(this.tries);
    this.until = performance.now() + PATIENCE * 1000;
    if (this.peer.disconnected) this.peer.reconnect(); // lost the matchmaker meanwhile
    const c = this.peer.connect(PREFIX + this.code, { ...HOW, metadata: { callBack: this.tries === 2 } });
    if (c) this.meet(c, 0);
  }
  /** Forgets someone who never got through. */
  drop(id) { const link = this.links.get(id); this.links.delete(id); try { link?.c.close(); } catch { /* already gone */ } }
  meet(c, id) {
    const link = { c, id, open: false, heard: performance.now() };
    this.links.set(id, link);
    c.on('open', () => {
      if (this.links.get(id) !== link) return;
      link.open = true; link.heard = performance.now();
      // A second channel for things that are old news a moment later: it never waits for lost pieces.
      const quick = c.peerConnection.createDataChannel('quick', { negotiated: true, id: 900, ordered: false, maxRetransmits: 0 });
      quick.onmessage = (e) => this.take(link, e.data);
      link.quick = quick;
      this.joined = true;
      this.on.join(id);
    });
    c.on('data', (d) => this.take(link, d));
    c.on('close', () => this.lose(link));
    c.on('error', () => this.lose(link));
  }
  take(link, data) {
    if (this.closed || this.links.get(link.id) !== link || typeof data !== 'string') return;
    link.heard = performance.now();
    let m;
    try { m = JSON.parse(data); } catch { return; }
    if (m && typeof m === 'object' && m.k !== 'ping') this.on.message(link.id, m);
  }
  listen() {
    const now = performance.now();
    if (!this.opened && now > this.deadline) { this.fail('network'); return; }
    if (!this.hosting && this.until && !this.joined && now > this.until) this.knock();
    for (const link of [...this.links.values()]) {
      if (now - link.heard > (link.open ? SILENCE : 25) * 1000) this.lose(link); else this.send(link.id, { k: 'ping' });
    }
  }
  /** quick: may get lost, and that's fine. message: an object, or its JSON. */
  send(id, message, quick = false) {
    const link = this.links.get(id);
    if (link?.open) this.push(link, typeof message === 'string' ? message : JSON.stringify(message), quick);
  }
  all(message, quick = false, except = -1) {
    const text = JSON.stringify(message);
    for (const link of this.links.values()) if (link.open && link.id !== except) this.push(link, text, quick);
  }
  push(link, text, quick) {
    try {
      if (quick && link.quick?.readyState === 'open') { if (link.quick.bufferedAmount < FULL_PIPE) link.quick.send(text); } else if (!quick || (link.c.dataChannel?.bufferedAmount ?? 0) < FULL_PIPE) link.c.send(text);
    } catch (e) { console.warn('Message not sent', e); }
  }
  lose(link) {
    if (this.closed || this.links.get(link.id) !== link) return;
    this.links.delete(link.id);
    try { link.c.close(); } catch { /* already gone */ }
    if (link.open) this.on.leave(link.id); else if (!this.hosting) this.knock();
  }
  fail(type) { if (this.closed) return; this.close(); this.on.fail(TROUBLE[type] ?? TROUBLE.webrtc); }
  close() {
    if (this.closed) return;
    this.closed = true;
    clearInterval(this.timer);
    for (const link of this.links.values()) { try { link.c.close(); } catch { /* fine */ } }
    this.links.clear();
    this.peer?.destroy();
  }
}
