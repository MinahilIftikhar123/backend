-- Create users table
IF NOT EXISTS (SELECT 1 FROM sys.tables WHERE name = 'users')
BEGIN
    CREATE TABLE users (
        id INT PRIMARY KEY IDENTITY(1,1),
        user_name VARCHAR(100) NOT NULL,
        password VARCHAR(255) NOT NULL,
        wallet_address VARCHAR(255) NULL,
        chain_id VARCHAR(50) NULL,
        created_by VARCHAR(100) NOT NULL,
        created_dt DATETIME NOT NULL DEFAULT GETDATE()
    );
    
    PRINT 'users table created successfully';
END
ELSE
BEGIN
    PRINT 'users table already exists';
END

-- Create wallet table
IF NOT EXISTS (SELECT 1 FROM sys.tables WHERE name = 'wallet')
BEGIN
    CREATE TABLE wallet (
        id INT PRIMARY KEY IDENTITY(1,1),
        user_id INT NOT NULL,
        fiat_balance NVARCHAR(MAX) NOT NULL DEFAULT '{"USD": 10000.00, "EUR": 8000.00}',
        crypto_holdings NVARCHAR(MAX) NOT NULL DEFAULT '{}',
        is_deleted BIT NOT NULL DEFAULT 0,
        last_updated DATETIME NOT NULL DEFAULT GETDATE(),
        created_dt DATETIME NOT NULL DEFAULT GETDATE(),
        created_by VARCHAR(100) NOT NULL,
        FOREIGN KEY (user_id) REFERENCES users(id)
    );
    
    PRINT 'wallet table created successfully';
END
ELSE
BEGIN
    PRINT 'wallet table already exists';
END

-- Create transactions table
IF NOT EXISTS (SELECT 1 FROM sys.tables WHERE name = 'transactions')
BEGIN
    CREATE TABLE transactions (
        id INT PRIMARY KEY IDENTITY(1,1),
        user_id INT NOT NULL,
        type VARCHAR(20) NOT NULL CHECK (type IN ('buy', 'sell')),
        coin_symbol VARCHAR(50) NOT NULL,
        quantity DECIMAL(18, 8) NOT NULL,
        fiat_amount DECIMAL(18, 2) NOT NULL,
        fee DECIMAL(18, 2) NOT NULL,
        currency VARCHAR(10) NOT NULL,
        price_at_transaction DECIMAL(18, 8) NOT NULL,
        transaction_status VARCHAR(20) NOT NULL DEFAULT 'completed' CHECK (transaction_status IN ('pending', 'completed', 'failed')),
        created_dt DATETIME NOT NULL DEFAULT GETDATE(),
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );
    
    PRINT 'transactions table created successfully';
END
ELSE
BEGIN
    PRINT 'transactions table already exists';
END
