import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { authRoutes } from './routes/auth.routes';
import { Env } from './types/env';
import { productRoutes } from './routes/product.routes';
import { categoryRoutes } from './routes/category.routes';
import { adminRoutes } from './routes/admin/admin.routes';
import { orderRoutes } from './routes/order.routes';
import { publicRoutes } from './routes/public.routes';

const app = new Hono<{ Bindings: Env }>();

app.use(
  '*',
  cors({
    origin: '*', // en prod lo restringís
    allowMethods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
    allowHeaders: ['Content-Type', 'Authorization'],
  })
);

app.route('/auth', authRoutes);
// app.route('/business', businessRoutes);
app.route('/products', productRoutes);
app.route('/category', categoryRoutes);
app.route('/admin', adminRoutes);
app.route('/orders', orderRoutes);
app.route('/public', publicRoutes);


export default app;
