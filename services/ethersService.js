const ethers = require('ethers');
const { provider, wallet, chainId, networkName } = require('../config/ethersConfig');
const etherscanService = require('./etherscanService');

/**
 * EthersService - Handles all Ethereum blockchain operations
 * Uses backend wallet to sign and send transactions
 */
class EthersService {
  /**
   * Send ETH from backend wallet to user wallet
   */
  async sendETH(toAddress, amountETH) {
    try {
      if (!ethers.isAddress(toAddress)) {
        throw new Error('Invalid recipient address');
      }

      if (amountETH <= 0 || isNaN(amountETH)) {
        throw new Error('Amount must be greater than 0');
      }

      const senderBalance = await provider.getBalance(wallet.address);
      const amountWei = ethers.parseEther(amountETH.toString());

      if (senderBalance < amountWei) {
        throw new Error(
          `Insufficient balance. Have: ${ethers.formatEther(senderBalance)} ETH, Need: ${amountETH} ETH`
        );
      }

      console.log(`\nSending ${amountETH} ETH to ${toAddress}`);

      const tx = {
        to: toAddress,
        value: amountWei
      };

      const txResponse = await wallet.sendTransaction(tx);
      console.log(`Transaction sent: ${txResponse.hash}`);

      const receipt = await txResponse.wait(1);

      if (!receipt) {
        throw new Error('Transaction failed - no receipt');
      }

      const confirmations = await receipt.confirmations();

      console.log(`Confirmed in block ${receipt.blockNumber}\n`);

      return {
        success: true,
        transactionHash: receipt.hash,
        blockNumber: receipt.blockNumber,
        gasUsed: receipt.gasUsed.toString(),
        gasPrice: receipt.gasPrice.toString(),
        status: receipt.status === 1 ? 'Success' : 'Failed',
        confirmations
      };
    } catch (error) {
      console.error('Error sending ETH:', error.message);
      throw new Error(`Transaction failed: ${error.message}`);
    }
  }

  /**
   * Get wallet balance in ETH
   */
  async getBalance(walletAddress) {
    try {
      if (!ethers.isAddress(walletAddress)) {
        throw new Error('Invalid Ethereum address');
      }

      try {
        return await etherscanService.getBalance(walletAddress);
      } catch {
        const balanceWei = await provider.getBalance(walletAddress);
        return ethers.formatEther(balanceWei);
      }
    } catch (error) {
      throw new Error(`Failed to get balance: ${error.message}`);
    }
  }

  /**
   * Get transaction details
   */
  async getTransaction(txHash) {
    try {
      const tx = await provider.getTransaction(txHash);
      const receipt = await provider.getTransactionReceipt(txHash);

      if (!tx || !receipt) {
        throw new Error('Transaction not found');
      }

      const confirmations = await receipt.confirmations();

      return {
        hash: tx.hash,
        from: tx.from,
        to: tx.to,
        value: ethers.formatEther(tx.value),
        gasPrice: ethers.formatEther(tx.gasPrice),
        blockNumber: receipt.blockNumber,
        status: receipt.status === 1 ? 'Success' : 'Failed',
        confirmations
      };
    } catch (error) {
      throw new Error(`Failed to get transaction: ${error.message}`);
    }
  }

  /**
   * Validate Ethereum address
   */
  isValidAddress(address) {
    return ethers.isAddress(address);
  }

  /**
   * Get backend wallet address
   */
  getWalletAddress() {
    return wallet.address;
  }

  /**
   * Get backend wallet balance
   */
  async getWalletBalance() {
    return this.getBalance(wallet.address);
  }

  /**
   * Map Etherscan txlist row to the existing transactions table shape.
   */
  mapEtherscanToTransactionEntity(etherscanTx) {
    const walletAddress = wallet.address.toLowerCase();
    const isOutgoing = etherscanTx.from.toLowerCase() === walletAddress;
    const quantity = parseFloat(ethers.formatEther(etherscanTx.value));
    const gasUsed = BigInt(etherscanTx.gasUsed || '0');
    const gasPrice = BigInt(etherscanTx.gasPrice || '0');
    const fee = parseFloat(ethers.formatEther(gasUsed * gasPrice));
    const id = Number(BigInt(etherscanTx.hash) % 2147483647n);

    let transaction_status = 'pending';
    if (etherscanTx.txreceipt_status === '1' && etherscanTx.isError === '0') {
      transaction_status = 'completed';
    } else if (etherscanTx.txreceipt_status === '0' || etherscanTx.isError === '1') {
      transaction_status = 'failed';
    }

    return {
      id,
      type: isOutgoing ? 'buy' : 'sell',
      coin_symbol: 'eth',
      quantity,
      fiat_amount: 0,
      fee,
      currency: 'ETH',
      price_at_transaction: quantity,
      transaction_status,
      created_dt: new Date(Number(etherscanTx.timeStamp) * 1000).toISOString(),
      tx_hash: etherscanTx.hash,
      explorer_url: `https://sepolia.etherscan.io/tx/${etherscanTx.hash}`
    };
  }

  /**
   * Fetch Sepolia transaction history via Etherscan (mapped to transactions entity).
   */
  async getWalletTransactionHistory(limit = 50, offset = 0) {
    try {
      const txs = await etherscanService.getTxList(wallet.address, limit, offset, 'desc');
      const data = txs.map((tx) => this.mapEtherscanToTransactionEntity(tx));

      return { data, count: data.length, source: etherscanService.getSource() };
    } catch (error) {
      throw new Error(`Failed to fetch Sepolia transaction history: ${error.message}`);
    }
  }

  /**
   * Get Sepolia testnet info for the backend hot wallet (Etherscan + RPC fallback).
   */
  async getTestnetAccountInfo() {
    const address = wallet.address;

    try {
      const account = await etherscanService.getAccountInfo(address);
      return {
        ...account,
        networkName,
        chainId: Number(chainId)
      };
    } catch (error) {
      console.warn('Explorer API account info failed, falling back to RPC:', error.message);
    }

    try {
      const expectedChainId = BigInt(chainId);
      const [balanceETH, blockNumber, network] = await Promise.all([
        provider.getBalance(address).then((wei) => ethers.formatEther(wei)),
        provider.getBlockNumber(),
        provider.getNetwork()
      ]);

      if (network.chainId !== expectedChainId) {
        throw new Error(
          `Chain ID mismatch: RPC reports ${network.chainId}, expected ${expectedChainId}`
        );
      }

      return {
        address,
        balanceETH,
        networkName,
        chainId: Number(expectedChainId),
        blockNumber,
        explorerUrl: `https://sepolia.etherscan.io/address/${address}`,
        source: 'rpc'
      };
    } catch (error) {
      throw new Error(`Failed to get testnet account info: ${error.message}`);
    }
  }
}

module.exports = new EthersService();
