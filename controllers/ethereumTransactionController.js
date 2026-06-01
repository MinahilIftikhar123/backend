const ethersService = require('../services/ethersService');

const buyCoins = async (req, res) => {
  try {
    const { userId, coinSymbol, amountETH, userWalletAddress } = req.body;

    if (!userId || !coinSymbol || !amountETH || !userWalletAddress) {
      return res.status(400).json({
        success: false,
        error: 'userId, coinSymbol, amountETH, and userWalletAddress are required'
      });
    }

    if (!ethersService.isValidAddress(userWalletAddress)) {
      return res.status(400).json({
        success: false,
        error: 'Invalid user wallet address'
      });
    }

    if (amountETH <= 0 || isNaN(amountETH)) {
      return res.status(400).json({
        success: false,
        error: 'Amount must be a positive number'
      });
    }

    console.log('\nBUY REQUEST:');
    console.log(`User ID: ${userId}`);
    console.log(`Coin: ${coinSymbol}`);
    console.log(`Amount: ${amountETH} ETH`);
    console.log(`To: ${userWalletAddress}`);

    const txResult = await ethersService.sendETH(userWalletAddress, parseFloat(amountETH));

    return res.status(200).json({
      success: true,
      message: 'Buy transaction completed successfully',
      userId: userId,
      coinSymbol: coinSymbol,
      amountETH: amountETH,
      userWalletAddress: userWalletAddress,
      transaction: {
        hash: txResult.transactionHash,
        blockNumber: txResult.blockNumber,
        gasUsed: txResult.gasUsed,
        status: txResult.status,
        confirmations: txResult.confirmations
      },
      explorer: `https://sepolia.etherscan.io/tx/${txResult.transactionHash}`
    });

  } catch (error) {
    console.error('Buy transaction error:', error.message);
    return res.status(500).json({
      success: false,
      error: error.message || 'Failed to process buy transaction'
    });
  }
};

const sellCoins = async (req, res) => {
  try {
    const { userId, coinSymbol, amountETH, userWalletAddress } = req.body;

    if (!userId || !coinSymbol || !amountETH || !userWalletAddress) {
      return res.status(400).json({
        success: false,
        error: 'userId, coinSymbol, amountETH, and userWalletAddress are required'
      });
    }

    if (!ethersService.isValidAddress(userWalletAddress)) {
      return res.status(400).json({
        success: false,
        error: 'Invalid user wallet address'
      });
    }

    console.log('\nSELL REQUEST:');
    console.log(`User ID: ${userId}`);
    console.log(`Coin: ${coinSymbol}`);
    console.log(`Amount: ${amountETH} ETH`);
    console.log(`From: ${userWalletAddress}`);

    return res.status(200).json({
      success: true,
      message: 'Sell transaction initiated - awaiting user confirmation',
      userId: userId,
      coinSymbol: coinSymbol,
      amountETH: amountETH,
      userWalletAddress: userWalletAddress,
      status: 'pending_user_confirmation',
      note: 'User needs to confirm and sign transaction from their wallet',
      backendWallet: ethersService.getWalletAddress()
    });

  } catch (error) {
    console.error('Sell transaction error:', error.message);
    return res.status(500).json({
      success: false,
      error: error.message || 'Failed to process sell transaction'
    });
  }
};

const getTransactionStatus = async (req, res) => {
  try {
    const { txHash } = req.params;

    if (!txHash) {
      return res.status(400).json({
        success: false,
        error: 'Transaction hash is required'
      });
    }

    console.log(`\nChecking transaction: ${txHash}`);

    const txDetails = await ethersService.getTransaction(txHash);

    return res.status(200).json({
      success: true,
      transaction: txDetails,
      explorer: `https://sepolia.etherscan.io/tx/${txHash}`
    });

  } catch (error) {
    console.error('Get transaction error:', error.message);
    return res.status(500).json({
      success: false,
      error: error.message || 'Failed to get transaction details'
    });
  }
};

const getWalletInfo = async (req, res) => {
  try {
    const account = await ethersService.getTestnetAccountInfo();

    return res.status(200).json({
      success: true,
      wallet: {
        address: account.address,
        balanceETH: account.balanceETH,
        network: account.networkName || 'sepolia',
        chainId: account.chainId,
        explorer: account.explorerUrl,
        fundedBy: account.fundedBy || null,
        latestTransaction: account.latestTransaction || null,
        source: account.source
      }
    });

  } catch (error) {
    console.error('Get wallet info error:', error.message);
    return res.status(500).json({
      success: false,
      error: error.message || 'Failed to get wallet info'
    });
  }
};

module.exports = {
  buyCoins,
  sellCoins,
  getTransactionStatus,
  getWalletInfo
};
