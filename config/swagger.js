const swaggerJsdoc = require('swagger-jsdoc');

const options = {
  definition: {
    openapi: '3.0.0',
    info: {
      title: 'User Management API',
      version: '1.0.0',
      description: 'A simple User Management API with CRUD operations for SQL Server'
    },
    servers: [
      {
        url: 'http://localhost:3000',
        description: 'Development server'
      }
    ],
    components: {
      schemas: {
        User: {
          type: 'object',
          properties: {
            id: {
              type: 'integer',
              description: 'User ID'
            },
            user_name: {
              type: 'string',
              description: 'Username'
            },
            created_by: {
              type: 'string',
              description: 'Creator of the user'
            },
            created_dt: {
              type: 'string',
              format: 'date-time',
              description: 'User creation date and time'
            }
          },
          required: ['user_name', 'created_by']
        },
        CreateUserRequest: {
          type: 'object',
          properties: {
            user_name: {
              type: 'string',
              description: 'Username'
            },
            password: {
              type: 'string',
              description: 'User password (will be hashed)'
            },
            created_by: {
              type: 'string',
              description: 'Creator of the user'
            }
          },
          required: ['user_name', 'password', 'created_by']
        }
      }
    }
  },
  apis: ['./routes/*.js']
};

const swaggerSpec = swaggerJsdoc(options);

module.exports = swaggerSpec;
