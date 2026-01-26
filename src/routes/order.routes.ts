import { Hono } from 'hono';
import { Env } from '../types/env';
import { getSupabaseClient } from '../lib/supabase';
import { authMiddleware } from '../middlewares/auth.middleware';
import { OrderStatus } from '../types/enum';
import { AppVariables } from '../types/context';

const validTransitions: Record<OrderStatus, OrderStatus[]> = {
    [OrderStatus.PENDING]: [OrderStatus.CONFIRMED, OrderStatus.CANCELLED],
    [OrderStatus.CONFIRMED]: [OrderStatus.PREPARING, OrderStatus.CANCELLED],
    [OrderStatus.PREPARING]: [OrderStatus.READY],
    [OrderStatus.READY]: [OrderStatus.DONE],
    [OrderStatus.DONE]: [],
    [OrderStatus.CANCELLED]: [],
};

export const orderRoutes = new Hono<{ Bindings: Env, Variables: AppVariables }>();

// 🔐 ADMIN — Listar pedidos (con auth)
orderRoutes.get('/', authMiddleware, async (c) => {
    const supabase = c.get('supabase');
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
        .select(
            `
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
    `,
        )
        .eq('business_id', userRow.business_id)
        .order('created_at', { ascending: false });

    if (error) {
        return c.json({ error: error.message }, 400);
    }

    return c.json(orders);
});

// 🌍 PUBLICO — Crear pedido (SIN auth)
orderRoutes.post('/', async (c) => {
    const supabase = c.get('supabase');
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

orderRoutes.patch('/:orderId/status', authMiddleware, async (c) => {
    const { orderId } = c.req.param();
    const { status } = await c.req.json();

    if (!Object.values(OrderStatus).includes(status)) {
        return c.json({ error: 'Invalid status' }, 400);
    }

    const supabase = c.get('supabase');

    // const supabase = getSupabaseClient(c.env);

    // 1️⃣ Traer pedido (RLS filtra por business automáticamente)
    const { data: order, error: fetchError } = await supabase
        .from('orders')
        .select('id, status')
        .eq('id', orderId)
        .single();

    if (fetchError || !order) {
        return c.json({ error: 'Order not found' }, 404);
    }

    // 2️⃣ Validar transición
    const allowed = validTransitions[order.status as OrderStatus];
    if (!allowed.includes(status)) {
        return c.json(
            {
                error: `Invalid transition from ${order.status} to ${status}`,
            },
            400,
        );
    }

    // 3️⃣ Update (RLS vuelve a aplicar)
    const { data: updatedOrder, error: updateError } = await supabase
        .from('orders')
        .update({
            status,
            status_updated_at: new Date().toISOString(),
        })
        .eq('id', orderId)
        .select()
        .single();

    if (updateError || !updatedOrder) {
        return c.json({ error: 'Failed to update status' }, 500);
    }
    return c.json({
        success: true,
        order: updatedOrder,
    });
});
