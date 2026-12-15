import swaggerJSDoc from 'swagger-jsdoc';

const options = {
  definition: {
    openapi: '3.0.0',
    info: {
      title: "Central Auth API",
      version: "1.0.0",
      description: "API documentation for Central Auth backend",
    },
    servers: [
      { url: "https://unified-portal-backend-olyo.onrender.com", description: "Production Server" },
      { url: "http://localhost:4000", description: "Local Server" },
    ],
    components: {
      securitySchemes: {
        bearerAuth: {
          type: "http",
          scheme: "bearer",
          bearerFormat: "JWT",
        },
      },
    },
    security: [
      {
        bearerAuth: [],
      },
    ],
  },
  apis: ['./routes/*.js', './routes/**/*.js', './server.js'],
};

export const swaggerSpec = swaggerJSDoc(options);