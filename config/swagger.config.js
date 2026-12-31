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
      { url: "http://129.121.185.163:4000", description: "Production Server" },
      { url: "http://localhost:4000", description: "Local Server" },
    ],
    components: {
      parameters: {
        pageNo: { in: "query", name: "pageNo", schema: { type: "integer", example: 1 }, description: "Page to load. Left out: every row as a plain array" },
        pageSize: { in: "query", name: "pageSize", schema: { type: "integer", default: 25, maximum: 200 } },
        searchText: { in: "query", name: "searchText", schema: { type: "string" } },
      },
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