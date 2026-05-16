const ethers = require('ethers');
const { provider, wallet } = require('../config/ethersConfig');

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

      const balanceWei = await provider.getBalance(walletAddress);
      return ethers.formatEther(balanceWei);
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
}

module.exports = new EthersService();
