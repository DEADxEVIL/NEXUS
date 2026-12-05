
import * as Joi from 'joi';

export const environmentValidationSchema = Joi.object({
  NODE_ENV: Joi.string()
    .valid('development', 'production', 'test')
    .default('development'),

  PORT: Joi.number().port().default(4000),

  API_PREFIX: Joi.string().default('api/v1'),

  CORS_ORIGIN: Joi.string().required(),

  DATABASE_URL: Joi.string().uri({
    scheme: ['postgres', 'postgresql']
  }).required(),

  REDIS_HOST: Joi.string().default('127.0.0.1'),

  REDIS_PORT: Joi.number().port().default(6379),

  REDIS_PASSWORD: Joi.string().allow('').optional(),

  REDIS_TLS: Joi.boolean().default(false),

  JWT_ACCESS_SECRET: Joi.string().min(32).required(),

  JWT_REFRESH_SECRET: Joi.string().min(32).required(),

  JWT_ADMIN_SECRET: Joi.string().min(32).required(),

  JWT_ACCESS_TTL: Joi.string().default('15m'),

  FIREBASE_SERVICE_ACCOUNT_JSON: Joi.string().allow('').optional(),

  JWT_REFRESH_TTL_DAYS: Joi.number().integer().min(1).default(30)
});


