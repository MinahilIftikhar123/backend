-- Create users table
IF NOT EXISTS (SELECT 1 FROM sys.tables WHERE name = 'users')
BEGIN
    CREATE TABLE users (
        id INT PRIMARY KEY IDENTITY(1,1),
        user_name VARCHAR(100) NOT NULL,
        password VARCHAR(255) NOT NULL,
        created_by VARCHAR(100) NOT NULL,
        created_dt DATETIME NOT NULL DEFAULT GETDATE()
    );
    
    PRINT 'users table created successfully';
END
ELSE
BEGIN
    PRINT 'users table already exists';
END
