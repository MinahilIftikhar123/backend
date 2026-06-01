const ethers = require('ethers');

const ETHERSCAN_V2_BASE = 'https://api.etherscan.io/v2/api';
const BLOCKSCOUT_SEPOLIA_BASE = 'https://eth-sepolia.blockscout.com/api';
const SEPOLIA_EXPLORER = 'https://sepolia.etherscan.io';

/**
 * Sepolia explorer API client (Etherscan V2 when API key is set, else Blockscout).
 */
class EtherscanService {
  getChainId() {
    return process.env.CHAIN_ID || '11155111';
  }

  hasEtherscanKey() {
    return Boolean(process.env.ETHERSCAN_API_KEY?.trim());
  }

  getApiKey() {
    const apiKey = process.env.ETHERSCAN_API_KEY?.trim();
    if (!apiKey) {
      throw new Error(
        'ETHERSCAN_API_KEY is not set. Add a free API key from https://etherscan.io/apidashboard to your .env file.'
      );
    }
    return apiKey;
  }

  getSource() {
    return this.hasEtherscanKey() ? 'etherscan' : 'blockscout';
  }

  /**
   * Etherscan API V2 request.
   */
  async requestEtherscan(params) {
    const url = new URL(ETHERSCAN_V2_BASE);
    url.searchParams.set('chainid', this.getChainId());
    url.searchParams.set('apikey', this.getApiKey());

    for (const [key, value] of Object.entries(params)) {
      url.searchParams.set(key, String(value));
    }

    const response = await fetch(url);
    const body = await response.json();

    if (body.status === '0') {
      if (body.message === 'No transactions found') {
        return [];
      }
      const detail = typeof body.result === 'string' ? body.result : body.message;
      throw new Error(detail || 'Etherscan API request failed');
    }

    return body.result;
  }

  /**
   * Blockscout Sepolia (Etherscan-compatible, no API key required).
   */
  async requestBlockscout(params) {
    const url = new URL(BLOCKSCOUT_SEPOLIA_BASE);

    for (const [key, value] of Object.entries(params)) {
      url.searchParams.set(key, String(value));
    }

    const response = await fetch(url);
    const body = await response.json();

    if (body.status === '0' || body.status === 'error') {
      if (body.message === 'No transactions found') {
        return [];
      }
      const detail = typeof body.result === 'string' ? body.result : body.message;
      throw new Error(detail || 'Blockscout API request failed');
    }

    return body.result;
  }

  /**
   * @param {Record<string, string|number>} params
   */
  async request(params) {
    if (this.hasEtherscanKey()) {
      return this.requestEtherscan(params);
    }
    return this.requestBlockscout(params);
  }

  async getBalance(address) {
    const balanceWei = await this.request({
      module: 'account',
      action: 'balance',
      address,
      tag: 'latest'
    });
    return ethers.formatEther(balanceWei);
  }

  /**
   * @param {'asc'|'desc'} sort
   */
  async getTxList(address, limit = 50, offset = 0, sort = 'desc') {
    const page = Math.floor(offset / limit) + 1;
    const result = await this.request({
      module: 'account',
      action: 'txlist',
      address,
      startblock: 0,
      endblock: 99999999,
      page,
      offset: limit,
      sort
    });

    return Array.isArray(result) ? result : [];
  }

  async getAccountInfo(address) {
    const source = this.getSource();
    const [balanceETH, latestTxs, firstTxs] = await Promise.all([
      this.getBalance(address),
      this.getTxList(address, 1, 0, 'desc'),
      this.getTxList(address, 1, 0, 'asc')
    ]);

    const addressLower = address.toLowerCase();
    const latestTx = latestTxs[0] || null;
    const firstIncoming = firstTxs.find(
      (tx) => tx.to?.toLowerCase() === addressLower && tx.value !== '0'
    );

    return {
      address,
      balanceETH,
      explorerUrl: `${SEPOLIA_EXPLORER}/address/${address}`,
      latestTransaction: latestTx
        ? {
            hash: latestTx.hash,
            from: latestTx.from,
            to: latestTx.to,
            valueETH: ethers.formatEther(latestTx.value),
            timestamp: new Date(Number(latestTx.timeStamp) * 1000).toISOString(),
            explorerUrl: `${SEPOLIA_EXPLORER}/tx/${latestTx.hash}`
          }
        : null,
      fundedBy: firstIncoming
        ? {
            address: firstIncoming.from,
            hash: firstIncoming.hash,
            amountETH: ethers.formatEther(firstIncoming.value),
            timestamp: new Date(Number(firstIncoming.timeStamp) * 1000).toISOString(),
            explorerUrl: `${SEPOLIA_EXPLORER}/tx/${firstIncoming.hash}`
          }
        : null,
      source
    };
  }
}

module.exports = new EtherscanService();
