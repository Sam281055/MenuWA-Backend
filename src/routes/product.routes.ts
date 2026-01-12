import { Hono } from 'hono';
import { authMiddleware } from '../middlewares/auth.middleware';
import { getSupabaseClient } from '../lib/supabase';
import { Env } from '../types/env';

export const productRoutes = new Hono<{ Bindings: Env }>();

productRoutes.use('*', authMiddleware);

// Listar productos del comercio
productRoutes.get('/', async (c) => {
    const supabase = getSupabaseClient(c.env);
    const user = c.get('user');

    // 1️⃣ Obtener business del usuario
    const { data: userRow, error: userError } = await supabase
        .from('users')
        .select('business_id')
        .eq('id', user.id)
        .single();

    if (userError || !userRow) {
        return c.json({ error: 'Business not found for user' }, 404);
    }

    // 2️⃣ Traer productos SOLO del comercio
    const { data: products, error } = await supabase
        .from('products')
        .select('*')
        .eq('business_id', userRow.business_id)
        .eq('is_active', true)
        .order('created_at', { ascending: false });

    if (error) {
        return c.json({ error: error.message }, 400);
    }

    return c.json(products);
});

// Crear producto
productRoutes.post('/', async (c) => {
    const supabase = getSupabaseClient(c.env);

    const user = c.get('user');

    const { data: userRow } = await supabase
        .from('users')
        .select('business_id')
        .eq('id', user.id)
        .single();

    const body = await c.req.json();

    const { data, error } = await supabase
        .from('products')
        .insert({
            ...body,
            business_id: userRow!.business_id,
        })
        .select()
        .single();

    if (error) {
        return c.json({ error: error.message }, 400);
    }

    return c.json(data);
});

// Actualizar producto
productRoutes.patch('/:id', async (c) => {
  const supabase = getSupabaseClient(c.env);
  const user = c.get('user');
  const productId = c.req.param('id');
  const body = await c.req.json();

  // 1️⃣ Obtener business del usuario
  const { data: userRow, error: userError } = await supabase
    .from('users')
    .select('business_id')
    .eq('id', user.id)
    .single();

  if (userError || !userRow) {
    return c.json({ error: 'Business not found for user' }, 404);
  }

  // 2️⃣ Campos permitidos (evita sobrescribir basura)
  const allowedFields = ['name', 'description', 'price', 'is_active', 'category_id'];
  const updateData: Record<string, any> = {};

  for (const key of allowedFields) {
    if (key in body) updateData[key] = body[key];
  }

  if (Object.keys(updateData).length === 0) {
    return c.json({ error: 'No valid fields to update' }, 400);
  }

  // 3️⃣ Update seguro (id + business_id)
  const { data, error } = await supabase
    .from('products')
    .update(updateData)
    .eq('id', productId)
    .eq('business_id', userRow.business_id)
    .select()
    .single();

  if (error || !data) {
    return c.json({ error: error?.message ?? 'Product not found' }, 400);
  }

  return c.json(data);
});

// Eliminar producto (soft delete)
productRoutes.delete('/:id', async (c) => {
  const supabase = getSupabaseClient(c.env);
  const user = c.get('user');
  const productId = c.req.param('id');

  // 1️⃣ Obtener business del usuario
  const { data: userRow, error: userError } = await supabase
    .from('users')
    .select('business_id')
    .eq('id', user.id)
    .single();

  if (userError || !userRow) {
    return c.json({ error: 'Business not found for user' }, 404);
  }

  // 2️⃣ Soft delete seguro
  const { data, error } = await supabase
    .from('products')
    .update({ is_active: false })
    .eq('id', productId)
    .eq('business_id', userRow.business_id)
    .select()
    .single();

  if (error || !data) {
    return c.json({ error: error?.message ?? 'Product not found' }, 400);
  }

  return c.json({ success: true });
});
