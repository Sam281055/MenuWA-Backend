import { Hono } from 'hono';
import { Env } from '../../types/env';
import { authMiddleware } from '../../middlewares/auth.middleware';
import { getSupabaseClient } from '../../lib/supabase';

export const productRoutes = new Hono<{ Bindings: Env }>();

productRoutes.use('*', authMiddleware);

productRoutes.get('/', async (c) => {
  const supabase = getSupabaseClient(c.env);
  const user = c.get('user');
  const categoryId = c.req.query('category_id');

  const { data: userRow } = await supabase
    .from('users')
    .select('business_id')
    .eq('id', user.id)
    .single();

  let query = supabase
    .from('products')
    .select('*')
    .eq('business_id', userRow!.business_id)
    .eq('is_active', true);

  if (categoryId) {
    query = query.eq('category_id', categoryId);
  }

  const { data, error } = await query.order('created_at', { ascending: false });

  if (error) {
    return c.json({ error: error.message }, 400);
  }

  return c.json(data);
});
