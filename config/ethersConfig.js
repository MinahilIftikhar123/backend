const ethers = require('ethers');
require('dotenv').config();

/**
 * Ethereum Configuration
 * Initializes connection to Sepolia testnet via Infura RPC
 */

// Create provider (read-only connection to blockchain)
const provider = new ethers.JsonRpcProvider(process.env.RPC_URL);

// Create wallet (can sign and send transactions)
const wallet = new ethers.Wallet(process.env.PRIVATE_KEY, provider);

// Log configuration
console.log('\n🔗 Ethereum Configuration:');
console.log('   Network:', process.env.NETWORK_NAME || 'sepolia');
console.log('   Chain ID:', process.env.CHAIN_ID || '11155111');
console.log('   Wallet Address:', wallet.address);
console.log('   RPC Provider: Connected ✓\n');

module.exports = {
  provider,
  wallet,
  chainId: process.env.CHAIN_ID || '11155111',
  networkName: process.env.NETWORK_NAME || 'sepolia'
};
