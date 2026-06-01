const { getPool, sql } = require('../config/database');
const { chainId } = require('../config/ethersConfig');
const ethersService = require('../services/ethersService');

/**
 * Initialize wallet for a user (called on first login)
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
 *     responses:
 *       201:
 *         description: Wallet created successfully
 *       400:
 *         description: Missing required fields
 *       500:
 *         description: Server error
 */
const initializeWallet = async (req, res) => {
  console.log("BODY RECEIVED:", req.body)

  try {
    const { user_id, initial_balance, created_by } = req.body;

    if (!user_id || !created_by) {
      return res.status(400).json({
        error: 'user_id and created_by are required'
      });
    }

    const pool = await getPool();
    const request = pool.request();

    // Check if user exists
    let checkQuery = 'SELECT id FROM users WHERE id = @user_id';
    let checkRequest = pool.request();
    checkRequest.input('user_id', sql.Int, user_id);
    const checkResult = await checkRequest.query(checkQuery);

    if (checkResult.recordset.length === 0) {
      return res.status(404).json({ error: 'User not found' });
    }

    // Check if wallet already exists
    let walletCheckQuery = 'SELECT id FROM wallet WHERE user_id = @user_id AND is_deleted = 0';
    let walletCheckRequest = pool.request();
    walletCheckRequest.input('user_id', sql.Int, user_id);
    const walletCheckResult = await walletCheckRequest.query(walletCheckQuery);

    if (walletCheckResult.recordset.length > 0) {
      return res.status(400).json({ error: 'Wallet already exists for this user' });
    }

    // Set default balance if not provided
    const fiatBalance = initial_balance || { USD: 10000.00, EUR: 8000.00 };

    const query = `
      INSERT INTO wallet (user_id, fiat_balance, crypto_holdings, created_by, created_dt, last_updated)
      VALUES (@user_id, @fiat_balance, @crypto_holdings, @created_by, GETDATE(), GETDATE());
      SELECT SCOPE_IDENTITY() AS id;
    `;

    request.input('user_id', sql.Int, user_id);
    request.input('fiat_balance', sql.NVarChar, JSON.stringify(fiatBalance));
    request.input('crypto_holdings', sql.NVarChar, JSON.stringify({}));
    request.input('created_by', sql.VarChar, created_by);

    const result = await request.query(query);
    const walletId = result.recordset[0].id;

    res.status(201).json({
      message: 'Wallet initialized successfully',
      wallet: {
        id: walletId,
        user_id: user_id,
        fiat_balance: fiatBalance,
        crypto_holdings: {},
        last_updated: new Date().toISOString()
      }
    });
  } catch (err) {
    console.error('Error initializing wallet:', err);
    res.status(500).json({ error: 'Failed to initialize wallet' });
  }
};

const connectWallet = async (req, res) => {
  try {
    const {
      userId,
      walletAddress,
      chainId
    } = req.body

    if (!userId || !walletAddress) {
      return res.status(400).json({
        success: false,
        message: 'Missing required fields'
      })
    }

    const pool = await getPool();
   const existingWallet = await pool.request()
  .input('walletAddress', sql.VarChar, walletAddress)
  .input('userId', sql.Int, userId)
  .query(`
    SELECT id
    FROM users
    WHERE wallet_address = @walletAddress
    AND id != @userId
  `)

    // If wallet belongs to another user
    if (
      existingWallet.recordset.length > 0 &&
      existingWallet.recordset[0].id !== userId
    ) {
      return res.status(400).json({
        success: false,
        message: 'Wallet already linked to another account'
      })
    }



// update user's wallet info
    await pool.request()
      .input('userId', sql.Int, userId)
      .input('walletAddress', sql.VarChar, walletAddress)
      .input('chainId', sql.VarChar, chainId)
      .query(`
        UPDATE users
        SET
          wallet_address = @walletAddress,
          chain_id = @chainId
        WHERE id = @userId
      `)

    res.json({
      success: true,
      message: 'Wallet connected successfully'
    })

  } catch (err) {
    console.error('Wallet connect error:', err)

    res.status(500).json({
      success: false,
      message: 'Server error'
    })
  }
}


/**
 * Get wallet by user ID
 * @swagger
 * /api/wallets/{user_id}:
 *   get:
 *     summary: Get wallet for a user
 *     tags: [Wallet]
 *     parameters:
 *       - in: path
 *         name: user_id
 *         required: true
 *         schema:
 *           type: integer
 *     responses:
 *       200:
 *         description: Wallet retrieved successfully
 *       404:
 *         description: Wallet not found
 *       500:
 *         description: Server error
 */
const getWallet = async (req, res) => {
  try {
    const { user_id } = req.params;

    if (!user_id) {
      return res.status(400).json({ error: 'User ID is required' });
    }

    const pool = await getPool();
    const request = pool.request();

    const query = `
      SELECT id, user_id, fiat_balance, crypto_holdings, last_updated, created_dt
      FROM wallet
      WHERE user_id = @user_id AND is_deleted = 0
    `;
    request.input('user_id', sql.Int, user_id);

    const result = await request.query(query);

    if (result.recordset.length === 0) {
      return res.status(404).json({ error: 'Wallet not found' });
    }

    const wallet = result.recordset[0];
    // Parse JSON fields
    wallet.fiat_balance = JSON.parse(wallet.fiat_balance);
    wallet.crypto_holdings = JSON.parse(wallet.crypto_holdings);

    res.status(200).json({
      message: 'Wallet retrieved successfully',
      data: wallet
    });
  } catch (err) {
    console.error('Error retrieving wallet:', err);
    res.status(500).json({ error: 'Failed to retrieve wallet' });
  }
};

/**
 * Update fiat balance
 * @swagger
 * /api/wallets/{user_id}/fiat:
 *   put:
 *     summary: Update fiat balance
 *     tags: [Wallet]
 *     parameters:
 *       - in: path
 *         name: user_id
 *         required: true
 *         schema:
 *           type: integer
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
 *     responses:
 *       200:
 *         description: Balance updated successfully
 *       400:
 *         description: Invalid request
 *       404:
 *         description: Wallet not found
 *       500:
 *         description: Server error
 */
const updateFiatBalance = async (req, res) => {
  try {
    const { user_id } = req.params;
    const { currency_code, amount, operation } = req.body;

    if (!user_id || !currency_code || amount === undefined || !operation) {
      return res.status(400).json({
        error: 'user_id, currency_code, amount, and operation are required'
      });
    }

    if (!['add', 'deduct'].includes(operation)) {
      return res.status(400).json({ error: 'operation must be "add" or "deduct"' });
    }

    if (amount < 0) {
      return res.status(400).json({ error: 'amount must be positive' });
    }

    const pool = await getPool();
    const request = pool.request();

    // Get current wallet
    let getQuery = 'SELECT id, fiat_balance FROM wallet WHERE user_id = @user_id AND is_deleted = 0';
    let getRequest = pool.request();
    getRequest.input('user_id', sql.Int, user_id);
    const getResult = await getRequest.query(getQuery);

    if (getResult.recordset.length === 0) {
      return res.status(404).json({ error: 'Wallet not found' });
    }

    const wallet = getResult.recordset[0];
    const fiatBalance = JSON.parse(wallet.fiat_balance);

    // Update balance
    if (!fiatBalance[currency_code]) {
      fiatBalance[currency_code] = 0;
    }

    if (operation === 'add') {
      fiatBalance[currency_code] += amount;
    } else if (operation === 'deduct') {
      if (fiatBalance[currency_code] < amount) {
        return res.status(400).json({ error: 'Insufficient balance' });
      }
      fiatBalance[currency_code] -= amount;
    }

    // Update wallet in database
    const updateQuery = `
      UPDATE wallet
      SET fiat_balance = @fiat_balance, last_updated = GETDATE()
      WHERE user_id = @user_id AND is_deleted = 0
    `;

    request.input('user_id', sql.Int, user_id);
    request.input('fiat_balance', sql.NVarChar, JSON.stringify(fiatBalance));

    await request.query(updateQuery);

    res.status(200).json({
      message: 'Fiat balance updated successfully',
      data: {
        user_id: parseInt(user_id),
        fiat_balance: fiatBalance,
        last_updated: new Date().toISOString()
      }
    });
  } catch (err) {
    console.error('Error updating fiat balance:', err);
    res.status(500).json({ error: 'Failed to update fiat balance' });
  }
};

/**
 * Update crypto holding
 * @swagger
 * /api/wallets/{user_id}/crypto:
 *   put:
 *     summary: Update crypto holding
 *     tags: [Wallet]
 *     parameters:
 *       - in: path
 *         name: user_id
 *         required: true
 *         schema:
 *           type: integer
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
 *     responses:
 *       200:
 *         description: Crypto holding updated successfully
 *       400:
 *         description: Invalid request
 *       404:
 *         description: Wallet not found
 *       500:
 *         description: Server error
 */
const updateCryptoHolding = async (req, res) => {
  try {
    const { user_id } = req.params;
    const { coin_symbol, quantity, operation } = req.body;

    if (!user_id || !coin_symbol || quantity === undefined || !operation) {
      return res.status(400).json({
        error: 'user_id, coin_symbol, quantity, and operation are required'
      });
    }

    if (!['add', 'remove'].includes(operation)) {
      return res.status(400).json({ error: 'operation must be "add" or "remove"' });
    }

    if (quantity < 0) {
      return res.status(400).json({ error: 'quantity must be positive' });
    }

    const pool = await getPool();
    const request = pool.request();

    // Get current wallet
    let getQuery = 'SELECT id, crypto_holdings FROM wallet WHERE user_id = @user_id AND is_deleted = 0';
    let getRequest = pool.request();
    getRequest.input('user_id', sql.Int, user_id);
    const getResult = await getRequest.query(getQuery);

    if (getResult.recordset.length === 0) {
      return res.status(404).json({ error: 'Wallet not found' });
    }

    const wallet = getResult.recordset[0];
    const cryptoHoldings = JSON.parse(wallet.crypto_holdings);
    const symbol = coin_symbol.toLowerCase();

    // Initialize if not exists
    if (!cryptoHoldings[symbol]) {
      cryptoHoldings[symbol] = 0;
    }

    // Update holding
    if (operation === 'add') {
      cryptoHoldings[symbol] += quantity;
    } else if (operation === 'remove') {
      if (cryptoHoldings[symbol] < quantity) {
        return res.status(400).json({ error: 'Insufficient crypto holdings' });
      }
      cryptoHoldings[symbol] -= quantity;
      // Remove if zero
      if (cryptoHoldings[symbol] === 0) {
        delete cryptoHoldings[symbol];
      }
    }

    // Update wallet in database
    const updateQuery = `
      UPDATE wallet
      SET crypto_holdings = @crypto_holdings, last_updated = GETDATE()
      WHERE user_id = @user_id AND is_deleted = 0
    `;

    request.input('user_id', sql.Int, user_id);
    request.input('crypto_holdings', sql.NVarChar, JSON.stringify(cryptoHoldings));

    await request.query(updateQuery);

    res.status(200).json({
      message: 'Crypto holding updated successfully',
      data: {
        user_id: parseInt(user_id),
        crypto_holdings: cryptoHoldings,
        last_updated: new Date().toISOString()
      }
    });
  } catch (err) {
    console.error('Error updating crypto holding:', err);
    res.status(500).json({ error: 'Failed to update crypto holding' });
  }
};

/**
 * Delete (soft delete) wallet
 * @swagger
 * /api/wallets/{user_id}:
 *   delete:
 *     summary: Delete wallet (soft delete)
 *     tags: [Wallet]
 *     parameters:
 *       - in: path
 *         name: user_id
 *         required: true
 *         schema:
 *           type: integer
 *     responses:
 *       200:
 *         description: Wallet deleted successfully
 *       404:
 *         description: Wallet not found
 *       500:
 *         description: Server error
 */
/**
 * Get Sepolia testnet info for the backend hot wallet
 * @swagger
 * /api/wallets/testnet:
 *   get:
 *     summary: Get Sepolia testnet account info (backend wallet)
 *     tags: [Wallet]
 *     responses:
 *       200:
 *         description: Testnet account info retrieved successfully
 *       500:
 *         description: Server error
 */
const getSepoliaTestnetInfo = async (req, res) => {
  try {
    const data = await ethersService.getTestnetAccountInfo();

    res.status(200).json({
      success: true,
      message: 'Sepolia testnet account info retrieved successfully',
      data
    });
  } catch (err) {
    console.error('Error retrieving Sepolia testnet info:', err);
    res.status(500).json({ error: err.message || 'Failed to retrieve Sepolia testnet info' });
  }
};

const deleteWallet = async (req, res) => {
  try {
    const { user_id } = req.params;

    if (!user_id) {
      return res.status(400).json({ error: 'User ID is required' });
    }

    const pool = await getPool();
    const request = pool.request();

    // Check if wallet exists
    let checkQuery = 'SELECT id FROM wallet WHERE user_id = @user_id AND is_deleted = 0';
    let checkRequest = pool.request();
    checkRequest.input('user_id', sql.Int, user_id);
    const checkResult = await checkRequest.query(checkQuery);

    if (checkResult.recordset.length === 0) {
      return res.status(404).json({ error: 'Wallet not found' });
    }

    // Soft delete
    const query = 'UPDATE wallet SET is_deleted = 1, last_updated = GETDATE() WHERE user_id = @user_id';
    request.input('user_id', sql.Int, user_id);

    await request.query(query);

    res.status(200).json({
      message: 'Wallet deleted successfully',
      user_id: parseInt(user_id)
    });
  } catch (err) {
    console.error('Error deleting wallet:', err);
    res.status(500).json({ error: 'Failed to delete wallet' });
  }
};
const axios = require('axios')

const getBlockchainTransactions = async (req, res) => {
  try {
    let { address } = req.params

    if (!address) {
      return res.status(400).json({
        success: false,
        message: 'Address is required',
      })
    }

    address = address.toLowerCase()

    const response = await axios.get(
      'https://api.etherscan.io/v2/api',
      {
        params: {
          module: 'account',
          action: 'txlist',
          address,
          startblock: 0,
          endblock: 99999999,
          sort: 'desc',
          chainId: process.env.CHAIN_ID,
          apikey: process.env.ETHERSCAN_API_KEY,
        },
      }
    )

    const txs = (response.data.result || []).map((tx) => {
      const isIn =
        tx.to?.toLowerCase() === address
      const isOut =
        tx.from?.toLowerCase() === address

      return {
        hash: tx.hash,
        blockNumber: tx.blockNumber,
        from: tx.from,
        to: tx.to,
        direction: isIn ? 'IN' : 'OUT',
        amount: (tx.value / 1e18).toFixed(5),
        gasFee: (
          (tx.gasUsed * tx.gasPrice) / 1e18
        ).toFixed(8),
        timeStamp: tx.timeStamp,
        age: timeAgo(tx.timeStamp * 1000),
      }
    })

    return res.json({
      success: true,
      transactions: txs,
    })
  } catch (err) {
    return res.status(500).json({
      success: false,
      message: err.message,
    })
  }
}

// helper
function timeAgo(timestamp) {
  const seconds = Math.floor(
    (Date.now() - timestamp) / 1000
  )

  if (seconds < 60) return 'just now'
  if (seconds < 3600)
    return `${Math.floor(seconds / 60)} min ago`
  if (seconds < 86400)
    return `${Math.floor(seconds / 3600)} hours ago`
  return `${Math.floor(seconds / 86400)} days ago`
}
module.exports = {
  initializeWallet,
  getWallet,
  updateFiatBalance,
  updateCryptoHolding,
  deleteWallet,
  getSepoliaTestnetInfo,
  connectWallet,
  getBlockchainTransactions
};
