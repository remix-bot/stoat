import { Manager, Node } from "moonlink.js";
import { SettingsManager } from "./Settings.mjs";

export class NodeManager {
  /** @type {Map<string, number>} */
  broken = new Map();  // node identifier and timestamp of last attempt to connect
  /** @type {Map<string, Function[]>} */
  readySubs = new Map(); // node identifier and function to jump back to

  // connection timeout in milliseconds
  static CONNECT_TIMEOUT = 3000;
  // timeout between retries on broken nodes
  static RETRY_TIMEOUT = 10000;

  /**
   *
   * @param {Manager} client
   * @param {SettingsManager} mgr
   */
  constructor(client, mgr) {
    this.client = client;
    this.settings = mgr;

    this.events();
  }

  static instanceRegex = /(nodelink:\/\/){1}(.*?@){1}(.*?:){1}(([0-9]){1,5})/gi; // ignores everything after the 5 port digits
  static checkInstanceUrl(url) {
    const res = this.instanceRegex.exec(url);
    if (res.length === 0) return null;
    return res[0];
  }
  /**
   * Parses a connection url of the form `nodelink://password@host:port`
   * Does NOT check for validity of the given url. @see{NodeManager.checkInstanceUrl} for that.
   *
   * Attempts to parse the port number to an integer, will return null otherwise.
   * @param {string} url
   */
  static parseInstanceUrl(url) {
    const data = url.slice("nodelink://".length + 1);
    const auth = data.split("@")[0];

    const con = data.slice(auth.length + 2);
    const host = con.split(":")[0];
    const port = con.slice(host.length + 2);

    var res;
    try {
      res = {
        password: auth,
        host: host,
        port: parseInt(port),
      }
    } catch (e) {
      return null;
    }
    return res;
  }

  events() {
    /**
     *
     * @param {Node} n
     */
    const connected = (n) => {
      if (!this.readySubs.has(n.identifier)) return;
      const cbs = this.readySubs.get(n.identifier);
      this.readySubs.delete(identifier);
      cbs.forEach(cb => cb(n));
    }
    this.client.on("nodeConnected", connected);
  }

  /**
   *
   * @returns {Node}
   */
  fallback() {
    return this.client.nodes.readyNodes.find(n => n.identifier === "main");
  }

  /**
   *
   * @param {string} identifier
   * @returns
   */
  isBroken(identifier) {
    const b = this.broken.get(identifier);
    if (b + NodeManager.RETRY_TIMEOUT > Date.now()) {
      return true;
    }
    if (b) {
      this.broken.delete(identifier);
    }
    return false;
  }
  /**
   * Waits for the given node to connect. On timeout it will reject the promise.
   *
   * @param {string} identifier
   * @returns {Promise<Node>}
   */
  waitForNode(identifier) {
    return new Promise((res, rej) => {
      const timer = setTimeout(() => {
        this.readySubs.delete(identifier);
        this.broken.set(identifier, Date.now());
        rej();
      }, NodeManager.CONNECT_TIMEOUT);
      const cb = /** @param {Node} n */ (n) => {
        clearTimeout(timer);
        res(n);
      };
      // TODO: error handling
      const cbs = this.readySubs.get(identifier) | [];
      cbs.push(cb);
      this.readySubs.set(identifier, cbs);
    });
  }

  /**
   *
   * @param {string} id
   * @returns {Node}
   */
  getByIdentifier(id) {
    return this.client.nodes.readyNodes.find(n => n.identifier === id);
  }

  /**
   * Select the best node for the given server id.
   * Chosen from first to last, if applicable:
   *  1. Privately hosted NodeLink instance
   *  2. Central NodeLink instance provided by the bot owners
   *
   * @param {string} serverId
   */
  async getNode(serverId) {
    const server = this.settings.getServer(serverId);
    const nl = server.get("nodelink");
    if (nl === "") {
      return this.fallback();
    }

    const ready = this.getByIdentifier(serverId);
    if (ready) {
      return ready;
    }
    if (this.isBroken(serverId)) {
      return this.fallback();
    }

    const valid = NodeManager.checkInstanceUrl(nl);
    if (!valid) {
      return this.fallback();
    }
    const data = {
      ...NodeManager.parseInstanceUrl(valid),
      identifier: serverId
    }
    const promise = this.waitForNode(serverId);
    this.client.nodes.add(data);

    return new Promise((r) => {
      promise.then(r).catch(() => {
        r(this.fallback());
      });
    });
  }
}
