// transactionController.js - Handles buy and sell transactions (dummy)

/**
 * Buy crypto coins
 * Dummy transaction: Validates user, calculates fee, returns updated wallet
 * Wallet state is managed entirely in frontend localStorage
 */
const buyCoins = async (req, res) => {
  try {
    const { userId, coinSymbol, usdAmount, coinQuantity, currency, currentPrice } = req.body;

    // Validate required fields
    if (!userId || !coinSymbol || !usdAmount || !coinQuantity || !currency) {
      return res.status(400).json({
        error: 'userId, coinSymbol, usdAmount, coinQuantity, and currency are required'
      });
    }

    // Calculate transaction fee (2% for buying)
    const fee = usdAmount * 0.02;
    const totalCost = usdAmount + fee;

    // Create transaction record (dummy - not persisted to DB)
    const transaction = {
      id: Date.now(),
      type: 'buy',
      symbol: coinSymbol.toLowerCase(),
      quantity: coinQuantity,
      usdAmount: usdAmount,
      fee: fee,
      totalCost: totalCost,
      currentPrice: currentPrice,
      currency: currency,
      timestamp: new Date().toISOString(),
      status: 'completed'
    };

    // Return response with transaction details
    // Frontend will handle wallet update and localStorage persistence
    res.status(200).json({
      message: 'Buy transaction processed successfully',
      transaction: transaction,
      updatedWallet: {
        userId: userId,
        // Frontend will calculate fiatBalance and cryptoHoldings
        transactionId: transaction.id
      }
    });
  } catch (err) {
    console.error('Error during buy transaction:', err);
    res.status(500).json({ error: 'Failed to process buy transaction' });
  }
};

/**
 * Sell crypto coins
 * Dummy transaction: Validates user, returns updated wallet
 * Wallet state is managed entirely in frontend localStorage
 */
const sellCoins = async (req, res) => {
  try {
    const { userId, coinSymbol, usdAmount, coinQuantity, currency, currentPrice } = req.body;

    // Validate required fields
    if (!userId || !coinSymbol || !usdAmount || !coinQuantity || !currency) {
      return res.status(400).json({
        error: 'userId, coinSymbol, usdAmount, coinQuantity, and currency are required'
      });
    }

    // Calculate transaction fee (1% for selling - slightly lower than buy)
    const fee = usdAmount * 0.01;
    const netProceeds = usdAmount - fee;

    // Create transaction record (dummy - not persisted to DB)
    const transaction = {
      id: Date.now(),
      type: 'sell',
      symbol: coinSymbol.toLowerCase(),
      quantity: coinQuantity,
      usdAmount: usdAmount,
      fee: fee,
      netProceeds: netProceeds,
      currentPrice: currentPrice,
      currency: currency,
      timestamp: new Date().toISOString(),
      status: 'completed'
    };

    // Return response with transaction details
    // Frontend will handle wallet update and localStorage persistence
    res.status(200).json({
      message: 'Sell transaction processed successfully',
      transaction: transaction,
      updatedWallet: {
        userId: userId,
        // Frontend will calculate fiatBalance and cryptoHoldings
        transactionId: transaction.id
      }
    });
  } catch (err) {
    console.error('Error during sell transaction:', err);
    res.status(500).json({ error: 'Failed to process sell transaction' });
  }
};

module.exports = {
  buyCoins,
  sellCoins
};
