const express = require('express');
const router = express.Router();
const {
  initializeWallet,
  getWallet,
  updateFiatBalance,
  updateCryptoHolding,
  deleteWallet,
  getSepoliaTestnetInfo,
  getBlockchainTransactions
} = require('../controllers/walletController');
const {
  connectWallet
} = require('../controllers/walletController')
/**
 * @swagger
 * /api/wallets:
 *   post:
 *     summary: Initialize wallet for a user
 *     tags: [Wallet]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               user_id:
 *                 type: integer
 *               initial_balance:
 *                 type: object
 *               created_by:
 *                 type: string
 *             required:
 *               - user_id
 *               - created_by
 *     responses:
 *       201:
 *         description: Wallet initialized successfully
 *       400:
 *         description: Missing required fields or wallet already exists
 *       404:
 *         description: User not found
 *       500:
 *         description: Internal server error
 */

/**
 * @swagger
 * /api/wallets/{user_id}:
 *   get:
 *     summary: Get wallet by user ID
 *     tags: [Wallet]
 *     parameters:
 *       - in: path
 *         name: user_id
 *         schema:
 *           type: integer
 *         required: true
 *         description: User ID
 *     responses:
 *       200:
 *         description: Wallet retrieved successfully
 *       404:
 *         description: Wallet not found
 *       500:
 *         description: Internal server error
 *   delete:
 *     summary: Delete wallet (soft delete)
 *     tags: [Wallet]
 *     parameters:
 *       - in: path
 *         name: user_id
 *         schema:
 *           type: integer
 *         required: true
 *         description: User ID
 *     responses:
 *       200:
 *         description: Wallet deleted successfully
 *       404:
 *         description: Wallet not found
 *       500:
 *         description: Internal server error
 */

/**
 * @swagger
 * /api/wallets/{user_id}/fiat:
 *   put:
 *     summary: Update fiat balance
 *     tags: [Wallet]
 *     parameters:
 *       - in: path
 *         name: user_id
 *         schema:
 *           type: integer
 *         required: true
 *         description: User ID
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               currency_code:
 *                 type: string
 *               amount:
 *                 type: number
 *               operation:
 *                 type: string
 *                 enum: [add, deduct]
 *             required:
 *               - currency_code
 *               - amount
 *               - operation
 *     responses:
 *       200:
 *         description: Fiat balance updated successfully
 *       400:
 *         description: Invalid request
 *       404:
 *         description: Wallet not found
 *       500:
 *         description: Internal server error
 */

/**
 * @swagger
 * /api/wallets/{user_id}/crypto:
 *   put:
 *     summary: Update crypto holding
 *     tags: [Wallet]
 *     parameters:
 *       - in: path
 *         name: user_id
 *         schema:
 *           type: integer
 *         required: true
 *         description: User ID
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               coin_symbol:
 *                 type: string
 *               quantity:
 *                 type: number
 *               operation:
 *                 type: string
 *                 enum: [add, remove]
 *             required:
 *               - coin_symbol
 *               - quantity
 *               - operation
 *     responses:
 *       200:
 *         description: Crypto holding updated successfully
 *       400:
 *         description: Invalid request
 *       404:
 *         description: Wallet not found
 *       500:
 *         description: Internal server error
 */

/**
 * @swagger
 * /api/wallets/testnet:
 *   get:
 *     summary: Get Sepolia testnet account info (backend wallet)
 *     tags: [Wallet]
 *     responses:
 *       200:
 *         description: Testnet account info retrieved successfully
 *       500:
 *         description: Internal server error
 */

// Wallet CRUD endpoints
router.post('/', initializeWallet);                        // Initialize wallet
router.post('/connect', connectWallet)                     // Conections
router.get('/testnet', getSepoliaTestnetInfo);             // Sepolia backend wallet info
router.get('/:address/blockchain-transactions', getBlockchainTransactions); // Get blockchain transactions for a wallet
router.get('/:user_id', getWallet);                        // Get wallet by user ID
router.put('/:user_id/fiat', updateFiatBalance);           // Update fiat balance
router.put('/:user_id/crypto', updateCryptoHolding);       // Update crypto holding
router.delete('/:user_id', deleteWallet);                  // Delete wallet (soft delete)

module.exports = router;
