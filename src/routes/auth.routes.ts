import { Hono } from 'hono';
import { getSupabaseClient } from '../lib/supabase';
import { Env } from '../types/env';

export const authRoutes = new Hono<{ Bindings: Env }>();

// Register
authRoutes.post('/register', async (c) => {
    const supabase = getSupabaseClient(c.env);

    const { email, password, businessName } = await c.req.json();

    const { data, error } = await supabase.auth.signUp({
        email,
        password,
    });

    if (error) {
        return c.json({ error: error.message }, 400);
    }

    // Crear negocio
    const { data: business } = await supabase
        .from('business')
        .insert({
            name: businessName,
            slug: businessName.toLowerCase().replace(/\s+/g, '-'),
        })
        .select()
        .single();

    // Relacionar user con business
    await supabase.from('users').insert({
        id: data.user?.id,
        email,
        business_id: business.id,
    });

    return c.json({ success: true });
});

// Login
authRoutes.post('/login', async (c) => {
    const supabase = getSupabaseClient(c.env);

    const { email, password } = await c.req.json();

    const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password,
    });

    if (error) {
        return c.json({ error: error.message }, 401);
    }

    return c.json(data);
});
