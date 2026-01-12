import { Hono } from 'hono';
import { getSupabaseClient } from '../lib/supabase';
import { Env } from '../types/env';

export const publicRoutes = new Hono<{ Bindings: Env }>();

// 🌍 Menú público por slug
publicRoutes.get('/menu/:slug', async (c) => {
  const supabase = getSupabaseClient(c.env);
  const slug = c.req.param('slug');

  // 1️⃣ Buscar comercio por slug
  const { data: business, error: businessError } = await supabase
    .from('business')
    .select('id, name, slug, phone, address')
    .eq('slug', slug)
    .eq('is_active', true)
    .single();

  if (businessError || !business) {
    return c.json({ error: 'Business not found' }, 404);
  }

  // 2️⃣ Traer categorías del comercio
  const { data: categories, error: categoriesError } = await supabase
    .from('categories')
    .select('id, name, order_index')
    .eq('business_id', business.id)
    .eq('is_active', true)
    .order('order_index', { ascending: true });

  if (categoriesError) {
    return c.json({ error: categoriesError.message }, 400);
  }

  // 3️⃣ Traer productos del comercio
  const { data: products, error: productsError } = await supabase
    .from('products')
    .select('id, name, description, price, category_id')
    .eq('business_id', business.id)
    .eq('is_active', true)
    .order('created_at', { ascending: false });

  if (productsError) {
    return c.json({ error: productsError.message }, 400);
  }

  // 4️⃣ Respuesta final
  return c.json({
    business,
    categories,
    products
  });
});