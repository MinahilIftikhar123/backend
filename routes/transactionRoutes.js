const express = require('express');
const router = express.Router();
const {
  buyCoins,
  sellCoins,
  getTransactionHistory,
  getSepoliaTransactionHistory
} = require('../controllers/transactionController');

const {
  buyCoins: ethereumBuyCoins,
  sellCoins: ethereumSellCoins,
  getTransactionStatus,
  getWalletInfo
} = require('../controllers/ethereumTransactionController');

/**
 * @swagger
 * /api/transactions/buy:
 *   post:
 *     summary: Buy crypto coins
 *     tags: [Transactions]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - userId
 *               - coinSymbol
 *               - usdAmount
 *               - coinQuantity
 *               - currency
 *             properties:
 *               userId:
 *                 type: integer
 *                 description: User ID
 *               coinSymbol:
 *                 type: string
 *                 description: Cryptocurrency symbol (e.g., btc, eth)
 *               usdAmount:
 *                 type: number
 *                 description: Amount in USD
 *               coinQuantity:
 *                 type: number
 *                 description: Quantity of coins to purchase
 *               currency:
 *                 type: string
 *                 description: Currency symbol (USD, EUR, etc.)
 *               currentPrice:
 *                 type: number
 *                 description: Current price per coin
 *     responses:
 *       200:
 *         description: Buy transaction processed successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 message:
 *                   type: string
 *                 transaction:
 *                   type: object
 *                 updatedWallet:
 *                   type: object
 *       400:
 *         description: Bad request - missing required fields
 *       500:
 *         description: Internal server error
 */
router.post('/buy', buyCoins);

/**
 * @swagger
 * /api/transactions/sell:
 *   post:
 *     summary: Sell crypto coins
 *     tags: [Transactions]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - userId
 *               - coinSymbol
 *               - usdAmount
 *               - coinQuantity
 *               - currency
 *             properties:
 *               userId:
 *                 type: integer
 *                 description: User ID
 *               coinSymbol:
 *                 type: string
 *                 description: Cryptocurrency symbol (e.g., btc, eth)
 *               usdAmount:
 *                 type: number
 *                 description: Amount in USD
 *               coinQuantity:
 *                 type: number
 *                 description: Quantity of coins to sell
 *               currency:
 *                 type: string
 *                 description: Currency symbol (USD, EUR, etc.)
 *               currentPrice:
 *                 type: number
 *                 description: Current price per coin
 *     responses:
 *       200:
 *         description: Sell transaction processed successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 message:
 *                   type: string
 *                 transaction:
 *                   type: object
 *                 updatedWallet:
 *                   type: object
 *       400:
 *         description: Bad request - missing required fields
 *       500:
 *         description: Internal server error
 */
// Ethereum blockchain endpoints
router.post('/ethereum/buy', ethereumBuyCoins);
router.post('/ethereum/sell', ethereumSellCoins);
router.get('/ethereum/status/:txHash', getTransactionStatus);
router.get('/ethereum/wallet-info', getWalletInfo);

/**
 * @swagger
 * /api/transactions/ethereum/history:
 *   get:
 *     summary: Get Sepolia transaction history (backend wallet, mapped to transactions entity)
 *     tags: [Transactions]
 *     parameters:
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *       - in: query
 *         name: offset
 *         schema:
 *           type: integer
 *     responses:
 *       200:
 *         description: Transaction history retrieved successfully
 *       500:
 *         description: Internal server error
 */
router.get('/ethereum/history', getSepoliaTransactionHistory);

router.post('/sell', sellCoins);
router.get('/:user_id', getTransactionHistory);

module.exports = router;
