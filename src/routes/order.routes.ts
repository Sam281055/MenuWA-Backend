import { Hono } from 'hono';
import { Env } from '../types/env';
import { getSupabaseClient } from '../lib/supabase';
import { authMiddleware } from '../middlewares/auth.middleware';

export const orderRoutes = new Hono<{ Bindings: Env }>();

// 🔐 ADMIN — Listar pedidos (con auth)
orderRoutes.get('/', authMiddleware, async (c) => {
  const supabase = getSupabaseClient(c.env);
  const user = c.get('user');

  if (!user) {
    return c.json({ error: 'Unauthorized' }, 401);
  }

  // 1️⃣ Obtener business del usuario
  const { data: userRow, error: userError } = await supabase
    .from('users')
    .select('business_id')
    .eq('id', user.id)
    .single();

  if (userError || !userRow) {
    return c.json({ error: 'Business not found for user' }, 404);
  }

  // 2️⃣ Listar SOLO pedidos del comercio
  const { data: orders, error } = await supabase
    .from('orders')
    .select(`
      id,
      customer_name,
      customer_phone,
      delivery_type,
      delivery_date,
      delivery_time,
      address,
      total_amount,
      status,
      created_at,
      order_items (
        id,
        product_id,
        quantity,
        price
      )
    `)
    .eq('business_id', userRow.business_id)
    .order('created_at', { ascending: false });

  if (error) {
    return c.json({ error: error.message }, 400);
  }

  return c.json(orders);
});

// 🌍 PUBLICO — Crear pedido (SIN auth)
orderRoutes.post('/', async (c) => {
  const supabase = getSupabaseClient(c.env);
  const body = await c.req.json();

  const {
    business_id,
    customer_name,
    customer_phone,
    delivery_type,
    delivery_date,
    delivery_time,
    address,
    items,
    total_amount,
  } = body;

  // 1️⃣ Validaciones mínimas
  if (
    !business_id ||
    !customer_name ||
    !customer_phone ||
    !delivery_type ||
    !delivery_date ||
    !delivery_time ||
    !items ||
    items.length === 0
  ) {
    return c.json({ error: 'Missing required fields' }, 400);
  }

  if (delivery_type === 'DELIVERY' && !address) {
    return c.json({ error: 'Address required for delivery' }, 400);
  }

  // 2️⃣ Crear pedido
  const { data: order, error: orderError } = await supabase
    .from('orders')
    .insert({
      business_id,
      customer_name,
      customer_phone,
      delivery_type,
      delivery_date,
      delivery_time,
      address: delivery_type === 'DELIVERY' ? address : null,
      total_amount,
      status: 'PENDING',
    })
    .select()
    .single();

  if (orderError) {
    return c.json({ error: orderError.message }, 400);
  }

  // 3️⃣ Insertar items del pedido
  const orderItems = items.map((item: any) => ({
    order_id: order.id,
    product_id: item.product_id,
    quantity: item.quantity,
    price: item.price,
  }));

  const { error: itemsError } = await supabase
    .from('order_items')
    .insert(orderItems);

  if (itemsError) {
    return c.json({ error: itemsError.message }, 400);
  }

  return c.json({
    success: true,
    order_id: order.id,
  });
});
