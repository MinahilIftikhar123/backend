const { getPool, sql } = require('../config/database');

// Login user
const loginUser = async (req, res) => {
  try {
    const { user_name, password } = req.body;

    if (!user_name || !password) {
      return res.status(400).json({
        error: 'user_name and password are required'
      });
    }

    const pool = await getPool();
    const request = pool.request();

    const query = 'SELECT id, user_name, password, wallet_address , created_by, created_dt FROM users WHERE user_name = @user_name';
    request.input('user_name', sql.VarChar, user_name);
    const result = await request.query(query);
    if (result.recordset.length === 0) {
      return res.status(401).json({ error: 'Invalid user_name or password' });
    }

    const user = result.recordset[0];
    // Compare passwords (plain text)
    if (password !== user.password) {
      return res.status(401).json({ error: 'Invalid user_name or password' });
    }

    res.status(200).json({
      message: 'Login successful',
      user: {
        id: user.id,
        user_name: user.user_name,
        wallet_address: user.wallet_address,
        created_by: user.created_by,
        created_dt: user.created_dt
      }
    });
  } catch (err) {
    console.error('Error during login:', err);
    res.status(500).json({ error: 'Failed to login' });
  }
};

// Create a new user
const createUser = async (req, res) => {
  try {
    const { user_name, password, created_by } = req.body;

    if (!user_name || !password || !created_by) {
      return res.status(400).json({
        error: 'user_name, password, and created_by are required'
      });
    }

    const pool = await getPool();
    const request = pool.request();

    const query = `
      INSERT INTO users (user_name, password, created_by, created_dt)
      VALUES (@user_name, @password, @created_by, GETDATE());
      SELECT SCOPE_IDENTITY() AS id;
    `;

    request.input('user_name', sql.VarChar, user_name);
    request.input('password', sql.VarChar, password);
    request.input('created_by', sql.VarChar, created_by);

    const result = await request.query(query);
    const userId = result.recordset[0].id;

    res.status(201).json({
      message: 'User created successfully',
      id: userId,
      user_name: user_name,
      created_by: created_by
    });
  } catch (err) {
    console.error('Error creating user:', err);
    res.status(500).json({ error: 'Failed to create user' });
  }
};

// Get all users
const getAllUsers = async (req, res) => {
  try {
    const pool = await getPool();
    const request = pool.request();

    const query = 'SELECT id, user_name, wallet_address, created_by, created_dt FROM users ORDER BY id DESC';
    const result = await request.query(query);

    res.status(200).json({
      message: 'Users retrieved successfully',
      count: result.recordset.length,
      data: result.recordset
    });
  } catch (err) {
    console.error('Error retrieving users:', err);
    res.status(500).json({ error: 'Failed to retrieve users' });
  }
};

// Get user by ID
const getUserById = async (req, res) => {
  try {
    const { id } = req.params;

    if (!id) {
      return res.status(400).json({ error: 'User ID is required' });
    }

    const pool = await getPool();
    const request = pool.request();

    const query = 'SELECT id, user_name, wallet_address, created_by, created_dt FROM users WHERE id = @id';
    request.input('id', sql.Int, id);

    const result = await request.query(query);

    if (result.recordset.length === 0) {
      return res.status(404).json({ error: 'User not found' });
    }

    res.status(200).json({
      message: 'User retrieved successfully',
      data: result.recordset[0]
    });
  } catch (err) {
    console.error('Error retrieving user:', err);
    res.status(500).json({ error: 'Failed to retrieve user' });
  }
};

// Update user
const updateUser = async (req, res) => {
  try {
    const { id } = req.params;
    const { user_name, password, created_by } = req.body;

    if (!id) {
      return res.status(400).json({ error: 'User ID is required' });
    }

    const pool = await getPool();
    const request = pool.request();

    // Check if user exists
    let checkQuery = 'SELECT id FROM users WHERE id = @id';
    let checkRequest = pool.request();
    checkRequest.input('id', sql.Int, id);
    const checkResult = await checkRequest.query(checkQuery);

    if (checkResult.recordset.length === 0) {
      return res.status(404).json({ error: 'User not found' });
    }

    // Build update query dynamically
    let updateQuery = 'UPDATE users SET ';
    const updates = [];

    if (user_name) {
      updates.push('user_name = @user_name');
      request.input('user_name', sql.VarChar, user_name);
    }

    if (password) {
      updates.push('password = @password');
      request.input('password', sql.VarChar, password);
    }

    if (created_by) {
      updates.push('created_by = @created_by');
      request.input('created_by', sql.VarChar, created_by);
    }

    if (updates.length === 0) {
      return res.status(400).json({ error: 'No fields to update' });
    }

    updateQuery += updates.join(', ') + ' WHERE id = @id';
    request.input('id', sql.Int, id);

    await request.query(updateQuery);

    res.status(200).json({
      message: 'User updated successfully',
      id: id
    });
  } catch (err) {
    console.error('Error updating user:', err);
    res.status(500).json({ error: 'Failed to update user' });
  }
};

// Delete user
const deleteUser = async (req, res) => {
  try {
    const { id } = req.params;

    if (!id) {
      return res.status(400).json({ error: 'User ID is required' });
    }

    const pool = await getPool();
    const request = pool.request();

    // Check if user exists
    let checkQuery = 'SELECT id FROM users WHERE id = @id';
    let checkRequest = pool.request();
    checkRequest.input('id', sql.Int, id);
    const checkResult = await checkRequest.query(checkQuery);

    if (checkResult.recordset.length === 0) {
      return res.status(404).json({ error: 'User not found' });
    }

    // Delete user
    const query = 'DELETE FROM users WHERE id = @id';
    request.input('id', sql.Int, id);
    await request.query(query);

    res.status(200).json({
      message: 'User deleted successfully',
      id: id
    });
  } catch (err) {
    console.error('Error deleting user:', err);
    res.status(500).json({ error: 'Failed to delete user' });
  }
};

module.exports = {
  loginUser,
  createUser,
  getAllUsers,
  getUserById,
  updateUser,
  deleteUser
};
