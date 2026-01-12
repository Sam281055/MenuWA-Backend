import { Hono } from 'hono';
import type { Env } from '../types/env';
import { authMiddleware } from '../middlewares/auth.middleware';
import { getSupabaseClient } from '../lib/supabase';

export const categoryRoutes = new Hono<{ Bindings: Env }>();

categoryRoutes.use('*', authMiddleware);

// List category
categoryRoutes.get('/', async (c) => {
    const supabase = getSupabaseClient(c.env);
    const user = c.get('user');

    const { data: userRow } = await supabase
        .from('users')
        .select('business_id')
        .eq('id', user.id)
        .single();

    const { data, error } = await supabase
        .from('categories')
        .select('*')
        .eq('business_id', userRow!.business_id)
        .eq('is_active', true)
        .order('order_index', { ascending: true });

    if (error) {
        return c.json({ error: error.message }, 400);
    }

    return c.json(data);
});

// Create category
categoryRoutes.post('/', async (c) => {
    const supabase = getSupabaseClient(c.env);
    const user = c.get('user');
    const { name, order_index = 0 } = await c.req.json();

    if (!name) {
        return c.json({ error: 'name is required' }, 400);
    }

    const { data: userRow } = await supabase
        .from('users')
        .select('business_id')
        .eq('id', user.id)
        .single();

    const { data, error } = await supabase
        .from('categories')
        .insert({
            name,
            order_index,
            business_id: userRow!.business_id,
        })
        .select()
        .single();

    if (error) {
        return c.json({ error: error.message }, 400);
    }

    return c.json(data);
});

// Update category
categoryRoutes.patch('/:id', async (c) => {
    const supabase = getSupabaseClient(c.env);
    const user = c.get('user');
    const categoryId = c.req.param('id');
    const body = await c.req.json();

    const allowedFields = ['name', 'order_index', 'is_active'];
    const updateData: Record<string, any> = {};

    for (const key of allowedFields) {
        if (key in body) updateData[key] = body[key];
    }

    if (Object.keys(updateData).length === 0) {
        return c.json({ error: 'No valid fields to update' }, 400);
    }

    const { data: userRow } = await supabase
        .from('users')
        .select('business_id')
        .eq('id', user.id)
        .single();

    const { data, error } = await supabase
        .from('categories')
        .update(updateData)
        .eq('id', categoryId)
        .eq('business_id', userRow!.business_id)
        .select()
        .single();

    if (error || !data) {
        return c.json({ error: error?.message ?? 'Category not found' }, 400);
    }

    return c.json(data);
});

// Delete product
categoryRoutes.delete('/:id', async (c) => {
    const supabase = getSupabaseClient(c.env);
    const user = c.get('user');
    const categoryId = c.req.param('id');

    const { data: userRow } = await supabase
        .from('users')
        .select('business_id')
        .eq('id', user.id)
        .single();

    const { data, error } = await supabase
        .from('categories')
        .update({ is_active: false })
        .eq('id', categoryId)
        .eq('business_id', userRow!.business_id)
        .select()
        .single();

    if (error || !data) {
        return c.json({ error: error?.message ?? 'Category not found' }, 400);
    }

    return c.json({ success: true });
});
