import { Hono } from 'hono';
import { Env } from '../../types/env';

export const adminRoutes = new Hono<{ Bindings: Env }>();

