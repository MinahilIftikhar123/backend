// transactionController.js - Handles buy and sell transactions with DB persistence

const { getPool, sql } = require('../config/database');
const ethersService = require('../services/ethersService');

/**
 * Round numbers before storing them in wallet JSON / DECIMAL columns.
 * @private
 */
const roundTo = (value, decimals) => Number(Number(value).toFixed(decimals));

/**
 * Read wallet inside an open SQL transaction.
 * @private
 */
const getWalletForUpdate = async (transaction, userId) => {
    const request = transaction.request();
    request.input('user_id', sql.Int, userId);

    const query = `
      SELECT id, fiat_balance, crypto_holdings
      FROM wallet
      WHERE user_id = @user_id AND is_deleted = 0
    `;

    const result = await request.query(query);

    if (result.recordset.length === 0) {
        throw new Error('Wallet not found');
    }

    const wallet = result.recordset[0];
    return {
        id: wallet.id,
        fiatBalance: JSON.parse(wallet.fiat_balance || '{}'),
        cryptoHoldings: JSON.parse(wallet.crypto_holdings || '{}')
    };
};

/**
 * Persist wallet balances inside an open SQL transaction.
 * @private
 */
const updateWalletBalances = async (transaction, userId, fiatBalance, cryptoHoldings) => {
    const request = transaction.request();
    request.input('user_id', sql.Int, userId);
    request.input('fiat_balance', sql.NVarChar, JSON.stringify(fiatBalance));
    request.input('crypto_holdings', sql.NVarChar, JSON.stringify(cryptoHoldings));

    const query = `
      UPDATE wallet
      SET fiat_balance = @fiat_balance,
          crypto_holdings = @crypto_holdings,
          last_updated = GETDATE()
      WHERE user_id = @user_id AND is_deleted = 0
    `;

    await request.query(query);
};

/**
 * Record transaction to database.
 * @private
 */
const recordTransaction = async (transaction, user_id, type, coin_symbol, quantity, fiat_amount, fee, currency, price_at_transaction) => {
    try {
        const request = transaction.request();

        const query = `
      INSERT INTO transactions (user_id, type, coin_symbol, quantity, fiat_amount, fee, currency, price_at_transaction, transaction_status, created_dt)
      VALUES (@user_id, @type, @coin_symbol, @quantity, @fiat_amount, @fee, @currency, @price_at_transaction, @status, GETDATE());
      SELECT SCOPE_IDENTITY() AS id;
    `;

        request.input('user_id', sql.Int, user_id);
        request.input('type', sql.VarChar, type);
        request.input('coin_symbol', sql.VarChar, coin_symbol.toLowerCase());
        request.input('quantity', sql.Decimal(18, 8), quantity);
        request.input('fiat_amount', sql.Decimal(18, 2), fiat_amount);
        request.input('fee', sql.Decimal(18, 2), fee);
        request.input('currency', sql.VarChar, currency);
        request.input('price_at_transaction', sql.Decimal(18, 8), price_at_transaction);
        request.input('status', sql.VarChar, 'completed');

        const result = await request.query(query);
        return result.recordset[0].id;
    } catch (err) {
        console.error(`Error recording ${type} transaction:`, err);
        throw err;
    }
};

/**
 * Map Sepolia on-chain data to the existing transactions table / API shape.
 * @param {object} chainTx - Mapped chain transaction from ethersService
 * @returns {object}
 */
const mapSepoliaToTransactionEntity = (chainTx) => ({
    id: chainTx.id,
    type: chainTx.type,
    coin_symbol: chainTx.coin_symbol,
    quantity: chainTx.quantity,
    fiat_amount: chainTx.fiat_amount,
    fee: chainTx.fee,
    currency: chainTx.currency,
    price_at_transaction: chainTx.price_at_transaction,
    transaction_status: chainTx.transaction_status,
    created_dt: chainTx.created_dt
});

/**
 * Get Sepolia testnet transaction history for the backend hot wallet
 */
const getSepoliaTransactionHistory = async (req, res) => {
    try {
        const limit = Math.min(parseInt(req.query.limit, 10) || 50, 100);
        const offset = parseInt(req.query.offset, 10) || 0;

        const { data, count, source } = await ethersService.getWalletTransactionHistory(limit, offset);
        const mapped = data.map(mapSepoliaToTransactionEntity);

        res.status(200).json({
            message: 'Transaction history retrieved successfully',
            count,
            data: mapped,
            source: source || 'sepolia'
        });
    } catch (err) {
        console.error('Error retrieving Sepolia transaction history:', err);
        res.status(500).json({ error: err.message || 'Failed to retrieve Sepolia transaction history' });
    }
};

/**
 * Get transaction history for a user
 */
const getTransactionHistory = async (req, res) => {
    try {
        const { user_id } = req.params;
        const { limit = 50, offset = 0 } = req.query;

        if (!user_id) {
            return res.status(400).json({ error: 'User ID is required' });
        }

        const pool = await getPool();
        const request = pool.request();

        const query = `
      SELECT id, type, coin_symbol, quantity, fiat_amount, fee, currency, price_at_transaction, transaction_status, created_dt
      FROM transactions
      WHERE user_id = @user_id
      ORDER BY created_dt DESC
      OFFSET @offset ROWS
      FETCH NEXT @limit ROWS ONLY
    `;

        request.input('user_id', sql.Int, user_id);
        request.input('limit', sql.Int, parseInt(limit));
        request.input('offset', sql.Int, parseInt(offset));

        const result = await request.query(query);

        res.status(200).json({
            message: 'Transaction history retrieved successfully',
            count: result.recordset.length,
            data: result.recordset
        });
    } catch (err) {
        console.error('Error retrieving transaction history:', err);
        res.status(500).json({ error: 'Failed to retrieve transaction history' });
    }
};

/**
 * Buy crypto coins
 * Transaction is now persisted to DB
 */
const buyCoins = async (req, res) => {
    let dbTransaction;

    try {
        const { userId, coinSymbol, usdAmount, coinQuantity, currency, currentPrice } = req.body;

        // Validate required fields
        if (!userId || !coinSymbol || !usdAmount || !coinQuantity || !currency || !currentPrice) {
            return res.status(400).json({
                error: 'userId, coinSymbol, usdAmount, coinQuantity, currency, and currentPrice are required'
            });
        }

        const normalizedCurrency = currency.toUpperCase();
        const normalizedSymbol = coinSymbol.toLowerCase();
        const amount = Number(usdAmount);
        const quantity = Number(coinQuantity);
        const price = Number(currentPrice);

        if ([amount, quantity, price].some((value) => Number.isNaN(value) || value <= 0)) {
            return res.status(400).json({
                error: 'usdAmount, coinQuantity, and currentPrice must be positive numbers'
            });
        }

        // Calculate transaction fee (2% for buying)
        const fee = roundTo(amount * 0.02, 2);
        const totalCost = roundTo(amount + fee, 2);

        const pool = await getPool();
        dbTransaction = new sql.Transaction(pool);
        await dbTransaction.begin();

        const wallet = await getWalletForUpdate(dbTransaction, userId);

        if (!wallet.fiatBalance[normalizedCurrency] || wallet.fiatBalance[normalizedCurrency] < totalCost) {
            await dbTransaction.rollback();
            dbTransaction = null;

            return res.status(400).json({
                error: `Insufficient ${normalizedCurrency} balance`,
                success: false
            });
        }

        wallet.fiatBalance[normalizedCurrency] = roundTo(wallet.fiatBalance[normalizedCurrency] - totalCost, 2);
        wallet.cryptoHoldings[normalizedSymbol] = roundTo((wallet.cryptoHoldings[normalizedSymbol] || 0) + quantity, 8);

        await updateWalletBalances(dbTransaction, userId, wallet.fiatBalance, wallet.cryptoHoldings);

        // Record transaction to database
        const transactionId = await recordTransaction(
            dbTransaction,
            userId,
            'buy',
            normalizedSymbol,
            quantity,
            amount,
            fee,
            normalizedCurrency,
            price
        );

        await dbTransaction.commit();
        dbTransaction = null;

        // Create transaction record for response
        const transaction = {
            id: transactionId,
            type: 'buy',
            symbol: normalizedSymbol,
            quantity: quantity,
            usdAmount: amount,
            fee: fee,
            totalCost: totalCost,
            currentPrice: price,
            currency: normalizedCurrency,
            timestamp: new Date().toISOString(),
            status: 'completed'
        };

        res.status(200).json({
            message: 'Buy transaction processed successfully',
            success: true,
            transaction: transaction,
            updatedWallet: {
                user_id: Number(userId),
                fiat_balance: wallet.fiatBalance,
                crypto_holdings: wallet.cryptoHoldings
            }
        });
    } catch (err) {
        if (dbTransaction) {
            try {
                await dbTransaction.rollback();
            } catch (rollbackErr) {
                console.error('Error rolling back buy transaction:', rollbackErr);
            }
        }

        console.error('Error during buy transaction:', err);
        res.status(500).json({ error: 'Failed to process buy transaction', success: false });
    }
};

/**
 * Sell crypto coins
 * Transaction is now persisted to DB
 */
const sellCoins = async (req, res) => {
    let dbTransaction;

    try {
        const { userId, coinSymbol, usdAmount, coinQuantity, currency, currentPrice } = req.body;

        // Validate required fields
        if (!userId || !coinSymbol || !usdAmount || !coinQuantity || !currency || !currentPrice) {
            return res.status(400).json({
                error: 'userId, coinSymbol, usdAmount, coinQuantity, currency, and currentPrice are required'
            });
        }

        const normalizedCurrency = currency.toUpperCase();
        const normalizedSymbol = coinSymbol.toLowerCase();
        const amount = Number(usdAmount);
        const quantity = Number(coinQuantity);
        const price = Number(currentPrice);

        if ([amount, quantity, price].some((value) => Number.isNaN(value) || value <= 0)) {
            return res.status(400).json({
                error: 'usdAmount, coinQuantity, and currentPrice must be positive numbers'
            });
        }

        // Calculate transaction fee (1% for selling - slightly lower than buy)
        const fee = roundTo(amount * 0.01, 2);
        const netProceeds = roundTo(amount - fee, 2);

        const pool = await getPool();
        dbTransaction = new sql.Transaction(pool);
        await dbTransaction.begin();

        const wallet = await getWalletForUpdate(dbTransaction, userId);
        const currentHolding = wallet.cryptoHoldings[normalizedSymbol] || 0;

        if (currentHolding < quantity) {
            await dbTransaction.rollback();
            dbTransaction = null;

            return res.status(400).json({
                error: `Insufficient ${normalizedSymbol.toUpperCase()} holdings`,
                success: false
            });
        }

        wallet.cryptoHoldings[normalizedSymbol] = roundTo(currentHolding - quantity, 8);
        if (wallet.cryptoHoldings[normalizedSymbol] === 0) {
            delete wallet.cryptoHoldings[normalizedSymbol];
        }

        wallet.fiatBalance[normalizedCurrency] = roundTo((wallet.fiatBalance[normalizedCurrency] || 0) + netProceeds, 2);

        await updateWalletBalances(dbTransaction, userId, wallet.fiatBalance, wallet.cryptoHoldings);

        // Record transaction to database
        const transactionId = await recordTransaction(
            dbTransaction,
            userId,
            'sell',
            normalizedSymbol,
            quantity,
            amount,
            fee,
            normalizedCurrency,
            price
        );

        await dbTransaction.commit();
        dbTransaction = null;

        // Create transaction record for response
        const transaction = {
            id: transactionId,
            type: 'sell',
            symbol: normalizedSymbol,
            quantity: quantity,
            usdAmount: amount,
            fee: fee,
            netProceeds: netProceeds,
            currentPrice: price,
            currency: normalizedCurrency,
            timestamp: new Date().toISOString(),
            status: 'completed'
        };

        res.status(200).json({
            message: 'Sell transaction processed successfully',
            success: true,
            transaction: transaction,
            updatedWallet: {
                user_id: Number(userId),
                fiat_balance: wallet.fiatBalance,
                crypto_holdings: wallet.cryptoHoldings
            }
        })
    }
    catch (err) {
        if (dbTransaction) {
            try {
                await dbTransaction.rollback();
            } catch (rollbackErr) {
                console.error('Error rolling back sell transaction:', rollbackErr);
            }
        }

        console.error('Error during sell transaction:', err);
        res.status(500).json({ error: 'Failed to process sell transaction', success: false });
    }
};

module.exports = {
    buyCoins,
    sellCoins,
    getTransactionHistory,
    getSepoliaTransactionHistory,
    mapSepoliaToTransactionEntity,
    recordTransaction
};
